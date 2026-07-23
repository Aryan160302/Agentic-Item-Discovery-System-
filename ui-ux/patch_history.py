import os

file_path = "e:/engineering/4th year/mirai int/procurement project/ui-ux/src/app/history/page.tsx"

with open(file_path, "r") as f:
    content = f.read()

# 1. State Additions
state_target = 'const [downloadingId, setDownloadingId] = useState<string | null>(null);'
state_replacement = '''const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [downloadingCombined, setDownloadingCombined] = useState(false);'''
content = content.replace(state_target, state_replacement)

# 2. Add handlers
handlers_target = '  const handleDownload = async (session: SessionSummary) => {'
handlers_replacement = '''  const handleToggleSession = (id: string) => {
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

  const handleDownloadCombined = async () => {
    setDownloadingCombined(true);
    try {
      let combinedProducts: any[] = [];
      let combinedSellers: any[] = [];
      
      for (const id of Array.from(selectedSessions)) {
        const res = await fetch(`http://localhost:8080/api/v1/sessions/${id}`);
        if (res.ok) {
          const data = await res.json();
          combinedProducts = combinedProducts.concat(data.products || []);
          combinedSellers = combinedSellers.concat(data.sellers || []);
        }
      }
      
      const html = generateHtmlReport({
        prompt: `Combined report of ${selectedSessions.size} searches`,
        specs: {},
        selectedProducts: combinedProducts,
        selectedSellers: combinedSellers,
      });
      
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `iesse-supplier-scout-combined-report-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    } finally {
      setDownloadingCombined(false);
    }
  };

  const handleDownload = async (session: SessionSummary) => {'''
content = content.replace(handlers_target, handlers_replacement)

# 3. Modify Layout
layout_target = '<div className="max-w-5xl mx-auto">'
layout_replacement = '<div className="max-w-[1400px] mx-auto">'
content = content.replace(layout_target, layout_replacement)

# 4. Modify Table Header
thead_target = '''                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Search Prompt</th>'''
thead_replacement = '''                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="px-6 py-4 font-medium text-muted-foreground w-[50px]">
                      <input 
                        type="checkbox" 
                        className="rounded border-muted-foreground/30 text-primary focus:ring-primary h-4 w-4"
                        checked={sessions.length > 0 && selectedSessions.size === sessions.filter(s => s.status === 'complete').length}
                        onChange={handleToggleAll}
                      />
                    </th>
                    <th className="px-6 py-4 font-medium text-muted-foreground">Search Prompt</th>'''
content = content.replace(thead_target, thead_replacement)

# 5. Modify Table Row
tr_target = '''                      <tr key={session.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="px-6 py-4 max-w-[300px]">'''
tr_replacement = '''                      <tr key={session.id} className={`hover:bg-muted/30 transition-colors group ${selectedSessions.has(session.id) ? 'bg-primary/5' : ''}`}>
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
                        <td className="px-6 py-4 max-w-[300px]">'''
content = content.replace(tr_target, tr_replacement)

# 6. Add Floating Action Bar
action_bar_target = '''      </div>
    </div>
  );
}'''
action_bar_replacement = '''      </div>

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
          
          <button
            onClick={handleDownloadCombined}
            disabled={downloadingCombined}
            className="text-sm font-semibold hover:text-primary transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
          >
            {downloadingCombined ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
            Download Combined Report
          </button>
        </div>
      )}
    </div>
  );
}'''
content = content.replace(action_bar_target, action_bar_replacement)

# Also import FileDown if missing, though it should be there from last step
if "FileDown" not in content:
    content = content.replace("Activity, Trash2, Check, X, CheckCircle2, Clock", "Activity, Trash2, Check, X, CheckCircle2, Clock, FileDown")

with open(file_path, "w") as f:
    f.write(content)
