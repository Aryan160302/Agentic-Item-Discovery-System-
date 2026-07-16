"use client";

import { motion } from "framer-motion";
import { ExternalLink, Loader2, Sparkles, AlertCircle } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

/** The model appends its own "**Sources:**" list; we render citations separately. */
function stripTrailingSources(md: string): string {
  return md.replace(/\n\*\*Sources:\*\*[\s\S]*$/, "").trim();
}

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => <h1 className="text-base font-semibold mt-5 mb-2 first:mt-0">{children}</h1>,
  h2: ({ children }) => (
    <h2 className="text-sm font-semibold mt-5 mb-2 pt-3 border-t first:mt-0 first:pt-0 first:border-t-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => <h3 className="text-[13px] font-semibold mt-4 mb-1.5">{children}</h3>,
  p: ({ children }) => <p className="text-[13px] leading-relaxed mb-3 text-foreground/90">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-600 dark:text-blue-400 hover:underline"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1 text-[13px]">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1 text-[13px]">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed text-foreground/90">{children}</li>,
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 text-[11px] font-mono">{children}</code>
  ),
  // Wide pricing tables must scroll inside their own container, not the panel.
  table: ({ children }) => (
    <div className="overflow-x-auto my-3 rounded border">
      <table className="w-full text-[12px] border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/60">{children}</thead>,
  th: ({ children }) => (
    <th className="text-left font-medium px-2.5 py-1.5 border-b whitespace-nowrap">{children}</th>
  ),
  td: ({ children }) => (
    <td className="px-2.5 py-1.5 border-b last:border-b-0 align-top text-muted-foreground">{children}</td>
  ),
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 pl-3 italic text-muted-foreground mb-3">{children}</blockquote>
  ),
  hr: () => <hr className="my-4" />,
};

export interface DeepResearchCitation {
  url?: string | null;
  title?: string | null;
}

export interface DeepResearchState {
  status: "idle" | "running" | "completed" | "failed" | "timeout";
  reportText?: string | null;
  citations?: DeepResearchCitation[];
  error?: string | null;
}

interface DeepResearchResultsProps {
  research: DeepResearchState;
}

export function DeepResearchResults({ research }: DeepResearchResultsProps) {
  if (research.status === "idle") {
    return (
      <div className="text-xs text-muted-foreground py-6 text-center">
        Deep research has not started for this session.
      </div>
    );
  }

  if (research.status === "running") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-6 justify-center">
        <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
        Gemini is researching sellers, pricing, and availability across the web
        — this can take several minutes.
      </div>
    );
  }

  if (research.status === "failed" || research.status === "timeout") {
    return (
      <div className="flex items-start gap-2 text-sm text-amber-600 py-4">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium">
            {research.status === "timeout" ? "Deep research timed out" : "Deep research failed"}
          </p>
          {research.error && <p className="text-xs text-muted-foreground mt-1">{research.error}</p>}
        </div>
      </div>
    );
  }

  const citations = research.citations?.filter((c) => c.url) ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-4"
    >
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Sparkles className="w-3.5 h-3.5 text-violet-500" />
        <span>Gemini Deep Research report</span>
      </div>

      {research.reportText ? (
        <div className="min-w-0">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
            {stripTrailingSources(research.reportText)}
          </ReactMarkdown>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No report content returned.</p>
      )}

      {citations.length > 0 && (
        <div className="border-t pt-3">
          <p className="text-xs font-medium text-muted-foreground mb-2">Sources</p>
          <div className="space-y-1.5">
            {citations.map((c, i) => (
              <a
                key={i}
                href={c.url ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-1.5 text-xs text-blue-600 hover:underline truncate"
                )}
              >
                <ExternalLink className="w-3 h-3 shrink-0" />
                <span className="truncate">{c.title || c.url}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
