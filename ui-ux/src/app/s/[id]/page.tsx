"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Package, Users, FileText, Sparkles, ArrowUp, Filter, CheckCircle2, Loader2,
} from "lucide-react";
import { DeepResearchResults, type DeepResearchState } from "@/components/search/deep-research-results";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CollapsibleSection } from "@/components/search/collapsible-section";
import { MCQSection, type MCQAnswer } from "@/components/search/mcq-section";
import { SpecsSummary } from "@/components/search/specs-summary";
import { SearchPipelineAnimated, SearchPipelineStatic } from "@/components/search/search-pipeline";
import { ProductResults } from "@/components/search/product-results";
import { SellerResults } from "@/components/search/seller-results";
import { FormResults } from "@/components/search/form-results";
import { generateHtmlReport, generateCsvReport } from "@/lib/report-generator";
import { cn } from "@/lib/utils";

// Normalize raw backend product payload → shape expected by ProductResults
export function normalizeProduct(raw: any, idx: number = 0) {
  return {
    id: raw.id ?? `p-${idx}`,
    name: raw.name ?? raw.title ?? "Unknown Product",
    url: raw.url ?? "",
    price: typeof raw.price === "number" ? raw.price : null,
    priceRange: typeof raw.price === "string" && raw.price !== "Contact for price" ? raw.price : null,
    currency: raw.currency ?? "INR",
    inStock: raw.inStock ?? raw.in_stock ?? true,
    matchScore: raw.matchScore ?? raw.match_score ?? 0,
    matchReasoning: raw.matchReasoning ?? raw.matchReason ?? raw.match_reasoning ?? "",
    specs: raw.specs ?? {},
    sellerName: raw.sellerName ?? raw.seller ?? "",
    // null = unrated; never fabricate a reliability number
    sellerReliability: raw.sellerReliability ?? raw.seller_reliability ?? null,
    sellerLocation: raw.sellerLocation ?? raw.seller_location ?? "",
    sellerReviewCount: raw.sellerReviewCount ?? 0,
    sellerVerified: raw.sellerVerified ?? raw.seller_verified ?? false,
    description: raw.description ?? "",
    source: raw.source ?? null,
  };
}

// Normalize raw backend seller payload → shape expected by SellerResults
export function normalizeSeller(raw: any, idx: number = 0) {
  return {
    id: raw.id ?? `s-${idx}`,
    name: raw.name ?? "Unknown Seller",
    website: raw.website ?? raw.url ?? null,
    email: raw.email ?? null,
    phone: raw.phone ?? null,
    city: raw.city ?? "",
    country: raw.country ?? "India",
    businessType: raw.businessType ?? raw.business_type ?? "Supplier",
    // null = unrated (no trust signal found); the card renders that as "Unrated"
    // rather than inventing a score.
    reliabilityScore: raw.reliabilityScore ?? raw.reliability_score ?? null,
    yearsInBusiness: raw.yearsInBusiness ?? raw.years_in_business ?? 0,
    positiveSignals: raw.positiveSignals ?? raw.positive_signals ?? [],
    verified: raw.verified ?? null,
    verificationBasis: raw.verificationBasis ?? raw.verification_basis ?? null,
    verificationConcerns: raw.verificationConcerns ?? raw.verification_concerns ?? [],
    inquiryStatus: raw.inquiryStatus ?? "none",
    source: raw.source ?? null,
  };
}

type Stage =
  | "prompt"
  | "typing-mcq"
  | "mcq"
  | "typing-specs"
  | "specs"
  | "searching"
  | "search-done"
  | "typing-dedup"
  | "dedup"
  | "scraping-products"
  | "typing-sellers"
  | "sellers"
  | "typing-forms"
  | "forms"
  | "complete";

const STAGE_ORDER: Stage[] = [
  "prompt", "typing-mcq", "mcq", "typing-specs", "specs",
  "searching", "search-done", "typing-dedup", "dedup",
  "scraping-products", "typing-sellers", "sellers",
  "typing-forms", "forms", "complete",
];

