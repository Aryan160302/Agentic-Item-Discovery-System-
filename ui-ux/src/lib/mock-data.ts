// ============================================================
// MOCK DATA for ChatGPT/Perplexity-style UI Prototype
// ============================================================

export interface SearchSession {
  id: string;
  prompt: string;
  status: "clarifying" | "searching" | "completed";
  createdAt: string;
}

export interface MCQuestion {
  id: string;
  question: string;
  type: "single" | "multi" | "text";
  options: string[];
  selectedOptions?: number[];
  textAnswer?: string;
}

export interface StructuredSpecs {
  partName: string;
  partNumber: string;
  oemBrand: string;
  machineModel: string;
  category: string;
  material: string;
  dimensions: Record<string, string>;
  qualityStandard: string;
  quantity: number;
  urgency: string;
  additionalSpecs: Record<string, string>;
}

export interface SearchQuery {
  id: string;
  query: string;
  provider: "gemini" | "perplexity" | "brave";
  results: { title: string; url: string; snippet: string }[];
}

export interface Product {
  id: string;
  name: string;
  url: string;
  price: number | null;
  priceRange: string | null;
  currency: string;
  inStock: boolean;
  matchScore: number;
  matchReasoning: string;
  specs: Record<string, string>;
  sellerName: string;
  sellerReliability: number;
  sellerLocation: string;
  sellerReviewCount: number;
  sellerVerified: boolean;
  description: string;
}

export interface PotentialSeller {
  id: string;
  name: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  city: string;
  country: string;
  businessType: string;
  reliabilityScore: number;
  yearsInBusiness: number;
  positiveSignals: string[];
  inquiryStatus: "none" | "sent" | "responded";
}

export interface FormFill {
  id: string;
  platform: string;
  url: string;
  status: "detected" | "filled" | "submitted";
  fieldsCount: number;
}

// ============================================================
// MOCK SESSION HISTORY
// ============================================================

export const mockSessions: SearchSession[] = [
  {
    id: "sess-001",
    prompt: "I need a replacement spindle bearing for my Biesse Rover B 7.65 CNC machine. The current bearing is SKF 7014 CDGA/P4A.",
    status: "completed",
    createdAt: "2026-03-18T09:00:00Z",
  },
  {
    id: "sess-002",
    prompt: "Servo motor for Biesse Skipper V31 edge banding machine",
    status: "searching",
    createdAt: "2026-03-17T14:00:00Z",
  },
  {
    id: "sess-003",
    prompt: "Vacuum pump vanes for Becker VTLF 250 fitted in Biesse Rover A 1536",
    status: "completed",
    createdAt: "2026-03-16T11:00:00Z",
  },
  {
    id: "sess-004",
    prompt: "HSK-63F collet chuck for CNC router spindle",
    status: "completed",
    createdAt: "2026-03-15T08:30:00Z",
  },
  {
    id: "sess-005",
    prompt: "Replacement conveyor belt for Biesse Stream A edge bander",
    status: "completed",
    createdAt: "2026-03-14T10:00:00Z",
  },
  {
    id: "sess-006",
    prompt: "Dust extraction hose 120mm for CNC router",
    status: "completed",
    createdAt: "2026-03-12T15:00:00Z",
  },
];

// ============================================================
// MCQ QUESTIONS (for sess-001)
// ============================================================

export const mockMCQuestions: MCQuestion[] = [
  {
    id: "mcq-1",
    question: "What is the specific type of bearing you need?",
    type: "single",
    options: [
      "Angular Contact Ball Bearing",
      "Deep Groove Ball Bearing",
      "Cylindrical Roller Bearing",
      "Thrust Bearing",
    ],
    selectedOptions: [0],
  },
  {
    id: "mcq-2",
    question: "What material specification do you require?",
    type: "single",
    options: [
      "Chrome Steel (AISI 52100)",
      "Stainless Steel (AISI 440C)",
      "Ceramic Hybrid (Si3N4)",
      "Standard - no specific requirement",
    ],
    selectedOptions: [0],
  },
  {
    id: "mcq-3",
    question: "Which quality certifications are important for your use case? (Select all that apply)",
    type: "multi",
    options: [
      "ABEC 7 / ISO P4 precision",
      "ISO 9001 certified manufacturer",
      "OEM-equivalent only",
      "Any compatible quality",
    ],
    selectedOptions: [0, 1],
  },
  {
    id: "mcq-4",
    question: "What is the acceptable delivery timeline?",
    type: "single",
    options: [
      "Immediate - machine is down",
      "Within 3-5 days",
      "Within a week",
      "Flexible - planning ahead",
    ],
    selectedOptions: [0],
  },
  {
    id: "mcq-5",
    question: "Any specific dimension details you can provide? (If not available in the options above, type below)",
    type: "text",
    options: [],
    textAnswer: "Inner diameter 70mm, Outer diameter 110mm, Width 20mm. Contact angle should be 15 degrees.",
  },
];

