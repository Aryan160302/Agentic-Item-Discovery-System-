"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowRight, SkipForward, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { MCQuestion } from "@/lib/mock-data";

interface MCQSectionProps {
  questions: MCQuestion[];
  onComplete: () => void;
}

export function MCQSection({ questions, onComplete }: MCQSectionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [textValues, setTextValues] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState<Set<string>>(new Set());

  const currentQ = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;

  const handleSelectOption = (oi: number, type: "single" | "multi") => {
    const qId = currentQ.id;
    setSkipped((prev) => { const s = new Set(prev); s.delete(qId); return s; });
    setAnswers((prev) => {
      const current = prev[qId] || [];
      if (type === "single") return { ...prev, [qId]: [oi] };
      return {
        ...prev,
        [qId]: current.includes(oi) ? current.filter((i) => i !== oi) : [...current, oi],
      };
    });
  };

  const advance = () => {
    if (isLast) onComplete();
    else setCurrentIndex((i) => i + 1);
  };

  const handleSkip = () => {
    setSkipped((prev) => new Set([...prev, currentQ.id]));
    advance();
  };

  // For single-choice: auto-advance after a short delay on click
  const handleSingleSelect = (oi: number) => {
    handleSelectOption(oi, "single");
    setTimeout(() => advance(), 350);
  };

  const answer = answers[currentQ.id];
  const textVal = textValues[currentQ.id] || "";
  const hasAnswer =
    currentQ.type === "text"
      ? textVal.trim().length > 0
      : answer && answer.length > 0;

  return (
    <div className="space-y-4">
      {/* Answered questions — compact summary above */}
      {questions.slice(0, currentIndex).map((q) => {
        const ans = answers[q.id];
        const isSkipped = skipped.has(q.id);
        return (
          <div key={q.id} className="pb-3 border-b border-border/40">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-muted-foreground">{q.question}</p>
              <button
                onClick={() => setCurrentIndex(questions.indexOf(q))}
                className="text-[11px] text-muted-foreground/50 hover:text-primary shrink-0 transition-colors"
              >
                edit
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {isSkipped ? (
                <span className="text-xs text-muted-foreground/40 italic">Skipped</span>
              ) : q.type === "text" ? (
                <span className="text-sm">{textValues[q.id]}</span>
              ) : (
                (ans || []).map((oi) => (
                  <span
                    key={oi}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/8 text-primary font-medium"
                  >
                    <Check className="w-2.5 h-2.5" />
                    {q.options[oi]}
                  </span>
                ))
              )}
            </div>
          </div>
        );
      })}

      {/* Current question */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQ.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium leading-snug">{currentQ.question}</p>
            <button
              onClick={handleSkip}
              className="flex items-center gap-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground shrink-0 transition-colors"
            >
              <SkipForward className="w-3 h-3" />
              Skip
            </button>
          </div>

          {currentQ.type === "text" ? (
            <div className="space-y-2">
              <textarea
                value={textVal}
                onChange={(e) => setTextValues((p) => ({ ...p, [currentQ.id]: e.target.value }))}
                placeholder="Optional — type here or skip"
                rows={2}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary/30 resize-none placeholder:text-muted-foreground/40 transition-colors"
              />
              {hasAnswer && (
                <Button size="sm" onClick={advance} className="text-xs">
                  {isLast ? "Confirm & Search" : "Next"}
                  <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-2">
                {currentQ.options.map((opt, oi) => {
                  const selected = answer?.includes(oi);
                  const isSingle = currentQ.type === "single";
                  return (
                    <button
                      key={oi}
                      onClick={() => isSingle ? handleSingleSelect(oi) : handleSelectOption(oi, "multi")}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-all duration-150",
                        selected
                          ? "bg-primary/10 border-primary/20 text-primary font-medium"
                          : "bg-background border-border text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {selected && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 500, damping: 25 }}
                        >
                          <Check className="w-3 h-3" />
                        </motion.span>
                      )}
                      {opt}
                    </button>
                  );
                })}
              </div>
              {currentQ.type === "multi" && (
                <div className="flex items-center gap-3">
                  <p className="text-[11px] text-muted-foreground/60">Select all that apply</p>
                  {hasAnswer && (
                    <Button size="sm" onClick={advance} className="text-xs">
                      {isLast ? "Confirm & Search" : "Next"}
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Progress dots */}
      <div className="flex items-center gap-1.5 pt-1">
        {currentIndex > 0 && (
          <button
            onClick={() => setCurrentIndex((i) => i - 1)}
            className="text-[11px] text-muted-foreground/50 hover:text-muted-foreground flex items-center gap-0.5 transition-colors mr-1"
          >
            <ChevronLeft className="w-3 h-3" />
            Back
          </button>
        )}
        {questions.map((_, i) => (
          <div
            key={i}
            className={cn(
              "w-1.5 h-1.5 rounded-full transition-all",
              i < currentIndex
                ? "bg-primary/40"
                : i === currentIndex
                  ? "bg-primary w-3"
                  : "bg-muted-foreground/20"
            )}
          />
        ))}
      </div>
    </div>
  );
}
