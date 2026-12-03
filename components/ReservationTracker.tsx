"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  CheckCircle2,
  Clock,
  Truck,
  FileSignature,
  ShieldCheck,
  MapPin,
  Calendar,
  Phone,
  AlertCircle,
  CreditCard,
  ArrowRight,
} from "lucide-react";
import { COMPANY_INFO } from "@/lib/fleet";

interface TrackedReservation {
  id: string;
  equipmentId: string;
  equipmentName: string;
  customerName: string;
  companyName?: string;
  jobsiteAddress: string;
  startDate: string;
  endDate: string;
  bookingStatus: string;
  totalAmount: number;
  isSigned: boolean;
  auditHash?: string | null;
  dispatch?: {
    status: string;
    scheduledDate: string;
    scheduledTime: string;
    returnDate: string;
    driver: string;
    type: string;
  } | null;
  hold?: {
    hoursRemaining: number;
    signatureStatus: string;
    expires_at?: string;
  } | null;
  billing?: {
    paymentStatus: string;
    depositAmount: number;
    depositStatus: string;
    amountPaid: number;
  } | null;
}

export default function ReservationTracker() {
  const searchParams = useSearchParams();
  const initialRef = searchParams.get("ref") || "";

  const [refId, setRefId] = useState(initialRef);
  const [phoneLast4, setPhoneLast4] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reservation, setReservation] = useState<TrackedReservation | null>(null);

  useEffect(() => {
    if (initialRef) setRefId(initialRef);
  }, [initialRef]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanRef = refId.trim();
    const cleanDigits = phoneLast4.replace(/\D/g, "").slice(-4);

    if (!cleanRef) {
      setError("Please enter your booking or hold reference ID (e.g. AZR-700673).");
      return;
    }
    if (cleanDigits.length !== 4) {
      setError("Please enter the last 4 digits of the phone number used on the reservation.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/bookings?ref=${encodeURIComponent(cleanRef)}&phoneLast4=${encodeURIComponent(cleanDigits)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setReservation(null);
        setError(data.error || "Unable to find a matching reservation.");
      } else {
        setReservation(data.reservation);
      }
    } catch {
      setError("Network error looking up reservation. Please try again or call dispatch.");
    } finally {
      setLoading(false);
    }
  };

  const dispatchStatus = reservation?.dispatch?.status || "scheduled";
  const currentStep = (() => {
    if (!reservation) return 0;
    if (dispatchStatus === "completed" || reservation.bookingStatus === "completed") return 5;
    if (dispatchStatus === "on-site") return 4;
    if (dispatchStatus === "dispatched") return 3;
    if (reservation.isSigned) return 2;
    return 1;
  })();

  const steps = [
    { label: "Hold Confirmed", icon: Clock },
    { label: "Agreement Signed", icon: FileSignature },
    { label: "En Route", icon: Truck },
    { label: "On Jobsite", icon: MapPin },
    { label: "Completed", icon: CheckCircle2 },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* LOOKUP FORM CARD */}
      <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
        <form onSubmit={handleLookup} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-black uppercase tracking-wider text-gray-800 mb-2">
              Hold / Booking Reference ID
            </label>
            <input
              type="text"
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              placeholder="e.g. AZR-700673"
              className="w-full bg-white border-2 border-gray-200 rounded-xl px-4 py-3 text-sm font-black text-gray-950 placeholder-gray-400 focus:outline-none focus:border-red-600 uppercase"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-black uppercase tracking-wider text-gray-800 mb-2">
              Last 4 Digits of Phone
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={phoneLast4}
              onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="e.g. 5592"
              className="w-full bg-white border-2 border-gray-200 rounded-xl px-4 py-3 text-sm font-black text-gray-950 placeholder-gray-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="btn-red w-full py-3.5 px-5 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Search className="w-4 h-4 text-white" />
              <span>{loading ? "Checking..." : "Check Status"}</span>
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 p-4 rounded-xl bg-red-50 border-2 border-red-300 text-red-900 text-xs font-bold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* TRACKED RESERVATION DETAILS */}
      {reservation && (
        <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          {/* HEADER SUMMARY */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs font-black px-2.5 py-1 rounded bg-slate-900 text-white">
                  {reservation.id}
                </span>
                <span
                  className={`text-xs font-black uppercase px-2.5 py-1 rounded border ${
                    reservation.isSigned
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : "bg-yellow-50 text-yellow-900 border-yellow-300"
                  }`}
                >
                  {reservation.isSigned ? "Agreement Ratified" : "Pending Signature (48-Hr Hold)"}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-950">
                {reservation.equipmentName}
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 font-semibold mt-0.5">
                Reserved for <strong className="text-gray-950">{reservation.customerName}</strong>
                {reservation.companyName ? ` (${reservation.companyName})` : ""}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-[11px] font-bold uppercase text-gray-500">Estimated Rental Total</div>
              <div className="text-2xl sm:text-3xl font-black text-red-600">
                ${reservation.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* 5-STEP LIVE TIMELINE */}
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-gray-700 mb-3">
              Dispatch &amp; Contract Progress
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {steps.map((step, idx) => {
                const Icon = step.icon;
                const stepNum = idx + 1;
                const done = stepNum <= currentStep;
                return (
                  <div
                    key={step.label}
                    className={`p-3 rounded-2xl border-2 flex flex-col items-center text-center gap-1.5 transition-all ${
                      done
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                        : "bg-slate-50 border-slate-200 text-gray-400"
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${done ? "text-emerald-600" : "text-gray-400"}`} />
                    <span className="text-[11px] font-black uppercase leading-tight">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* DETAILS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-black text-gray-950 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-200">
                <Calendar className="w-4 h-4 text-red-600" />
                <span>Schedule &amp; Jobsite</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Rental Dates:</span>
                <span className="text-gray-950 font-black">
                  {reservation.startDate} → {reservation.endDate}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-gray-500 font-bold shrink-0">Delivery Site:</span>
                <span className="text-gray-950 font-bold text-right">{reservation.jobsiteAddress}</span>
              </div>
              {reservation.dispatch && (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500 font-bold">Dispatch Window:</span>
                    <span className="text-gray-950 font-black">
                      {reservation.dispatch.scheduledDate} @ {reservation.dispatch.scheduledTime}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 font-bold">Assigned Driver:</span>
                    <span className="text-gray-950 font-bold">{reservation.dispatch.driver}</span>
                  </div>
                </>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="font-black text-gray-950 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-200">
                <CreditCard className="w-4 h-4 text-yellow-600" />
                <span>Hold, Agreement &amp; Deposit</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">48-Hr Hold Status:</span>
                <span className="text-gray-950 font-black">
                  {reservation.isSigned
                    ? "Converted to Locked Contract"
                    : `${reservation.hold?.hoursRemaining ?? 48} hrs remaining`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Refundable Deposit:</span>
                <span className="text-gray-950 font-black">
                  ${(reservation.billing?.depositAmount ?? 500).toLocaleString()} (
                  {(reservation.billing?.depositStatus || "held").toUpperCase()})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 font-bold">Payment Status:</span>
                <span className="text-gray-950 font-black uppercase">
                  {(reservation.billing?.paymentStatus || "deposit_held").replace("_", " ")}
                </span>
              </div>
              {reservation.auditHash && (
                <div className="pt-1 text-[10px] font-mono text-gray-500 break-all">
                  <strong>SHA-256 Seal:</strong> {reservation.auditHash}
                </div>
              )}
            </div>
          </div>

          {/* CTA ACTIONS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <Link
              href={`/agreement/${encodeURIComponent(reservation.id)}`}
              className="btn-red w-full sm:w-auto px-6 py-3.5 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-md"
            >
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>
                {reservation.isSigned ? "View / Print Signed Agreement" : "Sign Digital Agreement Now"}
              </span>
              <ArrowRight className="w-4 h-4 text-white" />
            </Link>

            <a
              href={`tel:${COMPANY_INFO.phoneRaw}`}
              className="btn-yellow w-full sm:w-auto px-6 py-3.5 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider text-gray-950 inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Phone className="w-4 h-4 text-gray-950" />
              <span>Call Dispatch {COMPANY_INFO.phone}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

