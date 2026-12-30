"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { Map as MapLibreMap_, NavigationControl, GeolocateControl, ScaleControl, Marker, Popup, LngLatBounds } from "maplibre-gl";
import type { Map as MapLibreMapType } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

/* ────────────────────────────────────────────
 * Tile source: OpenFreeMap (free, no key)
 * https://openfreemap.org
 * Style: "liberty" — clean, modern, OSM-based
 * ──────────────────────────────────────────── */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const OSM_FALLBACK_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: "raster" as const,
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster" as const,
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

/** Dhaka city centre — Shahbag */
const DHAKA_CENTER: [number, number] = [90.3964, 23.7389];
const DEFAULT_ZOOM = 12.5;

export interface MapMarker {
  id: string;
  lng: number;
  lat: number;
  label?: string;
  color?: string;
  /** If true, the map will fly to this marker */
  focus?: boolean;
}

interface MapLibreMapProps {
  markers?: MapMarker[];
  /** GeoJSON geometry for a route line */
  routeGeoJSON?: GeoJSON.FeatureCollection | null;
  /** Called when user clicks on the map (not on a marker) */
  onMapClick?: (lngLat: { lng: number; lat: number }) => void;
  /** Called when a marker is clicked */
  onMarkerClick?: (id: string) => void;
  /** Extra CSS class for the container */
  className?: string;
  /** Enable 3D building extrusions (default true) */
  buildings3D?: boolean;
  /** Initial pitch in degrees (default 45) */
  pitch?: number;
}

