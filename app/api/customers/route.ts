import { NextResponse } from "next/server";
import { queryDb, executeDb, getDbPool } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";

async function ensureCustomerProfilesTable() {
  await executeDb(`
    CREATE TABLE IF NOT EXISTS customer_profiles (
      phoneKey VARCHAR(64) PRIMARY KEY,
      customerName VARCHAR(255) NOT NULL,
      companyName VARCHAR(255) NULL,
      phone VARCHAR(64) NOT NULL,
      email VARCHAR(255) NULL,
      primaryAddress VARCHAR(255) NULL,
      coiVerified BOOLEAN NOT NULL DEFAULT FALSE,
      vipContractor BOOLEAN NOT NULL DEFAULT FALSE,
      notes TEXT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

function normalizePhoneKey(phone: string, fallbackName: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length >= 4) return digits.slice(-10);
  return `name:${String(fallbackName || "unknown").trim().toLowerCase()}`;
}

export async function GET() {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: true, source: "memory", customers: [] });
    }

    await ensureCustomerProfilesTable();

    const [bookingsRows, leadsRows, profilesRows] = await Promise.all([
      queryDb<any>("SELECT * FROM bookings ORDER BY created_at DESC"),
      queryDb<any>("SELECT * FROM pipeline_leads ORDER BY created_at DESC").catch(() => []),
      queryDb<any>("SELECT * FROM customer_profiles").catch(() => []),
    ]);

    const profileMap = new Map<string, any>();
    for (const p of profilesRows || []) {
      profileMap.set(p.phoneKey, p);
    }

    const customerMap = new Map<string, any>();

    const ensureEntry = (raw: {
      customerName: string;
      companyName?: string;
      phone?: string;
      email?: string;
      address?: string;
    }) => {
      const phoneKey = normalizePhoneKey(raw.phone || "", raw.customerName);
      if (!customerMap.has(phoneKey)) {
        const meta = profileMap.get(phoneKey);
        customerMap.set(phoneKey, {
          phoneKey,
          customerName: meta?.customerName || raw.customerName || "Contractor",
          companyName: meta?.companyName || raw.companyName || "",
          phone: meta?.phone || raw.phone || "",
          email: meta?.email || raw.email || "",
          primaryAddress: meta?.primaryAddress || raw.address || "",
          coiVerified: Boolean(meta?.coiVerified),
          vipContractor: Boolean(meta?.vipContractor),
          notes: meta?.notes || "",
          totalRentals: 0,
          signedContracts: 0,
          totalLeads: 0,
          lifetimeSpend: 0,
          lastEquipment: "",
          lastDate: "",
          history: [] as any[],
        });
      }
      return customerMap.get(phoneKey)!;
    };

    for (const b of bookingsRows || []) {
      const entry = ensureEntry({
        customerName: b.customerName,
        companyName: b.companyName,
        phone: b.phone,
        email: b.email,
        address: b.jobsiteAddress,
      });

      const amt = Number(b.totalAmount || b.quotedAmount || 0);
      entry.totalRentals += 1;
      entry.lifetimeSpend += amt;
      if (b.signatureData || b.status === "signed" || b.status === "completed" || b.status === "active") {
        entry.signedContracts += 1;
      }

      const bDate = String(b.startDate || "").slice(0, 10);
      if (!entry.lastDate || bDate > entry.lastDate) {
        entry.lastDate = bDate;
        entry.lastEquipment = b.equipmentName || entry.lastEquipment;
      }
      if (!entry.email && b.email) entry.email = b.email;
      if (!entry.companyName && b.companyName) entry.companyName = b.companyName;
      if (!entry.primaryAddress && b.jobsiteAddress) entry.primaryAddress = b.jobsiteAddress;

      entry.history.push({
        id: b.id,
        kind: "booking",
        equipmentName: b.equipmentName,
        startDate: String(b.startDate || "").slice(0, 10),
        endDate: String(b.endDate || "").slice(0, 10),
        amount: amt,
        status: b.signatureData ? "signed" : b.status || "reserved",
      });
    }

    for (const l of leadsRows || []) {
      const entry = ensureEntry({
        customerName: l.customerName,
        companyName: l.companyName,
        phone: l.phone,
        email: l.email,
        address: l.jobsiteAddress,
      });

      entry.totalLeads += 1;
      if (!entry.lastEquipment && l.equipmentName) {
        entry.lastEquipment = l.equipmentName;
      }
      if (!entry.lastDate && l.startDate) {
        entry.lastDate = String(l.startDate).slice(0, 10);
      }

      entry.history.push({
        id: l.id,
        kind: "lead",
        equipmentName: l.equipmentName,
        startDate: String(l.startDate || "").slice(0, 10),
        endDate: String(l.endDate || "").slice(0, 10),
        amount: Number(l.quotedAmount || 0),
        status: l.stage || "inquired",
      });
    }

    const customers = Array.from(customerMap.values()).sort(
      (a, b) => b.lifetimeSpend - a.lifetimeSpend || b.totalRentals - a.totalRentals
    );

    return NextResponse.json({ success: true, source: "database", customers });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message, customers: [] }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const authError = await requireAdminSession();
  if (authError) return authError;

  try {
    const body = await req.json();
    const {
      phoneKey,
      customerName,
      companyName,
      phone,
      email,
      primaryAddress,
      coiVerified,
      vipContractor,
      notes,
    } = body;

    if (!phoneKey) {
      return NextResponse.json({ success: false, error: "phoneKey is required." }, { status: 400 });
    }

    const pool = getDbPool();
    if (!pool) {
      return NextResponse.json({ success: false, error: "Database unavailable." }, { status: 503 });
    }

    await ensureCustomerProfilesTable();

    await executeDb(
      `INSERT INTO customer_profiles
       (phoneKey, customerName, companyName, phone, email, primaryAddress, coiVerified, vipContractor, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         customerName=VALUES(customerName),
         companyName=VALUES(companyName),
         phone=VALUES(phone),
         email=VALUES(email),
         primaryAddress=VALUES(primaryAddress),
         coiVerified=VALUES(coiVerified),
         vipContractor=VALUES(vipContractor),
         notes=VALUES(notes)`,
      [
        phoneKey,
        customerName || "Contractor",
        companyName || "",
        phone || "",
        email || "",
        primaryAddress || "",
        coiVerified ? 1 : 0,
        vipContractor ? 1 : 0,
        notes || "",
      ]
    );

    return NextResponse.json({ success: true, phoneKey });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
