"use client";

import { motion } from "framer-motion";
import type { StructuredSpecs } from "@/lib/mock-data";

interface SpecsSummaryProps {
  specs: StructuredSpecs;
}

export function SpecsSummary({ specs }: SpecsSummaryProps) {
  const specRows = [
    ["Part Name", specs.partName],
    ["Part Number", specs.partNumber],
    ["OEM Brand", specs.oemBrand],
    ["Machine", specs.machineModel],
    ["Category", specs.category],
    ["Material", specs.material],
    ["Quality", specs.qualityStandard],
    ["Quantity", String(specs.quantity)],
    ["Urgency", specs.urgency],
    ...Object.entries(specs.dimensions).map(([k, v]) => [k, v]),
    ...Object.entries(specs.additionalSpecs).map(([k, v]) => [k, v]),
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="grid grid-cols-2 gap-x-8 gap-y-3"
    >
      {specRows.map(([label, value], i) => (
        <div key={i}>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wide">{label}</p>
          <p className="text-sm font-medium mt-0.5">{value}</p>
        </div>
      ))}
    </motion.div>
  );
}