// ============================================================
// STRUCTURED SPECS
// ============================================================

export const mockSpecs: StructuredSpecs = {
  partName: "Spindle Bearing 7014 CDGA/P4A",
  partNumber: "7014 CDGA/P4A",
  oemBrand: "SKF",
  machineModel: "Biesse Rover B 7.65",
  category: "Angular Contact Ball Bearing",
  material: "Chrome Steel (AISI 52100)",
  dimensions: {
    "Inner Diameter": "70mm",
    "Outer Diameter": "110mm",
    "Width": "20mm",
  },
  qualityStandard: "ABEC 7 / ISO P4",
  quantity: 2,
  urgency: "Immediate - machine is down",
  additionalSpecs: {
    "Contact Angle": "15 degrees",
    "Cage Type": "Phenolic resin",
    "Seal Type": "Open (no seals)",
    "Lubrication": "Grease compatible",
  },
};

// ============================================================
// SEARCH QUERIES & RESULTS
// ============================================================

export const mockGeminiQueries: SearchQuery[] = [
  {
    id: "gq-1",
    query: "SKF 7014 CDGA/P4A bearing buy India",
    provider: "gemini",
    results: [
      { title: "SKF 7014 CDGA/P4A - BearingKart India", url: "bearingkart.com", snippet: "Original SKF super precision angular contact ball bearing..." },
      { title: "7014 CDGA/P4A Angular Contact | IndiaMart", url: "indiamart.com", snippet: "Get best price for SKF 7014 series bearings..." },
      { title: "SKF Spindle Bearing 7014 | Bearing House", url: "bearinghouse.in", snippet: "SKF precision bearings for CNC machine tools..." },
      { title: "7014 CDGA P4A SKF | Amazon.in", url: "amazon.in", snippet: "Buy SKF precision bearings online with fast delivery..." },
      { title: "Angular Contact Bearing 7014 CDGA", url: "tradeindia.com", snippet: "Verified suppliers of SKF 7014 bearings in India..." },
      { title: "SKF Super Precision Bearings", url: "skf.com/in", snippet: "Official SKF India - 7014 series available..." },
      { title: "7014 CDGA/P4A Bearing | Kenko Bearings", url: "kenkobearings.com", snippet: "Premium quality SKF equivalent bearings..." },
      { title: "CNC Spindle Bearings India", url: "spindlebearings.in", snippet: "Wide range of CNC spindle bearings available..." },
      { title: "Precision Bearings Mumbai", url: "precisionbearings.in", snippet: "Authorized dealer for SKF, FAG, NSK bearings..." },
      { title: "7014 Series Angular Contact | Neel Industries", url: "neelindustries.com", snippet: "Bulk supplier of angular contact bearings..." },
    ],
  },
  {
    id: "gq-2",
    query: "cheapest 7014 angular contact bearing alternative India",
    provider: "gemini",
    results: [
      { title: "Affordable 7014 Bearing Alternatives", url: "alibaba.com", snippet: "Chinese equivalent bearings at 60% less cost..." },
      { title: "Budget CNC Spindle Bearings", url: "indiamart.com/budget", snippet: "Economy range angular contact bearings..." },
      { title: "7014 Compatible Bearing | SWS Bearings", url: "swsbearings.com", snippet: "Cost-effective alternatives to SKF 7014..." },
      { title: "ZWZ 7014 P4 Angular Contact", url: "zwzbearing.com", snippet: "Chinese precision bearings with P4 class..." },
      { title: "NACHI 7014 Equivalent India", url: "nachibearings.in", snippet: "Japanese quality at competitive prices..." },
      { title: "7014 AC/P4 Bearing | TradeIndia", url: "tradeindia.com/alt", snippet: "Alternative brand angular contact bearings..." },
      { title: "Budget Spindle Bearings Delhi", url: "bearingwala.com", snippet: "Wholesale spindle bearing supplier..." },
      { title: "7014 P4 Bearing Chinese Brand", url: "made-in-china.com", snippet: "Direct factory supply precision bearings..." },
      { title: "Affordable Precision Bearings", url: "bearingbazaar.com", snippet: "Multi-brand bearing shop - best prices..." },
      { title: "Economy CNC Parts India", url: "cncpartsindia.com", snippet: "CNC machine spare parts at best rates..." },
    ],
  },
  {
    id: "gq-3",
    query: "7014 CDGA/P4A equivalent FAG NSK NACHI bearing",
    provider: "gemini",
    results: [
      { title: "FAG B7014-C-T-P4S | Schaeffler India", url: "schaeffler.co.in", snippet: "FAG equivalent to SKF 7014 CDGA/P4A..." },
      { title: "NSK 7014CTRDULP4Y | NSK India", url: "nsk.com/in", snippet: "NSK super precision equivalent bearing..." },
      { title: "NACHI 7014CYU/GLP4 Angular Contact", url: "nachi-india.com", snippet: "NACHI Japan precision bearing..." },
      { title: "Koyo 7014 Series Bearings", url: "koyobearings.in", snippet: "JTEKT Koyo precision angular contact..." },
      { title: "Cross Reference 7014 Bearings", url: "bearingcrossref.com", snippet: "Complete cross-reference chart for 7014..." },
      { title: "NTN 7014 UCG/GNP4 | NTN India", url: "ntn.co.in", snippet: "NTN premium class angular contact bearing..." },
      { title: "Timken 7014 Equivalent", url: "timken.com", snippet: "Timken super precision bearing lineup..." },
      { title: "OEM Alternative Bearings Guide", url: "bearingguide.com", snippet: "How to choose equivalent OEM bearings..." },
      { title: "INA/FAG 7014 Cross Reference", url: "medias.schaeffler.in", snippet: "Schaeffler cross-reference tool..." },
      { title: "Multi-brand 7014 Comparison", url: "bearingcomparison.com", snippet: "Side-by-side comparison of 7014 variants..." },
    ],
  },
  {
    id: "gq-4",
    query: "angular contact bearing 70x110x20mm P4 precision supplier",
    provider: "gemini",
    results: [
      { title: "70x110x20 P4 Bearing Suppliers India", url: "exportersindia.com", snippet: "Verified suppliers of precision bearings..." },
      { title: "Custom Precision Bearings 70mm", url: "custombearings.in", snippet: "Made to order precision bearings..." },
      { title: "P4 Class Bearing Dealers Mumbai", url: "justdial.com/mumbai", snippet: "Top rated P4 bearing dealers in Mumbai..." },
      { title: "Super Precision 70x110x20 Bearings", url: "gfrb.com", snippet: "Global precision bearing manufacturer..." },
      { title: "Industrial Bearings 70mm Bore", url: "industrialbearings.co.in", snippet: "Industrial bearing suppliers near you..." },
      { title: "Angular Contact 70mm ID | Koyo", url: "koyo-india.com", snippet: "Koyo 70mm bore angular contact range..." },
      { title: "P4 ABEC7 Bearings India", url: "precisionparts.in", snippet: "High precision ABEC 7 bearings..." },
      { title: "70x110x20 Angular Contact", url: "bearingshop24.com", snippet: "Quick delivery precision bearings..." },
      { title: "Bearing Size 70-110-20 Suppliers", url: "thomasnet.com/in", snippet: "Industrial bearing supplier directory..." },
      { title: "Spindle Bearing 70mm | Barden", url: "bfrb.com", snippet: "Barden super precision spindle bearing..." },
    ],
  },
  {
    id: "gq-5",
    query: "Biesse Rover B spindle bearing replacement urgent delivery",
    provider: "gemini",
    results: [
      { title: "Biesse Spare Parts India | Official", url: "biesse.com/in", snippet: "Official Biesse spare parts portal..." },
      { title: "CNC Machine Bearing Replacement Service", url: "cncserviceindia.com", snippet: "Emergency CNC bearing replacement..." },
      { title: "Biesse Rover Spindle Parts", url: "biesseparts.com", snippet: "Third-party Biesse machine parts..." },
      { title: "Urgent Bearing Delivery Mumbai", url: "bearingexpress.in", snippet: "Same-day bearing delivery service..." },
      { title: "Biesse Machine Maintenance Forum", url: "cnczone.com", snippet: "Community recommendations for Biesse parts..." },
      { title: "CNC Spindle Repair India", url: "spindlerepair.in", snippet: "Complete spindle rebuild and bearing..." },
      { title: "Biesse Rover B Parts Catalog", url: "manualzz.com", snippet: "Parts breakdown for Rover B series..." },
      { title: "Emergency Industrial Parts India", url: "industrialexpress.in", snippet: "Fast delivery industrial components..." },
      { title: "Woodworking CNC Parts Supplier", url: "woodtechparts.com", snippet: "Specialist in woodworking CNC parts..." },
      { title: "Biesse Service Network India", url: "biesse.com/service", snippet: "Authorized service centers in India..." },
    ],
  },
];

