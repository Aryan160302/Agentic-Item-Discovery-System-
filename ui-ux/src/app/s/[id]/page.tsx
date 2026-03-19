"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Package,
  Users,
  FileText,
  Sparkles,
  ArrowUp,
  Filter,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CollapsibleSection } from "@/components/search/collapsible-section";
import { MCQSection } from "@/components/search/mcq-section";
import { SpecsSummary } from "@/components/search/specs-summary";
import { SearchPipelineAnimated, SearchPipelineStatic } from "@/components/search/search-pipeline";
import { ProductResults } from "@/components/search/product-results";
import { SellerResults } from "@/components/search/seller-results";
import { FormResults } from "@/components/search/form-results";
import {
  mockSessions,
  mockMCQuestions,
  mockSpecs,
  mockProducts,
  mockPotentialSellers,
  mockFormFills,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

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

export default function SessionPage() {
  const session = mockSessions[0];
  const [stage, setStage] = useState<Stage>("prompt");
  const [activeTab, setActiveTab] = useState("products");
  const scrollRef = useRef<HTMLDivElement>(null);

  const si = (s: Stage) => STAGE_ORDER.indexOf(s);
  const atOrPast = (s: Stage) => si(stage) >= si(s);
  const showRightPanel = atOrPast("scraping-products");

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, []);

  // Auto-advancing stages
  useEffect(() => {
    const auto: Partial<Record<Stage, { next: Stage; delay: number }>> = {
      "prompt": { next: "typing-mcq", delay: 1200 },
      "typing-mcq": { next: "mcq", delay: 1500 },
      "typing-specs": { next: "specs", delay: 1800 },
      "specs": { next: "searching", delay: 2500 },
      "search-done": { next: "typing-dedup", delay: 1200 },
      "typing-dedup": { next: "dedup", delay: 1500 },
      "dedup": { next: "scraping-products", delay: 2500 },
      "typing-sellers": { next: "sellers", delay: 1200 },
      "typing-forms": { next: "forms", delay: 1000 },
    };
    const entry = auto[stage];
    if (entry) {
      const t = setTimeout(() => setStage(entry.next), entry.delay);
      return () => clearTimeout(t);
    }
  }, [stage]);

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

  const onMCQComplete = useCallback(() => setStage("typing-specs"), []);
  const onSearchComplete = useCallback(() => setStage("search-done"), []);
  const onProductsComplete = useCallback(() => setStage("typing-sellers"), []);
  const onSellersComplete = useCallback(() => setStage("typing-forms"), []);
  const onFormsComplete = useCallback(() => setStage("complete"), []);

  return (
    <div className="h-full flex flex-col">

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
                  {session.prompt}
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

              {atOrPast("mcq") && (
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
                      <p className="text-sm text-muted-foreground">
                        I need a few more details to find the best match. Please answer these questions:
                      </p>
                      <MCQSection questions={mockMCQuestions} onComplete={onMCQComplete} />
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

              {atOrPast("specs") && (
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
                    <SpecsSummary specs={mockSpecs} />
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
                    <SearchPipelineAnimated onComplete={onSearchComplete} />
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
                    subtitle="Searched across 3 providers with 7 query variants"
                    icon={<Search className="w-4 h-4" />}
                    badge={
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        <CheckCircle2 className="w-2.5 h-2.5 mr-0.5 text-emerald-500" />
                        87 unique results
                      </Badge>
                    }
                  >
                    <SearchPipelineStatic />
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
                          <span className="font-semibold">45</span>
                          <span className="text-muted-foreground ml-1.5">direct products</span>
                        </div>
                        <div>
                          <span className="font-semibold">32</span>
                          <span className="text-muted-foreground ml-1.5">potential sellers</span>
                        </div>
                        <div>
                          <span className="font-semibold">10</span>
                          <span className="text-muted-foreground ml-1.5">forms detected</span>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        142 total &rarr; 87 unique after dedup. Top 6 product links queued for deep scraping.
                      </p>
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
                          : mockProducts.length}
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
                          {mockPotentialSellers.length}
                        </Badge>
                      )}
                    </TabsTrigger>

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
                          {mockFormFills.length}
                        </Badge>
                      )}
                    </TabsTrigger>
                  </TabsList>
                </div>

                {/* Tab content — all three panels are always mounted so animations/callbacks run even when tab is not active */}
                <div className="flex-1 overflow-hidden relative">
                  <TabsContent value="products" className="h-full overflow-y-auto p-4">
                    <ProductResults
                      products={mockProducts}
                      animated={stage === "scraping-products"}
                      onComplete={onProductsComplete}
                    />
                  </TabsContent>

                  <TabsContent value="sellers" className="h-full overflow-y-auto p-4">
                    {atOrPast("sellers") && (
                      <SellerResults
                        sellers={mockPotentialSellers}
                        animated={stage === "sellers"}
                        onComplete={onSellersComplete}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="forms" className="h-full overflow-y-auto p-4">
                    {atOrPast("forms") && (
                      <FormResults
                        forms={mockFormFills}
                        animated={stage === "forms"}
                        onComplete={onFormsComplete}
                      />
                    )}
                  </TabsContent>
                </div>
              </Tabs>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom input — full width across both panels */}
      <div className="border-t bg-card/80 backdrop-blur px-6 py-3 shrink-0">
        <div className="max-w-3xl mx-auto relative">
          <input
            type="text"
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
    </div>
  );
}
