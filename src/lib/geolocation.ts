export interface DetectedLocation {
  name: string;
  lat: number;
  lon: number;
}

/**
 * Detect device GPS position and reverse-geocode it via Nominatim.
 */
export function detectCurrentLocation(): Promise<DetectedLocation> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Geolocation is not supported by this browser."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        let name = `Current Location (${lat.toFixed(4)}, ${lon.toFixed(4)})`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`,
            { headers: { "User-Agent": "SmartNav-Dhaka/1.0" } }
          );
          if (res.ok) {
            const data = await res.json();
            const addr = data.address || {};
            const specific =
              addr.road ||
              addr.neighbourhood ||
              addr.quarter ||
              addr.residential ||
              addr.amenity;
            const area =
              addr.suburb ||
              addr.city_district ||
              addr.town ||
              addr.city;
            const parts = [specific, area].filter(
              (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx
            );
            if (parts.length > 0) {
              name = parts.join(", ");
            } else if (data.display_name) {
              name = data.display_name.split(",").slice(0, 2).join(", ").trim();
            }
          }
        } catch {
          // Keep coordinate label if reverse geocode fails
        }

        resolve({ name, lat, lon });
      },
      (err) => {
        reject(new Error(err.message || "Unable to retrieve your location."));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  });
}
