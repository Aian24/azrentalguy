"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Award,
  Plus,
  X,
  Save,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import PhoneInLeadModal from "@/components/admin/PhoneInLeadModal";
import { PipelineLead } from "@/lib/admin-data";

interface CustomerProfile {
  phoneKey: string;
  customerName: string;
  companyName: string;
  phone: string;
  email: string;
  primaryAddress: string;
  coiVerified: boolean;
  vipContractor: boolean;
  notes: string;
  totalRentals: number;
  signedContracts: number;
  totalLeads: number;
  lifetimeSpend: number;
  lastEquipment: string;
  lastDate: string;
  history: {
    id: string;
    kind: "booking" | "lead";
    equipmentName: string;
    startDate: string;
    endDate: string;
    amount: number;
    status: string;
  }[];
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<"all" | "repeat" | "vip" | "coi">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [quickBookCustomer, setQuickBookCustomer] = useState<CustomerProfile | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const fetchCustomers = async () => {
    try {
      const res = await fetch("/api/customers", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.customers)) setCustomers(data.customers);
      }
    } catch (err) {
      console.error("Failed to fetch customers:", err);
    }
  };

  useEffect(() => {
    fetchCustomers();
    window.addEventListener("admin_data_updated", fetchCustomers);
    return () => window.removeEventListener("admin_data_updated", fetchCustomers);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setIsSaving(true);

    try {
      const res = await fetch("/api/customers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selectedCustomer),
      });
      if (!res.ok) throw new Error("Save failed");
      setCustomers((prev) =>
        prev.map((c) => (c.phoneKey === selectedCustomer.phoneKey ? selectedCustomer : c))
      );
      showNotice(`Saved contractor profile for ${selectedCustomer.customerName}`);
      setSelectedCustomer(null);
    } catch {
      showNotice("Failed to save contractor profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickLeadCreated = async (newLead: PipelineLead) => {
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLead),
      });
      showNotice(`New quote/lead created for ${newLead.customerName} in Pipeline!`);
      window.dispatchEvent(new Event("admin_data_updated"));
    } catch {
      showNotice("Lead created locally.");
    }
  };

  const handleExportCSV = () => {
    const headers = "Customer,Company,Phone,Email,PrimaryAddress,TotalRentals,LifetimeSpend,COIVerified,VIP\n";
    const rows = customers
      .map(
        (c) =>
          `"${c.customerName}","${c.companyName}","${c.phone}","${c.email}","${c.primaryAddress}",${c.totalRentals},${c.lifetimeSpend},${c.coiVerified},${c.vipContractor}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "azrentalguy-contractors.csv";
    a.click();
    URL.revokeObjectURL(url);
    showNotice("Exported contractor directory to CSV!");
  };

  const repeatCount = customers.filter((c) => c.totalRentals >= 2).length;
  const coiCount = customers.filter((c) => c.coiVerified).length;
  const totalLtv = customers.reduce((sum, c) => sum + c.lifetimeSpend, 0);

  const filtered = customers.filter((c) => {
    const matchesSegment =
      segmentFilter === "all" ||
      (segmentFilter === "repeat" && c.totalRentals >= 2) ||
      (segmentFilter === "vip" && c.vipContractor) ||
      (segmentFilter === "coi" && c.coiVerified);

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      c.customerName.toLowerCase().includes(q) ||
      c.companyName.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.primaryAddress.toLowerCase().includes(q);

    return matchesSegment && matchesSearch;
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
            <Users className="w-6 h-6 text-red-600" />
            Customers &amp; Contractors Directory
          </h1>
          <p className="text-sm text-gray-500 font-medium">
            Unified contractor profiles, COI insurance verification, lifetime value, and fast repeat booking.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="h-10 bg-red-600 hover:bg-red-700 text-white font-bold px-4 rounded text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Directory (CSV)</span>
        </button>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setSegmentFilter("all")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            segmentFilter === "all" ? "border-gray-900" : "border-gray-200"
          }`}
        >
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
            Total Contractors
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{customers.length}</div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">Unique accounts</span>
        </div>

        <div
          onClick={() => setSegmentFilter("repeat")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            segmentFilter === "repeat" ? "border-yellow-500 bg-yellow-50/20" : "border-yellow-500"
          }`}
        >
          <span className="text-xs font-bold text-yellow-800 uppercase tracking-wider block">
            Repeat Renters (2+)
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{repeatCount}</div>
          <span className="text-xs font-bold text-yellow-800 block mt-1">High-retention accounts</span>
        </div>

        <div
          onClick={() => setSegmentFilter("coi")}
          className={`bg-white border-2 p-4 rounded-lg shadow-xs cursor-pointer ${
            segmentFilter === "coi" ? "border-emerald-600 bg-emerald-50/20" : "border-emerald-400"
          }`}
        >
          <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">
            COI Verified
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">{coiCount}</div>
          <span className="text-xs font-bold text-emerald-700 block mt-1">Insurance on file</span>
        </div>

        <div className="bg-white border-2 border-red-600 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-red-700 uppercase tracking-wider block">
            Combined Lifetime Spend
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${totalLtv.toLocaleString()}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">Across all jobsites</span>
        </div>
      </div>

      {/* DIRECTORY TABLE */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search contractor, company, phone, email, address..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full pl-9 pr-3 border border-gray-300 rounded text-xs focus:border-red-600 focus:outline-none bg-white"
            />
          </div>

          <select
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="h-9 px-3 border border-gray-300 rounded text-xs font-bold bg-white text-gray-800 cursor-pointer"
          >
            <option value="all">All Contractors ({customers.length})</option>
            <option value="repeat">Repeat Renters ({repeatCount})</option>
            <option value="vip">VIP Flagged ({customers.filter((c) => c.vipContractor).length})</option>
            <option value="coi">COI Verified ({coiCount})</option>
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
                <th className="py-3 px-4">Contractor / Company</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Primary Jobsite</th>
                <th className="py-3 px-4">Last Unit</th>
                <th className="py-3 px-4 text-center">Rentals / Leads</th>
                <th className="py-3 px-4 text-right">Lifetime Spend</th>
                <th className="py-3 px-4">Flags</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {displayed.map((c) => (
                <tr
                  key={c.phoneKey}
                  onClick={() => setSelectedCustomer({ ...c })}
                  className="hover:bg-yellow-50/40 cursor-pointer transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-gray-950 text-sm">{c.customerName}</div>
                    {c.companyName && (
                      <div className="text-xs text-gray-500 font-medium">{c.companyName}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                    <a
                      href={`tel:${c.phone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-red-600 font-bold hover:underline flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      <span>{c.phone || "No phone"}</span>
                    </a>
                    {c.email && (
                      <div className="text-gray-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3" />
                        <span>{c.email}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-gray-600 max-w-[180px] truncate">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span className="truncate">{c.primaryAddress || "Phoenix Valley"}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-bold text-gray-900 truncate max-w-[170px]">
                      {c.lastEquipment || "—"}
                    </div>
                    {c.lastDate && <div className="text-gray-400">{c.lastDate}</div>}
                  </td>
                  <td className="py-3.5 px-4 text-center text-xs font-bold">
                    <span className="text-gray-950">{c.totalRentals} rentals</span>
                    {c.totalLeads > 0 && (
                      <span className="block text-[11px] text-gray-400 font-medium">
                        +{c.totalLeads} leads
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-black text-gray-950 text-base">
                    ${c.lifetimeSpend.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                    <div className="flex flex-wrap gap-1">
                      {c.coiVerified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[10px]">
                          <ShieldCheck className="w-3 h-3" />
                          COI
                        </span>
                      )}
                      {c.vipContractor && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-100 text-yellow-950 border border-yellow-400 font-bold text-[10px]">
                          <Award className="w-3 h-3" />
                          VIP
                        </span>
                      )}
                      {!c.coiVerified && !c.vipContractor && (
                        <span className="text-gray-400 text-[11px]">Standard</span>
                      )}
                    </div>
                  </td>
                  <td
                    className="py-3.5 px-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer({ ...c })}
                        className="px-2.5 py-1.5 bg-gray-100 hover:bg-yellow-50 text-gray-800 text-xs font-bold rounded border border-gray-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-red-600" />
                        <span>Profile</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickBookCustomer(c)}
                        className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Quick Book</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {displayed.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-400 font-medium text-sm">
                    No customers match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="md:hidden divide-y divide-gray-200">
          {displayed.map((c) => (
            <div key={c.phoneKey} className="p-3.5 space-y-2 bg-white text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-black text-gray-950 text-sm">{c.customerName}</div>
                  <div className="text-gray-500">{c.phone}</div>
                </div>
                <div className="text-right">
                  <div className="font-black text-gray-950 text-sm">
                    ${c.lifetimeSpend.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-gray-500">{c.totalRentals} rentals</div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedCustomer({ ...c })}
                  className="px-2.5 py-1 bg-gray-100 border border-gray-300 rounded font-bold cursor-pointer"
                >
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => setQuickBookCustomer(c)}
                  className="px-2.5 py-1 bg-red-600 text-white rounded font-bold cursor-pointer"
                >
                  Quick Book
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* PAGINATION */}
        <div className="p-4 border-t border-gray-200 bg-gray-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs font-semibold text-gray-600">
            Showing {filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{" "}
            {Math.min(currentPage * rowsPerPage, filtered.length)} of {filtered.length} contractors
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

      {/* CONTRACTOR PROFILE & HISTORY MODAL */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-gray-900/60 flex items-center justify-center p-4"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className="bg-white border-2 border-yellow-500 rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between border-b-2 border-yellow-500">
              <div>
                <h3 className="text-base font-black">{selectedCustomer.customerName}</h3>
                <p className="text-xs text-red-100">
                  {selectedCustomer.phone} • {selectedCustomer.totalRentals} rentals • $
                  {selectedCustomer.lifetimeSpend.toLocaleString()} lifetime spend
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-1 text-white/80 hover:text-white rounded hover:bg-red-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={selectedCustomer.companyName}
                    onChange={(e) =>
                      setSelectedCustomer({ ...selectedCustomer, companyName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={selectedCustomer.email}
                    onChange={(e) =>
                      setSelectedCustomer({ ...selectedCustomer, email: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Primary Jobsite / Yard Address</label>
                <input
                  type="text"
                  value={selectedCustomer.primaryAddress}
                  onChange={(e) =>
                    setSelectedCustomer({ ...selectedCustomer, primaryAddress: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-2 font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedCustomer.coiVerified}
                    onChange={(e) =>
                      setSelectedCustomer({ ...selectedCustomer, coiVerified: e.target.checked })
                    }
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>Certificate of Insurance (COI) Verified</span>
                </label>

                <label className="flex items-center gap-2 font-bold text-yellow-950 bg-yellow-50 border border-yellow-300 rounded p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedCustomer.vipContractor}
                    onChange={(e) =>
                      setSelectedCustomer({ ...selectedCustomer, vipContractor: e.target.checked })
                    }
                    className="w-4 h-4 accent-yellow-600"
                  />
                  <span>VIP / Repeat Commercial Account</span>
                </label>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Operator Notes / Delivery Preferences</label>
                <textarea
                  rows={2}
                  value={selectedCustomer.notes}
                  onChange={(e) =>
                    setSelectedCustomer({ ...selectedCustomer, notes: e.target.value })
                  }
                  placeholder="Preferred driver instructions, billing terms, gate codes..."
                  className="w-full px-3 py-2 border border-gray-300 rounded font-medium"
                />
              </div>

              {/* RENTAL & LEAD HISTORY */}
              <div className="border-t border-gray-200 pt-3">
                <h4 className="font-black text-gray-900 uppercase tracking-wider text-[11px] mb-2">
                  Account Rental &amp; Inquiry History ({selectedCustomer.history.length})
                </h4>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {selectedCustomer.history.map((h) => (
                    <div
                      key={`${h.kind}-${h.id}`}
                      className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded px-3 py-2"
                    >
                      <div>
                        <span className="font-mono font-bold text-gray-700 mr-2">{h.id}</span>
                        <span className="font-bold text-gray-950">{h.equipmentName}</span>
                        <span className="block text-[11px] text-gray-500">
                          {h.startDate} → {h.endDate} ({h.status})
                        </span>
                      </div>
                      <span className="font-black text-gray-950">${h.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-gray-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 font-bold text-gray-800 rounded cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? "Saving..." : "Save Profile"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRE-FILLED QUICK BOOK MODAL */}
      <PhoneInLeadModal
        isOpen={quickBookCustomer !== null}
        onClose={() => setQuickBookCustomer(null)}
        onLeadCreated={handleQuickLeadCreated}
        initialCustomer={
          quickBookCustomer
            ? {
                customerName: quickBookCustomer.customerName,
                companyName: quickBookCustomer.companyName,
                phone: quickBookCustomer.phone,
                email: quickBookCustomer.email,
                jobsiteAddress: quickBookCustomer.primaryAddress,
              }
            : null
        }
      />
    </div>
  );
}
