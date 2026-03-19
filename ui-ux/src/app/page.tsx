"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp } from "lucide-react";

const examples = [
  "Spindle bearing for Biesse Rover B 7.65 CNC",
  "Servo motor for Biesse Skipper V31 edge banding",
  "Vacuum pump vanes for Becker VTLF 250",
  "HSK-63F collet chuck for CNC router spindle",
];

export default function HomePage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");

  const handleSubmit = () => {
    if (!prompt.trim()) return;
    router.push("/s/sess-001");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center px-6">
      <div className="max-w-2xl w-full space-y-8">
        {/* Title */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            What part do you need?
          </h1>
          <p className="text-muted-foreground text-sm">
            Describe the part you're looking for. We'll search the internet, find suppliers, and reach out to sellers.
          </p>
        </div>

        {/* Input */}
        <div className="relative">
          <div className="rounded-2xl border bg-card shadow-sm focus-within:shadow-md focus-within:border-primary/30 transition-all">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe the part you need — include part number, machine model, dimensions, material..."
              rows={3}
              className="w-full px-4 pt-4 pb-12 bg-transparent resize-none text-sm outline-none placeholder:text-muted-foreground/60"
            />
            <div className="absolute bottom-3 right-3">
              <button
                onClick={handleSubmit}
                disabled={!prompt.trim()}
                className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Examples */}
        <div className="flex flex-wrap gap-2 justify-center">
          {examples.map((ex, i) => (
            <button
              key={i}
              onClick={() => setPrompt(ex)}
              className="text-xs px-3 py-1.5 rounded-full border bg-card hover:bg-accent hover:border-primary/20 transition-colors text-muted-foreground hover:text-foreground"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
