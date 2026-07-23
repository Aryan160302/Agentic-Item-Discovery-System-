import os

file_path = "e:/engineering/4th year/mirai int/procurement project/ui-ux/src/app/s/[id]/page.tsx"

with open(file_path, "r") as f:
    content = f.read()

# 1. Imports
content = content.replace(
    'import { FormResults } from "@/components/search/form-results";\nimport { cn } from "@/lib/utils";',
    'import { FormResults } from "@/components/search/form-results";\nimport { generateHtmlReport } from "@/lib/report-generator";\nimport { cn } from "@/lib/utils";'
)

# 2. State
state_target = 'const [forms, setForms] = useState<any[]>([]);'
state_replacement = '''const [forms, setForms] = useState<any[]>([]);
  const [searchQueries, setSearchQueries] = useState<any[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [selectedSellerIds, setSelectedSellerIds] = useState<Set<string>>(new Set());'''
content = content.replace(state_target, state_replacement)

# 3. Reset State
reset_target = 'setForms([]);\n    setDeepResearch({ status: "idle" });'
reset_replacement = '''setForms([]);
    setSearchQueries([]);
    setSelectedProductIds(new Set());
    setSelectedSellerIds(new Set());
    setDeepResearch({ status: "idle" });'''
content = content.replace(reset_target, reset_replacement)

# 4. SSE Stage
sse_target = 'if (payload.stage === "scraping-products" && payload.data) setProducts((payload.data as any[]).map(normalizeProduct));'
sse_replacement = '''if (payload.stage === "search-queries" && payload.data) setSearchQueries(payload.data.queries || []);
        if (payload.stage === "scraping-products" && payload.data) setProducts((payload.data as any[]).map(normalizeProduct));'''
content = content.replace(sse_target, sse_replacement)

# 5. Handlers
handlers_target = 'return (\n    <div className="h-full flex flex-col">'
handlers_replacement = '''const handleToggleProduct = useCallback((pid: string) => {
    setSelectedProductIds(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  }, []);

  const handleToggleSeller = useCallback((sid: string) => {
    setSelectedSellerIds(prev => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });
  }, []);

  const handleDownloadReport = () => {
    const selectedProductsData = products.filter(p => selectedProductIds.has(p.id));
    const selectedSellersData = sellers.filter(s => selectedSellerIds.has(s.id));
    
    const html = generateHtmlReport({
      prompt: promptStr,
      specs: specs || {},
      selectedProducts: selectedProductsData,
      selectedSellers: selectedSellersData,
    });
    
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `iesse-supplier-scout-report-${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col relative">'''
content = content.replace(handlers_target, handlers_replacement)

# 6. Props
prod_target = '''<ProductResults
                      products={products}
                      animated={stage === "scraping-products"}
                      onComplete={() => {}}
                    />'''
prod_replacement = '''<ProductResults
                      products={products}
                      animated={stage === "scraping-products"}
                      onComplete={() => {}}
                      selectedIds={selectedProductIds}
                      onToggleProduct={handleToggleProduct}
                    />'''
content = content.replace(prod_target, prod_replacement)

sell_target = '''<SellerResults
                        sellers={sellers}
                        animated={stage === "sellers"}
                        onComplete={() => {}}
                      />'''
sell_replacement = '''<SellerResults
                        sellers={sellers}
                        animated={stage === "sellers"}
                        onComplete={() => {}}
                        selectedIds={selectedSellerIds}
                        onToggleSeller={handleToggleSeller}
                      />'''
content = content.replace(sell_target, sell_replacement)

# 7. Search Queries in SearchPipelineAnimated & Static
content = content.replace(
    '<SearchPipelineAnimated onComplete={() => {}} />',
    '<SearchPipelineAnimated onComplete={() => {}} queries={searchQueries} />'
)
content = content.replace(
    '<SearchPipelineStatic />',
    '<SearchPipelineStatic queries={searchQueries} />'
)

# 8. Suppress Hydration & Action Bar
bottom_target = '''<input
            type="text"
            placeholder={
              stage === "complete"
                ? "Ask a follow-up question or refine your search..."
                : "Waiting for search to complete..."
            }
            disabled={stage !== "complete"}'''
bottom_replacement = '''<input
            type="text"
            suppressHydrationWarning
            placeholder={
              stage === "complete"
                ? "Ask a follow-up question or refine your search..."
                : "Waiting for search to complete..."
            }
            disabled={stage !== "complete"}'''
content = content.replace(bottom_target, bottom_replacement)

action_bar_target = '''      </div>
    </div>
  );
}'''
action_bar_replacement = '''      </div>

      {/* Floating Action Bar for Selection */}
      <AnimatePresence>
        {(selectedProductIds.size > 0 || selectedSellerIds.size > 0) && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-foreground text-background px-5 py-3 rounded-full shadow-2xl flex items-center gap-6 z-50"
          >
            <div className="flex items-center gap-4 text-sm font-medium">
              {selectedProductIds.size > 0 && (
                <div className="flex items-center gap-1.5"><Package className="w-4 h-4 text-emerald-400" /> {selectedProductIds.size}</div>
              )}
              {selectedSellerIds.size > 0 && (
                <div className="flex items-center gap-1.5"><Users className="w-4 h-4 text-blue-400" /> {selectedSellerIds.size}</div>
              )}
            </div>
            
            <div className="h-4 w-px bg-muted-foreground/30" />
            
            <button
              onClick={handleDownloadReport}
              className="text-sm font-semibold hover:text-primary transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" /> Download Report
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}'''
content = content.replace(action_bar_target, action_bar_replacement)

with open(file_path, "w") as f:
    f.write(content)
