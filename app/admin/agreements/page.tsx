"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileSignature,
  ShieldCheck,
  Search,
  CheckCircle2,
  Clock,
  Copy,
  Send,
  ExternalLink,
  Eye,
  X,
  Phone,
  Printer,
  ChevronLeft,
  ChevronRight,
  Truck,
  AlertTriangle,
} from "lucide-react";
import { FLEET } from "@/lib/fleet";
import { formatPhoenixShortDate } from "@/lib/admin-data";

interface AgreementRecord {
  id: string;
  equipmentId: string;
  equipmentName: string;
  customerName: string;
  companyName: string;
  phone: string;
  email: string;
  jobsiteAddress: string;
  startDate: string;
  endDate: string;
  status: string;
  totalAmount: number;
  signatureData: string | null;
  auditHash: string | null;
  createdAt: string;
  requiresAZ811: boolean;
}

export default function AdminAgreementsPage() {
  const [agreements, setAgreements] = useState<AgreementRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "signed" | "pending">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedAgreement, setSelectedAgreement] = useState<AgreementRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  useEffect(() => {
    const fetchAgreements = async () => {
      try {
        const res = await fetch("/api/bookings", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const mapped: AgreementRecord[] = (data.bookings || []).map((b: any) => {
            const machine = FLEET.find((f) => f.id === b.equipmentId);
            return {
              id: b.id,
              equipmentId: b.equipmentId,
              equipmentName: b.equipmentName || machine?.name || "Equipment",
              customerName: b.customerName,
              companyName: b.companyName || "",
              phone: b.phone || "",
              email: b.email || "",
              jobsiteAddress: b.jobsiteAddress || "Phoenix, AZ",
              startDate: String(b.startDate || "").slice(0, 10),
              endDate: String(b.endDate || "").slice(0, 10),
              status: b.status || "reserved",
              totalAmount: Number(b.totalAmount || b.quotedAmount || 0),
              signatureData: b.signatureData || null,
              auditHash: b.auditHash || null,
              createdAt: b.created_at
                ? new Date(b.created_at).toISOString().slice(0, 10)
                : String(b.startDate || "").slice(0, 10),
              requiresAZ811: Boolean(machine?.requiresAZ811),
            };
          });
          setAgreements(mapped);
        }
      } catch (err) {
        console.error("Failed to fetch agreements:", err);
      }
    };

    fetchAgreements();
    window.addEventListener("admin_data_updated", fetchAgreements);
    return () => window.removeEventListener("admin_data_updated", fetchAgreements);
  }, []);

  const buildSigningPath = (rec: AgreementRecord) => {
    const params = new URLSearchParams({
      equipment: rec.equipmentId,
      start: rec.startDate,
      end: rec.endDate,
      name: rec.customerName,
      phone: rec.phone,
      email: rec.email,
      address: rec.jobsiteAddress,
    });
    return `/agreement/${encodeURIComponent(rec.id)}?${params.toString()}`;
  };

  const handleCopySigningLink = (rec: AgreementRecord) => {
    const path = buildSigningPath(rec);
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    navigator.clipboard.writeText(fullUrl);
    showNotice(`Signing link copied for #${rec.id} (${rec.customerName})`);
  };

  const handleSmsSigningLink = (rec: AgreementRecord) => {
    const path = buildSigningPath(rec);
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    const msg = `Hi ${rec.customerName}, please sign your AZ Rental Guy digital rental agreement for ${rec.equipmentName} (${rec.startDate} to ${rec.endDate}): ${fullUrl}`;
    const cleanPhone = rec.phone.replace(/[^0-9+]/g, "");
    if (cleanPhone && typeof window !== "undefined") {
      window.open(`sms:${cleanPhone}?body=${encodeURIComponent(msg)}`, "_self");
    } else {
      navigator.clipboard.writeText(fullUrl);
    }
    showNotice(`Prepared signing SMS for ${rec.customerName}`);
  };

  const isSignedRec = (rec: AgreementRecord) =>
    Boolean(rec.signatureData) || rec.status === "signed" || rec.status === "completed";

  const signedCount = agreements.filter(isSignedRec).length;
  const pendingCount = agreements.length - signedCount;
  const az811Count = agreements.filter((a) => a.requiresAZ811).length;

  const filtered = agreements.filter((rec) => {
    const signed = isSignedRec(rec);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "signed" && signed) ||
      (statusFilter === "pending" && !signed);

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      rec.id.toLowerCase().includes(q) ||
      rec.customerName.toLowerCase().includes(q) ||
      rec.companyName.toLowerCase().includes(q) ||
      rec.equipmentName.toLowerCase().includes(q) ||
      rec.phone.toLowerCase().includes(q) ||
      (rec.auditHash && rec.auditHash.toLowerCase().includes(q));

    return matchesStatus && matchesSearch;
  });

  const totalPages = Math.ceil(filtered.length / rowsPerPage) || 1;
  const displayed = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <div className="space-y-6 font-sans text-gray-900 pb-12">
      {/* TOAST */}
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
            <FileSignature className="w-6 h-6 text-red-600" />
            Rental Agreements &amp; Legal Vault
          </h1>
          <p className="text-sm text-gray-500 font-medium">
            SHA-256 ratified contracts, Arizona 811 A.R.S. § 40-360.21 disclosures, and signature links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="h-10 px-3.5 bg-emerald-50 border border-emerald-300 rounded flex items-center gap-2 text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span className="text-emerald-800 font-bold">Compliance:</span>
            <span className="font-black text-gray-950">SHA-256 Verified</span>
          </div>
        </div>
      </div>

      {/* KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => {
            setStatusFilter("all");
            setCurrentPage(1);
          }}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer transition-all hover:-translate-y-1 ${
            statusFilter === "all" ? "border-gray-900" : "border-gray-200"
          }`}
        >
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
            Total Contracts
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            {agreements.length}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">
            All booking agreements
          </span>
        </div>

        <div
          onClick={() => {
            setStatusFilter("signed");
            setCurrentPage(1);
          }}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer transition-all hover:-translate-y-1 ${
            statusFilter === "signed" ? "border-emerald-600 bg-emerald-50/20" : "border-emerald-400"
          }`}
        >
          <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">
            Signed &amp; Ratified
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            {signedCount}
          </div>
          <span className="text-xs font-bold text-emerald-700 block mt-1">
            Click to view signed
          </span>
        </div>

        <div
          onClick={() => {
            setStatusFilter("pending");
            setCurrentPage(1);
          }}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer transition-all hover:-translate-y-1 ${
            statusFilter === "pending" ? "border-red-600 bg-red-50/20" : "border-yellow-500"
          }`}
        >
          <span className="text-xs font-bold text-yellow-800 uppercase tracking-wider block">
            Pending Signature
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            {pendingCount}
          </div>
          <span className="text-xs font-bold text-red-600 block mt-1">
            Awaiting e-signature
          </span>
        </div>

        <div className="bg-white border-2 border-red-200 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-red-700 uppercase tracking-wider block">
            AZ 811 Covered Units
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            {az811Count}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">
            Excavation statutory disclosures
          </span>
        </div>
      </div>

      {/* DATA TABLE CARD */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        {/* TOOLBAR */}
        <div className="p-3.5 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search contract #, contractor, equipment, SHA-256 hash..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full pl-9 pr-3 border border-gray-300 rounded text-xs focus:border-red-600 focus:outline-none bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="h-9 px-3 border border-gray-300 rounded text-xs font-bold bg-white text-gray-800 focus:border-red-600 focus:outline-none cursor-pointer"
          >
            <option value="all">All Contracts ({agreements.length})</option>
            <option value="signed">Signed Only ({signedCount})</option>
            <option value="pending">Pending Signature ({pendingCount})</option>
          </select>

          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium ml-auto">
            <span>Show</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="h-9 px-2 border border-gray-300 rounded font-bold bg-white text-gray-900 focus:border-red-600 focus:outline-none text-xs cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>
        </div>

        {/* DESKTOP TABLE */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-gray-100 text-gray-700 text-xs font-bold uppercase tracking-wider border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">Contract #</th>
                <th className="py-3 px-4">Contractor</th>
                <th className="py-3 px-4">Equipment &amp; Compliance</th>
                <th className="py-3 px-4">Rental Dates</th>
                <th className="py-3 px-4">SHA-256 Seal</th>
                <th className="py-3 px-4">Signature</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {displayed.map((rec) => {
                const signed = isSignedRec(rec);
                return (
                  <tr
                    key={rec.id}
                    onClick={() => setSelectedAgreement(rec)}
                    className="transition-colors hover:bg-yellow-50/40 cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-800 text-xs whitespace-nowrap">
                      {rec.id}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-gray-950 block text-sm">
                        {rec.customerName}
                      </span>
                      {rec.companyName && (
                        <span className="text-xs text-gray-500 block">{rec.companyName}</span>
                      )}
                      <a
                        href={`tel:${rec.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-xs text-red-600 font-bold hover:underline block mt-0.5"
                      >
                        {rec.phone}
                      </a>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 text-xs flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        <span>{rec.equipmentName}</span>
                      </div>
                      {rec.requiresAZ811 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-yellow-100 text-yellow-900 border border-yellow-300 px-1.5 py-0.5 rounded mt-1">
                          <AlertTriangle className="w-3 h-3 text-yellow-700" />
                          AZ 811 Required
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-gray-700 whitespace-nowrap">
                      <div className="font-bold">
                        {formatPhoenixShortDate(rec.startDate)} → {formatPhoenixShortDate(rec.endDate)}
                      </div>
                      <div className="text-gray-500 font-semibold">
                        ${rec.totalAmount.toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">
                      {rec.auditHash ? (
                        <span
                          title={rec.auditHash}
                          className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-gray-800 font-bold"
                        >
                          {rec.auditHash.slice(0, 12)}…
                        </span>
                      ) : (
                        <span className="text-gray-400 italic">Not locked</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {signed ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-400 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Signed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-yellow-100 text-yellow-950 border border-yellow-400 text-xs font-bold">
                          <Clock className="w-3.5 h-3.5 text-yellow-700" />
                          <span>Pending</span>
                        </span>
                      )}
                    </td>
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedAgreement(rec)}
                          className="px-2.5 py-1.5 bg-gray-100 hover:bg-yellow-50 text-gray-800 text-xs font-bold rounded border border-gray-300 inline-flex items-center gap-1 cursor-pointer"
                          title="Inspect signature & SHA-256 seal"
                        >
                          <Eye className="w-3.5 h-3.5 text-red-600" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySigningLink(rec)}
                          className="p-1.5 bg-white hover:bg-yellow-50 text-gray-600 hover:text-yellow-800 rounded border border-gray-300 inline-flex items-center cursor-pointer"
                          title="Copy customer signing URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {!signed && rec.phone && (
                          <button
                            type="button"
                            onClick={() => handleSmsSigningLink(rec)}
                            className="p-1.5 bg-yellow-500 hover:bg-yellow-600 text-gray-950 rounded border border-yellow-600 inline-flex items-center cursor-pointer"
                            title="Text signing link via SMS"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Link
                          href={buildSigningPath(rec)}
                          target="_blank"
                          className="p-1.5 bg-white hover:bg-red-50 text-gray-600 hover:text-red-700 rounded border border-gray-300 inline-flex items-center"
                          title="Open full agreement page"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {displayed.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400 font-medium text-sm">
                    No rental agreements match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="md:hidden divide-y divide-gray-200">
          {displayed.map((rec) => {
            const signed = isSignedRec(rec);
            return (
              <div key={rec.id} className="p-3.5 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-gray-500 text-xs">{rec.id}</span>
                    <div className="font-black text-gray-950 text-sm">{rec.customerName}</div>
                    <div className="text-xs text-gray-600 font-medium">{rec.equipmentName}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      signed
                        ? "bg-emerald-100 text-emerald-900 border-emerald-400"
                        : "bg-yellow-100 text-yellow-950 border-yellow-400"
                    }`}
                  >
                    {signed ? "Signed" : "Pending"}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="font-bold text-gray-800">
                    {formatPhoenixShortDate(rec.startDate)} → {formatPhoenixShortDate(rec.endDate)} • $
                    {rec.totalAmount.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedAgreement(rec)}
                      className="px-2.5 py-1 bg-gray-100 border border-gray-300 rounded font-bold text-xs cursor-pointer"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopySigningLink(rec)}
                      className="p-1.5 bg-white border border-gray-300 rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* PAGINATION */}
        <div className="p-4 border-t border-gray-200 bg-gray-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs font-semibold text-gray-600">
            Showing{" "}
            <strong className="text-gray-950">
              {filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1}
            </strong>{" "}
            to{" "}
            <strong className="text-gray-950">
              {Math.min(currentPage * rowsPerPage, filtered.length)}
            </strong>{" "}
            of <strong className="text-gray-950">{filtered.length}</strong> agreements
          </span>

          <div className="inline-flex items-center gap-1.5 bg-white p-1 rounded-lg border border-gray-300 shadow-2xs">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md font-bold text-xs bg-white hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="px-3 py-1 rounded-md bg-gray-100 text-gray-950 font-black text-xs">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md font-bold text-xs bg-white hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* LEGAL INSPECTION & SIGNATURE PREVIEW MODAL */}
      {selectedAgreement && (
        <div
          className="fixed inset-0 z-50 bg-gray-900/60 flex items-center justify-center p-4"
          onClick={() => setSelectedAgreement(null)}
        >
          <div
            className="bg-white border-2 border-yellow-500 rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between border-b-2 border-yellow-500">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-yellow-300 block">
                  Legal Contract #{selectedAgreement.id}
                </span>
                <h3 className="text-lg font-black">
                  {selectedAgreement.customerName} — {selectedAgreement.equipmentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAgreement(null)}
                className="p-1 text-white/80 hover:text-white rounded hover:bg-red-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50 border border-gray-200 rounded-lg p-3">
                <div>
                  <span className="text-gray-500 block">Status</span>
                  <strong className="text-gray-950 uppercase">
                    {isSignedRec(selectedAgreement) ? "Signed" : "Pending"}
                  </strong>
                </div>
                <div>
                  <span className="text-gray-500 block">Dates</span>
                  <strong className="text-gray-950">
                    {selectedAgreement.startDate} → {selectedAgreement.endDate}
                  </strong>
                </div>
                <div>
                  <span className="text-gray-500 block">Total Locked</span>
                  <strong className="text-red-600">
                    ${selectedAgreement.totalAmount.toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span className="text-gray-500 block">Contact Phone</span>
                  <a href={`tel:${selectedAgreement.phone}`} className="font-bold text-red-600 flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {selectedAgreement.phone}
                  </a>
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-1">
                <span className="font-bold text-gray-700 block">Jobsite Delivery Address</span>
                <p className="font-semibold text-gray-950">{selectedAgreement.jobsiteAddress}</p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                <span className="font-bold text-gray-700 block">
                  SHA-256 Cryptographic Audit Seal
                </span>
                <code className="block font-mono text-[11px] break-all text-red-700 bg-white p-2 rounded border border-slate-200">
                  {selectedAgreement.auditHash || "Pending signature completion"}
                </code>
              </div>

              <div className="border border-gray-200 rounded-lg p-3 space-y-2">
                <span className="font-bold text-gray-700 block">Captured E-Signature</span>
                {selectedAgreement.signatureData ? (
                  <div className="bg-white border border-dashed border-gray-300 rounded p-3 flex items-center justify-center">
                    <img
                      src={selectedAgreement.signatureData}
                      alt={`Signature for ${selectedAgreement.id}`}
                      className="max-h-32 object-contain"
                    />
                  </div>
                ) : (
                  <div className="bg-yellow-50 border border-yellow-200 rounded p-4 text-center text-yellow-900 font-semibold">
                    Customer has not signed yet. Use &ldquo;Copy Signing Link&rdquo; or &ldquo;Send SMS&rdquo; below.
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopySigningLink(selectedAgreement)}
                  className="px-3 py-1.5 bg-white hover:bg-yellow-50 border border-gray-300 text-gray-800 font-bold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Signing Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSmsSigningLink(selectedAgreement)}
                  className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-600 text-gray-950 font-bold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Text Link</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <Link
                  href={buildSigningPath(selectedAgreement)}
                  target="_blank"
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded text-xs inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Full Contract</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
