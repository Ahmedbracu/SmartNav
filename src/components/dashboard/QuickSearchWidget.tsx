"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import dynamic from "next/dynamic";
import LocationSearch, { NominatimResult } from "@/components/map/LocationSearch";
import { detectCurrentLocation } from "@/lib/geolocation";

const DhakaMap = dynamic(() => import("@/components/map/DhakaMap"), { ssr: false });

interface SelectedPoint {
  name: string;
  lat: number;
  lon: number;
}

export default function QuickSearchWidget({ locations }: { locations: any[] }) {
  const router = useRouter();
  const [source, setSource] = useState<SelectedPoint | null>(null);
  const [sourceLabel, setSourceLabel] = useState("");
  const [dest, setDest] = useState<SelectedPoint | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const handleDetectGps = useCallback(async () => {
    setGpsLoading(true);
    try {
      const detected = await detectCurrentLocation();
      setSource(detected);
      setSourceLabel(detected.name);
    } catch {
      // User can type manually if permission is denied or unavailable
    } finally {
      setGpsLoading(false);
    }
  }, []);

  useEffect(() => {
    handleDetectGps();
  }, [handleDetectGps]);

  const handleSourceSelect = (res: NominatimResult) => {
    const shortName = res.display_name.split(",")[0];
    setSource({ name: shortName, lat: res.lat, lon: res.lon });
    setSourceLabel(shortName);
  };

  const handleDestSelect = (res: NominatimResult) => {
    const shortName = res.display_name.split(",")[0];
    setDest({ name: shortName, lat: res.lat, lon: res.lon });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!source || !dest) return;
    const params = new URLSearchParams({
      srcName: source.name,
      srcLat: String(source.lat),
      srcLng: String(source.lon),
      dstName: dest.name,
      dstLat: String(dest.lat),
      dstLng: String(dest.lon),
    });
    router.push(`/route-finder?${params.toString()}`);
  };

  return (
    <>
      <div className="glass-card p-2 mb-4">
        <DhakaMap
          locations={locations}
          center={source ? [source.lat, source.lon] : undefined}
          showLocations={true}
          height="350px"
        />
      </div>

      <form onSubmit={handleSearch} className="glass-card mb-8 relative !overflow-visible z-20">
        <h2 className="text-xl font-bold text-[#202124] font-['Syne'] mb-4">Where to?</h2>

        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <LocationSearch
              compact
              pinColor="green"
              showGpsButton
              gpsLoading={gpsLoading}
              onGpsClick={handleDetectGps}
              externalValue={sourceLabel}
              onSelect={handleSourceSelect}
              onClear={() => {
                setSource(null);
                setSourceLabel("");
              }}
              placeholder={gpsLoading ? "Detecting your location..." : "Current Location or type place..."}
            />
          </div>

          <div className="flex-1">
            <LocationSearch
              compact
              pinColor="red"
              onSelect={handleDestSelect}
              onClear={() => setDest(null)}
              placeholder="Where to? Type destination..."
            />
          </div>

          <button
            type="submit"
            disabled={!source || !dest}
            className="bg-[#202124] text-white px-8 py-3 rounded-xl font-bold hover:bg-[#3C4043] transition-colors flex items-center justify-center gap-2 shadow-lg hover:shadow-xl disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Search className="w-5 h-5" /> Go
          </button>
        </div>
      </form>
    </>
  );
}
