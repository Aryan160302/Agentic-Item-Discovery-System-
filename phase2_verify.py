"""Phase 2: Batch URL verification using httpx.
For each of the 6 parts, fetch top ~10 product URLs and check:
1. HTTP status (200, 301, 404, etc.)
2. Whether the part number / reference appears in page text
3. Whether seller/company name appears
4. Whether there's contact info (email/phone)
"""
import asyncio
import json
import re
import ssl
import httpx
from collections import defaultdict

# Load the extracted data
with open("verification_data.json", "r", encoding="utf-8") as f:
    data = json.load(f)

# Part references from base report for keyword matching
PART_KEYWORDS = {
    "CC72100016": ["13-EBU13G04P", "4G2,5", "4G2.5", "PUR", "nexans", "servo"],
    "2914A0100":  ["1605-103-31", "R160510331", "rexroth", "ball rail", "guide rail", "size 15"],
    "CCCL450002": ["33VIM5020", "33V", "dropsa", "dosatrice", "dosing valve", "injector"],
    "2131A0319":  ["devicenet", "1x2x22awg", "1x2x24awg", "120 ohm", "chain cable"],
    "AS38300001": ["LPZ/II", "LPZ", "riepe", "release agent", "spraying unit"],
    "CCD4200108": ["63-4P", "0,25kw", "0.25kw", "IE2", "B14", "motor"],
}

async def check_url(client, url, keywords):
    """Check a single URL. Returns a dict with verification results."""
    result = {
        "url": url,
        "status": None,
        "alive": False,
        "keyword_matches": [],
        "has_contact": False,
        "page_title": "",
        "error": None,
    }
    try:
        resp = await client.get(url, follow_redirects=True, timeout=15.0)
        result["status"] = resp.status_code
        result["alive"] = resp.status_code < 400
        
        if result["alive"]:
            text = resp.text.lower()
            # Check for keyword matches
            for kw in keywords:
                if kw.lower() in text:
                    result["keyword_matches"].append(kw)
            # Check for contact info
            email_pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
            phone_pattern = r'[\+]?[\d\s\-\(\)]{8,15}'
            if re.search(email_pattern, resp.text):
                result["has_contact"] = True
            elif re.search(phone_pattern, resp.text):
                result["has_contact"] = True
            # Extract title
            title_match = re.search(r'<title[^>]*>([^<]+)</title>', resp.text, re.IGNORECASE)
            if title_match:
                result["page_title"] = title_match.group(1).strip()[:120]
    except httpx.TimeoutException:
        result["error"] = "timeout"
    except httpx.ConnectError:
        result["error"] = "connection_error"
    except ssl.SSLError:
        result["error"] = "ssl_error"
    except Exception as e:
        result["error"] = str(e)[:100]
    
    return result


async def main():
    verification_results = {}
    
    # Create shared client with reasonable limits
    limits = httpx.Limits(max_connections=10, max_keepalive_connections=5)
    async with httpx.AsyncClient(
        limits=limits,
        verify=False,  # Some industrial sites have bad certs
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    ) as client:
        
        for code, info in data["matched_parts"].items():
            pipeline = info["pipeline"]
            products = pipeline.get("products", [])
            keywords = PART_KEYWORDS.get(code, [])
            
            # Get top 10 products with valid HTTP URLs
            valid = [p for p in products if p.get("url", "").startswith("http")]
            top10 = valid[:10]
            
            print(f"\n=== Verifying {code} ({len(top10)} URLs) ===")
            
            # Run all URL checks in parallel
            tasks = [check_url(client, p["url"], keywords) for p in top10]
            url_results = await asyncio.gather(*tasks)
            
            # Combine with product metadata
            part_results = []
            for p, ur in zip(top10, url_results):
                combined = {
                    "product_name": p["name"],
                    "seller_name": p["seller_name"],
                    "match_score": p["match_score"],
                    **ur,
                }
                part_results.append(combined)
                
                # Pretty print result
                status_str = "ALIVE" if ur["alive"] else f"DEAD({ur['status'] or ur['error']})"
                kw_str = f"Keywords: {len(ur['keyword_matches'])}/{len(keywords)}" if ur['alive'] else ""
                contact_str = "Contact:YES" if ur['has_contact'] else "Contact:NO"
                print(f"  [{status_str}] Score:{p['match_score']} | {p['name'][:50]}")
                if ur['alive']:
                    print(f"         {kw_str} | {contact_str} | Matches: {ur['keyword_matches'][:5]}")
            
            verification_results[code] = {
                "total_checked": len(top10),
                "alive": sum(1 for r in part_results if r["alive"]),
                "dead": sum(1 for r in part_results if not r["alive"]),
                "with_keywords": sum(1 for r in part_results if r["alive"] and len(r["keyword_matches"]) >= 2),
                "with_contact": sum(1 for r in part_results if r["has_contact"]),
                "results": part_results,
            }
    
    # Save results
    with open("verification_results.json", "w", encoding="utf-8") as f:
        json.dump(verification_results, f, indent=2, default=str)
    
    # Print summary
    print("\n\n=== VERIFICATION SUMMARY ===")
    for code, vr in verification_results.items():
        print(f"  {code}: {vr['alive']}/{vr['total_checked']} alive, "
              f"{vr['with_keywords']} keyword-matched, {vr['with_contact']} with contact info")

asyncio.run(main())
