"use client";

import React, { useState, useEffect } from "react";
import {
  Receipt,
  DollarSign,
  ShieldCheck,
  Search,
  CheckCircle2,
  Printer,
  X,
  Save,
  Download,
  ChevronLeft,
  ChevronRight,
  Clock,
} from "lucide-react";

interface InvoiceRecord {
  bookingId: string;
  receiptNumber: string;
  customerName: string;
  companyName: string;
  phone: string;
  email: string;
  equipmentId: string;
  equipmentName: string;
  jobsiteAddress: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  rentalAmount: number;
  overtimeCharges: number;
  extraCharges: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: "paid" | "deposit_held" | "partial" | "pending" | "refunded";
  paymentMethod: string;
  depositAmount: number;
  depositStatus: "held" | "released" | "partial_deduction" | "applied";
  notes: string;
  signatureCaptured: boolean;
}

export default function AdminBillingPage() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [depositFilter, setDepositFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const fetchInvoices = async () => {
    try {
      const res = await fetch("/api/billing", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.invoices)) setInvoices(data.invoices);
      }
    } catch (err) {
      console.error("Billing sync error:", err);
    }
  };

  useEffect(() => {
    fetchInvoices();
    window.addEventListener("admin_data_updated", fetchInvoices);
    return () => window.removeEventListener("admin_data_updated", fetchInvoices);
  }, []);

  const persistUpdate = async (updated: InvoiceRecord) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.bookingId === updated.bookingId ? updated : inv))
    );

    const res = await fetch("/api/billing", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    if (!res.ok) throw new Error("Failed to save billing update");
    window.dispatchEvent(new Event("admin_data_updated"));
  };

  const handleQuickUpdate = async (
    inv: InvoiceRecord,
    patch: Partial<InvoiceRecord>
  ) => {
    const nextGrand = Number(
      (inv.rentalAmount + (patch.overtimeCharges ?? inv.overtimeCharges) + (patch.extraCharges ?? inv.extraCharges)).toFixed(2)
    );
    const nextPaymentStatus = patch.paymentStatus ?? inv.paymentStatus;
    const nextAmountPaid =
      nextPaymentStatus === "paid"
        ? nextGrand
        : nextPaymentStatus === "pending" || nextPaymentStatus === "deposit_held"
          ? 0
          : patch.amountPaid ?? inv.amountPaid;

    const updated: InvoiceRecord = {
      ...inv,
      ...patch,
      grandTotal: nextGrand,
      amountPaid: nextAmountPaid,
      balanceDue: Math.max(0, Number((nextGrand - nextAmountPaid).toFixed(2))),
    };

    try {
      await persistUpdate(updated);
      showNotice(`Updated ${inv.receiptNumber} (${inv.customerName})`);
    } catch {
      showNotice(`Failed to update ${inv.receiptNumber}`);
      fetchInvoices();
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setIsSaving(true);
    const nextGrand = Number(
      (
        editingInvoice.rentalAmount +
        Number(editingInvoice.overtimeCharges || 0) +
        Number(editingInvoice.extraCharges || 0)
      ).toFixed(2)
    );
    const payload: InvoiceRecord = {
      ...editingInvoice,
      grandTotal: nextGrand,
      balanceDue: Math.max(0, Number((nextGrand - Number(editingInvoice.amountPaid || 0)).toFixed(2))),
    };

    try {
      await persistUpdate(payload);
      showNotice(`Saved invoice & deposit record ${payload.receiptNumber}`);
      setEditingInvoice(null);
    } catch {
      showNotice("Failed to save invoice details");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCSV = () => {
    const headers = "Invoice#,BookingID,Customer,Equipment,Rental,OvertimeFees,ExtraFees,GrandTotal,Paid,Balance,PaymentStatus,DepositStatus\n";
    const rows = invoices
      .map(
        (i) =>
          `${i.receiptNumber},${i.bookingId},"${i.customerName}","${i.equipmentName}",${i.rentalAmount},${i.overtimeCharges},${i.extraCharges},${i.grandTotal},${i.amountPaid},${i.balanceDue},${i.paymentStatus},${i.depositStatus}`
      )
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "azrentalguy-billing-ledger.csv";
    a.click();
    URL.revokeObjectURL(url);
    showNotice("Exported billing ledger to CSV!");
  };

  const collectedRevenue = invoices.reduce((s, i) => s + i.amountPaid, 0);
  const outstandingBalance = invoices.reduce((s, i) => s + i.balanceDue, 0);
  const heldDepositsTotal = invoices
    .filter((i) => i.depositStatus === "held")
    .reduce((s, i) => s + i.depositAmount, 0);
  const totalOvertimeBilled = invoices.reduce(
    (s, i) => s + i.overtimeCharges + i.extraCharges,
    0
  );

  const filtered = invoices.filter((inv) => {
    const matchesStatus = statusFilter === "all" || inv.paymentStatus === statusFilter;
    const matchesDeposit = depositFilter === "all" || inv.depositStatus === depositFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      inv.receiptNumber.toLowerCase().includes(q) ||
      inv.bookingId.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      inv.equipmentName.toLowerCase().includes(q);
    return matchesStatus && matchesDeposit && matchesSearch;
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
            <Receipt className="w-6 h-6 text-red-600" />
            Invoices, Payments &amp; $500 Deposit Holds
          </h1>
          <p className="text-sm text-gray-500 font-medium">
            Track collected rental revenue, $500 security deposits, yard overtime charges, and printable receipts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="h-10 bg-red-600 hover:bg-red-700 text-white font-bold px-4 rounded text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Ledger (CSV)</span>
        </button>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-emerald-500 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">
            Collected Revenue
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${collectedRevenue.toLocaleString()}
          </div>
          <span className="text-xs font-bold text-emerald-700 block mt-1">
            Verified settled payments
          </span>
        </div>

        <div className="bg-white border-2 border-red-600 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-red-700 uppercase tracking-wider block">
            Outstanding Balance
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${outstandingBalance.toLocaleString()}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">
            Pending signature / invoice
          </span>
        </div>

        <div className="bg-white border-2 border-yellow-500 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-yellow-800 uppercase tracking-wider block">
            $500 Deposits Held
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${heldDepositsTotal.toLocaleString()}
          </div>
          <span className="text-xs font-bold text-yellow-800 block mt-1">
            {invoices.filter((i) => i.depositStatus === "held").length} active deposit holds
          </span>
        </div>

        <div className="bg-white border-2 border-gray-300 p-4 rounded-lg shadow-xs">
          <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
            Overtime &amp; Fuel Fees
          </span>
          <div className="text-2xl sm:text-3xl font-black text-gray-950 mt-1">
            ${totalOvertimeBilled.toLocaleString()}
          </div>
          <span className="text-xs font-semibold text-gray-500 block mt-1">
            Auto-synced from Returns
          </span>
        </div>
      </div>

      {/* BILLING TABLE */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search invoice #, booking #, customer, machine..."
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
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-9 px-3 border border-gray-300 rounded text-xs font-bold bg-white text-gray-800 cursor-pointer"
          >
            <option value="all">All Payment Status ({invoices.length})</option>
            <option value="paid">Paid</option>
            <option value="deposit_held">Deposit Held</option>
            <option value="partial">Partial</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            value={depositFilter}
            onChange={(e) => {
              setDepositFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-9 px-3 border border-gray-300 rounded text-xs font-bold bg-white text-gray-800 cursor-pointer"
          >
            <option value="all">All Deposits</option>
            <option value="held">Held ($500)</option>
            <option value="released">Released</option>
            <option value="partial_deduction">Partial Deduction</option>
            <option value="applied">Applied to Fees</option>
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
                <th className="py-3 px-4">Invoice / Booking</th>
                <th className="py-3 px-4">Customer &amp; Machine</th>
                <th className="py-3 px-4 text-right">Total Due</th>
                <th className="py-3 px-4">Payment Status</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">$500 Deposit Hold</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {displayed.map((inv) => (
                <tr key={inv.bookingId} className="hover:bg-yellow-50/40 transition-colors">
                  <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                    <div className="font-black text-gray-950">{inv.receiptNumber}</div>
                    <div className="text-gray-500">Ref: {inv.bookingId}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-bold text-gray-950 text-sm">{inv.customerName}</div>
                    <div className="text-gray-600 font-medium">{inv.equipmentName}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="font-black text-gray-950 text-base">
                      ${inv.grandTotal.toLocaleString()}
                    </div>
                    {(inv.overtimeCharges > 0 || inv.extraCharges > 0) && (
                      <div className="text-[10px] font-bold text-red-600">
                        +${(inv.overtimeCharges + inv.extraCharges).toLocaleString()} fees
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <select
                      value={inv.paymentStatus}
                      onChange={(e) =>
                        handleQuickUpdate(inv, {
                          paymentStatus: e.target.value as InvoiceRecord["paymentStatus"],
                        })
                      }
                      className={`text-xs font-bold px-2.5 py-1 rounded border cursor-pointer ${
                        inv.paymentStatus === "paid"
                          ? "bg-emerald-100 text-emerald-900 border-emerald-400"
                          : inv.paymentStatus === "deposit_held"
                            ? "bg-yellow-100 text-yellow-950 border-yellow-400"
                            : inv.paymentStatus === "partial"
                              ? "bg-blue-100 text-blue-900 border-blue-300"
                              : "bg-red-50 text-red-800 border-red-300"
                      }`}
                    >
                      <option value="paid">Paid</option>
                      <option value="deposit_held">Deposit Held</option>
                      <option value="partial">Partial</option>
                      <option value="pending">Pending</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <select
                      value={inv.paymentMethod}
                      onChange={(e) =>
                        handleQuickUpdate(inv, { paymentMethod: e.target.value })
                      }
                      className="text-xs font-semibold px-2 py-1 rounded border border-gray-300 bg-white cursor-pointer"
                    >
                      <option value="Pre-Auth Hold">Pre-Auth Hold</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="ACH / Wire">ACH / Wire</option>
                      <option value="Company Check">Company Check</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <select
                      value={inv.depositStatus}
                      onChange={(e) =>
                        handleQuickUpdate(inv, {
                          depositStatus: e.target.value as InvoiceRecord["depositStatus"],
                        })
                      }
                      className={`text-xs font-bold px-2.5 py-1 rounded border cursor-pointer ${
                        inv.depositStatus === "released"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                          : inv.depositStatus === "held"
                            ? "bg-yellow-50 text-yellow-900 border-yellow-400"
                            : "bg-red-50 text-red-800 border-red-300"
                      }`}
                    >
                      <option value="held">Held ($500)</option>
                      <option value="released">Released ($0)</option>
                      <option value="partial_deduction">Partial Deduction</option>
                      <option value="applied">Applied to Balance</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditingInvoice({ ...inv })}
                      className="px-2.5 py-1.5 bg-gray-100 hover:bg-yellow-50 text-gray-800 hover:text-red-700 text-xs font-bold rounded border border-gray-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-red-600" />
                      <span>Invoice / Print</span>
                    </button>
                  </td>
                </tr>
              ))}

              {displayed.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-400 font-medium text-sm">
                    No billing records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* MOBILE CARDS */}
        <div className="md:hidden divide-y divide-gray-200">
          {displayed.map((inv) => (
            <div key={inv.bookingId} className="p-3.5 space-y-2 bg-white text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <span className="font-mono font-bold text-gray-500">{inv.receiptNumber}</span>
                  <div className="font-black text-gray-950 text-sm">{inv.customerName}</div>
                  <div className="text-gray-600">{inv.equipmentName}</div>
                </div>
                <div className="text-right">
                  <div className="font-black text-base text-gray-950">
                    ${inv.grandTotal.toLocaleString()}
                  </div>
                  <span className="text-[10px] font-bold uppercase text-red-600">
                    {inv.paymentStatus.replace("_", " ")}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-gray-600 font-semibold">Deposit: {inv.depositStatus}</span>
                <button
                  type="button"
                  onClick={() => setEditingInvoice({ ...inv })}
                  className="px-2.5 py-1 bg-red-600 text-white rounded font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Invoice</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* PAGINATION */}
        <div className="p-4 border-t border-gray-200 bg-gray-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs font-semibold text-gray-600">
            Showing {filtered.length === 0 ? 0 : (currentPage - 1) * rowsPerPage + 1} to{" "}
            {Math.min(currentPage * rowsPerPage, filtered.length)} of {filtered.length} invoices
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

      {/* PRINTABLE RECEIPT & DEPOSIT SETTLEMENT MODAL */}
      {editingInvoice && (
        <div
          className="fixed inset-0 z-50 bg-gray-900/60 flex items-center justify-center p-4"
          onClick={() => setEditingInvoice(null)}
        >
          <div
            className="bg-white border-2 border-yellow-500 rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between border-b-2 border-yellow-500">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-yellow-300 block">
                  J-Bone Industries LLC — Invoice {editingInvoice.receiptNumber}
                </span>
                <h3 className="text-lg font-black">
                  {editingInvoice.customerName} — {editingInvoice.equipmentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="p-1 text-white/80 hover:text-white rounded hover:bg-red-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {/* PRINTABLE RECEIPT BREAKDOWN */}
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600 font-semibold">Rental Period:</span>
                  <strong className="text-gray-950">
                    {editingInvoice.startDate} → {editingInvoice.endDate}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 font-semibold">Quoted Rental + Delivery + Waiver + Tax:</span>
                  <strong className="text-gray-950">
                    ${editingInvoice.rentalAmount.toLocaleString()}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 font-semibold">Overtime Charges ($75/hr):</span>
                  <strong className="text-red-600">
                    +${Number(editingInvoice.overtimeCharges || 0).toLocaleString()}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 font-semibold">Extra Fuel / Cleaning Fees:</span>
                  <strong className="text-red-600">
                    +${Number(editingInvoice.extraCharges || 0).toLocaleString()}
                  </strong>
                </div>
                <div className="pt-2 border-t border-gray-300 flex justify-between text-sm">
                  <span className="font-black text-gray-950">Grand Invoice Total:</span>
                  <strong className="font-black text-gray-950">
                    $
                    {(
                      editingInvoice.rentalAmount +
                      Number(editingInvoice.overtimeCharges || 0) +
                      Number(editingInvoice.extraCharges || 0)
                    ).toLocaleString()}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Overtime ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingInvoice.overtimeCharges}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        overtimeCharges: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Fuel/Clean ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingInvoice.extraCharges}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        extraCharges: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Amount Paid ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingInvoice.amountPaid}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        amountPaid: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Deposit Hold ($)</label>
                  <input
                    type="number"
                    step="1"
                    value={editingInvoice.depositAmount}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        depositAmount: Number(e.target.value),
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Payment Status</label>
                  <select
                    value={editingInvoice.paymentStatus}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        paymentStatus: e.target.value as InvoiceRecord["paymentStatus"],
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold bg-white cursor-pointer"
                  >
                    <option value="paid">Paid</option>
                    <option value="deposit_held">Deposit Held</option>
                    <option value="partial">Partial</option>
                    <option value="pending">Pending</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Payment Method</label>
                  <select
                    value={editingInvoice.paymentMethod}
                    onChange={(e) =>
                      setEditingInvoice({ ...editingInvoice, paymentMethod: e.target.value })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold bg-white cursor-pointer"
                  >
                    <option value="Pre-Auth Hold">Pre-Auth Hold</option>
                    <option value="Credit Card">Credit Card</option>
                    <option value="ACH / Wire">ACH / Wire</option>
                    <option value="Company Check">Company Check</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">$500 Deposit Status</label>
                  <select
                    value={editingInvoice.depositStatus}
                    onChange={(e) =>
                      setEditingInvoice({
                        ...editingInvoice,
                        depositStatus: e.target.value as InvoiceRecord["depositStatus"],
                      })
                    }
                    className="w-full px-2.5 py-2 border border-gray-300 rounded font-bold bg-white cursor-pointer"
                  >
                    <option value="held">Held ($500)</option>
                    <option value="released">Released ($0)</option>
                    <option value="partial_deduction">Partial Deduction</option>
                    <option value="applied">Applied to Balance</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Billing / Deposit Settlement Notes</label>
                <textarea
                  rows={2}
                  value={editingInvoice.notes}
                  onChange={(e) =>
                    setEditingInvoice({ ...editingInvoice, notes: e.target.value })
                  }
                  placeholder="Card last 4, check #, overtime breakdown, deposit release notes..."
                  className="w-full px-3 py-2 border border-gray-300 rounded font-medium"
                />
              </div>

              <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 bg-yellow-500 hover:bg-yellow-600 text-gray-950 font-black rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingInvoice(null)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 font-bold text-gray-800 rounded cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? "Saving..." : "Save Billing"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
