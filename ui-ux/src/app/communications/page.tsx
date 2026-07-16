"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Send,
  ChevronDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Building2,
  MapPin,
  Mail,
  Loader2,
  AlertCircle,
  InboxIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const API = "http://localhost:8080/api/v1";

interface ThreadSummary {
  id: string;
  session_id: string;
  session_prompt: string | null;
  to_email: string;
  seller_name: string | null;
  status: string;
  message_count: number;
  created_at: string;
}

interface Message {
  id: string;
  subject: string;
  body_text: string | null;
  body_html: string | null;
  direction: "outbound" | "inbound";
  status: string;
  is_reply: boolean;
  created_at: string;
}

interface ThreadDetail {
  id: string;
  session_id: string;
  session_prompt: string | null;
  to_email: string;
  seller_name: string | null;
  status: string;
  created_at: string;
  messages: Message[];
}

// ── Thread panel ──────────────────────────────────────────────────────────────

function ThreadPanel({ thread }: { thread: ThreadDetail }) {
  const [followUp, setFollowUp] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>(thread.messages);

  const statusConfig: Record<string, { label: string; color: string; icon: typeof Send }> = {
    draft: { label: "Draft", color: "text-muted-foreground bg-muted border-border", icon: Send },
    queued: { label: "Queued", color: "text-blue-600 bg-blue-50 border-blue-200", icon: Clock },
    sent: { label: "Sent", color: "text-blue-600 bg-blue-50 border-blue-200", icon: Send },
    replied: { label: "Replied", color: "text-emerald-600 bg-emerald-50 border-emerald-200", icon: CheckCircle2 },
    no_reply: { label: "No Reply", color: "text-amber-600 bg-amber-50 border-amber-200", icon: Clock },
  };
  const sc = statusConfig[thread.status] ?? statusConfig.draft;

  const handleSend = async () => {
    if (!followUp.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/communications/${thread.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: `Re: Inquiry`,
          body_text: followUp,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          {
            id: data.message_id,
            subject: "Re: Inquiry",
            body_text: followUp,
            body_html: null,
            direction: "outbound",
            status: "draft",
            is_reply: true,
            created_at: new Date().toISOString(),
          },
        ]);
        setFollowUp("");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <div className="mb-5">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Search</p>
        <h2 className="text-sm font-medium leading-snug">{thread.session_prompt ?? "Unknown search"}</h2>
        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Mail className="w-3 h-3" />
            {thread.to_email}
          </span>
          {thread.seller_name && (
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3" />
              {thread.seller_name}
            </span>
          )}
          <Badge variant="outline" className={cn("text-[10px]", sc.color)}>
            <sc.icon className="w-2.5 h-2.5 mr-0.5" />
            {sc.label}
          </Badge>
        </div>
      </div>

      {/* Messages */}
      <div className="space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn("flex", msg.direction === "outbound" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap",
                msg.direction === "outbound"
                  ? "bg-primary text-primary-foreground rounded-tr-sm"
                  : "bg-muted text-foreground rounded-tl-sm"
              )}
            >
              {msg.body_text ?? msg.body_html ?? ""}
              <p
                className={cn(
                  "text-[10px] mt-1.5",
                  msg.direction === "outbound" ? "text-primary-foreground/60 text-right" : "text-muted-foreground"
                )}
              >
                {msg.created_at.slice(0, 16).replace("T", " ")}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Follow-up input */}
      <div className="relative pt-2">
        <input
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          placeholder="Write a follow-up..."
          className="w-full rounded-xl border bg-background px-4 py-2.5 pr-10 text-sm outline-none focus:border-primary/30 transition-all placeholder:text-muted-foreground/50"
        />
        <button
          onClick={handleSend}
          disabled={!followUp.trim() || sending}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUp className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CommunicationsPage() {
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ThreadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch(`${API}/communications`);
        if (!res.ok) throw new Error("non-ok");
        const data = await res.json();
        const list: ThreadSummary[] = data.threads ?? [];
        setThreads(list);
        if (list.length > 0 && !selectedId) {
          setSelectedId(list[0].id);
        }
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    const loadDetail = async () => {
      setDetailLoading(true);
      setDetail(null);
      try {
        const res = await fetch(`${API}/communications/${selectedId}`);
        if (!res.ok) throw new Error("non-ok");
        const data = await res.json();
        if (!cancelled) setDetail(data);
      } catch {
        if (!cancelled) setDetail(null);
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    };
    loadDetail();
    return () => { cancelled = true; };
  }, [selectedId]);

  // Group threads by session for the sidebar
  const sessionGroups = threads.reduce<Record<string, ThreadSummary[]>>((acc, t) => {
    const key = t.session_id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b px-6 py-4 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-muted-foreground" />
          <h1 className="text-base font-semibold">Communications</h1>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          All seller inquiries, responses, and follow-ups in one place.
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left: thread list */}
        <div className="w-72 border-r overflow-y-auto shrink-0 p-2 space-y-1">
          {loading && (
            <div className="flex items-center gap-2 px-3 py-4 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading threads...
            </div>
          )}

          {error && !loading && (
            <div className="flex items-start gap-2 px-3 py-4 text-xs text-muted-foreground">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
              Could not load communications. Is the backend running?
            </div>
          )}

          {!loading && !error && threads.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-3 py-8 text-xs text-muted-foreground text-center">
              <InboxIcon className="w-5 h-5 opacity-40" />
              <p>No communications yet.</p>
              <p className="opacity-70">Complete a search and the RFQ emails will appear here.</p>
            </div>
          )}

          {!loading && !error && Object.entries(sessionGroups).map(([sessionId, sessionThreads]) => {
            const prompt = sessionThreads[0]?.session_prompt ?? "Unknown search";
            const responded = sessionThreads.filter((t) => t.status === "replied").length;
            return (
              <div key={sessionId} className="mb-2">
                <p className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider px-2 mb-1 mt-2 truncate">
                  {prompt.length > 45 ? prompt.slice(0, 45) + "…" : prompt}
                </p>
                {sessionThreads.map((t) => {
                  const isActive = t.id === selectedId;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedId(t.id)}
                      className={cn(
                        "w-full text-left px-3 py-2.5 rounded-lg transition-colors",
                        isActive ? "bg-accent" : "hover:bg-accent/50"
                      )}
                    >
                      <p className={cn("text-[13px] leading-snug truncate", isActive ? "text-foreground font-medium" : "text-muted-foreground")}>
                        {t.seller_name ?? t.to_email}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-muted-foreground">
                          {t.message_count} message{t.message_count !== 1 ? "s" : ""}
                        </span>
                        {t.status === "replied" && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 text-emerald-600 bg-emerald-50 border border-emerald-100">
                            <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" />
                            Replied
                          </Badge>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Right: thread detail */}
        <div className="flex-1 overflow-y-auto p-6">
          {detailLoading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading thread...
            </div>
          )}
          {!detailLoading && detail && <ThreadPanel key={detail.id} thread={detail} />}
          {!detailLoading && !detail && !loading && threads.length > 0 && (
            <p className="text-xs text-muted-foreground">Select a thread to view messages.</p>
          )}
        </div>
      </div>
    </div>
  );
}
