import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { COMPANY_INFO } from "@/lib/fleet";
import { ShieldAlert, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Rental Terms & Conditions | AZ Rental Guy (J-Bone Industries LLC)",
  description:
    "Commercial equipment rental terms, 48-hour hold policy, fuel and washdown rules, overtime metering, damage waiver, and Arizona 811 compliance.",
};

export default function TermsPage() {
  const sections = [
    {
      title: "1. 48-Hour Free Reservation Holds & Cancellation",
      body: "Online reservation requests place an obligation-free 48-hour hold on your selected equipment window. Rentals are legally ratified once the Digital Rental Agreement is signed and delivery dispatch is confirmed. Please notify dispatch at (707) 326-5592 at least 24 hours prior to scheduled delivery for date adjustments.",
    },
    {
      title: "2. Operating Hour Allowance & Overtime Metering",
      body: "Powered machinery (CAT track loader, CAT skid steer, John Deere tractor) includes 8 engine meter hours per day, 40 hours per week, and 160 hours per 4-week billing cycle. Engine meter usage exceeding the included allowance is billed at $75.00 per meter hour upon yard return.",
    },
    {
      title: "3. Fuel, Cleaning & Jobsite Return Condition",
      body: "All fueled machines are dispatched 100% full and must be returned full of ultra-low sulfur diesel or regular unleaded gasoline as applicable. Shortfalls are refueled at $8.00/gallon. Normal Arizona dirt and dust are expected; hardened concrete, slurry, or mud buildup incurs a $150 washdown fee.",
    },
    {
      title: "4. Security Deposit Hold & Optional 10% Damage Waiver",
      body: "A $500 refundable card pre-authorization security hold is required upon delivery or pickup. Renters may elect the optional 10% Zero-Deductible Physical Damage Waiver covering accidental minor jobsite damage (excluding gross negligence, theft, rollover, or undercarriage misuse).",
    },
    {
      title: "5. Mandatory Arizona 811 Dig-Law (A.R.S. § 40-360.21)",
      body: "Under Arizona law, the renter is strictly responsible for marking utility lines and contacting Arizona 811 (call 811 or visit arizona811.com) at least two full working days before any excavation, trenching, or ground disturbance.",
    },
    {
      title: "6. Towing GVWR & Operator Responsibility",
      body: "When self-towing our Multi-quip WT5C Water Trailer or 2025 Load Trail Gooseneck Deckover Trailer, the renter certifies their tow vehicle meets the trailer's rated GVWR, uses a properly rated 2-5/16\" ball hitch, and has a working electronic brake controller.",
    },
  ];

  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-28 sm:pt-32 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="border-b-2 border-slate-200 pb-6">
            <span className="inline-block bg-red-50 border border-red-200 text-red-700 text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full mb-3">
              {COMPANY_INFO.legalName}
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-950 tracking-tight">
              Equipment Rental Terms &amp; Conditions
            </h1>
            <p className="mt-2 text-sm text-gray-600 font-medium">
              Standard commercial &amp; residential rental policies operating in Maricopa County, Arizona.
            </p>
          </div>

          <div className="space-y-4">
            {sections.map((sec) => (
              <div key={sec.title} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-6">
                <h2 className="text-base sm:text-lg font-black text-gray-950 mb-2">{sec.title}</h2>
                <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>

          <div className="p-5 bg-yellow-50 border-2 border-yellow-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs text-yellow-950 font-bold">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              <span>Need to sign your rental agreement or review a sample contract?</span>
            </div>
            <Link
              href="/agreement/AZR-SAMPLE-01"
              className="btn-red px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0"
            >
              <span>View Digital Agreement</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

