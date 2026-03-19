"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ExternalLink, CheckCircle2, FileEdit, AlertCircle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FormFill } from "@/lib/mock-data";

function FormCard({ form, index }: { form: FormFill; index: number }) {
  const statusConfig = {
    detected: {
      label: "Detected",
      color: "text-amber-600 bg-amber-50 border-amber-200",
      icon: AlertCircle,
    },
    filled: {
      label: "Filled",
      color: "text-blue-600 bg-blue-50 border-blue-200",
      icon: FileEdit,
    },
    submitted: {
      label: "Submitted",
      color: "text-emerald-600 bg-emerald-50 border-emerald-200",
      icon: CheckCircle2,
    },
  };

  const status = statusConfig[form.status];
  const StatusIcon = status.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.2 }}
      className="flex items-center gap-3 rounded-lg border bg-card p-3"
    >
      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
        form.status === "submitted" ? "bg-emerald-100" : form.status === "filled" ? "bg-blue-100" : "bg-amber-100"
      )}>
        <StatusIcon className={cn("w-4 h-4",
          form.status === "submitted" ? "text-emerald-600" : form.status === "filled" ? "text-blue-600" : "text-amber-600"
        )} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{form.platform}</span>
          <Badge variant="outline" className={cn("text-[10px]", status.color)}>
            {status.label}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {form.fieldsCount} fields &middot; {form.url}
        </p>
      </div>

      <div className="flex gap-2 shrink-0">
        {form.status === "detected" && (
          <Button size="sm" variant="outline" className="text-xs">
            <FileEdit className="w-3 h-3 mr-1" />
            Fill & Submit
          </Button>
        )}
        {form.status === "filled" && (
          <Button size="sm" variant="default" className="text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Submit
          </Button>
        )}
        <Button size="sm" variant="ghost" className="text-xs">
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
    <div className="space-y-2 pt-2">
      {forms.slice(0, visibleCount).map((form, i) => (
        <FormCard key={form.id} form={form} index={0} />
      ))}
      {animated && visibleCount < forms.length && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
          Scanning forms...
        </div>
      )}
    </div>
  );
}
