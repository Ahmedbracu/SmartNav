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
            const area =
              addr.suburb ||
              addr.neighbourhood ||
              addr.road ||
              addr.city_district ||
              addr.town ||
              addr.city;
            if (area) {
              name = area;
            } else if (data.display_name) {
              name = data.display_name.split(",")[0];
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