export const mockPerplexityResults: SearchQuery = {
  id: "pq-1",
  query: "SKF 7014 CDGA/P4A bearing procurement India best price fast delivery",
  provider: "perplexity",
  results: [
    { title: "SKF 7014 CDGA/P4A - Bearing Distributors India", url: "bearingdistributors.in", snippet: "Authorized distributor network..." },
    { title: "Best Price 7014 Bearing India", url: "moglix.com", snippet: "Industrial MRO marketplace - verified sellers..." },
    { title: "SKF Bearings India Official Dealer List", url: "skf.com/dealers", snippet: "Find authorized SKF dealers near you..." },
    { title: "CNC Bearing Procurement Guide 2026", url: "mfgindia.com", snippet: "How to source precision bearings quickly..." },
    { title: "Angular Contact Bearings Quick Ship", url: "quickshipbearings.com", snippet: "Express delivery precision bearings..." },
    { title: "7014 P4A Bearing | Flipkart B2B", url: "flipkart.com/b2b", snippet: "Business-grade precision bearings..." },
    { title: "Bearing Procurement Tips India", url: "mechanicalengg.com", snippet: "Expert tips for bearing procurement..." },
    { title: "SKF Super Precision Quick Ship", url: "rs-online.com/in", snippet: "RS Components India - quick delivery..." },
    { title: "Industrial Bearings Marketplace", url: "industrybuying.com", snippet: "B2B marketplace for industrial parts..." },
    { title: "Bearing Price Comparison India", url: "bearingprice.in", snippet: "Compare prices across suppliers..." },
  ],
};

