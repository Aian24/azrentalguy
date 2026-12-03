"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Phone,
  ShieldAlert,
  Truck,
  ArrowLeft,
  Clock,
  Tag,
} from "lucide-react";
import {
  FLEET,
  COMPANY_INFO,
  EquipmentItem,
  getStoredFleet,
  fetchLiveFleet,
} from "@/lib/fleet";
import { getStoredSettings, DEFAULT_APP_SETTINGS, AppSettings } from "@/lib/settings";

interface EquipmentDetailViewProps {
  initialMachine: EquipmentItem;
}

export default function EquipmentDetailView({ initialMachine }: EquipmentDetailViewProps) {
  const [machine, setMachine] = useState<EquipmentItem>(initialMachine);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [imgIdx, setImgIdx] = useState(0);
  const [otherMachines, setOtherMachines] = useState<EquipmentItem[]>(
    FLEET.filter((f) => f.id !== initialMachine.id)
  );

  useEffect(() => {
    setSettings(getStoredSettings());
    const localList = getStoredFleet();
    const matchedLocal = localList.find((f) => f.id === initialMachine.id);
    if (matchedLocal) setMachine(matchedLocal);
    setOtherMachines(localList.filter((f) => f.id !== initialMachine.id));

    fetchLiveFleet().then((live) => {
      if (!live || live.length === 0) return;
      const found = live.find((f) => f.id === initialMachine.id);
      if (found) setMachine(found);
      setOtherMachines(live.filter((f) => f.id !== initialMachine.id));
    });
  }, [initialMachine.id]);

  const images =
    machine.images && machine.images.length > 0 ? machine.images : [machine.imageUrl];
  const activeImg = images[imgIdx % images.length];
  const isStudioCutout = machine.id === "jd-4044m" || machine.id === "wt5c";
  const isTrailer =
    machine.category === "Heavy Trailer" || machine.category === "Water Trailer";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
      {/* BACK BREADCRUMB */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/#Equipment"
          className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gray-600 hover:text-red-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Full Fleet</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="bg-red-600 text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full">
            {machine.category}
          </span>
          {machine.status === "maintenance" ? (
            <span className="bg-yellow-100 text-yellow-900 border border-yellow-300 text-xs font-black uppercase px-3 py-1 rounded-full">
              Scheduled Maintenance
            </span>
          ) : (
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-black uppercase px-3 py-1 rounded-full">
              Ready for Valley Delivery
            </span>
          )}
        </div>
      </div>

      {/* HERO SPLIT: PHOTO GALLERY + RATE & RESERVE PANEL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT GALLERY */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-white border-2 border-slate-200 shadow-sm flex items-center justify-center">
            <img
              src={activeImg}
              alt={`${machine.name} angle ${imgIdx + 1}`}
              className={`w-full h-full ${isStudioCutout ? "object-contain p-6" : "object-cover"}`}
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setImgIdx((prev) => (prev - 1 + images.length) % images.length)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-gray-900 border border-gray-200 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setImgIdx((prev) => (prev + 1) % images.length)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-gray-900 border border-gray-200 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setImgIdx(i)}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    imgIdx === i
                      ? "border-red-600 shadow-md"
                      : "border-slate-200 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={src} alt={`${machine.name} thumbnail ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT DETAILS & RATES */}
        <div className="lg:col-span-5 bg-slate-50 border-2 border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight leading-tight">
              {machine.name}
            </h1>
            <p className="text-sm text-gray-600 font-medium mt-2 leading-relaxed">
              {machine.description}
            </p>
          </div>

          {/* 3-TIER RATES */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-white border-2 border-slate-200 rounded-2xl p-3">
              <div className="text-[10px] font-black uppercase text-gray-500">Daily</div>
              <div className="text-xl font-black text-gray-950 mt-0.5">${machine.dailyRate}</div>
              <div className="text-[10px] font-bold text-gray-500">{isTrailer ? "Unlimited" : "8 hrs"}</div>
            </div>
            <div className="bg-red-50 border-2 border-red-600 rounded-2xl p-3">
              <div className="text-[10px] font-black uppercase text-red-600">Weekly</div>
              <div className="text-xl font-black text-red-600 mt-0.5">${machine.weeklyRate.toLocaleString()}</div>
              <div className="text-[10px] font-bold text-red-700">{isTrailer ? "Unlimited" : "40 hrs"}</div>
            </div>
            <div className="bg-white border-2 border-slate-200 rounded-2xl p-3">
              <div className="text-[10px] font-black uppercase text-gray-500">4-Week</div>
              <div className="text-xl font-black text-gray-950 mt-0.5">${machine.monthlyRate.toLocaleString()}</div>
              <div className="text-[10px] font-bold text-gray-500">{isTrailer ? "Unlimited" : "160 hrs"}</div>
            </div>
          </div>

          {/* QUICK HIGHLIGHTS */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2 text-gray-800 font-bold">
              <Truck className="w-4 h-4 text-red-600 shrink-0" />
              <span>${settings.deliveryFee} flat Valley-wide delivery &amp; pickup</span>
            </div>
            <div className="flex items-center gap-2 text-gray-800 font-bold">
              <Clock className="w-4 h-4 text-yellow-600 shrink-0" />
              <span>{machine.includedHours}</span>
            </div>
            {machine.requiresAZ811 && (
              <div className="flex items-center gap-2 text-red-800 font-bold bg-red-50 border border-red-200 rounded-xl p-2.5">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                <span>Arizona 811 Dig-Law (A.R.S. § 40-360.21) compliance required before digging.</span>
              </div>
            )}
          </div>

          {/* ATTACHMENTS */}
          {machine.availableAttachments && machine.availableAttachments.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-red-600" />
                <span>Optional Attachments</span>
              </div>
              {machine.availableAttachments.map((att, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs font-bold">
                  <span className="text-gray-900">{att.name}</span>
                  <span className="text-red-600">
                    +${att.dailyPrice}/day • +${att.weeklyPrice}/wk
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* ACTIONS */}
          <div className="space-y-2.5 pt-2">
            <Link
              href={`/book-now?equipment=${encodeURIComponent(machine.id)}`}
              className="btn-red w-full py-4 px-6 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
            >
              <CalendarCheck className="w-4 h-4 text-white" />
              <span>Lock 48-Hr Hold for This Unit</span>
            </Link>

            <a
              href={`tel:${COMPANY_INFO.phoneRaw}`}
              className="btn-yellow w-full py-3.5 px-6 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider text-gray-950 inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <Phone className="w-4 h-4 text-gray-950" />
              <span>Call Dispatch {COMPANY_INFO.phone}</span>
            </a>
          </div>
        </div>
      </div>

      {/* FULL SPECS + FEATURES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
          <h2 className="text-xl font-black text-gray-950 mb-4 border-b border-slate-200 pb-3">
            Full Factory Technical Specifications
          </h2>
          <div className="space-y-2 text-xs sm:text-sm">
            {(machine.fullSpecs || [
              { label: "Engine / Power", value: machine.engineSpecs },
              { label: "Operating Weight / Cap", value: machine.operatingWeight },
              { label: "Operating Allowance", value: machine.includedHours },
              { label: "Overtime Rate", value: `$${machine.overtimeRate}.00 / hr` },
            ]).map((spec, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 px-3.5 rounded-xl bg-slate-50 border border-slate-100"
              >
                <span className="text-gray-500 font-bold">{spec.label}</span>
                <span className="text-gray-950 font-black sm:text-right">{spec.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border-2 border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-5">
          <h2 className="text-xl font-black text-gray-950 border-b border-slate-200 pb-3">
            Key Capabilities &amp; Jobsite Notes
          </h2>
          <ul className="space-y-3 text-xs sm:text-sm">
            {machine.keyFeatures.map((feat, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-gray-800 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-slate-200 text-xs text-gray-600 font-medium space-y-1.5">
            <p>
              <strong>Need towing requirements?</strong> Check our{" "}
              <Link href="/service-area" className="text-red-600 font-black hover:underline">
                Delivery Zone &amp; Towing Specs Guide
              </Link>
              .
            </p>
            <p>
              <strong>Have a booking ID?</strong> Check status anytime in our{" "}
              <Link href="/track" className="text-red-600 font-black hover:underline">
                Reservation Tracker
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      {/* OTHER FLEET UNITS */}
      <div className="pt-4 border-t border-slate-200">
        <h2 className="text-xl sm:text-2xl font-black text-gray-950 mb-5">
          Explore Other Fleet Equipment
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {otherMachines.map((m) => (
            <Link
              key={m.id}
              href={`/equipment/${m.slug}`}
              className="bg-slate-50 border-2 border-slate-200 hover:border-red-600 rounded-2xl p-4 flex flex-col justify-between transition-all group"
            >
              <div>
                <div className="aspect-[4/3] bg-white rounded-xl overflow-hidden border border-slate-200 mb-3 flex items-center justify-center">
                  <img
                    src={m.imageUrl}
                    alt={m.name}
                    className={`w-full h-full ${
                      m.id === "jd-4044m" || m.id === "wt5c" ? "object-contain p-3" : "object-cover"
                    } group-hover:scale-105 transition-transform`}
                  />
                </div>
                <span className="text-[10px] font-black uppercase text-red-600">{m.category}</span>
                <h3 className="text-sm font-black text-gray-950 mt-0.5 line-clamp-2">{m.name}</h3>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-black">
                <span className="text-gray-950">${m.dailyRate}/day</span>
                <span className="text-red-600">${m.weeklyRate}/wk</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