function TypingDots() {
  return (
    <div className="flex items-start gap-3">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0">
        <Sparkles className="w-3.5 h-3.5 text-white" />
      </div>
      <div className="flex items-center gap-1.5 pt-2">
        <div className="w-2 h-2 rounded-full bg-muted-foreground/30 animate-bounce" style={{ animationDelay: "0ms" }} />
        <div className="w-2 h-2 rounded-full bg-muted-foreground/30 animate-bounce" style={{ animationDelay: "150ms" }} />
        <div className="w-2 h-2 rounded-full bg-muted-foreground/30 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const [promptStr, setPromptStr] = useState("Looking for parts...");
  const [stage, setStage] = useState<Stage>("prompt");
  const [activeTab, setActiveTab] = useState("products");
  // When true the SSE stream is active; false while awaiting clarification
  const [sseActive, setSseActive] = useState(false);

  // Real Data States
  const [mcqQuestions, setMcqQuestions] = useState<any[]>([]);
  const [specs, setSpecs] = useState<any>(null);
  const [dedupStats, setDedupStats] = useState({ products: 0, sellers: 0, forms: 0 });
  const [products, setProducts] = useState<any[]>([]);
  const [sellers, setSellers] = useState<any[]>([]);
  const [forms, setForms] = useState<any[]>([]);
  const [searchQueries, setSearchQueries] = useState<any[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [selectedSellerIds, setSelectedSellerIds] = useState<Set<string>>(new Set());
  // Deep Research runs on its own timeline (minutes) alongside the rest of the
  // pipeline, so it is tracked outside the Stage/STAGE_ORDER state machine.
  const [deepResearch, setDeepResearch] = useState<DeepResearchState>({ status: "idle" });

  const scrollRef = useRef<HTMLDivElement>(null);
  // Mirror the backend's stream-close logic so a normal end isn't mistaken for a
  // dropped connection: the server keeps the SSE open past "complete" while Deep
  // Research is still running, then closes on the DR terminal event.
  const drPendingRef = useRef(false);
  const streamDoneRef = useRef(false);
  const mainDoneRef = useRef(false);

  const si = (s: Stage) => STAGE_ORDER.indexOf(s);
  const atOrPast = (s: Stage) => si(stage) >= si(s);
  const showRightPanel = atOrPast("scraping-products");

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, []);

  // Bootstrap: read sessionStorage data written by the home page, or fetch persisted state
  useEffect(() => {
    // Reset all state when the session ID changes so data from the previous session doesn't bleed over
    setPromptStr("Looking for parts...");
    setStage("prompt");
    setActiveTab("products");
    setSseActive(false);
    setMcqQuestions([]);
    setSpecs(null);
    setDedupStats({ products: 0, sellers: 0, forms: 0 });
    setProducts([]);
    setSellers([]);
    setForms([]);
    setSearchQueries([]);
    setSelectedProductIds(new Set());
    setSelectedSellerIds(new Set());
    setDeepResearch({ status: "idle" });

    let isCancelled = false;

    (async () => {
      try {
        const res = await fetch(`http://localhost:8080/api/v1/search/${id}/results`);
        if (isCancelled) return;

        if (res.ok) {
          const data = await res.json();
          if (data.prompt) setPromptStr(data.prompt ?? "Looking for parts...");

          const hasResults = (data.products?.length > 0) || (data.sellers?.length > 0);
          const isDone = data.status === "complete" || data.status === "error" || hasResults;

          if (data.products?.length) {
            setProducts((data.products as any[]).map(normalizeProduct));
          }
          if (data.sellers?.length) {
            setSellers((data.sellers as any[]).map(normalizeSeller));
          }
          if (data.forms?.length) {
            setForms(data.forms);
          }

          if (data.status === "pending_clarification" && data.clarification_questions?.length) {
            setMcqQuestions(data.clarification_questions);
            setStage("mcq");
            return;
          }

          if (isDone) {
            setStage("complete");
            return;
          }
        }

        // If not completed or if fetch failed, check sessionStorage for init state or open SSE stream
        const raw = sessionStorage.getItem(`session_init_${id}`);
        if (raw) {
          try {
            const init = JSON.parse(raw);
            if (init.prompt) setPromptStr(init.prompt);
            if (init.status === "pending_clarification" && init.clarification_questions?.length) {
              setMcqQuestions(init.clarification_questions);
              setStage("mcq");
              return;
            }
          } catch {
            // fallback
          }
        }
        setSseActive(true);
      } catch {
        if (!isCancelled) setSseActive(true);
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [id]);

  // Fetch persisted results from DB (fallback after SSE closes or on page refresh)
  const fetchPersistedResults = useCallback(async () => {
    try {
      const res = await fetch(`http://localhost:8080/api/v1/search/${id}/results`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.products?.length) setProducts((data.products as any[]).map(normalizeProduct));
      if (data.sellers?.length) setSellers((data.sellers as any[]).map(normalizeSeller));
      if (data.forms?.length) setForms(data.forms);
      if (data.status === "complete" || data.products?.length > 0) setStage("complete");
    } catch {
      // silently ignore — SSE is the primary channel
    }
  }, [id]);

  // Subscribe to SSE — only when sseActive is true
  useEffect(() => {
    if (!sseActive) return;

    streamDoneRef.current = false;
    mainDoneRef.current = false;
    const eventSource = new EventSource(`http://localhost:8080/api/v1/search/${id}/stream`);

    // Close from our side on the terminal event so the browser doesn't fire a
    // spurious onerror / auto-reconnect when the server ends the stream.
    const closeCleanly = () => {
      streamDoneRef.current = true;
      eventSource.close();
    };

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const isDeepResearchStage = typeof payload.stage === "string" && payload.stage.startsWith("deep-research");
        // Deep Research stages are tracked separately — letting them through here
        // would set `stage` to a value STAGE_ORDER doesn't know about and break
        // every atOrPast() check downstream.
        if (payload.stage && !isDeepResearchStage) {
          setStage(payload.stage as Stage);
        }
        if (payload.stage === "specs" && payload.data) setSpecs(payload.data);
        if (payload.stage === "mcq" && payload.data) setMcqQuestions(payload.data);
        if (payload.stage === "dedup" && payload.data) setDedupStats(payload.data);
        if (payload.stage === "search-queries" && payload.data) setSearchQueries(payload.data.queries || []);
        if (payload.stage === "scraping-products" && payload.data) setProducts((payload.data as any[]).map(normalizeProduct));
        if (payload.stage === "sellers" && payload.data) setSellers((payload.data as any[]).map(normalizeSeller));
        if (payload.stage === "forms" && payload.data) setForms(payload.data);

        if (payload.stage === "deep-research-started") {
          drPendingRef.current = true;
          setDeepResearch({ status: "running" });
        }
        if (payload.stage === "deep-research-complete" && payload.data) {
          setDeepResearch({
            status: "completed",
            reportText: payload.data.report_text,
            citations: payload.data.citations,
          });

          // Deep Research findings are persisted to the same tables as scraped
          // results, so if it resolved before the sellers stage the DB-backed
          // payload already carried them. Merge on identity, not blindly.
          const drProducts = ((payload.data.products ?? []) as Record<string, unknown>[]).map((p, i) =>
            normalizeProduct({ ...p, id: p.id ?? `dr-p-${i}` }, i)
          );
          if (drProducts.length) {
            setProducts((prev) => {
              const seen = new Set(prev.map((p) => `${p.name}|${p.url}`));
              return [...prev, ...drProducts.filter((p) => !seen.has(`${p.name}|${p.url}`))];
            });
          }

          const drSellers = ((payload.data.sellers ?? []) as Record<string, unknown>[]).map((s, i) =>
            normalizeSeller({ ...s, id: s.id ?? `dr-s-${i}` }, i)
          );
          if (drSellers.length) {
            setSellers((prev) => {
              const seen = new Set(prev.map((s) => s.name.toLowerCase()));
              return [...prev, ...drSellers.filter((s) => !seen.has(s.name.toLowerCase()))];
            });
          }
        }
        if (payload.stage === "deep-research-failed" && payload.data) {
          setDeepResearch({ status: "failed", error: payload.data.error });
        }
        if (payload.stage === "deep-research-timeout") {
          drPendingRef.current = false;
          setDeepResearch({ status: "timeout" });
        }

        // Terminal handling mirrors the backend: close only once the main
        // pipeline is done AND Deep Research has either finished or was never
        // pending — a DR terminal event alone must not drop the stream while
        // scraping/classification is still running.
        const drTerminal =
          payload.stage === "deep-research-complete" ||
          payload.stage === "deep-research-failed" ||
          payload.stage === "deep-research-timeout";
        if (drTerminal) {
          drPendingRef.current = false;
        }
        if (payload.stage === "complete" || payload.stage === "error") {
          mainDoneRef.current = true;
        }
        if (mainDoneRef.current && (drTerminal || !drPendingRef.current)) {
          closeCleanly();
        }
      } catch (err) {
        console.error("SSE parse error", err);
      }
    };

    eventSource.onerror = () => {
      // A clean, client-initiated close is not an error — ignore it. A genuine
      // mid-stream drop falls back to the persisted results in the DB.
      if (streamDoneRef.current) return;
      eventSource.close();
      fetchPersistedResults();
    };

    return () => eventSource.close();
  }, [id, sseActive, fetchPersistedResults]);

  // Scroll left chat on stage change
  useEffect(() => {
    const t = setTimeout(scrollToBottom, 150);
    return () => clearTimeout(t);
  }, [stage, scrollToBottom]);

  useEffect(() => {
    if (stage === "searching") {
      const interval = setInterval(scrollToBottom, 400);
      return () => clearInterval(interval);
    }
  }, [stage, scrollToBottom]);

  // Auto-switch results tab as each section becomes available
  useEffect(() => {
    if (stage === "sellers") setActiveTab("sellers");
    else if (stage === "forms") setActiveTab("forms");
  }, [stage]);

  const onMCQComplete = useCallback(async (answers: MCQAnswer[]) => {
    try {
      await fetch(`http://localhost:8080/api/v1/search/${id}/clarify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
    } catch (err) {
      console.error("Failed to submit clarification", err);
    }
    // Transition to running state and open the SSE stream
    setStage("typing-specs");
    setSseActive(true);
  }, [id]);

  const handleToggleProduct = useCallback((pid: string) => {
    setSelectedProductIds(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  }, []);

  const handleToggleSeller = useCallback((sid: string) => {
    setSelectedSellerIds(prev => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });
  }, []);

  const handleDownloadReport = (format: "html" | "csv" = "html") => {
    const selectedProductsData = products.filter(p => selectedProductIds.has(p.id));
    const selectedSellersData = sellers.filter(s => selectedSellerIds.has(s.id));
    
    if (format === "csv") {
      const csvStr = generateCsvReport({
        sessions: [
          {
            id,
            prompt: promptStr,
            specs: specs || {},
            date: new Date().toLocaleDateString(),
            products: selectedProductsData.length > 0 ? selectedProductsData : products,
            sellers: selectedSellersData.length > 0 ? selectedSellersData : sellers,
          }
        ]
      });
      const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `biesse-procurement-report-${id.split('-')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      const html = generateHtmlReport({
        prompt: promptStr,
        specs: specs || {},
        selectedProducts: selectedProductsData,
        selectedSellers: selectedSellersData,
      });
      
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `biesse-supplier-scout-report-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="h-full flex flex-col relative">

      {/* Main content area — left chat + right results panel */}
      <div className="flex-1 flex overflow-hidden">

        {/* LEFT: Process / chat column */}
        <div
          className={cn(
            "flex flex-col overflow-hidden transition-[width] duration-500 ease-in-out",
            showRightPanel ? "flex-1 border-r" : "w-full"
          )}
        >
          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            <div
              className={cn(
                "py-6 space-y-6",
                showRightPanel ? "px-5" : "max-w-2xl mx-auto px-6"
              )}
            >
              {/* 1. User prompt */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="flex justify-end"
              >
                <div className="max-w-[80%] bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed">
                  {promptStr}
                </div>
              </motion.div>

              {/* 2. Typing → MCQ */}
              <AnimatePresence>
                {stage === "typing-mcq" && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <TypingDots />
                  </motion.div>
                )}
              </AnimatePresence>

              {atOrPast("mcq") && mcqQuestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">
                          I need a few more details to find the best match. Please answer these questions:
                        </p>
                        {stage === "mcq" && (
                          <button
                            onClick={() => onMCQComplete([])}
                            className="text-[11px] text-muted-foreground/50 hover:text-muted-foreground shrink-0 transition-colors"
                          >
                            Skip all
                          </button>
                        )}
                      </div>
                      <MCQSection questions={mcqQuestions} onComplete={onMCQComplete} />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* 3. Typing → Specs */}
              <AnimatePresence>
                {stage === "typing-specs" && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <TypingDots />
                  </motion.div>
                )}
              </AnimatePresence>

              {atOrPast("specs") && specs && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-sm text-muted-foreground">
                      Requirements compiled. Starting internet search...
                    </p>
                    <SpecsSummary specs={specs} />
                  </div>
                </motion.div>
              )}

              {/* 4. Live search pipeline */}
              {(stage === "searching" || stage === "search-done") && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="flex items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground mb-3">
                      {stage === "searching" ? "Searching across the internet..." : "Search complete."}
                    </p>
                    <SearchPipelineAnimated onComplete={() => {}} queries={searchQueries} />
                  </div>
                </motion.div>
              )}

              {/* Collapsed search after search-done */}
              {atOrPast("typing-dedup") && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <CollapsibleSection
                    title="Internet Search"
                    subtitle="Searched across providers with query variants"
                    icon={<Search className="w-4 h-4" />}
                    badge={
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        <CheckCircle2 className="w-2.5 h-2.5 mr-0.5 text-emerald-500" />
                        Complete
                      </Badge>
                    }
                  >
                    <SearchPipelineStatic queries={searchQueries} />
                  </CollapsibleSection>
                </motion.div>
              )}

              {/* 5. Typing → Dedup */}
              <AnimatePresence>
                {stage === "typing-dedup" && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <TypingDots />
                  </motion.div>
                )}
              </AnimatePresence>

              {atOrPast("dedup") && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <CollapsibleSection
                    title="Deduplication & Classification"
                    subtitle="Removed duplicates and classified results by type"
                    icon={<Filter className="w-4 h-4" />}
                    defaultOpen={!atOrPast("scraping-products")}
                    badge={
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        <CheckCircle2 className="w-2.5 h-2.5 mr-0.5 text-emerald-500" />
                        Done
                      </Badge>
                    }
                  >
                    <div className="pt-2 space-y-2">
                      <div className="flex items-center gap-6 text-sm">
                        <div>
                          <span className="font-semibold">{dedupStats.products}</span>
                          <span className="text-muted-foreground ml-1.5">direct products</span>
                        </div>
                        <div>
                          <span className="font-semibold">{dedupStats.sellers}</span>
                          <span className="text-muted-foreground ml-1.5">potential sellers</span>
                        </div>
                        <div>
                          <span className="font-semibold">{dedupStats.forms}</span>
                          <span className="text-muted-foreground ml-1.5">forms detected</span>
                        </div>
                      </div>
                    </div>
                  </CollapsibleSection>
                </motion.div>
              )}

              {/* Status message once right panel appears */}
              {atOrPast("scraping-products") && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-start gap-3"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-white" />
                  </div>
                  <p className="text-sm text-muted-foreground pt-1">
                    {stage === "complete"
                      ? "Search complete. All results are shown on the right."
                      : "Scraping products and identifying sellers — results appearing on the right..."}
                  </p>
                </motion.div>
              )}

              <div className="h-4" />
            </div>
          </div>
        </div>

        {/* RIGHT: Results artifact panel */}
        <AnimatePresence>
          {showRightPanel && (
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="w-[540px] shrink-0 flex flex-col overflow-hidden bg-background"
            >
              <Tabs
                value={activeTab}
                onValueChange={setActiveTab}
                className="flex flex-col h-full"
              >
                {/* Tab header */}
                <div className="border-b bg-card/40 px-4 pt-3 shrink-0">
                  <TabsList className="h-8 bg-muted/60">
                    <TabsTrigger value="products" className="text-xs px-3 gap-1.5">
                      <Package className="w-3.5 h-3.5" />
                      Products
                      <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0 h-4">
                        {stage === "scraping-products"
                          ? <Loader2 className="w-2.5 h-2.5 animate-spin" />
                          : products.length}
                      </Badge>
                    </TabsTrigger>

                    <TabsTrigger
                      value="sellers"
                      disabled={!atOrPast("sellers")}
                      className="text-xs px-3 gap-1.5"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Sellers
                      {stage === "typing-sellers" && (
                        <Loader2 className="w-2.5 h-2.5 ml-0.5 animate-spin text-blue-500" />
                      )}
                      {atOrPast("sellers") && (
                        <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0 h-4">
                          {sellers.length}
                        </Badge>
                      )}
                    </TabsTrigger>

                    {deepResearch.status !== "idle" && (
                      <TabsTrigger value="research" className="text-xs px-3 gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Deep Research
                        {deepResearch.status === "running" && (
                          <Loader2 className="w-2.5 h-2.5 ml-0.5 animate-spin text-blue-500" />
                        )}
                      </TabsTrigger>
                    )}

                    <TabsTrigger
                      value="forms"
                      disabled={!atOrPast("forms")}
                      className="text-xs px-3 gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Forms
                      {stage === "typing-forms" && (
                        <Loader2 className="w-2.5 h-2.5 ml-0.5 animate-spin text-blue-500" />
                      )}
                      {atOrPast("forms") && (
                        <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0 h-4">
                          {forms.length}
                        </Badge>
                      )}
                    </TabsTrigger>
                  </TabsList>
                </div>

                {/* Tab content */}
                <div className="flex-1 overflow-hidden relative">
                  <TabsContent value="products" className="h-full overflow-y-auto p-4">
                    <ProductResults
                      products={products}
                      animated={stage === "scraping-products"}
                      onComplete={() => {}}
                      selectedIds={selectedProductIds}
                      onToggleProduct={handleToggleProduct}
                    />
                  </TabsContent>

                  <TabsContent value="sellers" className="h-full overflow-y-auto p-4">
                    {atOrPast("sellers") && (
                      <SellerResults
                        sellers={sellers}
                        animated={stage === "sellers"}
                        onComplete={() => {}}
                        selectedIds={selectedSellerIds}
                        onToggleSeller={handleToggleSeller}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="forms" className="h-full overflow-y-auto p-4">
                    {atOrPast("forms") && (
                      <FormResults
                        forms={forms}
                        animated={stage === "forms"}
                        onComplete={() => {}}
                      />
                    )}
                  </TabsContent>

                  {deepResearch.status !== "idle" && (
                    <TabsContent value="research" className="h-full overflow-y-auto p-4">
                      <DeepResearchResults research={deepResearch} />
                    </TabsContent>
                  )}
                </div>
              </Tabs>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom input */}
      <div className="border-t bg-card/80 backdrop-blur px-6 py-3 shrink-0">
        <div className="max-w-3xl mx-auto relative">
          <input
            type="text"
            suppressHydrationWarning
            placeholder={
              stage === "complete"
                ? "Ask a follow-up question or refine your search..."
                : "Waiting for search to complete..."
            }
            disabled={stage !== "complete"}
            className="w-full rounded-xl border bg-background px-4 py-2.5 pr-10 text-sm outline-none focus:border-primary/30 focus:shadow-sm transition-all placeholder:text-muted-foreground/50 disabled:opacity-50"
          />
          <button
            disabled={stage !== "complete"}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Floating Action Bar for Selection */}
      <AnimatePresence>
        {(selectedProductIds.size > 0 || selectedSellerIds.size > 0) && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-foreground text-background px-5 py-3 rounded-full shadow-2xl flex items-center gap-6 z-50"
          >
            <div className="flex items-center gap-4 text-sm font-medium">
              {selectedProductIds.size > 0 && (
                <div className="flex items-center gap-1.5"><Package className="w-4 h-4 text-emerald-400" /> {selectedProductIds.size}</div>
              )}
              {selectedSellerIds.size > 0 && (
                <div className="flex items-center gap-1.5"><Users className="w-4 h-4 text-blue-400" /> {selectedSellerIds.size}</div>
              )}
            </div>
            
            <div className="h-4 w-px bg-muted-foreground/30" />
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleDownloadReport("html")}
                className="text-sm font-semibold hover:text-primary transition-colors flex items-center gap-1.5 whitespace-nowrap bg-primary/20 px-3.5 py-1.5 rounded-full"
              >
                <FileText className="w-4 h-4" /> HTML Report
              </button>
              <button
                onClick={() => handleDownloadReport("csv")}
                className="text-sm font-semibold hover:text-emerald-400 transition-colors flex items-center gap-1.5 whitespace-nowrap bg-emerald-500/20 text-emerald-300 px-3.5 py-1.5 rounded-full"
              >
                <FileText className="w-4 h-4" /> CSV Report (.csv)
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
