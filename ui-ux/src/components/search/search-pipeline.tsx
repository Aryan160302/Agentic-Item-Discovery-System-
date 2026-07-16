"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const PROVIDERS = [
  { key: "gemini", name: "Gemini", color: "bg-blue-500", queries: 5 },
  { key: "perplexity", name: "Perplexity", color: "bg-violet-500", queries: 1 },
  { key: "brave", name: "Brave", color: "bg-orange-400", queries: 1 },
] as const;

interface SearchPipelineAnimatedProps {
  onComplete: () => void;
}

export function SearchPipelineAnimated({ onComplete }: SearchPipelineAnimatedProps) {
  const [providerIndex, setProviderIndex] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (providerIndex >= PROVIDERS.length) {
      setDone(true);
      onComplete();
      return;
    }
    const t = setTimeout(() => setProviderIndex((i) => i + 1), 900);
    return () => clearTimeout(t);
  }, [providerIndex, onComplete]);

  return (
    <div className="space-y-3 pt-1">
      {PROVIDERS.map((p, i) => {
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
              {p.queries} {p.queries === 1 ? "query" : "queries"}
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

export function SearchPipelineStatic() {
  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <div className="flex items-center gap-4">
        {PROVIDERS.map((p) => (
          <span key={p.key}>
            {p.name} — {p.queries} {p.queries === 1 ? "query" : "queries"}
          </span>
        ))}
      </div>
    </div>
  );
}