export const mockBraveResults: SearchQuery = {
  id: "bq-1",
  query: "buy SKF 7014 CDGA/P4A spindle bearing India online",
  provider: "brave",
  results: [
    { title: "SKF 7014 Online | BearingNation", url: "bearingnation.in", snippet: "Buy original SKF online with COD..." },
    { title: "7014 CDGA/P4A Express Delivery", url: "rapidbearings.com", snippet: "Express delivery for CNC bearings..." },
    { title: "Precision Bearing Shop India", url: "precisionshop.in", snippet: "One-stop shop for all precision bearings..." },
    { title: "SKF Angular Contact Online India", url: "shopskf.in", snippet: "Authorized online SKF store India..." },
    { title: "CNC Spindle Parts Express", url: "cncspindleparts.com", snippet: "Emergency spindle part supplies..." },
    { title: "7014 Bearing | GrabCAD", url: "grabcad.com", snippet: "3D model and specifications for 7014..." },
    { title: "Angular Contact Bearing P4A India", url: "bearingpoint.in", snippet: "P4A class bearing specialists..." },
    { title: "Industrial Parts Emergency Supply", url: "emergencysupply.in", snippet: "24-hour industrial parts delivery..." },
  ],
};

// ============================================================
// DIRECT PRODUCT RESULTS
// ============================================================

