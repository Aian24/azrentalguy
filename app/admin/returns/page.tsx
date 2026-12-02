"use client";

import React, { useState, useEffect } from "react";
import {
  Gauge,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Search,
  Fuel,
  Sparkles,
  Trash2,
  X,
  Truck,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";
import { FLEET, EquipmentItem } from "@/lib/fleet";
import { DispatchItem, getPhoenixDateStr, formatPhoenixShortDate } from "@/lib/admin-data";
import { showConfirm } from "@/lib/swal";

interface ReturnRecord {
  id: string;
  bookingId: string;
  equipmentId: string;
  equipmentName: string;
  customerName: string;
  recordType: "return" | "maintenance";
  returnDate: string;
  hoursOut: number;
  hoursIn: number;
  includedHoursAllowed: number;
  overtimeHours: number;
  overtimeFee: number;
  fuelFull: boolean;
  cleanedOk: boolean;
  extraCharges: number;
  depositRefunded: boolean;
  notes: string;
  inspectorName: string;
}

export default function AdminReturnsPage() {
  const [records, setRecords] = useState<ReturnRecord[]>([]);
  const [fleet, setFleet] = useState<EquipmentItem[]>(FLEET);
  const [dispatches, setDispatches] = useState<DispatchItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "return" | "maintenance">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [recordType, setRecordType] = useState<"return" | "maintenance">("return");
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [equipmentId, setEquipmentId] = useState(FLEET[0]?.id || "cat-259d3");
  const [customerName, setCustomerName] = useState("");
  const [returnDate, setReturnDate] = useState(getPhoenixDateStr(0));
  const [hoursOut, setHoursOut] = useState<number>(0);
  const [hoursIn, setHoursIn] = useState<number>(0);
  const [includedHoursAllowed, setIncludedHoursAllowed] = useState<number>(8);
  const [fuelFull, setFuelFull] = useState(true);
  const [cleanedOk, setCleanedOk] = useState(true);
  const [extraCharges, setExtraCharges] = useState<number>(0);
  const [depositRefunded, setDepositRefunded] = useState(true);
  const [inspectorName, setInspectorName] = useState("Yard Staff");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const fetchAll = async () => {
    try {
      const [resR, resF, resD] = await Promise.all([
        fetch("/api/returns", { cache: "no-store" }),
        fetch("/api/fleet", { cache: "no-store" }),
        fetch("/api/dispatch", { cache: "no-store" }),
      ]);

      if (resR.ok) {
        const dr = await resR.json();
        if (Array.isArray(dr.returns)) setRecords(dr.returns);
      }
      if (resF.ok) {
        const df = await resF.json();
        if (Array.isArray(df.fleet) && df.fleet.length > 0) setFleet(df.fleet);
      }
      if (resD.ok) {
        const dd = await resD.json();
        if (Array.isArray(dd.dispatches)) setDispatches(dd.dispatches);
      }
    } catch (err) {
      console.error("Returns sync error:", err);
    }
  };

  useEffect(() => {
    fetchAll();
    window.addEventListener("admin_data_updated", fetchAll);
    return () => window.removeEventListener("admin_data_updated", fetchAll);
  }, []);

  const calcAllowedHours = (eqId: string, startStr?: string, endStr?: string) => {
    const unit = fleet.find((f) => f.id === eqId);
    if (unit && (unit.category === "Water Trailer" || unit.category === "Heavy Trailer")) {
      return 0; // Unlimited
    }
    if (!startStr || !endStr) return 8;
    const ms = new Date(endStr + "T00:00:00Z").getTime() - new Date(startStr + "T00:00:00Z").getTime();
    const days = Math.max(1, Math.round(ms / 86400000));
    if (days >= 28) return Math.floor(days / 28) * 160 + (days % 28) * 8;
    if (days >= 7) return Math.floor(days / 7) * 40 + (days % 7) * 8;
    return days * 8;
  };

  const openReturnModal = (mode: "return" | "maintenance", prefillEqId?: string) => {
    setRecordType(mode);
    setReturnDate(getPhoenixDateStr(0));
    setFuelFull(true);
    setCleanedOk(true);
    setExtraCharges(0);
    setDepositRefunded(true);
    setNotes("");

    if (mode === "return" && dispatches.length > 0) {
      const openRun = dispatches.find((d) => d.status !== "completed") || dispatches[0];
      const machine = fleet.find((f) => f.id === (prefillEqId || openRun.equipmentId));
      const baseHrs = Number(machine?.engineHours || 0);
      setSelectedBookingId(openRun.id);
      setEquipmentId(openRun.equipmentId);
      setCustomerName(openRun.customerName);
      setHoursOut(baseHrs);
      setHoursIn(baseHrs + 4);
      setIncludedHoursAllowed(
        calcAllowedHours(openRun.equipmentId, openRun.scheduledDate, openRun.returnDate)
      );
    } else {
      const targetId = prefillEqId || fleet[0]?.id || "cat-259d3";
      const machine = fleet.find((f) => f.id === targetId);
      const baseHrs = Number(machine?.engineHours || 0);
      setSelectedBookingId("");
      setEquipmentId(targetId);
      setCustomerName(mode === "maintenance" ? "In-House Yard Service" : "");
      setHoursOut(baseHrs);
      setHoursIn(baseHrs);
      setIncludedHoursAllowed(mode === "maintenance" ? 0 : 8);
      if (mode === "maintenance") {
        setNotes("250-hr preventive service: engine oil, hydraulic inspection & grease points.");
      }
    }

    setIsModalOpen(true);
  };

  const handleSelectBooking = (bId: string) => {
    setSelectedBookingId(bId);
    const run = dispatches.find((d) => d.id === bId);
    if (run) {
      const machine = fleet.find((f) => f.id === run.equipmentId);
      const baseHrs = Number(machine?.engineHours || 0);
      setEquipmentId(run.equipmentId);
      setCustomerName(run.customerName);
      setHoursOut(baseHrs);
      setHoursIn(baseHrs);
      setIncludedHoursAllowed(
        calcAllowedHours(run.equipmentId, run.scheduledDate, run.returnDate)
      );
    }
  };

  const hoursUsed = Math.max(0, Number((hoursIn - hoursOut).toFixed(1)));
  const previewOvertimeHrs =
    recordType === "return" && includedHoursAllowed > 0
      ? Math.max(0, Number((hoursUsed - includedHoursAllowed).toFixed(1)))
      : 0;
  const previewOvertimeFee = Number((previewOvertimeHrs * 75).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const machine = fleet.find((f) => f.id === equipmentId);

    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recordType,
          bookingId: selectedBookingId || null,
          equipmentId,
          equipmentName: machine?.name || equipmentId,
          customerName: customerName || (recordType === "maintenance" ? "In-House Service" : "Customer"),
          returnDate,
          hoursOut,
          hoursIn,
          includedHoursAllowed,
          overtimeHours: previewOvertimeHrs,
          overtimeFee: previewOvertimeFee,
          fuelFull,
          cleanedOk,
          extraCharges,
          depositRefunded,
          notes,
          inspectorName,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save return");

      showNotice(
        recordType === "maintenance"
          ? `Maintenance service logged for ${machine?.name}!`
          : `Return checked in for ${machine?.name} — dispatch & billing updated!`
      );
      setIsModalOpen(false);
      await fetchAll();
      window.dispatchEvent(new Event("admin_data_updated"));
    } catch (err: any) {
      showNotice(err?.message || "Failed to save inspection log");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (rec: ReturnRecord) => {
    const resConfirm = await showConfirm({
      title: `Delete Log ${rec.id}?`,
      text: `Remove this ${rec.recordType} record for ${rec.equipmentName}?`,
      icon: "warning",
      confirmButtonText: "Delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#CA021E",
    });
    if (!resConfirm.isConfirmed) return;

    try {
      const res = await fetch(`/api/returns?id=${encodeURIComponent(rec.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRecords((prev) => prev.filter((r) => r.id !== rec.id));
        showNotice(`Removed log ${rec.id}`);
      }
    } catch {}
  };

  const returnCount = records.filter((r) => r.recordType === "return").length;
  const serviceCount = records.filter((r) => r.recordType === "maintenance").length;
  const totalOvertimeAndFees = records.reduce(
    (sum, r) => sum + Number(r.overtimeFee || 0) + Number(r.extraCharges || 0),
    0
  );

  const filtered = records.filter((r) => {
    const matchesType = typeFilter === "all" || r.recordType === typeFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      r.id.toLowerCase().includes(q) ||
      r.equipmentName.toLowerCase().includes(q) ||
      r.customerName.toLowerCase().includes(q) ||
      r.bookingId.toLowerCase().includes(q) ||
      r.notes.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const totalPages = Math.ceil(filtered.length / rowsPerPage) || 1;
  const displayed = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  return (
    <div className="space-y-6 font-sans text-gray-900 pb-12">
      {notice && (
        <div className="fixed top-16 right-6 z-50 bg-red-600 text-white font-bold px-4 py-2.5 rounded shadow-lg text-sm flex items-center gap-2 border border-yellow-400 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-yellow-300" />
          <span>{notice}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="bg-white border border-gray-200 p-5 rounded-lg flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-950 tracking-tight flex items-center gap-2">
            <Gauge className="w-6 h-6 text-red-600" />
            Yard Returns, Hour-Meter &amp; Maintenance
          </h1>
          <p className="text-sm text-gray-500 font-medium">
            Check in returning units, calculate $75/hr overtime, verify fuel/cleaning, and track 250-hr service.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openReturnModal("maintenance")}
            className="h-10 bg-yellow-500 hover:bg-yellow-600 text-gray-950 font-black px-4 rounded text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Log Maintenance</span>
          </button>

          <button
            type="button"
            onClick={() => openReturnModal("return")}
            className="h-10 bg-red-600 hover:bg-red-700 text-white font-bold px-4 rounded text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Machine Return</span>
          </button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setTypeFilter("all")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            typeFilter === "all" ? "border-gray-900" : "border-gray-200"
          }`}
        >
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
            Total Yard Logs
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{records.length}</div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">Returns + service logs</span>
        </div>

        <div
          onClick={() => setTypeFilter("return")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            typeFilter === "return" ? "border-red-600 bg-red-50/20" : "border-red-500"
          }`}
        >
          <span className="text-xs font-bold text-red-700 uppercase tracking-wider block">
            Machine Returns
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{returnCount}</div>
          <span className="text-xs font-bold text-red-600 block mt-1">Checked back into yard</span>
        </div>

        <div
          onClick={() => setTypeFilter("maintenance")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            typeFilter === "maintenance" ? "border-yellow-500 bg-yellow-50/20" : "border-yellow-500"
          }`}
        >
          <span className="text-xs font-bold text-yellow-800 uppercase tracking-wider block">
            Service Logs
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{serviceCount}</div>
          <span className="text-xs font-bold text-yellow-800 block mt-1">Preventive maintenance</span>
        </div>

        <div className="bg-white border-2 border-emerald-400 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">
            Overtime &amp; Extra Fees
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${totalOvertimeAndFees.toLocaleString()}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">$75/hr overtime + fuel</span>
        </div>
      </div>

      {/* LIVE FLEET HOUR METER & 250-HR SERVICE TRACKER */}
      <div className="bg-white border border-gray-200 rounded-lg p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-base font-black text-gray-950 flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-600" />
              Fleet Hour-Meter &amp; 250-Hr Service Health
            </h2>
            <p className="text-xs text-gray-500">
              Engine hours update automatically whenever a unit returns from rent.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {fleet.map((unit) => {
            const isTrailer =
              unit.category === "Water Trailer" || unit.category === "Heavy Trailer";
            const currentHrs = Number(unit.engineHours || 0);
            const interval = 250;
            const mod = currentHrs % interval;
            const remaining = isTrailer ? null : Number((interval - mod).toFixed(1));
            const pct = isTrailer ? 0 : Math.min(100, Math.round((mod / interval) * 100));
            const serviceDueSoon = remaining !== null && remaining <= 25 && currentHrs > 0;

            return (
              <div
                key={unit.id}
                className="bg-gray-50 border border-gray-200 rounded-lg p-3 flex flex-col justify-between space-y-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-red-600">
                      {unit.category}
                    </span>
                    {serviceDueSoon && (
                      <span className="text-[10px] font-black bg-red-600 text-white px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Service Due
                      </span>
                    )}
                  </div>
                  <div className="font-black text-gray-950 text-xs truncate mt-0.5" title={unit.name}>
                    {unit.name}
                  </div>
                </div>

                {!isTrailer ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 font-semibold">Meter:</span>
                      <span className="font-mono font-black text-gray-950">{currentHrs} hrs</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          serviceDueSoon ? "bg-red-600" : "bg-emerald-600"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-gray-500 block">
                      {remaining} hrs until next 250h service
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] text-gray-500 font-medium py-2">
                    Non-metered trailer (DOT axles/brakes inspection)
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => openReturnModal("maintenance", unit.id)}
                  className="w-full py-1.5 bg-white hover:bg-yellow-50 border border-gray-300 rounded text-[11px] font-bold text-gray-800 cursor-pointer transition-colors"
                >
                  Log Service Check
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* RETURNS & INSPECTIONS DATA TABLE */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search return ID, booking #, equipment, customer..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full pl-9 pr-3 border border-gray-300 rounded text-xs focus:border-red-600 focus:outline-none bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="h-9 px-3 border border-gray-300 rounded text-xs font-bold bg-white text-gray-800 focus:border-red-600 focus:outline-none cursor-pointer"
          >
            <option value="all">All Logs ({records.length})</option>
            <option value="return">Machine Returns ({returnCount})</option>
            <option value="maintenance">Maintenance ({serviceCount})</option>
          </select>

          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium ml-auto">
            <span>Show</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-9 px-2 border border-gray-300 rounded font-bold bg-white text-gray-900 text-xs cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>entries</span>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-gray-100 text-gray-700 text-xs font-bold uppercase tracking-wider border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Log #</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Machine Unit</th>
                <th className="py-3 px-4">Customer / Booking</th>
                <th className="py-3 px-4">Hour Meter (Out → In)</th>
                <th className="py-3 px-4">Checklist</th>
                <th className="py-3 px-4 text-right">Overtime + Fees</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {displayed.map((rec) => (
                <tr key={rec.id} className="hover:bg-yellow-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-bold text-xs text-gray-800 whitespace-nowrap">
                    <div>{rec.id}</div>
                    <div className="text-[11px] font-sans text-gray-500">
                      {formatPhoenixShortDate(rec.returnDate)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold uppercase border ${
                        rec.recordType === "maintenance"
                          ? "bg-yellow-100 text-yellow-950 border-yellow-400"
                          : "bg-red-50 text-red-800 border-red-300"
                      }`}
                    >
                      {rec.recordType}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-gray-900 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>{rec.equipmentName}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-bold text-gray-950">{rec.customerName}</div>
                    {rec.bookingId && (
                      <div className="font-mono text-gray-500 text-[11px]">#{rec.bookingId}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-gray-800 whitespace-nowrap">
                    {rec.hoursOut} → {rec.hoursIn} hrs
                    {rec.overtimeHours > 0 && (
                      <span className="block text-[10px] font-sans font-black text-red-600">
                        +{rec.overtimeHours}h overtime
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                          rec.fuelFull ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        <Fuel className="w-3 h-3" />
                        {rec.fuelFull ? "Fuel Full" : "Low Fuel"}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                          rec.cleanedOk ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        {rec.cleanedOk ? "Clean" : "Needs Wash"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-black text-gray-950 text-sm whitespace-nowrap">
                    ${(rec.overtimeFee + rec.extraCharges).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleDelete(rec)}
                      className="p-1.5 bg-white hover:bg-red-50 text-gray-500 hover:text-red-700 border border-gray-300 rounded cursor-pointer"
                      title="Delete inspection record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}

              {displayed.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400 font-medium text-sm">
                    No return or maintenance logs yet. Click &ldquo;Log Machine Return&rdquo; above to check in a unit.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="md:hidden divide-y divide-gray-200">
          {displayed.map((rec) => (
            <div key={rec.id} className="p-3.5 space-y-2 bg-white text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono font-bold text-gray-500">{rec.id} • {rec.returnDate}</span>
                  <div className="font-black text-gray-950 text-sm">{rec.equipmentName}</div>
                  <div className="text-gray-600">{rec.customerName}</div>
                </div>
                <span className="font-black text-red-600 text-sm">
                  ${(rec.overtimeFee + rec.extraCharges).toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono font-bold">
                  {rec.hoursOut} → {rec.hoursIn} hrs
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(rec)}
                  className="p-1 border border-gray-300 rounded text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* PAGINATION */}
        <div className="p-4 border-t border-gray-200 bg-gray-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs font-semibold text-gray-600">
            Showing {filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{" "}
            {Math.min(currentPage * rowsPerPage, filtered.length)} of {filtered.length} logs
          </span>
          <div className="inline-flex items-center gap-1.5 bg-white p-1 rounded-lg border border-gray-300">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded font-bold text-xs disabled:opacity-30 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-3 py-1 bg-gray-100 rounded font-black text-xs">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded font-bold text-xs disabled:opacity-30 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* LOG RETURN / MAINTENANCE MODAL */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-gray-900/60 flex items-center justify-center p-4"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="bg-white border-2 border-red-600 rounded-xl max-w-xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between border-b-2 border-yellow-500">
              <div>
                <h3 className="text-base font-black">
                  {recordType === "maintenance"
                    ? "Log Preventive Maintenance / Service"
                    : "Log Machine Return & Hour-Meter Check-In"}
                </h3>
                <p className="text-xs text-red-100">
                  Updates machine hours and syncs overtime charges to Billing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded hover:bg-red-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {recordType === "return" && dispatches.length > 0 && (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Select Booking / Dispatch Run
                  </label>
                  <select
                    value={selectedBookingId}
                    onChange={(e) => handleSelectBooking(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded font-bold bg-white cursor-pointer"
                  >
                    <option value="">-- Standalone Check-In (No Booking Linked) --</option>
                    {dispatches.map((d) => (
                      <option key={d.id} value={d.id}>
                        #{d.id} — {d.customerName} ({d.equipmentName}) [{d.status}]
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Machine Unit</label>
                  <select
                    value={equipmentId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setEquipmentId(nextId);
                      const unit = fleet.find((f) => f.id === nextId);
                      const base = Number(unit?.engineHours || 0);
                      setHoursOut(base);
                      setHoursIn(base);
                      setIncludedHoursAllowed(calcAllowedHours(nextId));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded font-bold bg-white cursor-pointer"
                  >
                    {fleet.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Inspection Date</label>
                  <input
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Customer / Reference</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer or technician name"
                    className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Yard Inspector</label>
                  <input
                    type="text"
                    value={inspectorName}
                    onChange={(e) => setInspectorName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Meter Out (hrs)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={hoursOut}
                    onChange={(e) => setHoursOut(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded font-mono font-bold bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Meter In (hrs)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={hoursIn}
                    onChange={(e) => setHoursIn(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded font-mono font-bold bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-600 mb-1">Allowed Hrs (0=Unlim)</label>
                  <input
                    type="number"
                    step="1"
                    value={includedHoursAllowed}
                    onChange={(e) => setIncludedHoursAllowed(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded font-mono font-bold bg-white"
                  />
                </div>
              </div>

              {recordType === "return" && (
                <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 flex items-center justify-between">
                  <div>
                    <span className="font-black text-gray-950 block">
                      Hours Used: {hoursUsed} hrs • Overtime: {previewOvertimeHrs} hrs
                    </span>
                    <span className="text-[11px] text-gray-600">
                      Overtime billed at $75.00/hr above {includedHoursAllowed || "Unlimited"} allowed hours
                    </span>
                  </div>
                  <span className="text-base font-black text-red-600">
                    +${previewOvertimeFee.toLocaleString()}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex items-center gap-2 font-bold text-gray-800 cursor-pointer bg-gray-50 p-2.5 rounded border border-gray-200">
                  <input
                    type="checkbox"
                    checked={fuelFull}
                    onChange={(e) => setFuelFull(e.target.checked)}
                    className="w-4 h-4 accent-red-600"
                  />
                  <span>Fuel 100% Full</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-gray-800 cursor-pointer bg-gray-50 p-2.5 rounded border border-gray-200">
                  <input
                    type="checkbox"
                    checked={cleanedOk}
                    onChange={(e) => setCleanedOk(e.target.checked)}
                    className="w-4 h-4 accent-red-600"
                  />
                  <span>Clean (No Slurry)</span>
                </label>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Extra Fuel/Wash Fee ($)</label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={extraCharges}
                    onChange={(e) => setExtraCharges(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 border border-gray-300 rounded font-bold bg-white"
                  />
                </div>
              </div>

              {recordType === "return" && (
                <label className="flex items-center gap-2 font-bold text-emerald-900 cursor-pointer bg-emerald-50 p-2.5 rounded border border-emerald-200">
                  <input
                    type="checkbox"
                    checked={depositRefunded}
                    onChange={(e) => setDepositRefunded(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>Approve $500 Security Deposit Hold Release upon settlement</span>
                </label>
              )}

              <div>
                <label className="block font-bold text-gray-700 mb-1">Inspection / Service Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Condition notes, tracks, bucket teeth, fluids checked..."
                  className="w-full px-3 py-2 border border-gray-300 rounded font-medium"
                />
              </div>

              <div className="pt-2 border-t border-gray-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 font-bold text-gray-800 rounded cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : recordType === "maintenance" ? "Save Service Log" : "Complete Check-In"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
