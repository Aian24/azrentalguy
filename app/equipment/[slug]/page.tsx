import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EquipmentDetailView from "@/components/EquipmentDetailView";
import { FLEET } from "@/lib/fleet";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return FLEET.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const machine = FLEET.find((f) => f.slug === slug || f.id === slug);
  if (!machine) {
    return { title: "Equipment Not Found | AZ Rental Guy" };
  }

  return {
    title: `${machine.name} Rental Phoenix & Scottsdale | AZ Rental Guy`,
    description: `Rent our ${machine.name} ($${machine.dailyRate}/day, $${machine.weeklyRate}/week) with $150 flat Valley-wide jobsite delivery across Phoenix, Cave Creek, and Maricopa County.`,
  };
}

export default async function EquipmentDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const machine = FLEET.find((f) => f.slug === slug || f.id === slug);

  if (!machine) {
    notFound();
  }

  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pt-28 sm:pt-32 pb-16">
        <EquipmentDetailView initialMachine={machine} />
      </main>
      <Footer />
    </div>
  );
}

