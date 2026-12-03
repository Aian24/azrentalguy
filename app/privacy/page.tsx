import React from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { COMPANY_INFO } from "@/lib/fleet";

export const metadata = {
  title: "Privacy Policy | AZ Rental Guy (J-Bone Industries LLC)",
  description:
    "How J-Bone Industries LLC collects and safeguards customer contact, jobsite, driver verification, and digital agreement records.",
};

export default function PrivacyPage() {
  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-28 sm:pt-32 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="border-b-2 border-slate-200 pb-6">
            <span className="inline-block bg-slate-100 border border-slate-200 text-gray-800 text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full mb-3">
              Privacy &amp; Data Protection
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-gray-600 font-medium">
              {COMPANY_INFO.legalName} dba {COMPANY_INFO.name} • Maricopa County, AZ
            </p>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-black text-gray-950 mb-2">1. Information We Collect</h2>
              <p>
                When you submit a reservation hold, contact inquiry, or ratify a digital rental agreement, we collect your name, company name, phone number, email address, jobsite delivery address, driver license / ID verification for insurance compliance, and your electronic signature with SHA-256 audit hash.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-black text-gray-950 mb-2">2. How We Use Information</h2>
              <p>
                Customer information is used strictly for scheduling equipment dispatch, validating Maricopa County delivery access, generating legally binding rental agreements, processing deposits, and sending transactional SMS/email updates regarding active holds or completed rentals. We never sell or rent customer lists to third-party brokers.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-black text-gray-950 mb-2">3. Security &amp; Contact</h2>
              <p>
                Operator administrative routes are protected by signed HTTP-only authentication sessions and encrypted transport over HTTPS. For record inquiries or deletion requests, contact {COMPANY_INFO.email} or call {COMPANY_INFO.phone}.
              </p>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

