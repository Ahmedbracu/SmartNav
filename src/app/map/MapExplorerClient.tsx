"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import LocationSearch, { NominatimResult } from "@/components/map/LocationSearch";
import MapErrorBoundary from "@/components/map/MapErrorBoundary";
import FareDisclaimer from "@/components/ui/FareDisclaimer";
import { calculateAllFares } from "@/lib/fareCalculator";
import { MapPin, Navigation2, Info, Route, Clock, Ruler, ArrowDown, X, Loader2 } from "lucide-react";

/* Dynamic import — Leaflet can't SSR */
const LeafletExplorerMap = dynamic(() => import("@/components/map/LeafletExplorerMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-gradient-to-br from-[#E8F0FE] to-[#D2E3FC] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-3 border-[#1A73E8] border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium text-[#5F6368]">Initialising map…</span>
      </div>
    </div>
  ),
});

interface Pin {
  id: string;
  lng: number;
  lat: number;
  label?: string;
  color?: string;
  focus?: boolean;
}

interface RouteInfo {
  distance_km: number;
  duration_min: number;
  geojson: GeoJSON.FeatureCollection;
}

/** Fetch OSRM driving route between two points */
async function fetchOSRMRoute(
  origin: { lng: number; lat: number },
  dest: { lng: number; lat: number }
): Promise<RouteInfo | null> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = await res.json();
    if (data.code !== "Ok" || !data.routes?.length) return null;

    const route = data.routes[0];
    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: route.geometry,
          properties: {},
        },
      ],
    };

    return {
      distance_km: +(route.distance / 1000).toFixed(1),
      duration_min: Math.round(route.duration / 60),
      geojson,
    };
  } catch (err) {
    console.warn("OSRM route fetch failed:", err);
    return null;
  }
}

