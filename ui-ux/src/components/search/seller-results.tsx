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
  ShieldCheck,
  Building2,
  Clock,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PotentialSeller } from "@/lib/mock-data";

function SellerCard({ seller, index }: { seller: PotentialSeller; index: number }) {
  const [inquirySent, setInquirySent] = useState(seller.inquiryStatus !== "none");

  const statusConfig = {
    none: null,
    sent: { label: "Inquiry Sent", color: "text-blue-600 bg-blue-50 border-blue-200", icon: Send },
    responded: { label: "Response Received", color: "text-emerald-600 bg-emerald-50 border-emerald-200", icon: MessageSquare },
  };
  const status = statusConfig[inquirySent ? (seller.inquiryStatus === "none" ? "sent" : seller.inquiryStatus) : "none"];

  const reliabilityColor =
    seller.reliabilityScore >= 80
      ? "text-emerald-600"
      : seller.reliabilityScore >= 60
        ? "text-amber-600"
        : "text-red-600";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.25 }}
      className="rounded-xl border bg-card p-4 hover:shadow-sm transition-shadow"
    >
      <div className="flex items-start gap-4">
        {/* Seller Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="text-sm font-semibold">{seller.name}</h3>
            {status && (
              <Badge variant="outline" className={cn("text-[10px]", status.color)}>
                <status.icon className="w-2.5 h-2.5 mr-0.5" />
                {status.label}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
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
              {seller.yearsInBusiness} years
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
            {seller.phone && (
              <span className="flex items-center gap-1">
                <Phone className="w-3 h-3" />
                {seller.phone}
              </span>
            )}
            {seller.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {seller.email}
              </span>
            )}
          </div>

          {/* Positive signals */}
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {seller.positiveSignals.map((signal, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100"
              >
                <CheckCircle2 className="w-2.5 h-2.5" />
                {signal}
              </span>
            ))}
          </div>
        </div>

        {/* Right side: reliability + action */}
        <div className="text-right shrink-0 space-y-3">
          <div>
            <div className="flex items-center gap-1 justify-end">
              <ShieldCheck className={cn("w-4 h-4", reliabilityColor)} />
              <span className={cn("text-lg font-bold", reliabilityColor)}>
                {seller.reliabilityScore}%
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground">Reliability</p>
          </div>

          {!inquirySent ? (
            <Button
              size="sm"
              variant="default"
              className="text-xs"
              onClick={() => setInquirySent(true)}
            >
              <Send className="w-3 h-3 mr-1" />
              Send Inquiry
            </Button>
          ) : seller.inquiryStatus === "responded" ? (
            <Button size="sm" variant="outline" className="text-xs text-emerald-600 border-emerald-200">
              <MessageSquare className="w-3 h-3 mr-1" />
              View Response
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="text-xs" disabled>
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Inquiry Sent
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
  const uncontacted = sellers.filter((s) => s.inquiryStatus === "none");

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
    <div className="space-y-3 pt-2">
      {allVisible && uncontacted.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center justify-between"
        >
          <p className="text-xs text-muted-foreground">
            {uncontacted.length} sellers not yet contacted
          </p>
          <Button size="sm" variant="outline" className="text-xs">
            <Send className="w-3 h-3 mr-1" />
            Send Inquiry to All ({uncontacted.length})
          </Button>
        </motion.div>
      )}

      {sellers.slice(0, visibleCount).map((seller, i) => (
        <SellerCard key={seller.id} seller={seller} index={0} />
      ))}
      {animated && !allVisible && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
          Identifying seller {visibleCount + 1} of {sellers.length}...
        </div>
      )}
    </div>
  );
}
