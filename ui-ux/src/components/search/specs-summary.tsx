"use client";

import { motion } from "framer-motion";
import { ClipboardCheck } from "lucide-react";
import type { StructuredSpecs } from "@/lib/mock-data";

interface SpecsSummaryProps {
  specs: StructuredSpecs;
}

export function SpecsSummary({ specs }: SpecsSummaryProps) {
  const specRows = [
    ["Part Name", specs.partName],
    ["Part Number", specs.partNumber],
    ["OEM Brand", specs.oemBrand],
    ["Machine Model", specs.machineModel],
    ["Category", specs.category],
    ["Material", specs.material],
    ["Quality Standard", specs.qualityStandard],
    ["Quantity", String(specs.quantity)],
    ["Urgency", specs.urgency],
    ...Object.entries(specs.dimensions).map(([k, v]) => [k, v]),
    ...Object.entries(specs.additionalSpecs).map(([k, v]) => [k, v]),
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center gap-2 mb-3">
        <ClipboardCheck className="w-4 h-4 text-emerald-500" />
        <p className="text-sm font-medium">Structured Requirements — Ready to Search</p>
      </div>
      <div className="rounded-lg border bg-accent/20 overflow-hidden">
        <div className="grid grid-cols-2 gap-px bg-border">
          {specRows.map(([label, value], i) => (
            <div key={i} className="bg-card px-3 py-2">
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <p className="text-sm font-medium mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
