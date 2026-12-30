import mongoose, { Schema, Document } from 'mongoose';

export interface IDataSource extends Document {
  source_id: string;           // e.g. "osrm-demo", "openfree-map"
  name: string;                // Human-readable name
  url: string;                 // Base URL or documentation URL
  what_we_use: string;         // Brief description of how SmartNav uses it
  licence: string;             // e.g. "ODbL", "Public domain", "MIT"
  licence_url: string;         // Link to licence text
  update_frequency: string;    // e.g. "Real-time", "Weekly", "Annual", "On change"
  is_verified: boolean;        // Has the licence/usage been confirmed by a human?
  verified_at?: Date;
  requires_api_key: boolean;   // true = never expose key client-side
  notes?: string;
  added_at: Date;
  last_checked_at?: Date;
}

const DataSourceSchema: Schema = new Schema<IDataSource>(
  {
    source_id:         { type: String, required: true, unique: true, trim: true },
    name:              { type: String, required: true, trim: true },
    url:               { type: String, required: true },
    what_we_use:       { type: String, required: true },
    licence:           { type: String, required: true },
    licence_url:       { type: String, required: true },
    update_frequency:  { type: String, required: true },
    is_verified:       { type: Boolean, default: false },
    verified_at:       { type: Date },
    requires_api_key:  { type: Boolean, default: false },
    notes:             { type: String },
    added_at:          { type: Date, default: Date.now },
    last_checked_at:   { type: Date },
  },
  { collection: 'data_sources' }
);

export default mongoose.models.DataSource ||
  mongoose.model<IDataSource>('DataSource', DataSourceSchema);
