"use client";

import { motion } from "framer-motion";

// Accepts both the camelCase frontend shape and the snake_case backend SSE shape.
export interface StructuredSpecs {
  // camelCase (mock / typed frontend)
  partName?: string;
  partNumber?: string;
  oemBrand?: string;
  machineModel?: string;
  category?: string;
  material?: string;
  dimensions?: Record<string, string> | null;
  qualityStandard?: string;
  quantity?: number;
  urgency?: string;
  additionalSpecs?: Record<string, string> | null;
  // snake_case (backend SSE)
  part_name?: string;
  part_number?: string;
  oem_brand?: string;
  machine_model?: string;
  quality_standard?: string;
  additional_specs?: Record<string, string> | null;
}

interface SpecsSummaryProps {
  specs: StructuredSpecs;
}

export function SpecsSummary({ specs }: SpecsSummaryProps) {
  const s = specs;
  const fixed: [string, string][] = [
    ["Part Name",   s.partName    ?? s.part_name    ?? ""],
    ["Part Number", s.partNumber  ?? s.part_number  ?? ""],
    ["OEM Brand",   s.oemBrand    ?? s.oem_brand    ?? ""],
    ["Machine",     s.machineModel ?? s.machine_model ?? ""],
    ["Category",    s.category    ?? ""],
    ["Material",    s.material    ?? ""],
    ["Quality",     s.qualityStandard ?? s.quality_standard ?? ""],
    ["Quantity",    String(s.quantity ?? "")],
    ["Urgency",     s.urgency     ?? ""],
  ];
  const dimEntries: [string, string][] = Object.entries(s.dimensions ?? {}).map(([k, v]) => [k, String(v)]);
  const extraEntries: [string, string][] = Object.entries(s.additionalSpecs ?? s.additional_specs ?? {}).map(([k, v]) => [k, String(v)]);
  const specRows = [...fixed, ...dimEntries, ...extraEntries].filter(([, v]) => v !== "");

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
