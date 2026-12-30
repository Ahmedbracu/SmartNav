import mongoose, { Schema, Document, models, model } from "mongoose";

export interface IMetroStation extends Document {
  /** Internal station ID (e.g. "mrt6-uttara-north") */
  station_id: string;
  /** English display name */
  name: string;
  /** Bengali display name */
  name_bn?: string;
  /** Latitude (WGS84) */
  lat: number;
  /** Longitude (WGS84) */
  lng: number;
  /** Metro line identifier (e.g. "MRT-6") */
  line: string;
  /** Station sequence number on the line (0 = first station) */
  sequence: number;
  /** OSM node ID, if sourced from Overpass */
  osm_id?: number;
  /** Whether the station is currently operational */
  operational: boolean;
  /** Data source and verification */
  source: string;
  verified_at: Date;
}

const MetroStationSchema = new Schema<IMetroStation>(
  {
    station_id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    name_bn: { type: String },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    line: { type: String, required: true, default: "MRT-6" },
    sequence: { type: Number, required: true },
    osm_id: { type: Number },
    operational: { type: Boolean, default: true },
    source: { type: String, default: "manual" },
    verified_at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const MetroStation =
  models.MetroStation || model<IMetroStation>("MetroStation", MetroStationSchema);

export default MetroStation;
