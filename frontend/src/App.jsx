import { useEffect, useRef, useState } from "react";
import LocationPickerModal from "./LocationPickerModal";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api/brief";

const INDIA_TIMEZONE = "Asia/Kolkata";
const INDIA_TIMEZONE_LABEL = "Mumbai, India (IST)";

function GlassSelect({ label, value, options, onChange, placeholder = "Select..." }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setFilter("");
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setFilter("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);
  const showSearch = options.length > 12;
  const filtered = showSearch
    ? options.filter((opt) =>
        opt.label.toLowerCase().includes(filter.trim().toLowerCase())
      )
    : options;

  return (
    <div ref={containerRef} className="relative space-y-1">
      {label && <span className="block text-xs text-sky-200/70">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
          open
            ? "border-cyan-400 bg-slate-900 text-sky-50 ring-1 ring-cyan-400/40"
            : "border-sky-300/20 bg-slate-900/90 text-sky-100 hover:border-sky-300/45"
        }`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <span
          className={`shrink-0 text-[10px] text-cyan-300 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          ▼
        </span>
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-cyan-400/35 bg-[#071324]/98 shadow-2xl backdrop-blur-md overflow-hidden">
          {showSearch && (
            <div className="border-b border-sky-200/10 p-2">
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter..."
                className="w-full rounded-lg border border-sky-300/20 bg-slate-900/90 px-2.5 py-1.5 text-xs text-sky-50 placeholder:text-sky-200/40 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          )}
          <ul className="max-h-56 overflow-y-auto py-1 text-xs">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sky-200/50">No matches</li>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        setFilter("");
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-left transition ${
                        active
                          ? "bg-cyan-500/20 text-cyan-200 font-medium"
                          : "text-sky-100/90 hover:bg-sky-900/50"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && <span className="text-cyan-300">✓</span>}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function DarkNumberStepper({ label, value, min, max, onChange }) {
  const clamp = (num) => Math.min(max, Math.max(min, num));

  const handleInput = (e) => {
    const raw = e.target.value;
    if (raw === "") {
      onChange(min);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(Math.trunc(parsed)));
    }
  };

  return (
    <div className="space-y-1">
      <label className="block text-xs text-sky-200/80">{label}</label>
      <div className="flex items-center rounded-xl border border-sky-300/25 bg-[#07111f] overflow-hidden focus-within:border-cyan-400">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(Number(value) - 1))}
          className="px-2.5 py-2 text-xs text-sky-200 hover:bg-sky-900/50 hover:text-cyan-200 transition"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={String(value).padStart(2, "0")}
          onChange={handleInput}
          className="w-full bg-transparent text-center text-xs text-sky-50 focus:outline-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(Number(value) + 1))}
          className="px-2.5 py-2 text-xs text-sky-200 hover:bg-sky-900/50 hover:text-cyan-200 transition"
        >
          +
        </button>
      </div>
    </div>
  );
}

function badgeStyle(level) {
  if (level === "Elevated Fog Concern") {
    return "bg-rose-950/70 text-rose-200 border-rose-500/60";
  }
  if (level === "Moderate Mist") {
    return "bg-amber-950/70 text-amber-200 border-amber-500/60";
  }
  if (level === "Data Unavailable") {
    return "bg-slate-800/80 text-slate-300 border-slate-600";
  }
  return "bg-cyan-950/70 text-cyan-200 border-cyan-500/50";
}

function normalizeCoords(coords, fallback) {
  if (Array.isArray(coords) && coords.length === 2) {
    return [Number(coords[0]), Number(coords[1])];
  }
  if (coords && typeof coords.lat === "number") {
    const lon = typeof coords.lon === "number" ? coords.lon : coords.lng;
    if (typeof lon === "number") return [coords.lat, lon];
  }
  return fallback;
}

function distanceKm(a, b) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function estimateDurationMin(start, end, fallbackMin = 60) {
  if (!start || !end) return fallbackMin;
  const km = distanceKm(start, end);
  return Math.max(15, Math.round((km / 45) * 60));
}

function pickWorstCheckpoint(checkpoints) {
  const withVis = checkpoints.filter((c) => typeof c.visibility_m === "number");
  if (withVis.length > 0) {
    return withVis.reduce((min, cur) =>
      cur.visibility_m < min.visibility_m ? cur : min
    );
  }
  return checkpoints[0];
}

function buildSimpleCheckpointLine(cp, origin, dest) {
  const vis =
    cp.visibility_m != null ? `${Math.round(cp.visibility_m)} meters` : "unknown";
  const hum = cp.humidity != null ? `${cp.humidity} percent humidity` : "";

  if (cp.risk_level === "Elevated Fog Concern") {
    return `Heads up near checkpoint ${cp.index} around ${cp.eta_ist}. Fog risk is elevated with visibility about ${vis}. Slow down, use low beams, and keep extra spacing.`;
  }
  if (cp.risk_level === "Moderate Mist") {
    return `Update for checkpoint ${cp.index} around ${cp.eta_ist}. Light mist is expected with visibility about ${vis}${hum ? ` and ${hum}` : ""}. Keep a steady pace.`;
  }
  if (cp.risk_level === "Data Unavailable") {
    return `Update for checkpoint ${cp.index}. Live weather data is unavailable right now, so stay alert between ${origin} and ${dest}.`;
  }
  return `Checkpoint ${cp.index} around ${cp.eta_ist} looks clear on your way to ${dest}.`;
}

function buildSimplePreTripSummary(data) {
  const cps = data.checkpoints || [];
  const high = cps.filter((c) => c.risk_level === "Elevated Fog Concern");
  const mod = cps.filter((c) => c.risk_level === "Moderate Mist");

  if (high.length > 0) {
    const worst = pickWorstCheckpoint(high);
    const visText =
      worst.visibility_m != null
        ? `about ${Math.round(worst.visibility_m)} meters`
        : "low";
    const severityPhrase =
      worst.visibility_m != null && worst.visibility_m < 1000
        ? "heavy fog"
        : "high moisture and fog risk";
    const shiftAdvice =
      data.mode === "flexible"
        ? " Check the shifted start times below if you want clearer air."
        : " Stay on low beams and keep extra buffer time.";
    return `Trip update from ${data.origin} to ${data.destination}, leaving at ${data.departure_time_ist}. Expect ${severityPhrase} near checkpoint ${worst.index} around ${worst.eta_ist}, with visibility ${visText}.${shiftAdvice}`;
  }
  if (mod.length > 0) {
    const worst = pickWorstCheckpoint(mod);
    return `Trip update from ${data.origin} to ${data.destination}, leaving at ${data.departure_time_ist}. Light mist is likely near checkpoint ${worst.index} around ${worst.eta_ist}. Keep low beams ready and drive calmly.`;
  }
  return `Trip update from ${data.origin} to ${data.destination}, leaving at ${data.departure_time_ist}. Conditions look clear along the route right now.`;
}

export default function App() {
  const [step, setStep] = useState(1);

  const [mode, setMode] = useState("fixed_tanker");
  const [originLabel, setOriginLabel] = useState("Tirupati");
  const [destLabel, setDestLabel] = useState("Chittoor");
  const [originCoords, setOriginCoords] = useState([13.6288, 79.4192]);
  const [destCoords, setDestCoords] = useState([13.2172, 79.1003]);
  const [durationMin, setDurationMin] = useState(100);
  const [pickerTarget, setPickerTarget] = useState(null);

  const [hour, setHour] = useState(4);
  const [minute, setMinute] = useState(30);
  const [demoFixture, setDemoFixture] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState("");
  const [volume, setVolume] = useState(0.65);
  const [rate, setRate] = useState(0.92);
  const [speaking, setSpeaking] = useState(false);
  const [liveTripActive, setLiveTripActive] = useState(false);
  const [simActive, setSimActive] = useState(false);
  const [activeCpIndex, setActiveCpIndex] = useState(null);
  const [liveStatus, setLiveStatus] = useState("");

  const watchIdRef = useRef(null);
  const simTimerRef = useRef(null);
  const announcedRef = useRef(new Set());

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (!selectedVoiceURI && list.length > 0) {
        const preferred =
          list.find((v) => v.lang.toLowerCase().includes("en-in")) ||
          list.find((v) => v.lang.toLowerCase().startsWith("en")) ||
          list[0];
        if (preferred) setSelectedVoiceURI(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [selectedVoiceURI]);

  const stopSpeech = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const stopLiveTracking = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current) {
      clearTimeout(simTimerRef.current);
      simTimerRef.current = null;
    }
    setLiveTripActive(false);
    setSimActive(false);
    setLiveStatus("");
  };

  useEffect(() => {
    return () => {
      stopSpeech();
      stopLiveTracking();
    };
  }, []);

  const speakText = (text) => {
    if (!text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.volume = Math.min(1, Math.max(0.1, Number(volume)));
    utter.rate = Math.min(1.2, Math.max(0.75, Number(rate)));
    utter.pitch = 0.98;
    const chosen = voices.find((v) => v.voiceURI === selectedVoiceURI);
    if (chosen) utter.voice = chosen;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  const handleLocationConfirm = (picked) => {
    if (!picked || !pickerTarget) {
      setPickerTarget(null);
      return;
    }
    const fallback = pickerTarget === "origin" ? originCoords : destCoords;
    const nextCoords = normalizeCoords(picked.coords ?? picked, fallback);
    const nextLabel = picked.label || picked.name || "Selected Road Area";

    if (pickerTarget === "origin") {
      setOriginCoords(nextCoords);
      setOriginLabel(nextLabel);
      setDurationMin(estimateDurationMin(nextCoords, destCoords, durationMin));
    } else {
      setDestCoords(nextCoords);
      setDestLabel(nextLabel);
      setDurationMin(estimateDurationMin(originCoords, nextCoords, durationMin));
    }
    setPickerTarget(null);
  };

  const selectModeAndContinue = (selectedMode) => {
    setMode(selectedMode);
    setStep(2);
  };

  const fetchBrief = async () => {
    stopSpeech();
    stopLiveTracking();
    announcedRef.current.clear();
    setActiveCpIndex(null);
    setLoading(true);
    setError("");

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin_name: originLabel.trim() || "Starting Point",
          dest_name: destLabel.trim() || "Destination",
          start_coords: originCoords,
          end_coords: destCoords,
          total_duration_min: durationMin,
          mode,
          timezone: INDIA_TIMEZONE,
          hour: Number(hour),
          minute: Number(minute),
          demo_fixture: demoFixture,
        }),
      });
      if (!res.ok) {
        throw new Error(`Backend returned HTTP ${res.status}`);
      }
      const json = await res.json();
      setData(json);
      setStep(3);
    } catch (err) {
      setError(err.message || "Could not reach backend.");
    } finally {
      setLoading(false);
    }
  };

  const togglePreTripSpeech = () => {
    if (!data) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    speakText(buildSimplePreTripSummary(data));
  };

  const startLiveTrip = () => {
    if (!data?.checkpoints?.length) return;
    if (liveTripActive) {
      stopLiveTracking();
      return;
    }
    stopLiveTracking();
    announcedRef.current.clear();
    setLiveTripActive(true);
    setLiveStatus("Listening to GPS for your next checkpoint...");

    const first = data.checkpoints[0];
    setActiveCpIndex(first.index);
    announcedRef.current.add(first.index);
    speakText(buildSimpleCheckpointLine(first, data.origin, data.destination));

    if (!navigator.geolocation) {
      setLiveStatus("GPS unavailable. Use Simulate Drive to test auto-voice.");
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const here = [pos.coords.latitude, pos.coords.longitude];
        let nearest = null;
        let minDist = Infinity;

        for (const cp of data.checkpoints) {
          const d = distanceKm(here, [cp.lat, cp.lon]);
          if (d < minDist) {
            minDist = d;
            nearest = cp;
          }
        }

        if (nearest && minDist <= 4 && !announcedRef.current.has(nearest.index)) {
          announcedRef.current.add(nearest.index);
          setActiveCpIndex(nearest.index);
          setLiveStatus(`Auto-briefed CP ${nearest.index} (${nearest.eta_ist})`);
          speakText(buildSimpleCheckpointLine(nearest, data.origin, data.destination));
        }
      },
      () => {
        setLiveStatus("GPS paused. You can still use Simulate Drive.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  };

  const startSimulateDrive = () => {
    if (!data?.checkpoints?.length) return;
    if (simActive) {
      stopLiveTracking();
      stopSpeech();
      return;
    }
    stopLiveTracking();
    stopSpeech();
    setSimActive(true);

    let idx = 0;

    const playNext = () => {
      const cp = data.checkpoints[idx];
      if (!cp) {
        setSimActive(false);
        setActiveCpIndex(null);
        setLiveStatus("Simulated drive completed.");
        return;
      }

      setActiveCpIndex(cp.index);
      setLiveStatus(`Auto-voice demo: CP ${cp.index} of ${data.checkpoints.length}`);

      const line = buildSimpleCheckpointLine(cp, data.origin, data.destination);

      if (!("speechSynthesis" in window)) {
        idx += 1;
        simTimerRef.current = setTimeout(playNext, 2500);
        return;
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(line);
      utter.volume = Math.min(1, Math.max(0.1, Number(volume)));
      utter.rate = Math.min(1.2, Math.max(0.75, Number(rate)));
      utter.pitch = 0.98;
      const chosen = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosen) utter.voice = chosen;

      utter.onstart = () => setSpeaking(true);
      utter.onend = () => {
        setSpeaking(false);
        idx += 1;
        simTimerRef.current = setTimeout(playNext, 600);
      };
      utter.onerror = () => {
        setSpeaking(false);
        idx += 1;
        simTimerRef.current = setTimeout(playNext, 600);
      };

      window.speechSynthesis.speak(utter);
    };

    playNext();
  };

  const voiceOptions = voices.map((v) => ({
    value: v.voiceURI,
    label: `${v.name} (${v.lang})`,
  }));

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#07111f] via-[#0b192c] to-[#0f2238] text-slate-100 px-4 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200/10 pb-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-sky-50">
              FogRoute Audio Brief
            </h1>
            <p className="text-xs text-sky-200/70">
              Winter Hacks 2026 • Hands-free route fog & moisture co-pilot
            </p>
          </div>

          {step > 1 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full border border-sky-300/25 bg-sky-950/50 px-3 py-1 text-sky-200">
                {mode === "fixed_tanker" ? "Fixed Tanker" : "Flexible Trip"}
              </span>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  stopLiveTracking();
                  setStep(1);
                }}
                className="rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-slate-300 hover:text-white hover:border-sky-400/50"
              >
                Change Mode
              </button>
              {step === 3 && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    stopLiveTracking();
                    setStep(2);
                  }}
                  className="rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-slate-300 hover:text-white hover:border-sky-400/50"
                >
                  Edit Trip
                </button>
              )}
            </div>
          )}
        </header>

        <div className="flex items-center gap-2 text-xs text-sky-200/70">
          {["1. Choose Mode", "2. Trip Details", "3. Audio Brief"].map((label, idx) => {
            const stepNum = idx + 1;
            const active = step === stepNum;
            const done = step > stepNum;
            return (
              <span
                key={label}
                className={`rounded-full px-3 py-1 border ${
                  active
                    ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-200 font-medium"
                    : done
                    ? "border-sky-300/25 bg-sky-950/40 text-sky-200/80"
                    : "border-slate-800 bg-slate-900/40 text-slate-500"
                }`}
              >
                {label}
              </span>
            );
          })}
        </div>

        {step === 1 && (
          <section className="space-y-4 pt-2">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-sky-50">
                What kind of trip are you briefing?
              </h2>
              <p className="text-sm text-sky-200/70">
                Choose your trip type so the co-pilot gives the right guidance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => selectModeAndContinue("fixed_tanker")}
                className="text-left rounded-2xl border border-sky-300/20 bg-slate-900/60 hover:bg-sky-950/50 hover:border-cyan-400/60 p-6 transition space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-sky-50">
                    Fixed Tanker Run
                  </span>
                  <span className="rounded-full bg-cyan-500/15 border border-cyan-400/40 px-2.5 py-0.5 text-[11px] text-cyan-200">
                    Strict Schedule
                  </span>
                </div>
                <p className="text-sm text-sky-100/75 leading-relaxed">
                  For loaded vehicles on a fixed slot. Warns you about fog ahead
                  without suggesting departure delays or unscheduled stops.
                </p>
                <p className="text-xs font-medium text-cyan-300">
                  Continue with Fixed Tanker →
                </p>
              </button>

              <button
                type="button"
                onClick={() => selectModeAndContinue("flexible")}
                className="text-left rounded-2xl border border-sky-300/20 bg-slate-900/60 hover:bg-sky-950/50 hover:border-cyan-400/60 p-6 transition space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-sky-50">
                    Flexible Trip
                  </span>
                  <span className="rounded-full bg-sky-500/15 border border-sky-400/40 px-2.5 py-0.5 text-[11px] text-sky-200">
                    Shift-Aware
                  </span>
                </div>
                <p className="text-sm text-sky-100/75 leading-relaxed">
                  For flexible or unloaded drives. Compares +30 min and +60 min
                  start times and highlights safe rest points.
                </p>
                <p className="text-xs font-medium text-cyan-300">
                  Continue with Flexible Trip →
                </p>
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="rounded-2xl border border-sky-300/20 bg-slate-900/70 p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-sky-50">
                Pick Your Route & Departure Time
              </h2>
              <p className="text-sm text-sky-200/70">
                Tap a button below to open the map, search any Indian town, or use GPS.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-sky-200/80">
                  Starting Place
                </label>
                <button
                  type="button"
                  onClick={() => setPickerTarget("origin")}
                  className="w-full flex items-center justify-between rounded-xl bg-[#07111f] border border-sky-300/25 hover:border-cyan-400 px-3.5 py-3 text-left text-sm text-sky-50 transition"
                >
                  <span className="truncate">{originLabel}</span>
                  <span className="ml-2 shrink-0 text-xs font-medium text-cyan-300">
                    Pick on Map
                  </span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-sky-200/80">
                  Destination
                </label>
                <button
                  type="button"
                  onClick={() => setPickerTarget("destination")}
                  className="w-full flex items-center justify-between rounded-xl bg-[#07111f] border border-sky-300/25 hover:border-cyan-400 px-3.5 py-3 text-left text-sm text-sky-50 transition"
                >
                  <span className="truncate">{destLabel}</span>
                  <span className="ml-2 shrink-0 text-xs font-medium text-cyan-300">
                    Pick on Map
                  </span>
                </button>
              </div>

              <div className="space-y-1">
                <span className="block text-xs text-sky-200/80">Time Zone</span>
                <div className="flex items-center justify-between rounded-xl border border-sky-300/20 bg-[#07111f] px-3.5 py-2.5 text-xs text-sky-100">
                  <span>{INDIA_TIMEZONE_LABEL}</span>
                  <span className="text-[11px] text-cyan-300">Locked</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <DarkNumberStepper
                  label="Hour (0–23)"
                  value={hour}
                  min={0}
                  max={23}
                  onChange={setHour}
                />
                <DarkNumberStepper
                  label="Minute (0–59)"
                  value={minute}
                  min={0}
                  max={59}
                  onChange={setMinute}
                />
              </div>
            </div>

            <p className="text-xs text-sky-200/60">
              Estimated travel time: ~{durationMin} minutes
            </p>

            <label className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-950/25 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={demoFixture}
                onChange={(e) => setDemoFixture(e.target.checked)}
                className="mt-0.5 rounded border-amber-400/50"
              />
              <span className="text-xs text-amber-100/90 leading-relaxed">
                <strong>Demo Fog Mode</strong> (off by default): Use simulated
                heavy fog data to test alerts during a presentation. Leave
                unchecked for live Open-Meteo weather.
              </span>
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/60 bg-rose-950/60 p-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-2.5 text-sm text-slate-300 hover:text-white"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={fetchBrief}
                disabled={loading}
                className="rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold px-6 py-2.5 text-sm transition"
              >
                {loading ? "Checking Weather..." : "Check Route & Briefing"}
              </button>
            </div>
          </section>
        )}

        {step === 3 && data && (
          <div className="space-y-5">
            {data.weather_source?.includes("SIMULATED") ? (
              <div className="rounded-xl border border-amber-400/50 bg-amber-950/50 px-4 py-2.5 text-xs font-medium tracking-wide text-amber-200">
                {data.weather_source}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-200">
                Live Data: {data.weather_source}
              </div>
            )}

            <section className="rounded-2xl border border-sky-300/20 bg-slate-900/75 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-sky-200/70">
                    {data.origin} → {data.destination} • Depart{" "}
                    {data.departure_time_ist}
                  </p>
                  <p className="text-sm text-cyan-200 mt-1">
                    {data.policy_note}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={togglePreTripSpeech}
                    className="rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-4 py-2.5 text-sm font-semibold transition"
                  >
                    {speaking && !liveTripActive && !simActive
                      ? "Stop Voice"
                      : "Play Summary"}
                  </button>
                  <button
                    type="button"
                    onClick={startLiveTrip}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      liveTripActive
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                        : "border-cyan-400/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
                    }`}
                  >
                    {liveTripActive
                      ? "Stop Live Trip"
                      : "Start Live Trip (Auto-Voice)"}
                  </button>
                  <button
                    type="button"
                    onClick={startSimulateDrive}
                    className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                      simActive
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-slate-600 bg-slate-800/70 text-slate-200 hover:border-sky-400/60"
                    }`}
                  >
                    {simActive ? "Stop Demo Drive" : "Simulate Drive"}
                  </button>
                </div>
              </div>

              {liveStatus && (
                <p className="text-xs text-emerald-300">{liveStatus}</p>
              )}

              <p className="text-base leading-relaxed text-sky-50 bg-[#07111f]/90 border border-sky-200/15 rounded-xl p-4">
                {buildSimplePreTripSummary(data)}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-sky-200/10 bg-[#07111f]/60 p-3.5 text-xs items-end">
                <GlassSelect
                  label="Voice"
                  value={selectedVoiceURI}
                  options={voiceOptions}
                  onChange={setSelectedVoiceURI}
                  placeholder="Default voice"
                />

                <div className="space-y-1">
                  <span className="block text-xs text-sky-200/70">Time Zone</span>
                  <div className="flex items-center justify-between rounded-xl border border-sky-300/20 bg-slate-900/90 px-3 py-2 text-xs text-sky-100">
                    <span className="truncate">{INDIA_TIMEZONE_LABEL}</span>
                    <span className="text-[11px] text-cyan-300">IST</span>
                  </div>
                </div>

                <label className="space-y-1.5">
                  <span className="block text-sky-200/70">
                    Volume ({Math.round(volume * 100)}%)
                  </span>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="block text-sky-200/70">
                    Speed ({rate.toFixed(2)}x)
                  </span>
                  <input
                    type="range"
                    min="0.75"
                    max="1.2"
                    step="0.02"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>
              </div>

              {data.mode === "flexible" && data.departure_shifts?.length > 0 && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {data.departure_shifts.map((s) => (
                    <span
                      key={s.offset_min}
                      className="rounded-full border border-sky-300/25 bg-[#07111f] px-3 py-1 text-sky-200"
                    >
                      +{s.offset_min}m ({s.depart_ist}): {s.elevated_count}{" "}
                      elevated
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs text-sky-200/60">{data.disclaimer}</p>
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {data.checkpoints?.map((cp) => {
                const isActive = activeCpIndex === cp.index;
                return (
                  <div
                    key={cp.index}
                    className={`rounded-xl border p-3.5 space-y-2 transition ${
                      isActive
                        ? "border-cyan-400 bg-cyan-950/40 shadow-lg shadow-cyan-500/10"
                        : "border-sky-200/15 bg-slate-900/70"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-sky-100">
                        CP {cp.index} • {cp.eta_ist}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-medium text-cyan-300">
                          Speaking
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${badgeStyle(
                        cp.risk_level
                      )}`}
                    >
                      {cp.risk_level}
                    </span>
                    <div className="text-xs text-sky-100/80 space-y-1">
                      <div>Visibility: {cp.visibility_m ?? "—"} m</div>
                      <div>Humidity: {cp.humidity ?? "—"}%</div>
                      <div>
                        Temp: {cp.temp ?? "—"}°C • Spread:{" "}
                        {cp.dew_spread_c ?? "—"}°C
                      </div>
                      <div>Wind: {cp.wind_kmh ?? "—"} km/h</div>
                    </div>
                    {cp.layby_note && (
                      <p className="text-[11px] text-cyan-300">
                        {cp.layby_note}
                      </p>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {pickerTarget && (
          <LocationPickerModal
            title={
              pickerTarget === "origin"
                ? "Select Starting Place"
                : "Select Destination"
            }
            initialLabel={pickerTarget === "origin" ? originLabel : destLabel}
            initialCoords={
              pickerTarget === "origin" ? originCoords : destCoords
            }
            onConfirm={handleLocationConfirm}
            onClose={() => setPickerTarget(null)}
          />
        )}
      </div>
    </div>
  );
}