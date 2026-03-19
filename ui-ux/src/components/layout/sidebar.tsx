"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search, Loader2, CheckCircle2, Cog, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { mockSessions } from "@/lib/mock-data";

function formatRelativeDate(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date("2026-03-18T12:00:00Z");
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
}

function groupSessionsByDate(sessions: typeof mockSessions) {
  const groups: { label: string; sessions: typeof mockSessions }[] = [];
  let currentLabel = "";
  for (const session of sessions) {
    const label = formatRelativeDate(session.createdAt);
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
  const groups = groupSessionsByDate(mockSessions);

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

      {/* Communications nav */}
      <div className="px-3 pt-1">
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
          <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0 h-4">1</Badge>
        </Link>
      </div>

      <div className="mx-3 mt-2 border-t" />

      {/* Search History */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider px-2 mb-1.5">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.sessions.map((session) => {
                const isActive = pathname === `/s/${session.id}`;
                return (
                  <Link
                    key={session.id}
                    href={`/s/${session.id}`}
                    className={cn(
                      "flex items-start gap-2 px-2 py-2 rounded-lg text-sm transition-colors group",
                      isActive
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {session.status === "searching" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                      ) : session.status === "completed" ? (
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
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
