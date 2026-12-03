import React, { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ReservationTracker from "@/components/ReservationTracker";

export const metadata = {
  title: "Track Your Reservation & Delivery | AZ Rental Guy",
  description:
    "Check your 48-hour equipment hold status, live delivery dispatch progress, deposit status, and digital rental agreement online.",
};

export default function TrackReservationPage() {
  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-28 sm:pt-32 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center mb-10">
          <span className="inline-block bg-yellow-100 border border-yellow-300 text-yellow-900 font-black text-xs uppercase tracking-widest px-3 py-1 rounded-full mb-3">
            Self-Service Dispatch Lookup
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-gray-950 tracking-tight">
            Track Your Rental &amp; <span className="text-red-600">Delivery Status</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-gray-600 font-medium max-w-2xl mx-auto">
            Enter your reservation hold ID (from your confirmation page or email) and the last 4 digits of your phone number to view dispatch timing, deposit status, or sign your agreement.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="max-w-4xl mx-auto p-8 text-center text-gray-500 font-bold">
              Loading reservation tracker...
            </div>
          }
        >
          <ReservationTracker />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

