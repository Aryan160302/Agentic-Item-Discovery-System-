"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, ExternalLink, CheckCircle2, Search, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { SearchQuery } from "@/lib/mock-data";
import {
  mockGeminiQueries,
  mockPerplexityResults,
  mockBraveResults,
} from "@/lib/mock-data";

// All queries in order for the animation sequence
const allSteps: { provider: "gemini" | "perplexity" | "brave"; query: SearchQuery }[] = [
  ...mockGeminiQueries.map((q) => ({ provider: "gemini" as const, query: q })),
  { provider: "perplexity", query: mockPerplexityResults },
  { provider: "brave", query: mockBraveResults },
];

const providerConfig = {
  gemini: { name: "Gemini Grounding Search", color: "bg-blue-500" },
  perplexity: { name: "Perplexity Search", color: "bg-violet-500" },
  brave: { name: "Brave Search", color: "bg-orange-500" },
};

interface SearchPipelineAnimatedProps {
  onComplete: () => void;
}

export function SearchPipelineAnimated({ onComplete }: SearchPipelineAnimatedProps) {
  // Which query step we're on (0..6), -1 = not started
  const [currentStep, setCurrentStep] = useState(-1);
  // How many sites are visible in the current query
  const [visibleSites, setVisibleSites] = useState(0);
  // Whether the current query is "done" (all sites shown)
  const [stepDone, setStepDone] = useState(false);
  // Show summary at the end
  const [showSummary, setShowSummary] = useState(false);
  const [done, setDone] = useState(false);

  const totalSteps = allSteps.length;

  // Start the first step after mount
  useEffect(() => {
    const t = setTimeout(() => setCurrentStep(0), 600);
    return () => clearTimeout(t);
  }, []);

  // Animate sites appearing for the current step
  useEffect(() => {
    if (currentStep < 0 || currentStep >= totalSteps) return;

    const query = allSteps[currentStep].query;
    const totalSites = query.results.length;
    setVisibleSites(0);
    setStepDone(false);

    let siteIndex = 0;
    const interval = setInterval(() => {
      siteIndex++;
      setVisibleSites(siteIndex);
      if (siteIndex >= totalSites) {
        clearInterval(interval);
        // Mark step as done after a brief pause
        setTimeout(() => setStepDone(true), 300);
      }
    }, 120); // Each site appears every 120ms

    return () => clearInterval(interval);
  }, [currentStep, totalSteps]);

  // When a step is done, advance to next after a delay
  useEffect(() => {
    if (!stepDone || currentStep < 0) return;

    if (currentStep < totalSteps - 1) {
      const t = setTimeout(() => {
        setCurrentStep((s) => s + 1);
      }, 600);
      return () => clearTimeout(t);
    } else {
      // All queries done, show summary
      const t = setTimeout(() => {
        setShowSummary(true);
        setTimeout(() => {
          setDone(true);
          onComplete();
        }, 1500);
      }, 500);
      return () => clearTimeout(t);
    }
  }, [stepDone, currentStep, totalSteps, onComplete]);

  // Group visible steps by provider
  const visibleSteps = allSteps.slice(0, currentStep + 1);
  const providers = ["gemini", "perplexity", "brave"] as const;

  const getProviderQueries = (provider: "gemini" | "perplexity" | "brave") => {
    return visibleSteps
      .map((s, i) => ({ ...s, globalIndex: i }))
      .filter((s) => s.provider === provider);
  };

  const geminiTotal = mockGeminiQueries.reduce((s, q) => s + q.results.length, 0);
  const perplexityTotal = mockPerplexityResults.results.length;
  const braveTotal = mockBraveResults.results.length;

  return (
    <div className="space-y-4 pt-1">
      {providers.map((provider) => {
        const queries = getProviderQueries(provider);
        if (queries.length === 0) return null;
        const config = providerConfig[provider];
        const allQueriesDone = queries.every((q) => q.globalIndex < currentStep || (q.globalIndex === currentStep && stepDone));

        return (
          <motion.div
            key={provider}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-2"
          >
            {/* Provider header */}
            <div className="flex items-center gap-2">
              <div className={cn("w-5 h-5 rounded flex items-center justify-center", config.color)}>
                <Globe className="w-3 h-3 text-white" />
              </div>
              <span className="text-sm font-medium flex-1">{config.name}</span>
              {allQueriesDone ? (
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-xs text-muted-foreground">
                    {queries.length} {queries.length === 1 ? "query" : "queries"} complete
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                  <span className="text-xs text-muted-foreground">Searching...</span>
                </div>
              )}
            </div>

            {/* Query boxes */}
            <div className="space-y-2 pl-7">
              {queries.map(({ query, globalIndex }) => {
                const isCurrent = globalIndex === currentStep;
                const isPast = globalIndex < currentStep;
                const sitesToShow = isCurrent ? visibleSites : query.results.length;
                const queryDone = isPast || (isCurrent && stepDone);

                return (
                  <motion.div
                    key={query.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-lg border bg-card overflow-hidden"
                  >
                    {/* Query header */}
                    <div className="flex items-center gap-2 px-3 py-2">
                      {queryDone ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      ) : (
                        <Loader2 className="w-3 h-3 text-blue-500 animate-spin shrink-0" />
                      )}
                      <span className="text-xs truncate flex-1 text-muted-foreground">
                        {query.query}
                      </span>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">
                        {sitesToShow}/{query.results.length}
                      </Badge>
                    </div>

                    {/* Sites - show for current and recently completed */}
                    {(isCurrent || (isPast && globalIndex >= currentStep - 1)) && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-3 pb-2 space-y-0.5 border-t pt-1.5">
                          {query.results.slice(0, sitesToShow).map((r, i) => (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, x: -5 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.15 }}
                              className="flex items-center gap-2 py-0.5 text-[11px]"
                            >
                              <ExternalLink className="w-2.5 h-2.5 shrink-0 text-muted-foreground/50" />
                              <span className="truncate text-foreground/70">{r.title}</span>
                              <span className="text-muted-foreground/40 shrink-0 text-[10px]">
                                {r.url}
                              </span>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        );
      })}

      {/* Summary */}
      <AnimatePresence>
        {showSummary && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-3 pt-2 border-t text-xs text-muted-foreground"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Total: {geminiTotal + perplexityTotal + braveTotal} results</span>
            <span className="text-muted-foreground/30">|</span>
            <span>After dedup: <strong className="text-foreground">87 unique URLs</strong></span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Static version for the collapsed view (already completed search)
export function SearchPipelineStatic() {
  const geminiTotal = mockGeminiQueries.reduce((s, q) => s + q.results.length, 0);
  const perplexityTotal = mockPerplexityResults.results.length;
  const braveTotal = mockBraveResults.results.length;

  return (
    <div className="pt-2 space-y-2">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>Gemini: 5 queries, {geminiTotal} results</span>
        <span className="text-muted-foreground/30">|</span>
        <span>Perplexity: {perplexityTotal} results</span>
        <span className="text-muted-foreground/30">|</span>
        <span>Brave: {braveTotal} results</span>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>Total: {geminiTotal + perplexityTotal + braveTotal} results &rarr; <strong className="text-foreground">87 unique URLs</strong></span>
      </div>
    </div>
  );
}
