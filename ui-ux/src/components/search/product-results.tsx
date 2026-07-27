"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  Check,
  X,
  IndianRupee,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SourceBadge } from "@/components/search/source-badge";
import { cn } from "@/lib/utils";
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
  sellerReliability: number | null;
  sellerLocation: string | null;
  sellerReviewCount: number;
  sellerVerified: boolean;
  description: string;
  /** Which agent surfaced this result — see source-badge.tsx */
  source?: string | null;
}

function MatchDot({ score }: { score: number }) {
  const color =
    score >= 90 ? "bg-emerald-500" : score >= 75 ? "bg-blue-500" : score >= 60 ? "bg-amber-400" : "bg-red-400";
  return <span className={cn("inline-block w-1.5 h-1.5 rounded-full mr-1", color)} />;
}

export function ensureAbsoluteUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed === "#") return "";
  if (/^(f|ht)tps?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function ProductCard({ product, index, selected, onToggle }: { product: Product; index: number; selected?: boolean; onToggle?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const finalUrl = ensureAbsoluteUrl(product.url);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.25 }}
      className={cn("py-3 border-b last:border-b-0 transition-colors", selected && "bg-muted/30 px-3 -mx-3 rounded-md border-transparent")}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0 flex items-start gap-4">
          {onToggle && (
            <div className="pt-0.5 shrink-0">
              <input
                type="checkbox"
                checked={selected}
                onChange={onToggle}
                className="w-4 h-4 rounded border-input cursor-pointer mt-0.5 accent-primary"
              />
            </div>
          )}
          <div className="flex-1 min-w-0">
            {/* Name + badges */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground">
              <MatchDot score={product.matchScore} />
              {product.matchScore}% match
            </span>
            {product.inStock ? (
              <span className="text-[11px] text-emerald-600 flex items-center gap-0.5">
                <Check className="w-2.5 h-2.5" /> In stock
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground/50 flex items-center gap-0.5">
                <X className="w-2.5 h-2.5" /> Out of stock
              </span>
            )}
            <SourceBadge source={product.source} className="ml-auto" />
          </div>

          {finalUrl ? (
            <a
              href={finalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-semibold leading-snug text-foreground hover:text-primary hover:underline inline-flex items-center gap-1.5 group"
            >
              <span>{product.name}</span>
              <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
            </a>
          ) : (
            <p className="text-sm font-semibold leading-snug">{product.name}</p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{product.description}</p>

          {/* Seller */}
          <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
            <span title={product.sellerVerified ? "Verified seller" : "Unverified seller"} className="flex shrink-0">
              {product.sellerVerified ? (
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
              ) : (
                <ShieldAlert className="w-3 h-3 text-amber-400" />
              )}
            </span>
            {product.sellerName && (
              <span className="font-medium text-foreground/70">{product.sellerName}</span>
            )}
            {product.sellerLocation && <span>{product.sellerLocation}</span>}
            {product.sellerReliability != null && (
              <span>{product.sellerReliability}% reliable</span>
            )}
          </div>
        </div>
        </div>

        {/* Price */}
        <div className="text-right shrink-0">
          {product.price ? (
            <div className="flex items-center gap-0.5 text-base font-bold">
              <IndianRupee className="w-3.5 h-3.5" />
              {product.price.toLocaleString("en-IN")}
            </div>
          ) : product.priceRange ? (
            <p className="text-sm font-semibold text-muted-foreground">{product.priceRange}</p>
          ) : (
            <p className="text-xs text-muted-foreground">On request</p>
          )}
        </div>
      </div>

      {/* Expand toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 mt-2 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors"
      >
        <ChevronDown className={cn("w-3 h-3 transition-transform", expanded && "rotate-180")} />
        {expanded ? "Hide specs" : "View specs & analysis"}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-3 space-y-3">
              <div className="grid grid-cols-2 gap-x-6 gap-y-2">
                {Object.entries(product.specs).map(([key, val]) => (
                  <div key={key}>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{key}</p>
                    <p className="text-xs font-medium mt-0.5">{val}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{product.matchReasoning}</p>
              {finalUrl && (
                <a
                  href={finalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  View on seller website
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface ProductResultsProps {
  products: Product[];
  animated?: boolean;
  onComplete?: () => void;
  selectedIds?: Set<string>;
  onToggleProduct?: (id: string) => void;
}

export function ProductResults({ products, animated, onComplete, selectedIds, onToggleProduct }: ProductResultsProps) {
  const sorted = [...products].sort((a, b) => b.matchScore - a.matchScore);
  const [visibleCount, setVisibleCount] = useState(animated ? 0 : sorted.length);

  useEffect(() => {
    if (!animated) return;
    if (visibleCount >= sorted.length) {
      onComplete?.();
      return;
    }
    const t = setTimeout(() => setVisibleCount((c) => c + 1), 900);
    return () => clearTimeout(t);
  }, [animated, visibleCount, sorted.length, onComplete]);

  // Once the reveal animation is over, `visibleCount` stops advancing — so show
  // everything rather than clipping results (e.g. late Deep Research findings)
  // that arrive after the animation finished.
  const shown = animated ? sorted.slice(0, visibleCount) : sorted;

  return (
    <div>
      {shown.map((product, i) => (
        <ProductCard 
          key={product.id} 
          product={product} 
          index={i} 
          selected={selectedIds?.has(product.id)}
          onToggle={onToggleProduct ? () => onToggleProduct(product.id) : undefined}
        />
      ))}
      {animated && visibleCount < sorted.length && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          Scraping product {visibleCount + 1} of {sorted.length}...
        </div>
      )}
    </div>
  );
}
