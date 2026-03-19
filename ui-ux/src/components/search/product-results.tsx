"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  ChevronDown,
  Check,
  X,
  IndianRupee,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/mock-data";

function MatchScoreBadge({ score }: { score: number }) {
  const color =
    score >= 90
      ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
      : score >= 75
        ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
        : score >= 60
          ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
          : "bg-red-500/10 text-red-600 border-red-500/20";
  return (
    <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border", color)}>
      {score}% match
    </span>
  );
}

function ReliabilityBar({ score }: { score: number }) {
  const color =
    score >= 80
      ? "bg-emerald-500"
      : score >= 60
        ? "bg-amber-500"
        : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", color)}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-[11px] text-muted-foreground w-8">{score}%</span>
    </div>
  );
}

function ProductCard({ product, index }: { product: Product; index: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3 }}
      className="rounded-xl border bg-card overflow-hidden hover:shadow-sm transition-shadow"
    >
      {/* Card Header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <MatchScoreBadge score={product.matchScore} />
              {product.inStock ? (
                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-200 bg-emerald-50">
                  <Check className="w-2.5 h-2.5 mr-0.5" /> In Stock
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] text-red-500 border-red-200 bg-red-50">
                  <X className="w-2.5 h-2.5 mr-0.5" /> Out of Stock
                </Badge>
              )}
            </div>
            <h3 className="text-sm font-semibold leading-snug">{product.name}</h3>
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{product.description}</p>
          </div>

          {/* Price */}
          <div className="text-right shrink-0">
            {product.price ? (
              <div className="flex items-center gap-0.5 text-lg font-bold">
                <IndianRupee className="w-4 h-4" />
                {product.price.toLocaleString("en-IN")}
              </div>
            ) : product.priceRange ? (
              <p className="text-sm font-semibold text-muted-foreground">{product.priceRange}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Price on request</p>
            )}
          </div>
        </div>

        {/* Seller info row */}
        <div className="flex items-center gap-4 mt-3 pt-3 border-t">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {product.sellerVerified ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span className="font-medium text-foreground">{product.sellerName}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="w-3 h-3" />
            {product.sellerLocation}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {product.sellerReviewCount} reviews
          </div>
          <div className="flex-1" />
          <div className="w-24">
            <ReliabilityBar score={product.sellerReliability} />
          </div>
        </div>
      </div>

      {/* Expandable details */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1 py-2 border-t text-xs text-muted-foreground hover:bg-accent/50 transition-colors"
      >
        {expanded ? "Hide" : "View"} specs & analysis
        <ChevronDown className={cn("w-3 h-3 transition-transform", expanded && "rotate-180")} />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t">
              {/* Specs grid */}
              <div className="pt-3">
                <p className="text-xs font-medium mb-2">Specifications</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(product.specs).map(([key, val]) => (
                    <div key={key} className="rounded-md bg-muted/50 px-2.5 py-1.5">
                      <p className="text-[10px] text-muted-foreground">{key}</p>
                      <p className="text-xs font-medium">{val}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Match reasoning */}
              <div>
                <p className="text-xs font-medium mb-1">AI Match Analysis</p>
                <p className="text-xs text-muted-foreground leading-relaxed">{product.matchReasoning}</p>
              </div>

              {/* Link */}
              <a
                href={product.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                View on seller website
              </a>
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
}

export function ProductResults({ products, animated, onComplete }: ProductResultsProps) {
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

  return (
    <div className="space-y-3 pt-2">
      {sorted.slice(0, visibleCount).map((product, i) => (
        <ProductCard key={product.id} product={product} index={0} />
      ))}
      {animated && visibleCount < sorted.length && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
          Scraping product {visibleCount + 1} of {sorted.length}...
        </div>
      )}
    </div>
  );
}
