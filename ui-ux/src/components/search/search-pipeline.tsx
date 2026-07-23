"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchPipelineProps {
  onComplete?: () => void;
  queries?: any[];
}

export function SearchPipelineAnimated({ onComplete, queries = [] }: SearchPipelineProps) {
  const [providerIndex, setProviderIndex] = useState(0);
  const [done, setDone] = useState(false);

  // When queries are passed, we have exactly what backend generated
  const numQueries = Math.max(queries.length, 1);

  const providers = [
    { key: "google", name: "Google (Serper)", color: "bg-blue-500", qCount: numQueries },
    { key: "tavily", name: "Tavily", color: "bg-orange-400", qCount: numQueries },
    { key: "perplexity", name: "Perplexity Sonar", color: "bg-violet-500", qCount: 1 },
  ];

  useEffect(() => {
    if (providerIndex >= providers.length) {
      setDone(true);
      if (onComplete) onComplete();
      return;
    }
    const t = setTimeout(() => setProviderIndex((i) => i + 1), 900);
    return () => clearTimeout(t);
  }, [providerIndex, onComplete, providers.length]);

  return (
    <div className="space-y-3 pt-1">
      {providers.map((p, i) => {
        const isActive = i === providerIndex;
        const isPast = i < providerIndex;
        if (i > providerIndex) return null;
        return (
          <motion.div
            key={p.key}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2"
          >
            <div className={cn("w-1.5 h-1.5 rounded-full", p.color)} />
            <span className="text-xs font-medium text-muted-foreground">{p.name}</span>
            <span className="text-xs text-muted-foreground/50">
              {p.qCount} {p.qCount === 1 ? "query" : "queries"}
            </span>
            {isPast ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-500 ml-auto" />
            ) : (
              <Loader2 className="w-3 h-3 text-blue-400 animate-spin ml-auto" />
            )}
          </motion.div>
        );
      })}

      <AnimatePresence>
        {done && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 pt-2 border-t text-xs text-muted-foreground"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>Search complete — classifying and deduplicating results</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SearchPipelineStatic({ queries = [] }: SearchPipelineProps) {
  const [expanded, setExpanded] = useState(false);
  const numQueries = Math.max(queries.length, 1);

  const providers = [
    { key: "google", name: "Google (Serper)", color: "bg-blue-500", qCount: numQueries },
    { key: "tavily", name: "Tavily", color: "bg-orange-400", qCount: numQueries },
    { key: "perplexity", name: "Perplexity Sonar", color: "bg-violet-500", qCount: 1 },
  ];

  return (
    <div className="space-y-3 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-4">
        {providers.map((p) => (
          <div key={p.key} className="flex items-center gap-1.5">
            <div className={cn("w-1.5 h-1.5 rounded-full", p.color)} />
            <span>
              {p.name} — {p.qCount} {p.qCount === 1 ? "query" : "queries"}
            </span>
          </div>
        ))}
      </div>
      
      {queries.length > 0 && (
        <div className="pt-2 border-t border-border/50">
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{expanded ? "Hide exact queries" : "Show exact queries"}</span>
          </button>
          
          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="pt-3 pb-1 space-y-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-medium mb-2">Google & Tavily Queries</p>
                  {queries.map((q, idx) => (
                    <div key={idx} className="flex items-start gap-2 bg-muted/40 p-2 rounded-md">
                      <div className="text-[10px] text-muted-foreground/50 pt-0.5">{idx + 1}.</div>
                      <div className="flex-1">
                        <div className="text-foreground/80 font-medium">{q.text}</div>
                        {q.rationale && <div className="text-[10px] text-muted-foreground/60 mt-0.5 leading-snug">{q.rationale}</div>}
                      </div>
                    </div>
                  ))}
                  
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground/60 font-medium mt-4 mb-2">Perplexity Sonar Query</p>
                  <div className="flex items-start gap-2 bg-muted/40 p-2 rounded-md">
                    <div className="text-[10px] text-muted-foreground/50 pt-0.5">1.</div>
                    <div className="flex-1 text-[11px]">
                      Deep research agent autonomously orchestrates its own search queries using the extracted requirements.
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
