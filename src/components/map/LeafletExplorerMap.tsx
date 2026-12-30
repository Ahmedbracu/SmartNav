"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DHAKA_CENTER: [number, number] = [23.7389, 90.3964];
const DEFAULT_ZOOM = 13;

export interface MapMarker {
  id: string;
  lng: number;
  lat: number;
  label?: string;
  color?: string;
  focus?: boolean;
}

interface LeafletExplorerMapProps {
  markers?: MapMarker[];
  routeGeoJSON?: GeoJSON.FeatureCollection | null;
  onMapClick?: (lngLat: { lng: number; lat: number }) => void;
  onMarkerClick?: (id: string) => void;
  className?: string;
}

export default function LeafletExplorerMap({
  markers = [],
  routeGeoJSON = null,
  onMapClick,
  onMarkerClick,
  className = "",
}: LeafletExplorerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    onMarkerClickRef.current = onMarkerClick;
  }, [onMapClick, onMarkerClick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DHAKA_CENTER,
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);
    L.control.attribution({ position: "bottomright", prefix: "© OpenStreetMap" }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.({ lng: e.latlng.lng, lat: e.latlng.lat });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    markers.forEach((m) => {
      const color = m.color || "#1A73E8";
      const icon = L.divIcon({
        className: "explorer-marker",
        html: `<div style="
          width: 22px; height: 22px; border-radius: 50%;
          background: ${color}; border: 3px solid white;
          box-shadow: 0 2px 10px ${color}66;
        "></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker([m.lat, m.lng], { icon }).addTo(layer);
      if (m.label) {
        marker.bindPopup(
          `<div style="font-family:Inter,sans-serif;font-weight:600;font-size:13px;color:#202124">${m.label}</div>`
        );
      }
      marker.on("click", () => onMarkerClickRef.current?.(m.id));

      if (m.focus) {
        map.flyTo([m.lat, m.lng], 15, { duration: 1 });
      }
    });
  }, [markers]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!routeGeoJSON) return;

    const coords = (routeGeoJSON.features?.[0]?.geometry as GeoJSON.LineString | undefined)?.coordinates;
    if (!coords || coords.length < 2) return;

    const latLngs = coords.map((c) => [c[1], c[0]] as [number, number]);

    L.polyline(latLngs, {
      color: "#1A73E8",
      weight: 10,
      opacity: 0.2,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(layer);

    L.polyline(latLngs, {
      color: "#1A73E8",
      weight: 5,
      opacity: 0.9,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(layer);

    map.fitBounds(L.latLngBounds(latLngs), { padding: [60, 60] });
  }, [routeGeoJSON]);

  return <div ref={containerRef} className={`relative z-0 w-full h-full ${className}`} />;
}
