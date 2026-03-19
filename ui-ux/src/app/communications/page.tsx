"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Send,
  ChevronDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Building2,
  MapPin,
  Mail,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ── Mock communications data ──────────────────────────────────────────────────

interface SellerMessage {
  from: "us" | "seller";
  time: string;
  text: string;
}

interface SellerComm {
  id: string;
  name: string;
  email: string;
  city: string;
  businessType: string;
  status: "sent" | "responded";
  sentAt: string;
  messages: SellerMessage[];
}

interface SessionComm {
  sessionId: string;
  prompt: string;
  sellers: SellerComm[];
}

const commsData: SessionComm[] = [
  {
    sessionId: "sess-001",
    prompt: "Spindle bearing for Biesse Rover B 7.65 CNC — SKF 7014 CDGA/P4A",
    sellers: [
      {
        id: "ps-001",
        name: "Koyo Bearings India (JTEKT)",
        email: "industrial@koyo.in",
        city: "Bangalore",
        businessType: "Manufacturer",
        status: "sent",
        sentAt: "2026-03-18T09:45:00Z",
        messages: [
          {
            from: "us",
            time: "2026-03-18T09:45",
            text: "Dear Koyo Bearings India,\n\nWe are Biesse India and urgently require 2 units of angular contact ball bearing — SKF 7014 CDGA/P4A or equivalent (70×110×20mm, P4 precision class, 15° contact angle).\n\nCould you please share availability, pricing, and lead time?\n\nRegards,\nProcurement Team, Biesse India",
          },
        ],
      },
      {
        id: "ps-002",
        name: "FAG / Schaeffler India",
        email: "industrial-sales@schaeffler.co.in",
        city: "Pune",
        businessType: "Manufacturer",
        status: "responded",
        sentAt: "2026-03-18T09:46:00Z",
        messages: [
          {
            from: "us",
            time: "2026-03-18T09:46",
            text: "Dear Schaeffler India,\n\nWe urgently need 2 units of angular contact ball bearing equivalent to SKF 7014 CDGA/P4A (70×110×20mm, ABEC 7 / P4, 15° contact angle) for a Biesse Rover B 7.65 CNC spindle.\n\nPlease confirm availability of FAG B7014-C-T-P4S or equivalent and share your best price and delivery timeline.\n\nRegards,\nProcurement Team, Biesse India",
          },
          {
            from: "seller",
            time: "2026-03-18T11:28",
            text: "Dear Team,\n\nThank you for reaching out. We have the FAG B7014-C-T-P4S in stock at our Pune warehouse — 6 units available.\n\nUnit price: ₹21,400 + GST (18%)\nLead time: Same-day dispatch, delivery in 1–2 business days to most locations.\n\nPlease share your GSTIN and shipping address to proceed with the invoice.\n\nBest regards,\nRajesh Kulkarni\nIndustrial Sales, Schaeffler India",
          },
        ],
      },
    ],
  },
  {
    sessionId: "sess-003",
    prompt: "Vacuum pump vanes for Becker VTLF 250 fitted in Biesse Rover A 1536",
    sellers: [
      {
        id: "bvp-001",
        name: "Becker Pumps India",
        email: "service@becker-india.com",
        city: "Mumbai",
        businessType: "Authorized Service",
        status: "sent",
        sentAt: "2026-03-16T12:00:00Z",
        messages: [
          {
            from: "us",
            time: "2026-03-16T12:00",
            text: "Dear Becker Pumps India,\n\nWe require replacement vanes for a Becker VTLF 250 vacuum pump fitted in our Biesse Rover A 1536 machine. Please share availability and pricing for a full vane kit.\n\nRegards,\nProcurement Team, Biesse India",
          },
        ],
      },
    ],
  },
];

// ── SellerThread component ────────────────────────────────────────────────────

function SellerThread({ seller }: { seller: SellerComm }) {
  const [expanded, setExpanded] = useState(seller.status === "responded");
  const [followUp, setFollowUp] = useState("");

  const statusConfig = {
    sent: { label: "Inquiry Sent", color: "text-blue-600 bg-blue-50 border-blue-200", icon: Send },
    responded: { label: "Response Received", color: "text-emerald-600 bg-emerald-50 border-emerald-200", icon: CheckCircle2 },
  };
  const sc = statusConfig[seller.status];

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      {/* Header */}
      <button
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-accent/30 transition-colors"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Building2 className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold">{seller.name}</p>
            <Badge variant="outline" className={cn("text-[10px]", sc.color)}>
              <sc.icon className="w-2.5 h-2.5 mr-0.5" />
              {sc.label}
            </Badge>
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {seller.city}
            </span>
            <span className="flex items-center gap-1">
              <Mail className="w-3 h-3" />
              {seller.email}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {seller.sentAt.slice(0, 10)}
            </span>
          </div>
        </div>
        <ChevronDown
          className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", expanded && "rotate-180")}
        />
      </button>

      {/* Thread */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t px-4 py-4 space-y-3">
              {seller.messages.map((msg, i) => (
                <div
                  key={i}
                  className={cn("flex", msg.from === "us" ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap",
                      msg.from === "us"
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted text-foreground rounded-tl-sm"
                    )}
                  >
                    {msg.text}
                    <p
                      className={cn(
                        "text-[10px] mt-1.5",
                        msg.from === "us" ? "text-primary-foreground/60 text-right" : "text-muted-foreground"
                      )}
                    >
                      {msg.time}
                    </p>
                  </div>
                </div>
              ))}

              {/* Follow-up input for responded sellers */}
              {seller.status === "responded" && (
                <div className="relative pt-2">
                  <input
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    placeholder="Write a follow-up..."
                    className="w-full rounded-xl border bg-background px-4 py-2.5 pr-10 text-sm outline-none focus:border-primary/30 transition-all placeholder:text-muted-foreground/50"
                  />
                  <button
                    disabled={!followUp.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function CommunicationsPage() {
  const [selectedId, setSelectedId] = useState("sess-001");
  const selected = commsData.find((s) => s.sessionId === selectedId);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="border-b px-6 py-4 shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-muted-foreground" />
          <h1 className="text-base font-semibold">Communications</h1>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          All seller inquiries, responses, and follow-ups in one place.
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">

        {/* Left: session list */}
        <div className="w-72 border-r overflow-y-auto shrink-0 p-2 space-y-1">
          {commsData.map((s) => {
            const responded = s.sellers.filter((x) => x.status === "responded").length;
            const isActive = s.sessionId === selectedId;
            return (
              <button
                key={s.sessionId}
                onClick={() => setSelectedId(s.sessionId)}
                className={cn(
                  "w-full text-left px-3 py-3 rounded-lg transition-colors",
                  isActive ? "bg-accent" : "hover:bg-accent/50"
                )}
              >
                <p className={cn("text-[13px] leading-snug line-clamp-2", isActive ? "text-foreground font-medium" : "text-muted-foreground")}>
                  {s.prompt}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    {s.sellers.length} seller{s.sellers.length !== 1 ? "s" : ""}
                  </span>
                  {responded > 0 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 text-emerald-600 bg-emerald-50 border border-emerald-100">
                      <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" />
                      {responded} replied
                    </Badge>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: seller threads */}
        <div className="flex-1 overflow-y-auto p-6">
          {selected && (
            <div className="max-w-2xl space-y-4">
              <div className="mb-5">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Search</p>
                <h2 className="text-sm font-medium leading-snug">{selected.prompt}</h2>
              </div>

              {selected.sellers.map((seller) => (
                <SellerThread key={seller.id} seller={seller} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
