import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ServiceAreaMap from "@/components/ServiceAreaMap";
import { Truck, ShieldCheck, ArrowRight } from "lucide-react";

export const metadata = {
  title: "Maricopa County Delivery Zones & Towing Guide | AZ Rental Guy",
  description:
    "Check $150 flat-rate equipment delivery coverage across Phoenix, Cave Creek, Scottsdale, Mesa, and Maricopa County plus machine weights and towing requirements.",
};

export default function ServiceAreaPage() {
  const towSpecs = [
    {
      name: "CAT 259D3 Compact Track Loader",
      slug: "cat-259d3-compact-track-loader",
      width: "66 in",
      weight: "8,987 lb (2,010 lb ROC)",
      towNote: "Delivered on our 20K Load Trail trailer ($150 flat Valley fee) or requires 14K+ gooseneck/equipment trailer.",
    },
    {
      name: "2021 Cat 226D3 Skid Steer Loader",
      slug: "2021-cat-226d3-skid-steer-loader",
      width: "60 in (Fits Tight Gates)",
      weight: "5,850 lb (1,550 lb ROC)",
      towNote: "Ideal for residential side-yard access; $150 flat delivery & pickup or heavy dual-axle equipment trailer.",
    },
    {
      name: "2021 John Deere 4044M Tractor",
      slug: "2021-john-deere-4044m-tractor",
      width: "66 in",
      weight: "~3,700 lb w/ Loader",
      towNote: "Delivered valley-wide for $150 flat or towable via dual-axle utility/deckover trailer.",
    },
    {
      name: "Multi-quip WT5C Water Trailer",
      slug: "multi-quip-wt5c-water-trailer",
      width: "Highway Towable",
      weight: "2,500 lb Empty / 6,700 lb Full",
      towNote: "2-5/16\" ball coupler + DOT electric brakes. Tow empty with a 3/4-ton pickup or choose $150 delivery.",
    },
    {
      name: "2025 Load Trail Gooseneck Trailer",
      slug: "2025-load-trail-gooseneck-trailer",
      width: "102 in Deckover (26 ft)",
      weight: "20,000 lb GVWR",
      towNote: "Requires Class 4/5 pickup with 30K 2-5/16\" gooseneck ball & working electric trailer brake controller.",
    },
  ];

  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-24 sm:pt-28 pb-12">
        <ServiceAreaMap />

        {/* TOWING & ACCESS CLEARANCE GUIDE */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-red-600 mb-1">
                <Truck className="w-4 h-4" />
                <span>Site Access &amp; Haul Specifications</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-950 tracking-tight">
                Machine Dimensions &amp; Towing Requirements
              </h2>
            </div>
            <Link
              href="/#Booknow"
              className="btn-red px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 shrink-0"
            >
              <span>Schedule Delivery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-900 text-white font-black uppercase text-[11px] tracking-wider">
                    <th className="py-3.5 px-4">Equipment Unit</th>
                    <th className="py-3.5 px-4">Clearance / Width</th>
                    <th className="py-3.5 px-4">Operating Weight</th>
                    <th className="py-3.5 px-4">Delivery &amp; Tow Guidelines</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {towSpecs.map((row) => (
                    <tr key={row.slug} className="hover:bg-yellow-50/40">
                      <td className="py-3.5 px-4 font-black text-gray-950">
                        <Link href={`/equipment/${row.slug}`} className="hover:text-red-600">
                          {row.name}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-gray-800 whitespace-nowrap">{row.width}</td>
                      <td className="py-3.5 px-4 font-bold text-gray-800 whitespace-nowrap">{row.weight}</td>
                      <td className="py-3.5 px-4 text-gray-600 font-medium">{row.towNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 p-4 rounded-2xl bg-yellow-50 border-2 border-yellow-300 flex items-start gap-3 text-xs text-yellow-950 font-semibold">
            <ShieldCheck className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>
              <strong>Arizona 811 Dig-Law Reminder (A.R.S. § 40-360.21):</strong> All earth-moving excavations require contacting Arizona 811 at least two full working days prior to digging.
            </span>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

