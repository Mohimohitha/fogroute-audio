import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

async function lookupPlaceName(lat, lon) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&accept-language=en`,
      {
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          "Accept-Language": "en",
        },
      }
    );
    if (!res.ok) throw new Error("reverse geocode failed");
    const data = await res.json();
    const addr = data.address || {};
    const place =
      addr.hamlet ||
      addr.neighbourhood ||
      addr.locality ||
      addr.village ||
      addr.suburb ||
      addr.town ||
      addr.city ||
      addr.road ||
      addr.county ||
      data.name;
    if (place && addr.state) return `${place}, ${addr.state}`;
    if (place) return place;
    return data.display_name?.split(",").slice(0, 2).join(", ") || "Selected Road Area";
  } catch {
    return "Selected Road Area";
  } finally {
    clearTimeout(timer);
  }
}

export default function LocationPickerModal({
  title = "Pick Starting Point",
  initialLabel = "",
  initialCoords = [13.6288, 79.4192],
  onConfirm,
  onClose,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const [query, setQuery] = useState(initialLabel);
  const [coords, setCoords] = useState(initialCoords);
  const [label, setLabel] = useState(initialLabel || "Selected Road Area");
  const [resolvingName, setResolvingName] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");

  const applyPinnedCoords = async (nextCoords, fallbackLabel = "Resolving area...") => {
    setCoords(nextCoords);
    setLabel(fallbackLabel);
    setResolvingName(true);
    const resolved = await lookupPlaceName(nextCoords[0], nextCoords[1]);
    setLabel(resolved);
    setQuery(resolved);
    setResolvingName(false);
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current).setView(initialCoords, 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
    }).addTo(map);

    const marker = L.marker(initialCoords, { draggable: true }).addTo(map);
    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      const next = [Number(pos.lat.toFixed(4)), Number(pos.lng.toFixed(4))];
      applyPinnedCoords(next);
    });

    map.on("click", (e) => {
      const next = [Number(e.latlng.lat.toFixed(4)), Number(e.latlng.lng.toFixed(4))];
      marker.setLatLng(next);
      applyPinnedCoords(next);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current && coords) {
      markerRef.current.setLatLng(coords);
      mapRef.current.setView(coords, 12);
    }
  }, [coords]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3 || trimmed === label) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            trimmed
          )}&count=5&language=en&format=json`
        );
        const json = await res.json();
        setSuggestions(json.results || []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [query, label]);

  const selectSuggestion = (item) => {
    const nextCoords = [
      Number(item.latitude.toFixed(4)),
      Number(item.longitude.toFixed(4)),
    ];
    const fullName = [item.name, item.admin1, item.country].filter(Boolean).join(", ");
    setCoords(nextCoords);
    setLabel(fullName || item.name);
    setQuery(fullName || item.name);
    setSuggestions([]);
    setGpsError("");
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsError("GPS is not supported in this browser.");
      return;
    }
    setGpsLoading(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextCoords = [
          Number(pos.coords.latitude.toFixed(4)),
          Number(pos.coords.longitude.toFixed(4)),
        ];
        setGpsLoading(false);
        await applyPinnedCoords(nextCoords, "Finding your area...");
      },
      () => {
        setGpsError("Could not read GPS. Tap the map or search your town instead.");
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-sky-300/25 bg-[#0b192c] p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-sky-50">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 relative">
          <div className="relative flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any town, highway, or landmark (3+ letters)..."
              className="w-full rounded-xl border border-sky-300/25 bg-[#07111f] px-3.5 py-2.5 text-sm text-sky-50 focus:border-cyan-400 focus:outline-none"
            />
            {searching && (
              <span className="absolute right-3 top-3 text-xs text-sky-300">
                Searching...
              </span>
            )}
            {suggestions.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full rounded-xl border border-sky-300/25 bg-[#07111f] shadow-lg overflow-hidden">
                {suggestions.map((item) => (
                  <li key={`${item.id}-${item.latitude}-${item.longitude}`}>
                    <button
                      type="button"
                      onClick={() => selectSuggestion(item)}
                      className="w-full px-3.5 py-2 text-left text-xs text-sky-100 hover:bg-sky-900/60"
                    >
                      <strong>{item.name}</strong>
                      {item.admin1 ? `, ${item.admin1}` : ""}
                      {item.country ? ` (${item.country})` : ""}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={gpsLoading}
            className="rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            {gpsLoading ? "Locating..." : "Use My Current Location"}
          </button>
        </div>

        {gpsError && <p className="text-xs text-rose-300">{gpsError}</p>}

        <div
          ref={mapContainerRef}
          className="h-64 w-full rounded-xl border border-sky-300/25 overflow-hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200/80">
          <span>
            Selected:{" "}
            <strong>{resolvingName ? "Finding place name..." : label}</strong>
          </span>
          <button
            type="button"
            disabled={resolvingName}
            onClick={() => onConfirm?.({ label, coords })}
            className="rounded-xl bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
}