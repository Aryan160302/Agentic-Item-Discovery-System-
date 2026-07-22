"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus, Search, Loader2, CheckCircle2, Cog, MessageSquare, AlertCircle, Trash2, Check, X, Activity } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SessionSummary {
  id: string;
  prompt: string;
  status: string;
  created_at: string;
  product_count: number;
  seller_count: number;
}

function formatRelativeDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

function groupByDate(sessions: SessionSummary[]) {
  const groups: { label: string; sessions: SessionSummary[] }[] = [];
  let currentLabel = "";
  for (const session of sessions) {
    const label = formatRelativeDate(session.created_at);
    if (label !== currentLabel) {
      currentLabel = label;
      groups.push({ label, sessions: [session] });
    } else {
      groups[groups.length - 1].sessions.push(session);
    }
  }
  return groups;
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Two-step delete: first click arms the row, second confirms.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDeleteError(null);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      setConfirmingId(null);
      // Navigating away from a page whose data no longer exists.
      if (pathname === `/s/${id}`) router.push("/");
    } catch {
      setDeleteError("Could not delete that search. Is the backend running?");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const fetchSessions = async () => {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch("http://localhost:8080/api/v1/sessions?per_page=50");
        if (!res.ok) throw new Error("non-ok");
        const data = await res.json();
        if (!cancelled) setSessions(data.sessions ?? []);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchSessions();
    return () => { cancelled = true; };
  }, [pathname]);

  const groups = groupByDate(sessions);

  return (
    <aside className="w-64 border-r bg-card/50 flex flex-col h-screen shrink-0">
      {/* Header */}
      <div className="p-3 border-b">
        <Link href="/" className="flex items-center gap-2 px-2 py-1">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <Cog className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-sm">Parts Finder</span>
        </Link>
      </div>

      {/* New Search Button */}
      <div className="p-3 pb-0">
        <Link
          href="/"
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg text-sm border border-dashed transition-colors w-full",
            pathname === "/"
              ? "border-primary/40 bg-primary/5 text-primary"
              : "border-border hover:border-primary/30 hover:bg-accent text-muted-foreground"
          )}
        >
          <Plus className="w-4 h-4" />
          New Search
        </Link>
      </div>

      <div className="px-3 pt-1 space-y-1">
        <Link
          href="/history"
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors w-full",
            pathname.startsWith("/history")
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          )}
        >
          <Activity className="w-4 h-4" />
          Search History
        </Link>
        <Link
          href="/communications"
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors w-full",
            pathname.startsWith("/communications")
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          )}
        >
          <MessageSquare className="w-4 h-4" />
          Communications
        </Link>
      </div>

      <div className="mx-3 mt-2 border-t" />

      {/* Search History */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {deleteError && (
          <div className="flex items-start gap-2 px-2 py-2 rounded-lg bg-red-500/5 text-xs text-red-600">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            {deleteError}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading history...
          </div>
        )}

        {error && !loading && (
          <div className="flex items-start gap-2 px-2 py-3 text-xs text-muted-foreground">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
            Could not load history. Is the backend running?
          </div>
        )}

        {!loading && !error && sessions.length === 0 && (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            No searches yet. Start a new search above.
          </p>
        )}

        {!loading && !error && groups.map((group) => (
          <div key={group.label}>
            <p className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider px-2 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.sessions.map((session) => {
                const isActive = pathname === `/s/${session.id}`;
                const isRunning = session.status === "running" || session.status === "awaiting_clarification";
                const isComplete = session.status === "complete";
                const isConfirming = confirmingId === session.id;
                const isDeleting = deletingId === session.id;
                return (
                  <div
                    key={session.id}
                    className={cn(
                      "group flex items-center rounded-lg transition-colors",
                      isActive
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                  >
                    <Link
                      href={`/s/${session.id}`}
                      className="flex flex-1 min-w-0 items-start gap-2 px-2 py-2 text-sm"
                    >
                      <div className="mt-0.5 shrink-0">
                        {isRunning ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        ) : isComplete ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <span className="truncate text-[13px] leading-snug">
                        {session.prompt.length > 60
                          ? session.prompt.slice(0, 60) + "..."
                          : session.prompt}
                      </span>
                    </Link>

                    {isConfirming ? (
                      <div className="flex items-center gap-0.5 pr-1 shrink-0">
                        <button
                          onClick={() => handleDelete(session.id)}
                          disabled={isDeleting}
                          aria-label="Confirm delete"
                          title="Delete permanently"
                          className="p-1 rounded text-red-600 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-500 disabled:opacity-50"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => setConfirmingId(null)}
                          disabled={isDeleting}
                          aria-label="Cancel delete"
                          className="p-1 rounded hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setDeleteError(null);
                          setConfirmingId(session.id);
                        }}
                        aria-label={`Delete search: ${session.prompt.slice(0, 40)}`}
                        title="Delete search"
                        className="mr-1 p-1 rounded opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-red-600 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
