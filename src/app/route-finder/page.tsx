export const dynamic = 'force-dynamic';
import { Navigation } from "lucide-react";
import connectToDatabase from "@/lib/db";
import Location from "@/models/Location";
import RouteFinderClient from "./RouteFinderClient";
import { Suspense } from "react";

export default async function RouteFinderPage() {
  let locList: { _id: string; name: string; latitude: number; longitude: number; area_zone: string }[] = [];
  let dbError = false;

  try {
    await connectToDatabase();

    const locations = await Location.find().sort({ name: 1 }).lean();

    // Serialize for client component — now includes GPS coordinates for map
    locList = locations.map(l => ({
      _id: l._id.toString(),
      name: l.name,
      latitude: l.latitude,
      longitude: l.longitude,
      area_zone: l.area_zone
    }));
  } catch (err) {
    console.error("RouteFinderPage DB error:", err);
    dbError = true;
  }

  return (
    <div className="animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-[#202124] mb-2 font-['Syne'] flex items-center gap-3">
          <Navigation className="w-8 h-8 text-[#1A73E8]" />
          Route Finder
        </h1>
        <p className="text-[#5F6368]">Find the fastest and cheapest multi-modal routes across Dhaka. Routes are drawn on real roads.</p>
      </div>

      {dbError && (
        <div className="mb-6 p-4 rounded-xl bg-[#F4B400]/10 border border-[#F4B400]/30 text-sm text-[#202124]">
          <strong>Database unavailable:</strong> Could not load saved locations from MongoDB. Check <code>MONGODB_URI</code> in Vercel environment variables.
        </div>
      )}

      <Suspense fallback={<div className="p-12 text-center text-[#5F6368] animate-pulse">Loading Route Engine...</div>}>
        <RouteFinderClient locations={locList} />
      </Suspense>
    </div>
  );
}
