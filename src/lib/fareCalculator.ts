/**
 * Bangladesh Transport Fare Calculator
 *
 * Implements official BRTA (Bangladesh Road Transport Authority) regulated fare
 * structures alongside estimated market/app rates for non-regulated modes.
 *
 * Sources:
 * - BRTA: https://brta.gov.bd/pages/static-pages/6922de89933eb65569e1b600
 * - Ministry of Finance: https://mof.gov.bd/pages/notices/6940337635ce18e1c05689bf
 */

export type FareCategory = "brta_regulated" | "market_estimate" | "metro_tariff";

export interface FareRuleSpec {
  id: string;
  type: string;
  category: FareCategory;
  /** Minimum / base fare in BDT */
  baseFare: number;
  /** Distance (km) included in the base fare (e.g., 2 km for CNG) */
  includedKm: number;
  /** Per-km rate in BDT after includedKm */
  perKm: number;
  /** Optional waiting charge per minute in traffic (BDT) */
  waitingPerMin?: number;
  /** Travel time multiplier relative to car driving time */
  timeMult: number;
  /** Short human-readable rate summary */
  rateSummary: string;
  /** Additional notes from BRTA / market rules */
  notes: string;
}

export interface CalculatedFare {
  id: string;
  type: string;
  category: FareCategory;
  cost: number;
  estimatedTimeMin: number;
  rateSummary: string;
  notes: string;
  waitingPerMin?: number;
}

export const BRTA_FARE_SOURCES = {
  brta: "https://brta.gov.bd/pages/static-pages/6922de89933eb65569e1b600",
  mof: "https://mof.gov.bd/pages/notices/6940337635ce18e1c05689bf",
};

export const TRANSPORT_FARE_RULES: FareRuleSpec[] = [
  {
    id: "city_bus_large",
    type: "City Bus (Large, 52-seat)",
    category: "brta_regulated",
    baseFare: 10,
    includedKm: 0,
    perKm: 2.7,
    timeMult: 1.6,
    rateSummary: "৳10 min · ৳2.70/km",
    notes: "BRTA diesel bus rate for Dhaka & Chattogram metro areas (updated Sept 2026).",
  },
  {
    id: "city_minibus",
    type: "City Minibus (30-seat)",
    category: "brta_regulated",
    baseFare: 8,
    includedKm: 0,
    perKm: 2.59,
    timeMult: 1.5,
    rateSummary: "৳8 min · ৳2.59/km",
    notes: "BRTA diesel minibus rate for metro areas.",
  },
  {
    id: "inter_district_bus",
    type: "Inter-District Bus (Non-AC)",
    category: "brta_regulated",
    baseFare: 0,
    includedKm: 0,
    perKm: 2.4,
    timeMult: 1.4,
    rateSummary: "৳2.40/km + tolls",
    notes: "BRTA 52-seat non-AC diesel rate; bridge and road tolls are added separately.",
  },
  {
    id: "cng_auto",
    type: "CNG Auto-Rickshaw",
    category: "brta_regulated",
    baseFare: 40,
    includedKm: 2,
    perKm: 12,
    waitingPerMin: 2,
    timeMult: 1.0,
    rateSummary: "৳40 (first 2 km) · ৳12/km",
    notes: "৳2/min waiting charge in traffic. Drivers frequently negotiate flat fares.",
  },
  {
    id: "metro_rail",
    type: "Metro Rail (MRT-6)",
    category: "metro_tariff",
    baseFare: 20,
    includedKm: 0,
    perKm: 5,
    timeMult: 0.5,
    rateSummary: "৳20 min · ~৳5/km",
    notes: "Estimated DMTCL MRT-6 distance tariff; avoids road traffic.",
  },
  {
    id: "ride_bike",
    type: "Bike (Pathao / Ride-Share)",
    category: "market_estimate",
    baseFare: 30,
    includedKm: 1,
    perKm: 12,
    timeMult: 0.8,
    rateSummary: "Market / App rate",
    notes: "Not fixed by government; varies by app demand & surge pricing.",
  },
  {
    id: "ride_car",
    type: "Car (Uber X / Ride-Share)",
    category: "market_estimate",
    baseFare: 60,
    includedKm: 1,
    perKm: 25,
    timeMult: 1.2,
    rateSummary: "Market / App rate",
    notes: "Not fixed by government; AC buses, ride-sharing & cargo use market rates.",
  },
];

/**
 * Calculate fare in BDT for a given rule and distance in km.
 */
export function calculateFareForRule(rule: FareRuleSpec, distanceKm: number): number {
  const safeDistance = Math.max(0, distanceKm);

  if (rule.includedKm > 0) {
    // Tiered base fare covering first N km (e.g. CNG: ৳40 for first 2 km, then ৳12/km)
    if (safeDistance <= rule.includedKm) {
      return Math.round(rule.baseFare);
    }
    return Math.round(rule.baseFare + (safeDistance - rule.includedKm) * rule.perKm);
  }

  // Per-km rate with a minimum/base floor (e.g. City Bus: max(৳10, km * ৳2.70))
  const distanceCost = safeDistance * rule.perKm;
  return Math.max(rule.baseFare, Math.round(distanceCost));
}

/**
 * Calculate fares and estimated times for all supported transport modes.
 */
export function calculateAllFares(
  distanceKm: number,
  durationMin: number,
  trafficMultiplier = 1.0
): CalculatedFare[] {
  return TRANSPORT_FARE_RULES.map((rule) => ({
    id: rule.id,
    type: rule.type,
    category: rule.category,
    cost: calculateFareForRule(rule, distanceKm),
    estimatedTimeMin: Math.max(1, Math.round(durationMin * rule.timeMult * trafficMultiplier)),
    rateSummary: rule.rateSummary,
    notes: rule.notes,
    waitingPerMin: rule.waitingPerMin,
  }));
}
