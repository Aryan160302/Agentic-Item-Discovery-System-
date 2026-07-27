"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Send,
  MessageSquare,
  Globe,
  Mail,
  MapPin,
  Building2,
  Clock,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SourceBadge } from "@/components/search/source-badge";
import { cn } from "@/lib/utils";
export interface PotentialSeller {
  id: string;
  name: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  city: string;
  country: string;
  businessType: string;
  /** 0-100, or null when no trust signal was found (rendered as "Unrated"). */
  reliabilityScore: number | null;
  yearsInBusiness: number;
  positiveSignals: string[];
  /** Independent verification verdict: true/false when judged, null when not run. */
  verified: boolean | null;
  verificationBasis: string | null;
  verificationConcerns: string[];
  inquiryStatus: "none" | "sent" | "responded";
  /** Which agent surfaced this result — see source-badge.tsx */
  source?: string | null;
}

/** Verified → reliability desc → name, so the most trustworthy sellers lead. */
function byTrust(a: PotentialSeller, b: PotentialSeller): number {
  const v = Number(b.verified === true) - Number(a.verified === true);
  if (v !== 0) return v;
  return (b.reliabilityScore ?? -1) - (a.reliabilityScore ?? -1);
}

function ensureAbsoluteUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed === "#") return "";
  if (/^(f|ht)tps?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function SellerCard({ seller, index, selected, onToggle }: { seller: PotentialSeller; index: number; selected?: boolean; onToggle?: () => void }) {
  const [inquirySent, setInquirySent] = useState(seller.inquiryStatus !== "none");
  const sellerUrl = ensureAbsoluteUrl(seller.website);

  const rated = seller.reliabilityScore != null;
  const reliabilityColor = !rated
    ? "text-muted-foreground"
    : seller.reliabilityScore! >= 80
      ? "text-emerald-600"
      : seller.reliabilityScore! >= 60
        ? "text-amber-500"
        : "text-red-500";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.25 }}
      className={cn("py-3 border-b last:border-b-0 transition-colors", selected && "bg-muted/30 px-3 -mx-3 rounded-md border-transparent")}
    >
      <div className="flex items-start gap-4">
        {onToggle && (
          <div className="pt-0.5">
            <input
              type="checkbox"
              checked={selected}
              onChange={onToggle}
              className="w-4 h-4 rounded border-input cursor-pointer mt-0.5 accent-primary"
            />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="text-sm font-semibold">{seller.name}</p>
            {seller.verified === true && (
              <span
                className="text-[11px] text-emerald-600 flex items-center gap-0.5"
                title={seller.verificationBasis ?? "Verified against research evidence"}
              >
                <ShieldCheck className="w-3 h-3" /> Verified
              </span>
            )}
            {seller.verified === false && (
              <span
                className="text-[11px] text-amber-500 flex items-center gap-0.5"
                title={seller.verificationBasis ?? "Could not be confirmed from the research report"}
              >
                <ShieldAlert className="w-3 h-3" /> Unverified
              </span>
            )}
            {seller.inquiryStatus === "responded" && (
              <span className="text-[11px] text-emerald-600 flex items-center gap-0.5">
                <MessageSquare className="w-3 h-3" /> Responded
              </span>
            )}
            {inquirySent && seller.inquiryStatus === "sent" && (
              <span className="text-[11px] text-blue-500 flex items-center gap-0.5">
                <Send className="w-3 h-3" /> Inquiry sent
              </span>
            )}
            <SourceBadge source={seller.source} className="ml-auto" />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3" />
              {seller.businessType}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {seller.city}, {seller.country}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {seller.yearsInBusiness} yrs
            </span>
            {sellerUrl && (
              <a
                href={sellerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-primary hover:underline font-medium"
              >
                <Globe className="w-3 h-3" />
                Website
              </a>
            )}
            {seller.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {seller.email}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2">
            {seller.positiveSignals.map((signal, i) => (
              <span
                key={i}
                className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700"
              >
                {signal}
              </span>
            ))}
            {seller.verificationConcerns.map((concern, i) => (
              <span
                key={`c-${i}`}
                className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 flex items-center gap-0.5"
              >
                <AlertTriangle className="w-2.5 h-2.5" />
                {concern}
              </span>
            ))}
          </div>
        </div>

        <div className="text-right shrink-0 space-y-2">
          <div>
            {rated ? (
              <>
                <p className={cn("text-base font-bold", reliabilityColor)}>
                  {seller.reliabilityScore}%
                </p>
                <p className="text-[10px] text-muted-foreground">reliability</p>
              </>
            ) : (
              <>
                <p className="text-sm font-medium text-muted-foreground">—</p>
                <p className="text-[10px] text-muted-foreground">unrated</p>
              </>
            )}
          </div>

          {!inquirySent ? (
            <Button size="sm" variant="default" className="text-xs h-7" onClick={() => setInquirySent(true)}>
              <Send className="w-3 h-3 mr-1" />
              Send inquiry
            </Button>
          ) : seller.inquiryStatus === "responded" ? (
            <Button size="sm" variant="outline" className="text-xs h-7 text-emerald-600 border-emerald-200">
              <MessageSquare className="w-3 h-3 mr-1" />
              View reply
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="text-xs h-7" disabled>
              Sent
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface SellerResultsProps {
  sellers: PotentialSeller[];
  animated?: boolean;
  onComplete?: () => void;
  selectedIds?: Set<string>;
  onToggleSeller?: (id: string) => void;
}

export function SellerResults({ sellers: sellersProp, animated, onComplete, selectedIds, onToggleSeller }: SellerResultsProps) {
  // Rank most-trustworthy first — mirrors the backend ordering so late-arriving
  // Deep Research sellers slot into the right place instead of appending at the end.
  const sellers = [...sellersProp].sort(byTrust);
  const [visibleCount, setVisibleCount] = useState(animated ? 0 : sellers.length);
  const allVisible = !animated || visibleCount >= sellers.length;

  useEffect(() => {
    if (!animated) return;
    if (visibleCount >= sellers.length) {
      onComplete?.();
      return;
    }
    const t = setTimeout(() => setVisibleCount((c) => c + 1), 700);
    return () => clearTimeout(t);
  }, [animated, visibleCount, sellers.length, onComplete]);

  // Once the reveal animation is over, `visibleCount` stops advancing — so show
  // everything rather than clipping sellers that arrive later (Deep Research).
  const shown = animated ? sellers.slice(0, visibleCount) : sellers;

  return (
    <div>
      {allVisible && sellers.filter((s) => s.inquiryStatus === "none").length > 0 && (
        <div className="flex items-center justify-between pb-3 mb-1 border-b">
          <p className="text-xs text-muted-foreground">
            {sellers.filter((s) => s.inquiryStatus === "none").length} sellers not yet contacted
          </p>
          <Button size="sm" variant="outline" className="text-xs h-7">
            <Send className="w-3 h-3 mr-1" />
            Send to all
          </Button>
        </div>
      )}

      {shown.map((seller, i) => (
        <SellerCard 
          key={seller.id} 
          seller={seller} 
          index={i} 
          selected={selectedIds?.has(seller.id)}
          onToggle={onToggleSeller ? () => onToggleSeller(seller.id) : undefined}
        />
      ))}

      {animated && !allVisible && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          Identifying seller {visibleCount + 1} of {sellers.length}...
        </div>
      )}
    </div>
  );
}