export const mockProducts: Product[] = [
  {
    id: "prod-001",
    name: "SKF 7014 CDGA/P4A Angular Contact Ball Bearing",
    url: "https://www.bearingkart.com/skf-7014-cdga-p4a",
    price: 18500,
    priceRange: null,
    currency: "INR",
    inStock: true,
    matchScore: 95,
    matchReasoning: "Exact SKF part number match. All dimensions and precision class match. In stock with verified Indian seller.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4A (ABEC 7)",
      "Material": "Chrome Steel",
      "Cage": "Phenolic resin",
      "Speed Rating": "12,000 RPM",
    },
    sellerName: "BearingKart India",
    sellerReliability: 85,
    sellerLocation: "Mumbai, India",
    sellerReviewCount: 234,
    sellerVerified: true,
    description: "SKF super precision angular contact ball bearing. 70x110x20mm. ABEC 7 precision class. Suitable for high-speed spindle applications.",
  },
  {
    id: "prod-002",
    name: "Angular Contact Bearing 7014 C/P4A - SKF Compatible",
    url: "https://www.indiamart.com/proddetail/angular-contact-bearing-7014.html",
    price: null,
    priceRange: "Rs 12,000 - Rs 16,000",
    currency: "INR",
    inStock: true,
    matchScore: 82,
    matchReasoning: "Compatible dimensions and specs. P4 vs P4A precision. Material equivalent. Price range favorable.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4 (ABEC 7)",
      "Material": "GCr15 Chrome Steel",
      "Cage": "Brass / Phenolic",
    },
    sellerName: "Precision Bearings India Pvt Ltd",
    sellerReliability: 72,
    sellerLocation: "Chennai, India",
    sellerReviewCount: 89,
    sellerVerified: true,
    description: "High precision angular contact ball bearing compatible with SKF 7014 series. Chrome steel construction.",
  },
  {
    id: "prod-003",
    name: "NSK 7014CTRDULP4Y Angular Contact Ball Bearing",
    url: "https://www.amazon.in/NSK-7014CTRDULP4Y",
    price: 22400,
    priceRange: null,
    currency: "INR",
    inStock: true,
    matchScore: 78,
    matchReasoning: "OEM-equivalent alternative (NSK vs SKF). Same dimensions. Higher precision class (P4Y). Premium quality.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4Y (ABEC 7+)",
      "Material": "Chrome Steel",
      "Brand": "NSK",
    },
    sellerName: "Amazon.in (NSK Authorized)",
    sellerReliability: 92,
    sellerLocation: "Bangalore, India",
    sellerReviewCount: 1500,
    sellerVerified: true,
    description: "NSK super precision bearing. Universal combination pair. P4Y class. For high speed CNC machine tool spindles.",
  },
  {
    id: "prod-004",
    name: "NACHI 7014CYU/GLP4 Angular Contact Bearing",
    url: "https://www.nachi-bearing.com/7014-bearing-india",
    price: 19800,
    priceRange: null,
    currency: "INR",
    inStock: true,
    matchScore: 75,
    matchReasoning: "Japanese OEM-equivalent. Same dimensions. P4 class (slightly lower than P4A). NACHI is reputable for spindle bearings.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4",
      "Material": "SUJ2 (equiv. AISI 52100)",
      "Brand": "NACHI Japan",
    },
    sellerName: "NACHI India Pvt Ltd",
    sellerReliability: 88,
    sellerLocation: "Pune, India",
    sellerReviewCount: 450,
    sellerVerified: true,
    description: "NACHI precision bearing for machine tool spindles. Japanese quality. P4 precision class.",
  },
  {
    id: "prod-005",
    name: "7014 AC/P4 Super Precision Bearing - Budget Option",
    url: "https://www.tradeindia.com/fp12345/7014-bearing.html",
    price: 8500,
    priceRange: null,
    currency: "INR",
    inStock: true,
    matchScore: 62,
    matchReasoning: "Compatible dimensions. Lower precision class (P4 vs P4A). Chinese manufacture - quality may vary. Significantly cheaper.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4",
      "Material": "GCr15",
      "Origin": "China",
    },
    sellerName: "Shanghai Bearing Trading Co.",
    sellerReliability: 45,
    sellerLocation: "Shanghai, China",
    sellerReviewCount: 12,
    sellerVerified: false,
    description: "Chinese manufactured angular contact bearing. Compatible with SKF/FAG 7014 series. Cost-effective alternative.",
  },
  {
    id: "prod-006",
    name: "SKF 7014 ACDGA/P4A - Original SKF (International)",
    url: "https://www.bearingboys.co.uk/skf-7014-acdga-p4a",
    price: 31200,
    priceRange: null,
    currency: "INR",
    inStock: false,
    matchScore: 88,
    matchReasoning: "Exact SKF part number. All specs match perfectly. International seller - shipping 7-14 days. Currently out of stock.",
    specs: {
      "Inner Diameter": "70mm",
      "Outer Diameter": "110mm",
      "Width": "20mm",
      "Contact Angle": "15deg",
      "Precision Class": "P4A",
      "Material": "AISI 52100",
      "Brand": "SKF Original",
      "Shipping": "International (7-14 days)",
    },
    sellerName: "Bearing Boys UK",
    sellerReliability: 90,
    sellerLocation: "Sheffield, UK",
    sellerReviewCount: 3200,
    sellerVerified: true,
    description: "Genuine SKF super precision angular contact ball bearing. Ships internationally.",
  },
];

