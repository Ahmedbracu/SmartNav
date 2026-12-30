"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Search, MapPin, X, Loader2, LocateFixed } from "lucide-react";

/* ────────────────────────────────────────────
 * Nominatim free geocoder (no API key needed)
 * https://nominatim.openstreetmap.org
 * Policy: max 1 req/sec, custom User-Agent
 * We debounce at 400ms and scope to Dhaka bbox
 * ──────────────────────────────────────────── */

const NOMINATIM_BASE = "https://nominatim.openstreetmap.org/search";

/** Bounding box for greater Dhaka (viewbox for Nominatim) */
const DHAKA_BBOX = "90.25,23.60,90.55,23.95"; // lon1,lat1,lon2,lat2

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: number;
  lon: number;
  type: string;
  importance: number;
}

interface LocationSearchProps {
  /** Called when user selects a result */
  onSelect: (result: NominatimResult) => void;
  /** Called when user clears the input */
  onClear?: () => void;
  /** External label to display (e.g. from GPS auto-detection) */
  externalValue?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Extra class on wrapper */
  className?: string;
  /** Pin icon color */
  pinColor?: "blue" | "green" | "red";
  /** Show GPS locate button */
  showGpsButton?: boolean;
  /** Called when GPS button is clicked */
  onGpsClick?: () => void;
  /** Whether GPS lookup is in progress */
  gpsLoading?: boolean;
  /** Compact input styling for forms */
  compact?: boolean;
}

export default function LocationSearch({
  onSelect,
  onClear,
  externalValue,
  placeholder = "Search Dhaka — e.g. Dhanmondi, Gulshan…",
  className = "",
  pinColor = "blue",
  showGpsButton = false,
  onGpsClick,
  gpsLoading = false,
  compact = false,
}: LocationSearchProps) {
  const [query, setQuery] = useState(externalValue ?? "");
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (externalValue !== undefined) {
      setQuery(externalValue);
    }
  }, [externalValue]);

  /* ── Debounced Nominatim search ─────────── */
  const searchNominatim = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        format: "json",
        addressdetails: "1",
        limit: "6",
        viewbox: DHAKA_BBOX,
        bounded: "0",
        countrycodes: "bd",
      });

      const res = await fetch(`${NOMINATIM_BASE}?${params}`, {
        headers: { "User-Agent": "SmartNav-Dhaka/1.0" },
      });

      if (!res.ok) throw new Error("Nominatim request failed");

      const data = await res.json();
      const mapped: NominatimResult[] = data.map((item: any) => ({
        place_id: item.place_id,
        display_name: item.display_name,
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        type: item.type,
        importance: item.importance,
      }));

      setResults(mapped);
      setOpen(mapped.length > 0);
      setActiveIndex(-1);
    } catch (err) {
      console.warn("Nominatim search error:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => searchNominatim(val), 400);
  };

  const handleSelect = (result: NominatimResult) => {
    setQuery(result.display_name.split(",")[0]); // Show first part
    setOpen(false);
    onSelect(result);
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setOpen(false);
    onClear?.();
  };

  /* ── Keyboard nav ───────────────────────── */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((prev) => Math.min(prev + 1, results.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((prev) => Math.max(prev - 1, 0));
        break;
      case "Enter":
        e.preventDefault();
        if (activeIndex >= 0 && results[activeIndex]) {
          handleSelect(results[activeIndex]);
        }
        break;
      case "Escape":
        setOpen(false);
        break;
    }
  };

  /* ── Close on outside click ─────────────── */
  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  /** Shorten a Nominatim display_name for Dhaka context */
  const shorten = (name: string) => {
    const parts = name.split(",").map((s) => s.trim());
    // Remove country and postal code
    const meaningful = parts.filter(
      (p) => !p.match(/^\d{4}$/) && p !== "Bangladesh" && p !== "Dhaka Division"
    );
    return meaningful.slice(0, 3).join(", ");
  };

  const iconColorClass =
    pinColor === "green"
      ? "text-[#188038]"
      : pinColor === "red"
      ? "text-[#D93025]"
      : "text-[#5F6368] group-focus-within:text-[#1A73E8]";

  const LeftIcon = pinColor === "blue" ? Search : MapPin;

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {/* Input */}
      <div className="relative group">
        <LeftIcon className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 transition-colors pointer-events-none ${iconColorClass}`} />
        <input
          type="text"
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full ${
            compact
              ? "pl-11 py-3 rounded-xl bg-white/90 text-sm"
              : "pl-12 py-3.5 rounded-2xl bg-white/95 backdrop-blur-md shadow-lg text-[15px]"
          } ${
            showGpsButton ? "pr-20" : "pr-10"
          } border border-[#DADCE0] text-[#202124] font-medium placeholder:text-[#9AA0A6] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/40 focus:border-[#1A73E8] transition-all`}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {(loading || gpsLoading) && (
            <Loader2 className="w-4 h-4 text-[#1A73E8] animate-spin" />
          )}
          {!loading && query && (
            <button
              type="button"
              onClick={handleClear}
              className="w-5 h-5 text-[#9AA0A6] hover:text-[#5F6368] transition-colors flex items-center justify-center"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {showGpsButton && onGpsClick && (
            <button
              type="button"
              onClick={onGpsClick}
              disabled={gpsLoading}
              title="Use my current device location"
              className="p-1.5 rounded-lg bg-[#1A73E8]/10 text-[#1A73E8] hover:bg-[#1A73E8]/20 transition-colors disabled:opacity-50"
              aria-label="Detect current location"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Dropdown */}
      {open && (
        <ul
          className="absolute z-50 mt-2 w-full bg-white/98 backdrop-blur-xl rounded-2xl border border-[#DADCE0] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
          role="listbox"
        >
          {results.map((r, i) => (
            <li
              key={r.place_id}
              role="option"
              aria-selected={i === activeIndex}
              className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                i === activeIndex ? "bg-[#E8F0FE]" : "hover:bg-[#F8F9FA]"
              } ${i > 0 ? "border-t border-[#F1F3F4]" : ""}`}
              onClick={() => handleSelect(r)}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <MapPin className="w-5 h-5 text-[#1A73E8] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#202124] truncate">
                  {r.display_name.split(",")[0]}
                </div>
                <div className="text-xs text-[#5F6368] truncate mt-0.5">
                  {shorten(r.display_name)}
                </div>
              </div>
              <span className="ml-auto text-[10px] text-[#9AA0A6] uppercase tracking-wider font-medium mt-1 shrink-0">
                {r.type.replace(/_/g, " ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
