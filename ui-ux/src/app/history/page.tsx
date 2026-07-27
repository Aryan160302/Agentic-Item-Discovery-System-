"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { 
  Search, Loader2, AlertCircle, ArrowRight, Package, Users, Activity, Trash2, Check, X, CheckCircle2, Clock, FileDown
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { generateHtmlReport, generateCsvReport } from "@/lib/report-generator";
import { normalizeProduct, normalizeSeller } from "@/app/s/[id]/page";

interface SessionSummary {
  id: string;
  prompt: string;
  status: string;
  created_at: string;
  product_count: number;
  seller_count: number;
}

function formatDateFull(dateStr: string) {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", { 
    month: "short", day: "numeric", year: "numeric", 
    hour: "numeric", minute: "2-digit" 
  });
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [downloadingCombined, setDownloadingCombined] = useState(false);

  const fetchSessions = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("http://localhost:8080/api/v1/sessions?per_page=100");
      if (!res.ok) throw new Error("non-ok");
      const data = await res.json();
      setSessions(data.sessions ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      setConfirmingId(null);
    } catch {
      // Error handling can be improved
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleSession = (id: string) => {
    setSelectedSessions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (selectedSessions.size === sessions.filter(s => s.status === 'complete').length) {
      setSelectedSessions(new Set());
    } else {
      setSelectedSessions(new Set(sessions.filter(s => s.status === 'complete').map(s => s.id)));
    }
  };

  const handleDownloadCombined = async (format: "html" | "csv" = "html") => {
    setDownloadingCombined(true);
    try {
      const combinedSessions = [];
      
      for (const id of Array.from(selectedSessions)) {
        const res = await fetch(`http://localhost:8080/api/v1/sessions/${id}`);
        if (res.ok) {
          const data = await res.json();
          combinedSessions.push({
            id,
            prompt: data.prompt,
            specs: {},
            date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
            products: (data.products || []).map((p: any, i: number) => normalizeProduct(p, i)),
            sellers: (data.sellers || []).map((s: any, i: number) => normalizeSeller(s, i)),
          });
        }
      }
      
      if (format === "csv") {
        const csv = generateCsvReport({ sessions: combinedSessions });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `biesse-supplier-scout-combined-report-${Date.now()}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        const html = generateHtmlReport({
          title: `Biesse Supplier Scout — Combined Report (${selectedSessions.size} searches)`,
          sessions: combinedSessions,
        });
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `biesse-supplier-scout-combined-report-${Date.now()}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDownloadingCombined(false);
    }
  };

  const handleDownload = async (session: SessionSummary, format: "html" | "csv" = "html") => {
    setDownloadingId(session.id);
    try {
      const res = await fetch(`http://localhost:8080/api/v1/sessions/${session.id}`);
      if (!res.ok) throw new Error("Failed to fetch session details");
      const data = await res.json();
      
      const reportSession = {
        id: session.id,
        prompt: data.prompt,
        specs: {},
        date: formatDateFull(session.created_at),
        products: (data.products || []).map((p: any, i: number) => normalizeProduct(p, i)),
        sellers: (data.sellers || []).map((s: any, i: number) => normalizeSeller(s, i)),
      };

      if (format === "csv") {
        const csv = generateCsvReport({ sessions: [reportSession] });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `biesse-supplier-scout-report-${session.id.split('-')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        const html = generateHtmlReport({
          title: `Biesse Supplier Scout — ${data.prompt}`,
          sessions: [reportSession]
        });
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `biesse-supplier-scout-report-${session.id.split('-')[0]}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden bg-muted/20">
      <div className="border-b bg-background px-8 py-6 shrink-0">
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <Activity className="w-6 h-6 text-primary" />
          Search History Log
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review your past product and supplier searches
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-[1400px] mx-auto">
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin mb-4" />
              <p>Loading history...</p>
            </div>
          )}

          {error && !loading && (
            <div className="flex flex-col items-center justify-center py-20 text-amber-500">
              <AlertCircle className="w-10 h-10 mb-4" />
              <p className="font-medium text-lg">Failed to load history</p>
              <p className="text-sm opacity-80">Make sure your backend server is running on port 8080.</p>
              <button 
                onClick={fetchSessions}
                className="mt-6 px-4 py-2 bg-background border rounded-lg text-foreground hover:bg-accent transition-colors"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && sessions.length === 0 && (
            <div className="text-center py-20">
              <Search className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="text-lg font-medium">No searches found</h3>
              <p className="text-muted-foreground mt-1">Start a new search to see it appear here.</p>
              <Link href="/">
                <button className="mt-6 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors">
                  New Search
                </button>
              </Link>
            </div>
          )}

          {!loading && !error && sessions.length > 0 && (
            <div className="bg-background rounded-xl border shadow-sm overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-6 py-4 font-medium text-muted-foreground w-[50px]">
                      <input 
                        type="checkbox" 
                        className="rounded border-muted-foreground/30 text-primary focus:ring-primary h-4 w-4"
                        checked={sessions.length > 0 && selectedSessions.size === sessions.filter(s => s.status === 'complete').length}
                        onChange={handleToggleAll}
                      />
                    </th>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Search Prompt</th>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Status</th>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Results Found</th>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Date</th>
                    <th className="px-6 py-4 font-medium text-muted-foreground text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sessions.map((session) => {
                    const isRunning = session.status === "running" || session.status === "awaiting_clarification";
                    const isComplete = session.status === "complete";
                    const isConfirming = confirmingId === session.id;
                    const isDeleting = deletingId === session.id;

                    return (
                      <tr key={session.id} className={`hover:bg-muted/30 transition-colors group ${selectedSessions.has(session.id) ? 'bg-primary/5' : ''}`}>
                        <td className="px-6 py-4">
                          {isComplete && (
                            <input 
                              type="checkbox" 
                              className="rounded border-muted-foreground/30 text-primary focus:ring-primary h-4 w-4"
                              checked={selectedSessions.has(session.id)}
                              onChange={() => handleToggleSession(session.id)}
                            />
                          )}
                        </td>
                        <td className="px-6 py-4 max-w-[300px]">
                          <div className="font-medium text-foreground truncate" title={session.prompt}>
                            {session.prompt}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 font-mono opacity-60">
                            {session.id.split("-")[0]}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {isRunning ? (
                            <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" /> Running
                            </Badge>
                          ) : isComplete ? (
                            <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3 mr-1" /> Complete
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-red-500 border-red-500/20 bg-red-500/5">
                              <AlertCircle className="w-3 h-3 mr-1" /> Error
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1.5 text-muted-foreground" title="Products Found">
                              <Package className="w-4 h-4" />
                              <span className="font-medium text-foreground">{session.product_count}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-muted-foreground" title="Sellers Found">
                              <Users className="w-4 h-4" />
                              <span className="font-medium text-foreground">{session.seller_count}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-muted-foreground whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 opacity-70" />
                            {formatDateFull(session.created_at)}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isConfirming ? (
                              <div className="flex items-center gap-1 bg-red-500/10 px-2 py-1 rounded-md">
                                <span className="text-xs text-red-600 font-medium mr-1">Delete?</span>
                                <button
                                  onClick={() => handleDelete(session.id)}
                                  disabled={isDeleting}
                                  className="p-1 rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                  {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                </button>
                                <button
                                  onClick={() => setConfirmingId(null)}
                                  disabled={isDeleting}
                                  className="p-1 rounded bg-background border hover:bg-accent disabled:opacity-50"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  onClick={() => setConfirmingId(session.id)}
                                  className="p-2 text-muted-foreground hover:text-red-600 rounded-md hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                                  title="Delete Search"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                                {isComplete && (
                                  <div className="inline-flex rounded-md shadow-sm border border-primary/20 bg-background overflow-hidden">
                                    <button
                                      onClick={() => handleDownload(session, "html")}
                                      disabled={downloadingId === session.id}
                                      className="flex items-center gap-1 px-2.5 py-1.5 text-primary hover:bg-primary/5 text-xs font-medium border-r border-primary/20 disabled:opacity-50"
                                      title="Download HTML Report"
                                    >
                                      {downloadingId === session.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileDown className="w-3 h-3" />}
                                      HTML
                                    </button>
                                    <button
                                      onClick={() => handleDownload(session, "csv")}
                                      disabled={downloadingId === session.id}
                                      className="flex items-center gap-1 px-2.5 py-1.5 text-emerald-600 hover:bg-emerald-50 text-xs font-medium disabled:opacity-50"
                                      title="Download CSV Report (.csv)"
                                    >
                                      CSV
                                    </button>
                                  </div>
                                )}
                                <Link href={`/s/${session.id}`}>
                                  <button className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground rounded-md transition-colors text-xs font-medium">
                                    View <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Floating Action Bar for Selection */}
      {selectedSessions.size > 0 && (
        <div
          className="absolute bottom-10 left-1/2 -translate-x-1/2 bg-foreground text-background px-5 py-3 rounded-full shadow-2xl flex items-center gap-6 z-50 animate-in slide-in-from-bottom-10 fade-in duration-300"
        >
          <div className="flex items-center gap-4 text-sm font-medium">
            <div className="flex items-center gap-1.5">
              <Package className="w-4 h-4 text-emerald-400" /> {selectedSessions.size} searches selected
            </div>
          </div>
          
          <div className="h-4 w-px bg-muted-foreground/30" />
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDownloadCombined("html")}
              disabled={downloadingCombined}
              className="text-sm font-semibold hover:text-primary transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 bg-primary/20 px-3 py-1.5 rounded-full"
            >
              {downloadingCombined ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Combined HTML
            </button>
            <button
              onClick={() => handleDownloadCombined("csv")}
              disabled={downloadingCombined}
              className="text-sm font-semibold hover:text-emerald-400 transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 bg-emerald-500/20 text-emerald-300 px-3 py-1.5 rounded-full"
            >
              {downloadingCombined ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Combined CSV (.csv)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