// ============================================================
// POTENTIAL SELLERS
// ============================================================

export const mockPotentialSellers: PotentialSeller[] = [
  {
    id: "ps-001",
    name: "Koyo Bearings India (JTEKT)",
    website: "https://www.koyo.in",
    email: "industrial@koyo.in",
    phone: "+91 80 4567 8901",
    city: "Bangalore",
    country: "India",
    businessType: "Manufacturer",
    reliabilityScore: 88,
    yearsInBusiness: 29,
    positiveSignals: ["OEM manufacturer", "29 years in India", "ISO 9001 & 14001", "JTEKT group company"],
    inquiryStatus: "sent",
  },
  {
    id: "ps-002",
    name: "FAG/Schaeffler India",
    website: "https://www.schaeffler.co.in",
    email: "industrial-sales@schaeffler.co.in",
    phone: "+91 20 6819 4000",
    city: "Pune",
    country: "India",
    businessType: "Manufacturer",
    reliabilityScore: 95,
    yearsInBusiness: 62,
    positiveSignals: ["German OEM", "62 years in India", "ISO certified", "Fortune 500", "Makes equivalent B7014-C-T-P4S"],
    inquiryStatus: "responded",
  },
  {
    id: "ps-003",
    name: "NBC Bearings (CK Birla Group)",
    website: "https://www.nbcbearings.com",
    email: "marketing@nbcbearings.com",
    phone: "+91 281 237 5001",
    city: "Jamnagar",
    country: "India",
    businessType: "Manufacturer",
    reliabilityScore: 82,
    yearsInBusiness: 78,
    positiveSignals: ["Indian manufacturer since 1946", "Listed company", "CK Birla Group", "Wide bearing range"],
    inquiryStatus: "none",
  },
  {
    id: "ps-004",
    name: "Industrial Bearing House",
    website: "https://www.ibhbearings.com",
    email: "enquiry@ibhbearings.com",
    phone: "+91 22 2345 9876",
    city: "Mumbai",
    country: "India",
    businessType: "Distributor",
    reliabilityScore: 68,
    yearsInBusiness: 23,
    positiveSignals: ["23 years in business", "Multi-brand distributor", "GST registered", "Local to Mumbai"],
    inquiryStatus: "none",
  },
  {
    id: "ps-005",
    name: "NTN Bearing India Pvt Ltd",
    website: "https://www.ntn.co.in",
    email: "sales@ntn.co.in",
    phone: "+91 124 456 7890",
    city: "Gurgaon",
    country: "India",
    businessType: "Manufacturer",
    reliabilityScore: 90,
    yearsInBusiness: 35,
    positiveSignals: ["Japanese OEM", "35 years in India", "NTN Corporation", "Makes equivalent 7014UCG/GNP4"],
    inquiryStatus: "none",
  },
];

// ============================================================
// FORM FILLS
// ============================================================

export const mockFormFills: FormFill[] = [
  {
    id: "ff-001",
    platform: "IndiaMart RFQ Portal",
    url: "https://www.indiamart.com/request-for-quote/angular-contact-bearing",
    status: "submitted",
    fieldsCount: 6,
  },
  {
    id: "ff-002",
    platform: "TradeIndia RFQ",
    url: "https://www.tradeindia.com/rfq/precision-bearings",
    status: "filled",
    fieldsCount: 5,
  },
  {
    id: "ff-003",
    platform: "JustDial Enquiry",
    url: "https://www.justdial.com/enquiry/bearings-dealers-mumbai",
    status: "detected",
    fieldsCount: 3,
  },
];
