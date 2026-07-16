"use client";

import { cn } from "@/lib/utils";

/** Tag values written by the backend (app/utils/source_labels.py). */
export type ResultSource =
  | "Crawl4AI"
  | "Decodo"
  | "BrowserBase"
  | "ComputerUse"
  | "DeepResearch"
  | "BestPartial";

const SOURCE_CONFIG: Record<string, { label: string; className: string; title: string }> = {
  Crawl4AI: {
    label: "Crawl4AI",
    className: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    title: "Fast local HTML extraction",
  },
  Decodo: {
    label: "Decodo",
    className: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300",
    title: "Proxy-backed scraping API",
  },
  BrowserBase: {
    label: "BrowserBase",
    className: "bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
    title: "Cloud browser — JS-heavy pages and form filling",
  },
  ComputerUse: {
    label: "Computer Use",
    className: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    title: "Claude drove a real browser to extract this",
  },
  DeepResearch: {
    label: "Deep Research",
    className: "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
    title: "Gemini Deep Research agent — synthesized from cited web sources",
  },
  BestPartial: {
    label: "Partial",
    className: "bg-muted text-muted-foreground",
    title: "Best partial result — no adapter returned full content",
  },
};

export function SourceBadge({ source, className }: { source?: string | null; className?: string }) {
  if (!source) return null;

  const cfg = SOURCE_CONFIG[source] ?? {
    label: source,
    className: "bg-muted text-muted-foreground",
    title: `Result surfaced by ${source}`,
  };

  return (
    <span
      title={cfg.title}
      className={cn(
        "inline-flex items-center rounded-sm px-1.5 py-0 text-[10px] font-medium leading-4 tracking-wide",
        cfg.className,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
