"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Globe, ExternalLink, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SearchQuery } from "@/lib/mock-data";
import {
  mockGeminiQueries,
  mockPerplexityResults,
  mockBraveResults,
} from "@/lib/mock-data";

const allSteps: { provider: "gemini" | "perplexity" | "brave"; query: SearchQuery }[] = [
  ...mockGeminiQueries.map((q) => ({ provider: "gemini" as const, query: q })),
  { provider: "perplexity", query: mockPerplexityResults },
  { provider: "brave", query: mockBraveResults },
];

const providerConfig = {
  gemini: { name: "Gemini", color: "bg-blue-500" },
  perplexity: { name: "Perplexity", color: "bg-violet-500" },
  brave: { name: "Brave", color: "bg-orange-400" },
};

interface SearchPipelineAnimatedProps {
  onComplete: () => void;
}

export function SearchPipelineAnimated({ onComplete }: SearchPipelineAnimatedProps) {
  const [currentStep, setCurrentStep] = useState(-1);
  const [visibleSites, setVisibleSites] = useState(0);
  const [stepDone, setStepDone] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  const totalSteps = allSteps.length;

  useEffect(() => {
    const t = setTimeout(() => setCurrentStep(0), 600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (currentStep < 0 || currentStep >= totalSteps) return;
    const query = allSteps[currentStep].query;
    setVisibleSites(0);
    setStepDone(false);
    let siteIndex = 0;
    const interval = setInterval(() => {
      siteIndex++;
      setVisibleSites(siteIndex);
      if (siteIndex >= query.results.length) {
        clearInterval(interval);
        setTimeout(() => setStepDone(true), 300);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [currentStep, totalSteps]);

  useEffect(() => {
    if (!stepDone || currentStep < 0) return;
    if (currentStep < totalSteps - 1) {
      const t = setTimeout(() => setCurrentStep((s) => s + 1), 400);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => {
        setShowSummary(true);
        setTimeout(() => onComplete(), 1200);
      }, 400);
      return () => clearTimeout(t);
    }
  }, [stepDone, currentStep, totalSteps, onComplete]);

  const visibleSteps = allSteps.slice(0, currentStep + 1);
  const providers = ["gemini", "perplexity", "brave"] as const;

  const getProviderQueries = (provider: "gemini" | "perplexity" | "brave") =>
    visibleSteps
      .map((s, i) => ({ ...s, globalIndex: i }))
      .filter((s) => s.provider === provider);

  const geminiTotal = mockGeminiQueries.reduce((s, q) => s + q.results.length, 0);
  const perplexityTotal = mockPerplexityResults.results.length;
  const braveTotal = mockBraveResults.results.length;

  return (
    <div className="space-y-4 pt-1">
      {providers.map((provider) => {
        const queries = getProviderQueries(provider);
        if (queries.length === 0) return null;
        const config = providerConfig[provider];
        const allDone = queries.every(
          (q) => q.globalIndex < currentStep || (q.globalIndex === currentStep && stepDone)
        );

        return (
          <motion.div
            key={provider}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2">
              <div className={cn("w-1.5 h-1.5 rounded-full", config.color)} />
              <span className="text-xs font-medium text-muted-foreground">{config.name}</span>
              {allDone ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-500 ml-auto" />
              ) : (
                <Loader2 className="w-3 h-3 text-blue-400 animate-spin ml-auto" />
              )}
            </div>

            <div className="space-y-1.5 pl-4">
              {queries.map(({ query, globalIndex }) => {
                const isCurrent = globalIndex === currentStep;
                const isPast = globalIndex < currentStep;
                const sitesToShow = isCurrent ? visibleSites : query.results.length;
                const queryDone = isPast || (isCurrent && stepDone);

                return (
                  <div key={query.id} className="space-y-1">
                    <div className="flex items-center gap-2">
                      {queryDone ? (
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
                      ) : (
                        <Loader2 className="w-2.5 h-2.5 text-blue-400 animate-spin shrink-0" />
                      )}
                      <span className="text-xs text-muted-foreground truncate">{query.query}</span>
                      <span className="text-[10px] text-muted-foreground/40 ml-auto shrink-0">
                        {sitesToShow}/{query.results.length}
                      </span>
                    </div>

                    {(isCurrent || (isPast && globalIndex >= currentStep - 1)) && (
                      <div className="pl-4 space-y-0.5">
                        {query.results.slice(0, sitesToShow).map((r, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.1 }}
                            className="flex items-center gap-2 text-[11px] text-muted-foreground/50"
                          >
                            <ExternalLink className="w-2 h-2 shrink-0" />
                            <span className="truncate">{r.title}</span>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        );
      })}

      <AnimatePresence>
        {showSummary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 pt-2 border-t text-xs text-muted-foreground"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>
              {geminiTotal + perplexityTotal + braveTotal} results found &rarr;{" "}
              <strong className="text-foreground font-medium">87 unique URLs</strong> after dedup
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SearchPipelineStatic() {
  const geminiTotal = mockGeminiQueries.reduce((s, q) => s + q.results.length, 0);
  const perplexityTotal = mockPerplexityResults.results.length;
  const braveTotal = mockBraveResults.results.length;

  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <div className="flex items-center gap-4">
        <span>Gemini — 5 queries, {geminiTotal} results</span>
        <span>Perplexity — {perplexityTotal} results</span>
        <span>Brave — {braveTotal} results</span>
      </div>
      <p>
        {geminiTotal + perplexityTotal + braveTotal} total &rarr;{" "}
        <strong className="text-foreground font-medium">87 unique</strong> after dedup
      </p>
    </div>
  );
}
