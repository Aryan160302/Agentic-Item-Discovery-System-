"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Send,
  CheckCircle2,
  MessageSquare,
  Globe,
  Phone,
  Mail,
  MapPin,
  Building2,
  Clock,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PotentialSeller } from "@/lib/mock-data";

function SellerCard({ seller, index }: { seller: PotentialSeller; index: number }) {
  const [inquirySent, setInquirySent] = useState(seller.inquiryStatus !== "none");

  const reliabilityColor =
    seller.reliabilityScore >= 80
      ? "text-emerald-600"
      : seller.reliabilityScore >= 60
        ? "text-amber-500"
        : "text-red-500";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.25 }}
      className="py-3 border-b last:border-b-0"
    >
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="text-sm font-semibold">{seller.name}</p>
            {seller.inquiryStatus === "responded" && (
              <span className="text-[11px] text-emerald-600 flex items-center gap-0.5">
                <MessageSquare className="w-3 h-3" /> Responded
              </span>
            )}
            {inquirySent && seller.inquiryStatus === "sent" && (
              <span className="text-[11px] text-blue-500 flex items-center gap-0.5">
                <Send className="w-3 h-3" /> Inquiry sent
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3" />
              {seller.businessType}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {seller.city}, {seller.country}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {seller.yearsInBusiness} yrs
            </span>
            {seller.website && (
              <a
                href={seller.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-primary hover:underline"
              >
                <Globe className="w-3 h-3" />
                Website
              </a>
            )}
            {seller.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {seller.email}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mt-2">
            {seller.positiveSignals.map((signal, i) => (
              <span
                key={i}
                className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700"
              >
                {signal}
              </span>
            ))}
          </div>
        </div>

        <div className="text-right shrink-0 space-y-2">
          <div>
            <p className={cn("text-base font-bold", reliabilityColor)}>
              {seller.reliabilityScore}%
            </p>
            <p className="text-[10px] text-muted-foreground">reliability</p>
          </div>

          {!inquirySent ? (
            <Button size="sm" variant="default" className="text-xs h-7" onClick={() => setInquirySent(true)}>
              <Send className="w-3 h-3 mr-1" />
              Send inquiry
            </Button>
          ) : seller.inquiryStatus === "responded" ? (
            <Button size="sm" variant="outline" className="text-xs h-7 text-emerald-600 border-emerald-200">
              <MessageSquare className="w-3 h-3 mr-1" />
              View reply
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="text-xs h-7" disabled>
              Sent
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface SellerResultsProps {
  sellers: PotentialSeller[];
  animated?: boolean;
  onComplete?: () => void;
}

export function SellerResults({ sellers, animated, onComplete }: SellerResultsProps) {
  const [visibleCount, setVisibleCount] = useState(animated ? 0 : sellers.length);
  const allVisible = visibleCount >= sellers.length;

  useEffect(() => {
    if (!animated) return;
    if (visibleCount >= sellers.length) {
      onComplete?.();
      return;
    }
    const t = setTimeout(() => setVisibleCount((c) => c + 1), 700);
    return () => clearTimeout(t);
  }, [animated, visibleCount, sellers.length, onComplete]);

  return (
    <div>
      {allVisible && sellers.filter((s) => s.inquiryStatus === "none").length > 0 && (
        <div className="flex items-center justify-between pb-3 mb-1 border-b">
          <p className="text-xs text-muted-foreground">
            {sellers.filter((s) => s.inquiryStatus === "none").length} sellers not yet contacted
          </p>
          <Button size="sm" variant="outline" className="text-xs h-7">
            <Send className="w-3 h-3 mr-1" />
            Send to all
          </Button>
        </div>
      )}

      {sellers.slice(0, visibleCount).map((seller, i) => (
        <SellerCard key={seller.id} seller={seller} index={i} />
      ))}

      {animated && !allVisible && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
          Identifying seller {visibleCount + 1} of {sellers.length}...
        </div>
      )}
    </div>
  );
}
