import mongoose, { Schema, Document, models, model } from "mongoose";

export interface IFareRule extends Document {
  /** Transport type: metro, bus, cng, rickshaw, ride_bike, ride_car, walking */
  transport_type: string;
  /** How fare is calculated: matrix, per_km, negotiated, deep_link_only, free */
  calculation_method: "matrix" | "per_km" | "negotiated" | "deep_link_only" | "free";
  /** For matrix-based fares (e.g. metro): origin station ID */
  origin_station?: string;
  /** For matrix-based fares: destination station ID */
  destination_station?: string;
  /** Base fare in BDT */
  base_fare_bdt: number;
  /** Per-km charge in BDT (for per_km method) */
  per_km_bdt?: number;
  /** Minimum fare in BDT */
  minimum_fare_bdt: number;
  /** Optional additional charges */
  additional_charges?: { description: string; amount_bdt: number }[];
  /** Date this fare became effective */
  effective_date: Date;
  /** Currency — always BDT for now */
  currency: string;
  /** URL of the authoritative source for this fare */
  source_url: string;
  /** Human-readable source description */
  source_description: string;
  /** When this fare rule was last verified */
  verified_at: Date;
  /** How confident we are in this fare */
  confidence: "verified" | "estimated" | "community_estimate";
  /** Free-text notes about this fare rule */
  notes?: string;
}

const FareRuleSchema = new Schema<IFareRule>(
  {
    transport_type: { type: String, required: true, index: true },
    calculation_method: {
      type: String,
      required: true,
      enum: ["matrix", "per_km", "negotiated", "deep_link_only", "free"],
    },
    origin_station: { type: String },
    destination_station: { type: String },
    base_fare_bdt: { type: Number, required: true },
    per_km_bdt: { type: Number },
    minimum_fare_bdt: { type: Number, required: true, default: 0 },
    additional_charges: [
      {
        description: { type: String },
        amount_bdt: { type: Number },
      },
    ],
    effective_date: { type: Date, required: true },
    currency: { type: String, default: "BDT" },
    source_url: { type: String, required: true },
    source_description: { type: String, required: true },
    verified_at: { type: Date, default: Date.now },
    confidence: {
      type: String,
      required: true,
      enum: ["verified", "estimated", "community_estimate"],
      default: "estimated",
    },
    notes: { type: String },
  },
  { timestamps: true }
);

// Compound index for station-to-station lookups (metro fare matrix)
FareRuleSchema.index(
  { transport_type: 1, origin_station: 1, destination_station: 1 },
  { unique: true, sparse: true }
);

const FareRule =
  models.FareRule || model<IFareRule>("FareRule", FareRuleSchema);

export default FareRule;
