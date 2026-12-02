import { FLEET, COMPANY_INFO } from "./fleet";

export interface DispatchItem {
  id: string;
  customerName: string;
  companyName?: string;
  phone: string;
  email: string;
  equipmentId: string;
  equipmentName: string;
  jobsiteAddress: string;
  zipCode: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string;
  returnDate: string;
  type: "delivery" | "return" | "hold";
  status: "scheduled" | "dispatched" | "on-site" | "completed" | "delayed";
  driver: string;
  notes?: string;
  amount: number;
}

export interface ActiveHold {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  equipmentId: string;
  equipmentName: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  totalAmount: number;
  expiresAt: string; // ISO string
  hoursRemaining: number;
  signatureStatus: "signed" | "pending";
  agreementId: string;
  jobsiteZip: string;
}

export interface PipelineLead {
  id: string;
  customerName: string;
  companyName?: string;
  phone: string;
  email: string;
  equipmentId: string;
  equipmentName: string;
  stage: "inquired" | "quoted" | "agreement_sent" | "reserved" | "active" | "closed";
  startDate: string;
  endDate: string;
  jobsiteAddress: string;
  quotedAmount: number;
  createdAt: string;
  notes?: string;
  priority: "high" | "normal" | "urgent";
}

export interface CalendarBooking {
  id: string;
  equipmentId: string;
  customerName: string;
  companyName?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  status: "active" | "reserved" | "hold" | "maintenance";
  notes?: string;
}

export interface PermitLead {
  id: string;
  permitNumber: string;
  issuedDate: string;
  contractorName: string;
  phone: string;
  email: string;
  jobsiteAddress: string;
  city: string;
  projectType: string;
  valuation: string;
  recommendedEquipment: string;
  matchScore: number;
  aiPitchDraft: string;
  status: "new" | "contacted" | "quoted" | "declined";
}

export interface ReviewFollowUp {
  id: string;
  customerName: string;
  phone: string;
  equipmentName: string;
  returnDate: string;
  queueStatus: "queued" | "sent" | "clicked" | "reviewed";
  sentAt?: string;
  ratingGiven?: number;
  reviewLink: string;
}

export interface SalesTransaction {
  id: string;
  customerName: string;
  companyName?: string;
  equipmentName: string;
  amount: number;
  date: string;
  paymentMethod: "Credit Card" | "ACH / Wire" | "Company Check" | "Pre-Auth Hold";
  status: "Paid" | "Pending" | "Deposit Held";
  jobsite: string;
}

// =====================================================================
// LIVE PRODUCTION DATA ARRAYS (INITIALIZED CLEAN & EMPTY)
// Fleet and Pricing remain 100% active in lib/fleet.ts
// =====================================================================

export const INITIAL_DISPATCH: DispatchItem[] = [];
export const INITIAL_HOLDS: ActiveHold[] = [];
export const INITIAL_LEADS: PipelineLead[] = [];
export const INITIAL_CALENDAR_BOOKINGS: CalendarBooking[] = [];
export const INITIAL_PERMITS: PermitLead[] = [];
export const INITIAL_REVIEWS: ReviewFollowUp[] = [];
export const INITIAL_SALES_TRANSACTIONS: SalesTransaction[] = [];

export const SALES_SUMMARY = {
  monthlyTotal: 0,
  todayTotal: 0,
  completedRentalsCount: 0,
  averageOrderValue: 0,
  depositHoldsActive: 0,
  fleetUtilizationRate: 0,
  equipmentRevenue: FLEET.map((f) => ({
    name: f.name,
    amount: 0,
    percentage: 0,
    color: "bg-gray-400",
  })),
  weeklySales: [
    { week: "Week 1", amount: 0 },
    { week: "Week 2", amount: 0 },
    { week: "Week 3", amount: 0 },
    { week: "Week 4 (Current)", amount: 0 },
  ],
};

/**
 * Purges development mock/demo records from browser localStorage
 * while preserving active Fleet & Pricing and App Settings.
 */
export function purgeDemoStorage(): void {
  if (typeof window === "undefined") return;
  const demoKeys = [
    "az_admin_dispatch",
    "az_admin_leads",
    "az_admin_calendar_bookings",
    "az_admin_permits",
    "az_admin_reviews",
    "az_admin_invoices",
    "az_admin_holds",
  ];
  demoKeys.forEach((key) => localStorage.removeItem(key));
  window.dispatchEvent(new Event("az_admin_purged"));
}

/**
 * Checks if a stored array contains development mock records
 */
export function isDemoData(items: any[]): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.some((item) => {
    const id = String(item?.id || "");
    return (
      id.startsWith("DSP-10") ||
      id.startsWith("LD-50") ||
      id.startsWith("HLD-48") ||
      id.startsWith("PMT-2026") ||
      id.startsWith("TXN-90") ||
      id.startsWith("INV-88")
    );
  });
}

export const PHOENIX_TIMEZONE = "America/Phoenix";

/**
 * Returns YYYY-MM-DD in America/Phoenix timezone, shifted by offsetDays.
 */
export function getPhoenixDateStr(offsetDays: number = 0): string {
  const nowParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PHOENIX_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  if (offsetDays === 0) return nowParts;

  const [y, m, d] = nowParts.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return utcDate.toISOString().slice(0, 10);
}

/**
 * Formats a YYYY-MM-DD date string to short label like "Dec 2".
 */
export function formatPhoenixShortDate(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dateObj.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
}

/**
 * Formats a YYYY-MM-DD date string to full label like "Dec 2, 2026".
 */
export function formatPhoenixLongDate(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dateObj.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Returns the Sunday-Saturday (or 7-day rolling Sun-Sat) week bounds for a Phoenix YYYY-MM-DD date.
 */
export function getPhoenixWeekBounds(anchorDateStr?: string): { start: string; end: string } {
  const baseStr = anchorDateStr || getPhoenixDateStr(0);
  const [y, m, d] = baseStr.split("-").map(Number);
  const baseUtc = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = baseUtc.getUTCDay(); // 0 = Sun
  const startUtc = new Date(baseUtc);
  startUtc.setUTCDate(baseUtc.getUTCDate() - dayOfWeek);
  const endUtc = new Date(startUtc);
  endUtc.setUTCDate(startUtc.getUTCDate() + 6);
  return {
    start: startUtc.toISOString().slice(0, 10),
    end: endUtc.toISOString().slice(0, 10),
  };
}