export default function MapLibreMap({
  markers = [],
  routeGeoJSON = null,
  onMapClick,
  onMarkerClick,
  className = "",
  buildings3D = true,
  pitch = 45,
}: MapLibreMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMapType | null>(null);
  const markersRef = useRef<globalThis.Map<string, Marker>>(new globalThis.Map());
  const [mapLoaded, setMapLoaded] = useState(false);

  /* ── Initialise map ─────────────────────── */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap_({
      container: containerRef.current,
      style: STYLE_URL,
      center: DHAKA_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch,
      bearing: -12,
    });

    let fallbackApplied = false;
    const applyFallbackStyle = () => {
      if (fallbackApplied || !mapRef.current) return;
      fallbackApplied = true;
      map.setStyle(OSM_FALLBACK_STYLE);
      setMapLoaded(true);
    };

    const styleTimeout = setTimeout(() => {
      if (!map.isStyleLoaded()) {
        applyFallbackStyle();
      }
    }, 4500);

    map.on("error", () => {
      if (!map.isStyleLoaded()) {
        applyFallbackStyle();
      }
    });

    // Navigation controls (zoom, compass)
    map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    // Geolocation button
    map.addControl(
      new GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: true,
      }),
      "top-right"
    );
    // Scale bar
    map.addControl(new ScaleControl({ maxWidth: 120 }), "bottom-left");

    map.on("load", () => {
      clearTimeout(styleTimeout);
      /* Optional 3D building layer */
      if (buildings3D) {
        const layers = map.getStyle().layers;
        // Find the first symbol layer to insert buildings below labels
        let labelLayerId: string | undefined;
        for (const layer of layers || []) {
          if (layer.type === "symbol" && (layer as any).layout?.["text-field"]) {
            labelLayerId = layer.id;
            break;
          }
        }

        // Only add if the style has a building source layer
        try {
          map.addLayer(
            {
              id: "3d-buildings",
              source: "openmaptiles",
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 14,
              paint: {
                "fill-extrusion-color": "#c4b5a0",
                "fill-extrusion-height": ["get", "render_height"],
                "fill-extrusion-base": ["get", "render_min_height"],
                "fill-extrusion-opacity": 0.55,
              },
            },
            labelLayerId
          );
        } catch {
          // Style may not have the building source layer — that's fine
        }
      }

      setMapLoaded(true);
    });

    map.on("click", (e) => {
      onMapClick?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
    });

    mapRef.current = map;

    return () => {
      clearTimeout(styleTimeout);
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Sync markers ───────────────────────── */
  const syncMarkers = useCallback(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const currentIds = new Set(markers.map((m) => m.id));
    // Remove stale markers
    markersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });

    // Add / update markers
    markers.forEach((m) => {
      const existing = markersRef.current.get(m.id);
      if (existing) {
        existing.setLngLat([m.lng, m.lat]);
      } else {
        const el = document.createElement("div");
        el.className = "smartnav-marker";
        el.style.width = "32px";
        el.style.height = "32px";
        el.style.borderRadius = "50% 50% 50% 0";
        el.style.transform = "rotate(-45deg)";
        el.style.backgroundColor = m.color || "#1A73E8";
        el.style.border = "3px solid white";
        el.style.boxShadow = "0 2px 8px rgba(0,0,0,0.3)";
        el.style.cursor = "pointer";
        el.style.transition = "transform 0.2s";

        const inner = document.createElement("div");
        inner.style.width = "10px";
        inner.style.height = "10px";
        inner.style.borderRadius = "50%";
        inner.style.backgroundColor = "white";
        inner.style.position = "absolute";
        inner.style.top = "50%";
        inner.style.left = "50%";
        inner.style.transform = "translate(-50%, -50%) rotate(45deg)";
        el.appendChild(inner);

        el.addEventListener("mouseenter", () => { el.style.transform = "rotate(-45deg) scale(1.15)"; });
        el.addEventListener("mouseleave", () => { el.style.transform = "rotate(-45deg) scale(1)"; });

        const marker = new Marker({ element: el, anchor: "bottom" })
          .setLngLat([m.lng, m.lat])
          .addTo(map);

        if (m.label) {
          marker.setPopup(
            new Popup({ offset: 24, closeButton: false, className: "smartnav-popup" })
              .setHTML(`<div style="font-weight:600;font-size:13px;padding:4px 8px">${m.label}</div>`)
          );
        }

        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onMarkerClick?.(m.id);
        });

        markersRef.current.set(m.id, marker);
      }

      // Fly to focused marker
      if (m.focus) {
        map.flyTo({ center: [m.lng, m.lat], zoom: 15, pitch: 50, duration: 1400 });
      }
    });
  }, [markers, mapLoaded, onMarkerClick]);

  useEffect(() => {
    syncMarkers();
  }, [syncMarkers]);

  /* ── Sync route line ────────────────────── */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const SOURCE_ID = "route-line";
    const LAYER_GLOW = "route-line-glow";
    const LAYER_MAIN = "route-line-main";

    if (!routeGeoJSON) {
      // Remove route layers if they exist
      if (map.getLayer(LAYER_MAIN)) map.removeLayer(LAYER_MAIN);
      if (map.getLayer(LAYER_GLOW)) map.removeLayer(LAYER_GLOW);
      if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      return;
    }

    // Add or update source
    const existing = map.getSource(SOURCE_ID) as any;
    if (existing) {
      existing.setData(routeGeoJSON);
    } else {
      map.addSource(SOURCE_ID, { type: "geojson", data: routeGeoJSON });

      // Glow layer (wider, semi-transparent)
      map.addLayer({
        id: LAYER_GLOW,
        type: "line",
        source: SOURCE_ID,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1A73E8",
          "line-width": 10,
          "line-opacity": 0.2,
        },
      });

      // Main route line
      map.addLayer({
        id: LAYER_MAIN,
        type: "line",
        source: SOURCE_ID,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1A73E8",
          "line-width": 4,
          "line-opacity": 0.85,
        },
      });
    }

    // Fit map to route bounds
    const coords = (routeGeoJSON as any).features?.[0]?.geometry?.coordinates;
    if (coords && coords.length > 1) {
      const bounds = coords.reduce(
        (b: LngLatBounds, c: [number, number]) => b.extend(c),
        new LngLatBounds(coords[0], coords[0])
      );
      map.fitBounds(bounds, { padding: 80, duration: 1200 });
    }
  }, [routeGeoJSON, mapLoaded]);

  return (
    <div className={`relative w-full h-full ${className}`}>
      <div ref={containerRef} className="absolute inset-0 rounded-2xl overflow-hidden" />
      {/* Animated loading skeleton */}
      {!mapLoaded && (
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#E8F0FE] to-[#D2E3FC] flex items-center justify-center z-10">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-3 border-[#1A73E8] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-medium text-[#5F6368] tracking-wide">Loading map…</span>
          </div>
        </div>
      )}
    </div>
  );
}