export default function MapExplorerClient() {
  const [pins, setPins] = useState<Pin[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<NominatimResult | null>(null);

  /* ── A→B Routing state ──────────────────── */
  const [routeMode, setRouteMode] = useState(false);
  const [origin, setOrigin] = useState<NominatimResult | null>(null);
  const [destination, setDestination] = useState<NominatimResult | null>(null);
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  /* ── User selects a search result (explore mode) */
  const handleSearchSelect = useCallback((result: NominatimResult) => {
    const newPin: Pin = {
      id: `search-${result.place_id}`,
      lng: result.lon,
      lat: result.lat,
      label: result.display_name.split(",")[0],
      color: "#1A73E8",
      focus: true,
    };
    setPins((prev) => [
      ...prev.filter((p) => !p.id.startsWith("search-")),
      newPin,
    ]);
    setSelectedPlace(result);
  }, []);

  /* ── User clicks on the map ─────────────── */
  const handleMapClick = useCallback((lngLat: { lng: number; lat: number }) => {
    if (routeMode) return; // Don't drop pins in route mode
    const id = `tap-${Date.now()}`;
    setPins((prev) => [
      ...prev,
      {
        id,
        lng: lngLat.lng,
        lat: lngLat.lat,
        label: `${lngLat.lat.toFixed(4)}, ${lngLat.lng.toFixed(4)}`,
        color: "#188038",
      },
    ]);
  }, [routeMode]);

  /* ── Fetch route when both endpoints are set */
  const fetchRoute = useCallback(async () => {
    if (!origin || !destination) return;
    setRouteLoading(true);
    setRouteError(null);
    setRouteInfo(null);

    const result = await fetchOSRMRoute(
      { lng: origin.lon, lat: origin.lat },
      { lng: destination.lon, lat: destination.lat }
    );

    if (result) {
      setRouteInfo(result);
      // Set A/B pins
      setPins([
        {
          id: "route-origin",
          lng: origin.lon,
          lat: origin.lat,
          label: origin.display_name.split(",")[0],
          color: "#188038",
        },
        {
          id: "route-dest",
          lng: destination.lon,
          lat: destination.lat,
          label: destination.display_name.split(",")[0],
          color: "#D93025",
        },
      ]);
    } else {
      setRouteError("Could not find a route. OSRM may be temporarily unavailable.");
    }

    setRouteLoading(false);
  }, [origin, destination]);

  /* ── Toggle routing mode ────────────────── */
  const toggleRouteMode = () => {
    if (routeMode) {
      // Exit route mode
      setRouteMode(false);
      setOrigin(null);
      setDestination(null);
      setRouteInfo(null);
      setRouteError(null);
      setPins([]);
    } else {
      setRouteMode(true);
      setSelectedPlace(null);
      setPins([]);
    }
  };

  /* ── Clear ──────────────────────────────── */
  const clearAll = () => {
    setPins([]);
    setSelectedPlace(null);
    setRouteInfo(null);
    setRouteError(null);
    setOrigin(null);
    setDestination(null);
  };

  /* ── Build marker list ──────────────────── */
  const allPins = pins;

  return (
    <div className="relative w-full h-[calc(100vh-64px)] overflow-hidden rounded-2xl">
      {/* Map fills the container */}
      <MapErrorBoundary>
        <LeafletExplorerMap
          markers={allPins}
          routeGeoJSON={routeInfo?.geojson ?? null}
          onMapClick={handleMapClick}
          className="w-full h-full"
        />
      </MapErrorBoundary>

      {/* ── Search / Route panel — top left ──── */}
      <div className="absolute top-4 left-4 z-20 w-full max-w-md">
        {!routeMode ? (
          /* Explore mode: single search */
          <LocationSearch onSelect={handleSearchSelect} />
        ) : (
          /* Route mode: A → B inputs */
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#DADCE0] p-4 space-y-3">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#202124] flex items-center gap-2">
                <Route className="w-4 h-4 text-[#1A73E8]" />
                Route Planner
              </h3>
              <button
                onClick={toggleRouteMode}
                className="text-[#5F6368] hover:text-[#D93025] transition-colors"
                aria-label="Close route planner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Origin */}
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#188038] border-2 border-white shadow" />
              <LocationSearch
                onSelect={(r) => setOrigin(r)}
                placeholder="Origin — where are you?"
                className="pl-2"
              />
              {origin && (
                <div className="mt-1 ml-8 text-[11px] text-[#188038] font-medium truncate">
                  ✓ {origin.display_name.split(",")[0]}
                </div>
              )}
            </div>

            <div className="flex justify-center">
              <ArrowDown className="w-4 h-4 text-[#DADCE0]" />
            </div>

            {/* Destination */}
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#D93025] border-2 border-white shadow" />
              <LocationSearch
                onSelect={(r) => setDestination(r)}
                placeholder="Destination — where to?"
                className="pl-2"
              />
              {destination && (
                <div className="mt-1 ml-8 text-[11px] text-[#D93025] font-medium truncate">
                  ✓ {destination.display_name.split(",")[0]}
                </div>
              )}
            </div>

            {/* Route button */}
            <button
              onClick={fetchRoute}
              disabled={!origin || !destination || routeLoading}
              className="w-full py-3 rounded-xl bg-[#1A73E8] text-white font-semibold text-sm hover:bg-[#1557B0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {routeLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Finding route…
                </>
              ) : (
                <>
                  <Navigation2 className="w-4 h-4" /> Get Directions
                </>
              )}
            </button>

            {routeError && (
              <div className="text-xs text-[#D93025] bg-[#D93025]/8 px-3 py-2 rounded-lg">
                {routeError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Route / Explore toggle pill — top right ──── */}
      <div className="absolute top-4 right-16 z-20">
        <button
          onClick={toggleRouteMode}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg border text-xs font-semibold transition-all ${
            routeMode
              ? "bg-[#1A73E8] text-white border-[#1A73E8]"
              : "bg-white/95 backdrop-blur-xl text-[#5F6368] border-[#DADCE0] hover:text-[#1A73E8] hover:border-[#1A73E8]"
          }`}
        >
          <Route className="w-4 h-4" />
          {routeMode ? "Routing" : "Directions"}
        </button>
      </div>

      {/* ── Route result card — bottom left ──── */}
      {routeInfo && (
        <div className="absolute bottom-6 left-4 z-20 max-w-sm animate-in slide-in-from-bottom-4 duration-300">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#DADCE0] p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-[#1A73E8]/10 flex items-center justify-center">
                <Route className="w-4 h-4 text-[#1A73E8]" />
              </div>
              <div>
                <h3 className="font-bold text-[#202124] text-sm">Route Found</h3>
                <p className="text-[10px] text-[#9AA0A6]">via OSRM road network</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="bg-[#F8F9FA] rounded-xl p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-[#5F6368] mb-1">
                  <Ruler className="w-3.5 h-3.5" />
                  <span className="text-[10px] uppercase tracking-wider font-semibold">Distance</span>
                </div>
                <div className="text-lg font-bold text-[#202124]">
                  {routeInfo.distance_km} <span className="text-xs font-medium text-[#5F6368]">km</span>
                </div>
              </div>
              <div className="bg-[#F8F9FA] rounded-xl p-3 text-center">
                <div className="flex items-center justify-center gap-1 text-[#5F6368] mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-[10px] uppercase tracking-wider font-semibold">Est. Time</span>
                </div>
                <div className="text-lg font-bold text-[#202124]">
                  {routeInfo.duration_min} <span className="text-xs font-medium text-[#5F6368]">min</span>
                </div>
              </div>
            </div>

            {/* Endpoints */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-[#188038] shrink-0" />
                <span className="text-[#5F6368] truncate">{origin?.display_name.split(",")[0]}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-[#D93025] shrink-0" />
                <span className="text-[#5F6368] truncate">{destination?.display_name.split(",")[0]}</span>
              </div>
            </div>

            {/* Estimated Fares (BRTA & Market) */}
            <div className="mt-3 pt-3 border-t border-[#DADCE0]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5F6368] mb-2">
                Est. Fares (BRTA &amp; Market)
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {calculateAllFares(routeInfo.distance_km, routeInfo.duration_min).map((f) => (
                  <div key={f.id} className="flex items-center justify-between text-xs bg-[#F8F9FA] rounded-lg px-2.5 py-1.5">
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-[#202124] truncate">{f.type}</div>
                      <div className="text-[10px] text-[#5F6368]">{f.rateSummary}</div>
                    </div>
                    <div className="font-bold text-[#1A73E8] shrink-0">৳{f.cost}</div>
                  </div>
                ))}
              </div>
              <FareDisclaimer compact className="mt-2" />
            </div>

            <div className="mt-2 text-[10px] text-[#9AA0A6] italic">
              Road distance via OSRM. Travel time is an estimate based on road network — not live traffic.
            </div>
          </div>
        </div>
      )}

      {/* ── Explore mode info card — bottom left ──── */}
      {!routeMode && selectedPlace && !routeInfo && (
        <div className="absolute bottom-6 left-4 z-20 max-w-sm animate-in slide-in-from-bottom-4 duration-300">
          <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-[#DADCE0] p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1A73E8]/10 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#1A73E8]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-[#202124] text-sm truncate">
                  {selectedPlace.display_name.split(",")[0]}
                </h3>
                <p className="text-xs text-[#5F6368] mt-0.5 line-clamp-2">
                  {selectedPlace.display_name}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] text-[#9AA0A6] uppercase tracking-wider font-semibold bg-[#F1F3F4] px-2 py-0.5 rounded">
                    {selectedPlace.type.replace(/_/g, " ")}
                  </span>
                  <span className="text-[10px] text-[#9AA0A6]">
                    {selectedPlace.lat.toFixed(4)}, {selectedPlace.lon.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Action pills — bottom right ────── */}
      <div className="absolute bottom-6 right-4 z-20 flex flex-col gap-2">
        {(pins.length > 0 || routeInfo) && (
          <button
            onClick={clearAll}
            className="flex items-center gap-2 bg-white/95 backdrop-blur-xl text-[#D93025] px-4 py-2.5 rounded-full shadow-lg border border-[#DADCE0] text-xs font-semibold hover:bg-[#FEE2E2] transition-colors"
          >
            <X className="w-4 h-4" /> Clear
          </button>
        )}
      </div>

      {/* ── Attribution — bottom centre ────── */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
        <div className="flex items-center gap-1.5 text-[10px] text-[#5F6368]/80 bg-white/60 backdrop-blur-sm px-3 py-1 rounded-full">
          <Info className="w-3 h-3" />
          Map data © OpenStreetMap • Tiles by OpenFreeMap • Search by Nominatim • Routing by OSRM
        </div>
      </div>
    </div>
  );
}
