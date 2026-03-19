"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { MCQuestion } from "@/lib/mock-data";

interface MCQSectionProps {
  questions: MCQuestion[];
  onComplete: () => void;
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 py-2">
      <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
      <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
      <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
    </div>
  );
}

export function MCQSection({ questions, onComplete }: MCQSectionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number[] | string>>({});
  const [showingNext, setShowingNext] = useState(false);
  const [textValue, setTextValue] = useState("");

  const answered = Object.keys(answers);
  const allDone = answered.length === questions.length;

  const handleSelectOption = (qId: string, optionIndex: number, type: "single" | "multi") => {
    setAnswers((prev) => {
      const current = (prev[qId] as number[]) || [];
      if (type === "single") {
        return { ...prev, [qId]: [optionIndex] };
      }
      // multi toggle
      if (current.includes(optionIndex)) {
        return { ...prev, [qId]: current.filter((i) => i !== optionIndex) };
      }
      return { ...prev, [qId]: [...current, optionIndex] };
    });
  };

  const handleNext = () => {
    // For text questions, save the text value into answers before advancing
    const currentQ = questions[currentIndex];
    if (currentQ.type === "text" && textValue.trim()) {
      setAnswers((prev) => ({ ...prev, [currentQ.id]: textValue }));
    }

    if (currentIndex < questions.length - 1) {
      setShowingNext(true);
      setTimeout(() => {
        setCurrentIndex((i) => i + 1);
        setShowingNext(false);
        setTextValue("");
      }, 600);
    } else {
      // All questions answered
      onComplete();
    }
  };

  const currentQ = questions[currentIndex];
  const currentAnswer = answers[currentQ.id];
  // For text type, check textValue (not answers) so we don't prematurely trigger allDone
  const hasAnswer = currentQ.type === "text"
    ? textValue.trim().length > 0
    : currentAnswer !== undefined && (currentAnswer as number[]).length > 0;

  return (
    <div className="space-y-4">
      {/* Already answered questions (compact view) */}
      <AnimatePresence>
        {questions.slice(0, currentIndex).map((q) => {
          const ans = answers[q.id];
          return (
            <motion.div
              key={q.id}
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              className="pb-3 border-b border-border/50"
            >
              <p className="text-sm text-muted-foreground">{q.question}</p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {q.type === "text" ? (
                  <span className="text-sm text-foreground font-medium">{ans as string}</span>
                ) : (
                  (ans as number[]).map((oi) => (
                    <span
                      key={oi}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-primary/10 border border-primary/20 text-primary font-medium"
                    >
                      <Check className="w-3 h-3" />
                      {q.options[oi]}
                    </span>
                  ))
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Current question */}
      {!allDone && (
        <AnimatePresence mode="wait">
          {showingNext ? (
            <motion.div
              key="typing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <TypingIndicator />
            </motion.div>
          ) : (
            <motion.div
              key={currentQ.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              <p className="text-sm font-medium mb-3">{currentQ.question}</p>

              {currentQ.type === "text" ? (
                <div className="space-y-2">
                  <textarea
                    value={textValue}
                    onChange={(e) => setTextValue(e.target.value)}
                    placeholder="Type your answer here..."
                    rows={2}
                    className="w-full rounded-lg border bg-card px-3 py-2 text-sm outline-none focus:border-primary/30 resize-none placeholder:text-muted-foreground/50"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-2">
                    {currentQ.options.map((opt, oi) => {
                      const selected = (currentAnswer as number[] | undefined)?.includes(oi);
                      return (
                        <button
                          key={oi}
                          onClick={() => handleSelectOption(currentQ.id, oi, currentQ.type as "single" | "multi")}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border transition-all duration-200",
                            selected
                              ? "bg-primary/10 border-primary/30 text-primary font-medium scale-[1.02]"
                              : "bg-card border-border text-muted-foreground hover:bg-accent hover:border-accent"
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
                    <p className="text-[11px] text-muted-foreground">Select all that apply</p>
                  )}
                </div>
              )}

              {/* Next button */}
              {hasAnswer && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="mt-3"
                >
                  <Button size="sm" onClick={handleNext} className="text-xs">
                    {currentIndex < questions.length - 1 ? "Next" : "Confirm & Search"}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
