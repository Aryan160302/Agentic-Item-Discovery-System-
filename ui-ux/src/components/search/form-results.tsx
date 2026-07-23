"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ExternalLink, CheckCircle2, FileEdit, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
export interface FormFill {
  id: string;
  platform: string;
  url: string;
  status: "detected" | "filled" | "submitted";
  fieldsCount: number;
}

function FormCard({ form, index }: { form: FormFill; index: number }) {
  const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
    detected: { label: "Detected", color: "text-amber-500", icon: AlertCircle },
    filled: { label: "Filled", color: "text-blue-500", icon: FileEdit },
    submitted: { label: "Submitted", color: "text-emerald-600", icon: CheckCircle2 },
    skipped: { label: "Skipped", color: "text-muted-foreground", icon: AlertCircle },
    failed: { label: "Failed", color: "text-red-500", icon: AlertCircle },
    error: { label: "Error", color: "text-red-500", icon: AlertCircle },
  };
  const sc = statusConfig[form.status] || { label: form.status, color: "text-muted-foreground", icon: AlertCircle };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
      className="flex items-center gap-3 py-3 border-b last:border-b-0"
    >
      <sc.icon className={cn("w-4 h-4 shrink-0", sc.color)} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{form.platform}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {form.fieldsCount} fields &middot; <span className="truncate">{form.url}</span>
        </p>
      </div>

      <div className="flex gap-2 shrink-0">
        <span className={cn("text-[11px] font-medium", sc.color)}>{sc.label}</span>
        {form.status === "detected" && (
          <Button size="sm" variant="outline" className="text-xs h-6">
            Fill & submit
          </Button>
        )}
        {form.status === "filled" && (
          <Button size="sm" variant="default" className="text-xs h-6">
            Submit
          </Button>
        )}
        <Button size="sm" variant="ghost" className="text-xs h-6 px-2">
          <ExternalLink className="w-3 h-3" />
        </Button>
      </div>
    </motion.div>
  );
}

interface FormResultsProps {
  forms: FormFill[];
  animated?: boolean;
  onComplete?: () => void;
}

export function FormResults({ forms, animated, onComplete }: FormResultsProps) {
  const [visibleCount, setVisibleCount] = useState(animated ? 0 : forms.length);

  useEffect(() => {
    if (!animated) return;
    if (visibleCount >= forms.length) {
      onComplete?.();
      return;
    }
    const t = setTimeout(() => setVisibleCount((c) => c + 1), 600);
    return () => clearTimeout(t);
  }, [animated, visibleCount, forms.length, onComplete]);

  return (
    <div>
      {forms.slice(0, visibleCount).map((form, i) => (
        <FormCard key={form.id} form={form} index={i} />
      ))}
      {animated && visibleCount < forms.length && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          Scanning forms...
        </div>
      )}
    </div>
  );
}
