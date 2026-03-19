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
  MessageSquareText,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

const STAGE_ORDER: Stage[] = [
  "prompt", "typing-mcq", "mcq", "typing-specs", "specs",
  "searching", "search-done", "typing-dedup", "dedup",
  "scraping-products", "typing-sellers", "sellers",
  "typing-forms", "forms", "complete",
];

export default function SessionPage() {
  const session = mockSessions[0];
  const [stage, setStage] = useState<Stage>("prompt");
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, []);

  const si = (s: Stage) => STAGE_ORDER.indexOf(s);
  const atOrPast = (s: Stage) => si(stage) >= si(s);

  // Auto-advancing stages (timed, non-interactive)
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

  // Scroll to bottom whenever stage changes
  useEffect(() => {
    const t = setTimeout(scrollToBottom, 150);
    return () => clearTimeout(t);
  }, [stage, scrollToBottom]);

  // Also scroll periodically during animated sections
  useEffect(() => {
    if (stage === "searching" || stage === "scraping-products" || stage === "sellers" || stage === "forms") {
      const interval = setInterval(scrollToBottom, 400);
      return () => clearInterval(interval);
    }
  }, [stage, scrollToBottom]);

  // Callbacks from animated components
  const onMCQComplete = useCallback(() => setStage("typing-specs"), []);
  const onSearchComplete = useCallback(() => setStage("search-done"), []);
  const onProductsComplete = useCallback(() => setStage("typing-sellers"), []);
  const onSellersComplete = useCallback(() => setStage("typing-forms"), []);
  const onFormsComplete = useCallback(() => setStage("complete"), []);

  return (
    <div className="h-full flex flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">

          {/* ───── 1. User prompt ───── */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex justify-end"
          >
            <div className="max-w-lg bg-primary text-primary-foreground rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed">
              {session.prompt}
            </div>
          </motion.div>

          {/* ───── 2. Typing → MCQ ───── */}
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

          {/* ───── 3. Typing → Specs ───── */}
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
                  Here are the structured requirements I've compiled. Starting internet search...
                </p>
                <SpecsSummary specs={mockSpecs} />
              </div>
            </motion.div>
          )}

          {/* ───── 4. Live search pipeline ───── */}
          {(stage === "searching" || stage === "search-done") && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2 mb-3">
                  {stage === "searching" ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  )}
                  <span className="text-sm font-medium">
                    {stage === "searching" ? "Searching the internet..." : "Search complete"}
                  </span>
                </div>
                <SearchPipelineAnimated onComplete={onSearchComplete} />
              </div>
            </motion.div>
          )}

          {/* Collapsed search (after search-done) */}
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

          {/* ───── 5. Typing → Dedup ───── */}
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
                <div className="pt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg bg-blue-50 border border-blue-100 p-3 text-center">
                      <p className="text-2xl font-bold text-blue-600">45</p>
                      <p className="text-[11px] text-blue-600/70 mt-0.5">Direct Products</p>
                    </div>
                    <div className="rounded-lg bg-violet-50 border border-violet-100 p-3 text-center">
                      <p className="text-2xl font-bold text-violet-600">32</p>
                      <p className="text-[11px] text-violet-600/70 mt-0.5">Potential Sellers</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 border border-amber-100 p-3 text-center">
                      <p className="text-2xl font-bold text-amber-600">10</p>
                      <p className="text-[11px] text-amber-600/70 mt-0.5">Forms Detected</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    142 total results &rarr; 87 after dedup &rarr; classified into 3 categories.
                    Top 6 product links selected for deep scraping.
                  </p>
                </div>
              </CollapsibleSection>
            </motion.div>
          )}

          {/* ───── 6. Products (one by one) ───── */}
          {atOrPast("scraping-products") && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Scraping and analyzing the top product links...
                </p>
              </div>

              <CollapsibleSection
                title="Direct Product Results"
                subtitle="Products scraped and analyzed from top matching links"
                icon={<Package className="w-4 h-4" />}
                defaultOpen={true}
                badge={
                  stage === "scraping-products" ? (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      <Loader2 className="w-2.5 h-2.5 mr-0.5 animate-spin text-blue-500" />
                      Scraping...
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {mockProducts.length} products
                    </Badge>
                  )
                }
              >
                <ProductResults
                  products={mockProducts}
                  animated={true}
                  onComplete={onProductsComplete}
                />
              </CollapsibleSection>
            </motion.div>
          )}

          {/* ───── 7. Typing → Sellers ───── */}
          <AnimatePresence>
            {stage === "typing-sellers" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <TypingDots />
              </motion.div>
            )}
          </AnimatePresence>

          {atOrPast("sellers") && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <CollapsibleSection
                title="Potential Sellers"
                subtitle="Sellers who may carry this product but haven't listed it online"
                icon={<Users className="w-4 h-4" />}
                defaultOpen={true}
                badge={
                  <div className="flex gap-1">
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {mockPotentialSellers.length} sellers
                    </Badge>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-emerald-600 border-emerald-200">
                      <MessageSquareText className="w-2.5 h-2.5 mr-0.5" />
                      1 responded
                    </Badge>
                  </div>
                }
              >
                <SellerResults
                  sellers={mockPotentialSellers}
                  animated={true}
                  onComplete={onSellersComplete}
                />
              </CollapsibleSection>
            </motion.div>
          )}

          {/* ───── 8. Typing → Forms ───── */}
          <AnimatePresence>
            {stage === "typing-forms" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <TypingDots />
              </motion.div>
            )}
          </AnimatePresence>

          {atOrPast("forms") && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <CollapsibleSection
                title="Form Submissions"
                subtitle="RFQ and inquiry forms detected on platforms"
                icon={<FileText className="w-4 h-4" />}
                defaultOpen={true}
                badge={
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {mockFormFills.length} forms
                  </Badge>
                }
              >
                <FormResults
                  forms={mockFormFills}
                  animated={true}
                  onComplete={onFormsComplete}
                />
              </CollapsibleSection>
            </motion.div>
          )}

          {/* ───── 9. Completion ───── */}
          {stage === "complete" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex items-start gap-3"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-green-500 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
              </div>
              <p className="text-sm text-muted-foreground pt-1">
                Search complete. Found <strong className="text-foreground">6 direct products</strong>, identified <strong className="text-foreground">5 potential sellers</strong>, and detected <strong className="text-foreground">3 RFQ forms</strong>. You can expand any section above for details, send inquiries to sellers, or ask a follow-up below.
              </p>
            </motion.div>
          )}

          <div className="h-4" />
        </div>
      </div>

      {/* Bottom input */}
      <div className="border-t bg-card/80 backdrop-blur px-6 py-3">
        <div className="max-w-3xl mx-auto relative">
          <input
            type="text"
            placeholder={stage === "complete" ? "Ask a follow-up question or refine your search..." : "Waiting for search to complete..."}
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
