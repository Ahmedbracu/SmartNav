'use server';

import connectToDatabase from '@/lib/db';
import DataSource from '@/models/DataSource';

const INITIAL_SOURCES = [
  {
    source_id: 'osrm-demo',
    name: 'OSRM Public Demo Server',
    url: 'http://router.project-osrm.org',
    what_we_use: 'Road routing geometry, driving distance (km), estimated duration (minutes)',
    licence: 'ODbL (OpenStreetMap)',
    licence_url: 'https://www.openstreetmap.org/copyright',
    update_frequency: 'Real-time routing; OSM data refreshed periodically',
    is_verified: true,
    verified_at: new Date('2026-10-29'),
    requires_api_key: false,
    notes:
      'Demo server — rate limits apply. For production, self-host or use a commercial OSRM provider. ' +
      'Falls back to Haversine formula if unavailable.',
  },
  {
    source_id: 'osm-overpass',
    name: 'OpenStreetMap Overpass API',
    url: 'https://overpass-api.de',
    what_we_use:
      'Bus stop nodes, MRT-6 station geometry (relation 14198546), POI queries within Dhaka bounding box',
    licence: 'ODbL (OpenStreetMap)',
    licence_url: 'https://www.openstreetmap.org/copyright',
    update_frequency: 'Continuous (mirrors OSM edits)',
    is_verified: true,
    verified_at: new Date('2026-10-29'),
    requires_api_key: false,
    notes: 'Must cache results; avoid repeated hammering. Use osm.org/api for small area queries.',
  },
  {
    source_id: 'carto-voyager-tiles',
    name: 'CARTO Voyager Raster Tiles',
    url: 'https://carto.com/basemaps',
    what_we_use:
      'Raster base map tiles on /chaos-map and /route-finder (Leaflet). Will be replaced by OpenFreeMap in Sprint 1–2.',
    licence: 'CC BY 3.0 (attribution required)',
    licence_url: 'https://carto.com/legal/',
    update_frequency: 'Weekly',
    is_verified: true,
    verified_at: new Date('2026-10-29'),
    requires_api_key: false,
    notes: 'Current Leaflet maps use subdomains a–d. Migration to MapLibre/OpenFreeMap planned Sprint 1.',
  },
  {
    source_id: 'openfree-map',
    name: 'OpenFreeMap Vector Tiles',
    url: 'https://openfreemap.org',
    what_we_use:
      'Vector base map tiles for the new /map route (Sprint 1–2). No API key required; hosted by the community.',
    licence: 'ODbL (OpenStreetMap data) + MIT (tile service)',
    licence_url: 'https://openfreemap.org/#terms',
    update_frequency: 'Weekly',
    is_verified: false,
    requires_api_key: false,
    notes: 'Planned for Sprint 1. Must add attribution: "© OpenStreetMap contributors, © OpenFreeMap".',
  },
  {
    source_id: 'nominatim-osm',
    name: 'Nominatim (OpenStreetMap Geocoding)',
    url: 'https://nominatim.openstreetmap.org',
    what_we_use:
      'Forward geocoding (place name → coordinates) for freetext search on the /map page (Sprint 1–2).',
    licence: 'ODbL (OpenStreetMap)',
    licence_url: 'https://nominatim.org/release-docs/develop/api/Overview/#terms-of-use',
    update_frequency: 'Continuous (mirrors OSM)',
    is_verified: false,
    requires_api_key: false,
    notes:
      'Usage policy: max 1 request/second; must set a descriptive User-Agent header; no bulk geocoding. ' +
      'Cache results in Redis (Upstash) for Sprint 9.',
  },
  {
    source_id: 'gtfs-dhaka-metro',
    name: 'DMTCL / Transitous — MRT-6 GTFS Feed',
    url: 'https://data.transitous.org',
    what_we_use:
      'MRT-6 station list, stop sequences, and fare matrix. Manual entry from DMTCL published data if GTFS unavailable.',
    licence: 'Public data (DMTCL, Government of Bangladesh)',
    licence_url: 'https://dmtcl.gov.bd',
    update_frequency: 'On change (typically annual or on service changes)',
    is_verified: false,
    requires_api_key: false,
    notes:
      'Fare figures sourced from DMTCL official published table. ' +
      'Must NEVER be labelled as live or official — always show: ' +
      '"Estimated fare — actual cost may vary. Not an official or live price."',
  },
  {
    source_id: 'brta-bus-fare',
    name: 'BRTA / Government Bus Fare Gazette',
    url: 'https://brta.gov.bd',
    what_we_use:
      'Minimum bus fare rate (BDT 2.15/km) used in the fare engine for local bus cost estimation.',
    licence: 'Public data (Government of Bangladesh)',
    licence_url: 'https://brta.gov.bd',
    update_frequency: 'Annual (gazette notification)',
    is_verified: false,
    requires_api_key: false,
    notes:
      'All bus fares labelled as estimates based on BRTA gazette rate. ' +
      'Actual fares may differ by route or operator.',
  },
  {
    source_id: 'seed-manual',
    name: 'SmartNav Hand-Curated Location Seed',
    url: 'https://github.com/Ahmedbracu/SmartNav',
    what_we_use:
      '15 key Dhaka locations (Mirpur, Banani, Gulshan, Dhanmondi, etc.) with lat/lng and area zones.',
    licence: 'Internal (project data)',
    licence_url: 'https://github.com/Ahmedbracu/SmartNav',
    update_frequency: 'On demand',
    is_verified: true,
    verified_at: new Date('2026-10-29'),
    requires_api_key: false,
    notes: 'Coordinates verified against Google Maps / OSM. Used as fallback location list.',
  },
];

/**
 * Seed the data_sources collection.
 * Uses upsert so it is safe to run multiple times.
 */
export async function seedDataSources(): Promise<{ seeded: number; errors: string[] }> {
  await connectToDatabase();

  const errors: string[] = [];
  let seeded = 0;

  for (const source of INITIAL_SOURCES) {
    try {
      await DataSource.findOneAndUpdate(
        { source_id: source.source_id },
        { $set: source },
        { upsert: true, new: true }
      );
      seeded++;
    } catch (err: unknown) {
      errors.push(
        `Failed to seed ${source.source_id}: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return { seeded, errors };
}
