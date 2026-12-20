from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import time
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
import requests

DEFAULT_TIMEZONE = "Asia/Kolkata"
IST = ZoneInfo(DEFAULT_TIMEZONE)

DEFAULT_ORIGIN = {"name": "Tirupati", "coords": [13.6288, 79.4192]}
DEFAULT_DEST = {"name": "Chittoor Depot", "coords": [13.2172, 79.1003]}

CHECKPOINT_RATIOS = [0.0, 0.25, 0.5, 0.75, 1.0]

OPEN_METEO_CACHE: dict[tuple[float, float, str], tuple[float, dict[str, Any]]] = {}
OPEN_METEO_TTL_SEC = 600

DEMO_FOG_FIXTURE = [
    {"temp": 18.0, "dew_point": 15.5, "humidity": 86, "wind_kmh": 7.0, "visibility_m": 2600, "precip_mm": 0.0, "layby": False},
    {"temp": 17.0, "dew_point": 16.2, "humidity": 95, "wind_kmh": 5.0, "visibility_m": 950,  "precip_mm": 0.0, "layby": True},
    {"temp": 16.2, "dew_point": 15.9, "humidity": 98, "wind_kmh": 3.5, "visibility_m": 240,  "precip_mm": 0.0, "layby": False},
    {"temp": 17.1, "dew_point": 16.3, "humidity": 95, "wind_kmh": 6.0, "visibility_m": 780,  "precip_mm": 0.0, "layby": True},
    {"temp": 18.8, "dew_point": 16.8, "humidity": 88, "wind_kmh": 9.0, "visibility_m": 2400, "precip_mm": 0.0, "layby": False},
]


def _resolve_dist_dir() -> Path | None:
    env_dir = os.getenv("FRONTEND_DIST_DIR")
    candidates = [
        Path(env_dir) if env_dir else None,
        Path(__file__).resolve().parent / "dist",
        Path(__file__).resolve().parent.parent / "dist",
        Path(__file__).resolve().parent.parent / "frontend" / "dist",
    ]
    for path in candidates:
        if path and (path / "index.html").is_file():
            return path
    return None


DIST_DIR = _resolve_dist_dir()

app = Flask(
    __name__,
    static_folder=str(DIST_DIR) if DIST_DIR else None,
    static_url_path="",
)
CORS(app)


def resolve_zone(tz_name: str | None) -> tuple[ZoneInfo, str]:
    candidate = (tz_name or DEFAULT_TIMEZONE).strip()
    try:
        return ZoneInfo(candidate), candidate
    except ZoneInfoNotFoundError:
        return IST, DEFAULT_TIMEZONE


def interpolate_checkpoints(start: list[float], end: list[float], total_min: int) -> list[dict[str, Any]]:
    checkpoints = []
    for idx, ratio in enumerate(CHECKPOINT_RATIOS, start=1):
        lat = round(start[0] + (end[0] - start[0]) * ratio, 4)
        lon = round(start[1] + (end[1] - start[1]) * ratio, 4)
        checkpoints.append({
            "index": idx,
            "lat": lat,
            "lon": lon,
            "eta_offset_min": int(round(total_min * ratio)),
            "is_safe_layby": idx in (2, 4),
        })
    return checkpoints


def fetch_open_meteo_hourly(lat: float, lon: float, tz_name: str) -> dict[str, Any]:
    key = (round(lat, 4), round(lon, 4), tz_name)
    now = time.monotonic()
    cached = OPEN_METEO_CACHE.get(key)
    if cached and (now - cached[0]) < OPEN_METEO_TTL_SEC:
        return cached[1]

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "hourly": "temperature_2m,dew_point_2m,relative_humidity_2m,wind_speed_10m,visibility,precipitation",
        "timezone": tz_name,
        "forecast_days": 2,
    }
    res = requests.get(url, params=params, timeout=10)
    res.raise_for_status()
    hourly = res.json().get("hourly", {})
    OPEN_METEO_CACHE[key] = (now, hourly)
    return hourly


def sample_at_eta(hourly: dict[str, Any], eta_dt: datetime) -> dict[str, Any]:
    times = hourly.get("time") or []
    target_prefix = eta_dt.strftime("%Y-%m-%dT%H:00")
    idx = next((i for i, t in enumerate(times) if str(t).startswith(target_prefix)), None)

    def pick(key: str):
        arr = hourly.get(key)
        if idx is None or not isinstance(arr, list) or idx >= len(arr):
            return None
        return arr[idx]

    return {
        "matched_slot": times[idx] if idx is not None else None,
        "temp": pick("temperature_2m"),
        "dew_point": pick("dew_point_2m"),
        "humidity": pick("relative_humidity_2m"),
        "wind_kmh": pick("wind_speed_10m"),
        "visibility_m": pick("visibility"),
        "precip_mm": pick("precipitation"),
    }


def score_checkpoint(sample: dict[str, Any]) -> dict[str, Any]:
    temp = sample.get("temp")
    dew = sample.get("dew_point")
    humidity = sample.get("humidity")
    wind = sample.get("wind_kmh")
    vis = sample.get("visibility_m")
    precip = sample.get("precip_mm")

    fields = {
        "temperature_2m": temp,
        "dew_point_2m": dew,
        "relative_humidity_2m": humidity,
        "wind_speed_10m": wind,
        "visibility": vis,
        "precipitation": precip,
    }
    missing_fields = [k for k, v in fields.items() if v is None]
    completeness_pct = round(((len(fields) - len(missing_fields)) / len(fields)) * 100)

    spread = round(temp - dew, 1) if (temp is not None and dew is not None) else None
    reasons = []

    if len(missing_fields) == len(fields):
        level = "Data Unavailable"
        reasons.append("no weather fields returned for ETA slot")
    elif vis is not None and vis < 1000:
        level = "Elevated Fog Concern"
        reasons.append(f"visibility {int(vis)}m (<1000m)")
    elif (
        vis is None
        and spread is not None
        and spread <= 0.5
        and (humidity is None or humidity >= 97)
        and (wind is None or wind <= 4)
    ):
        level = "Elevated Fog Concern"
        reasons.append(f"near-zero spread {spread}C with calm winds and saturated air")
    elif (
        (vis is not None and vis < 2500)
        or (spread is not None and spread <= 2.5)
        or (precip is not None and precip > 0)
    ):
        level = "Moderate Mist"
        if vis is not None and vis < 2500:
            reasons.append(f"visibility {int(vis)}m")
        if spread is not None and spread <= 2.5:
            reasons.append(f"spread {spread}C")
        if precip is not None and precip > 0:
            reasons.append(f"precip {precip}mm")
    else:
        level = "Clear"
        reasons.append("no fog threshold triggered")

    confidence_note = (
        "Heuristic assessment (uncalibrated against local sensors); lower confidence due to missing fields."
        if missing_fields
        else "Heuristic assessment (uncalibrated against local sensors); all core fields present."
    )

    return {
        "risk_level": level,
        "dew_spread_c": spread,
        "reasons": reasons,
        "data_completeness": {
            "percent": completeness_pct,
            "missing_fields": missing_fields,
            "matched_slot": sample.get("matched_slot"),
        },
        "confidence_note": confidence_note,
    }


def _worst_checkpoint(cps: list[dict[str, Any]]) -> dict[str, Any]:
    return min(
        cps,
        key=lambda c: c["visibility_m"] if c.get("visibility_m") is not None else 10**9,
    )


def format_script_with_strands_or_fallback(payload: dict[str, Any]) -> tuple[str, str]:
    """
    Uses AWS Strands Agents SDK + Amazon Bedrock when USE_STRANDS=1.
    Falls back to deterministic text if Strands/Bedrock is unconfigured or fails.
    """
    if os.getenv("USE_STRANDS") == "1":
        try:
            from botocore.config import Config
            from strands import Agent
            from strands.models import BedrockModel

            region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION") or "us-east-1"
            model_id = os.getenv("BEDROCK_MODEL_ID") or "us.anthropic.claude-3-7-sonnet-20250219-v1:0"

            model = BedrockModel(
                model_id=model_id,
                region_name=region,
                boto_client_config=Config(
                    read_timeout=30,
                    connect_timeout=10,
                    retries={"max_attempts": 2, "mode": "adaptive"},
                ),
            )

            system_prompt = (
                "You are a concise Indian commercial fleet radio briefer. "
                "Convert the verified JSON weather assessment into a calm, natural "
                "30-second spoken pre-trip script (max 65 words). "
                "STRICT RULES: Never invent or change risk levels, visibility numbers, or times. "
                "Never advise a fixed_tanker to delay departure or make discretionary mid-route stops. "
                "Use English place names and include a brief decision-support disclaimer."
            )
            agent = Agent(model=model, system_prompt=system_prompt)
            summary_input = {
                "origin": payload["origin"],
                "destination": payload["destination"],
                "mode": payload["mode"],
                "timezone": payload.get("timezone", DEFAULT_TIMEZONE),
                "departure_time_ist": payload["departure_time_ist"],
                "policy_note": payload["policy_note"],
                "weather_source": payload["weather_source"],
                "departure_shifts": payload.get("departure_shifts", []),
                "checkpoints": [
                    {
                        "index": c["index"],
                        "eta_ist": c["eta_ist"],
                        "risk_level": c["risk_level"],
                        "visibility_m": c["visibility_m"],
                        "humidity": c.get("humidity"),
                        "reasons": c["reasons"],
                    }
                    for c in payload["checkpoints"]
                ],
            }
            response = agent(f"Write the spoken brief from this JSON:\n{json.dumps(summary_input)}")
            script_text = str(response).strip()
            if script_text:
                return script_text, "aws_strands_bedrock"
        except Exception as exc:
            print(f"[Strands fallback] {exc}")

    mode = payload["mode"]
    origin = payload["origin"]
    dest = payload["destination"]
    depart = payload["departure_time_ist"]
    cps = payload["checkpoints"]

    high_cps = [c for c in cps if c["risk_level"] == "Elevated Fog Concern"]
    mod_cps = [c for c in cps if c["risk_level"] == "Moderate Mist"]

    if mode == "fixed_tanker":
        if high_cps:
            worst = _worst_checkpoint(high_cps)
            vis_txt = (
                f"around {int(worst['visibility_m'])} meters"
                if worst.get("visibility_m") is not None
                else "unavailable"
            )
            return (
                f"Pre-trip brief for your {depart} fixed tanker run from {origin} to {dest}. "
                f"Elevated fog concern is flagged at checkpoint {worst['index']} near {worst['eta_ist']}, "
                f"with forecast visibility {vis_txt}. Because this is a fixed loaded run, no delay or "
                f"mid-route stop is advised; use low beams, maintain steady spacing, and allow extra queue buffer.",
                "deterministic_fallback",
            )
        if mod_cps:
            worst = _worst_checkpoint(mod_cps)
            return (
                f"Pre-trip brief for your {depart} fixed tanker run from {origin} to {dest}. "
                f"Moderate mist is flagged near checkpoint {worst['index']} around {worst['eta_ist']}. "
                f"Keep low beams ready and monitor visibility changes before arrival.",
                "deterministic_fallback",
            )
        return (
            f"Pre-trip brief for your {depart} fixed tanker run from {origin} to {dest}. "
            f"Forecast checkpoints show clear conditions at their estimated arrival times. "
            f"This is weather decision support, not a safety guarantee.",
            "deterministic_fallback",
        )

    shifts = payload.get("departure_shifts", [])
    best_shift = min(shifts, key=lambda s: s["elevated_count"], default=None) if shifts else None
    if high_cps and best_shift and best_shift["offset_min"] > 0 and best_shift["elevated_count"] < len(high_cps):
        return (
            f"Flexible trip brief for {origin} to {dest} at {depart}. "
            f"Elevated fog concern appears on {len(high_cps)} checkpoints. "
            f"Shifting departure by {best_shift['offset_min']} minutes reduces elevated-flag checkpoints "
            f"to {best_shift['elevated_count']}.",
            "deterministic_fallback",
        )
    return (
        f"Flexible trip brief for {origin} to {dest} at {depart}. "
        f"{len(high_cps)} elevated-fog and {len(mod_cps)} moderate-mist checkpoints flagged. "
        f"This is weather decision support, not a safety guarantee.",
        "deterministic_fallback",
    )


def evaluate_run(
    start_coords: list[float],
    end_coords: list[float],
    departure_dt: datetime,
    total_min: int,
    mode: str,
    use_demo_fixture: bool,
    tz_name: str,
) -> tuple[list[dict[str, Any]], str, int]:
    cps = interpolate_checkpoints(start_coords, end_coords, total_min)
    source_label = "DEMO SCENARIO — SIMULATED WEATHER" if use_demo_fixture else "Open-Meteo Live Forecast"
    failed_checkpoints = 0

    hourly_cache: dict[tuple[float, float], dict[str, Any]] = {}
    results = []

    for i, cp in enumerate(cps):
        eta_dt = departure_dt + timedelta(minutes=cp["eta_offset_min"])
        if use_demo_fixture:
            fx = DEMO_FOG_FIXTURE[i % len(DEMO_FOG_FIXTURE)]
            sample = {
                "matched_slot": eta_dt.strftime("%Y-%m-%dT%H:00 (fixture)"),
                "temp": fx["temp"],
                "dew_point": fx["dew_point"],
                "humidity": fx["humidity"],
                "wind_kmh": fx["wind_kmh"],
                "visibility_m": fx["visibility_m"],
                "precip_mm": fx["precip_mm"],
            }
        else:
            key = (cp["lat"], cp["lon"])
            try:
                if key not in hourly_cache:
                    hourly_cache[key] = fetch_open_meteo_hourly(cp["lat"], cp["lon"], tz_name)
                sample = sample_at_eta(hourly_cache[key], eta_dt)
            except requests.RequestException:
                failed_checkpoints += 1
                sample = {
                    "matched_slot": None,
                    "temp": None,
                    "dew_point": None,
                    "humidity": None,
                    "wind_kmh": None,
                    "visibility_m": None,
                    "precip_mm": None,
                }

        scored = score_checkpoint(sample)
        entry = {
            **cp,
            "eta_ist": eta_dt.strftime("%I:%M %p"),
            **sample,
            **scored,
        }
        if mode == "flexible" and cp["is_safe_layby"]:
            entry["layby_note"] = "Candidate rest/lay-by checkpoint (for flexible/unloaded trips only)"
        results.append(entry)

    if not use_demo_fixture and failed_checkpoints == len(cps):
        source_label = "Fallback (Open-Meteo unreachable)"
    elif not use_demo_fixture and failed_checkpoints > 0:
        source_label = f"Open-Meteo Live Forecast (partial: {failed_checkpoints} CP fallback)"

    return results, source_label, failed_checkpoints


@app.get("/api/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "fogroute-audio-backend",
        "dist_loaded": DIST_DIR is not None,
    })


@app.route("/api/brief", methods=["POST"])
def create_brief():
    data = request.get_json(silent=True) or {}
    origin = data.get("origin_name", DEFAULT_ORIGIN["name"])
    dest = data.get("dest_name", DEFAULT_DEST["name"])
    start_coords = data.get("start_coords", DEFAULT_ORIGIN["coords"])
    end_coords = data.get("end_coords", DEFAULT_DEST["coords"])
    total_min = int(data.get("total_duration_min", 100))
    mode = data.get("mode", "fixed_tanker")
    if mode not in ("fixed_tanker", "flexible"):
        mode = "fixed_tanker"
    use_demo_fixture = bool(data.get("demo_fixture", False))

    zone, tz_name = resolve_zone(data.get("timezone"))
    hour = int(data.get("hour", 4))
    minute = int(data.get("minute", 30))
    now_local = datetime.now(zone)
    departure_dt = now_local.replace(hour=hour % 24, minute=minute % 60, second=0, microsecond=0)
    if departure_dt < now_local - timedelta(hours=6):
        departure_dt += timedelta(days=1)

    checkpoints, source_label, failed_checkpoints = evaluate_run(
        start_coords, end_coords, departure_dt, total_min, mode, use_demo_fixture, tz_name
    )

    departure_shifts = []
    if mode == "flexible":
        for offset in (0, 30, 60):
            shifted_cps, _, _ = evaluate_run(
                start_coords,
                end_coords,
                departure_dt + timedelta(minutes=offset),
                total_min,
                "flexible",
                use_demo_fixture,
                tz_name,
            )
            elevated = sum(1 for c in shifted_cps if c["risk_level"] == "Elevated Fog Concern")
            departure_shifts.append({
                "offset_min": offset,
                "depart_ist": (departure_dt + timedelta(minutes=offset)).strftime("%I:%M %p"),
                "elevated_count": elevated,
            })

    payload = {
        "origin": origin,
        "destination": dest,
        "mode": mode,
        "timezone": tz_name,
        "policy_note": (
            "Fixed loaded tanker rules active: no departure delay or discretionary mid-route stops."
            if mode == "fixed_tanker"
            else "Flexible trip rules active: departure shifts (+30/+60m) and lay-by candidates shown."
        ),
        "disclaimer": "Fog-risk estimation and decision support only; not a safety guarantee.",
        "weather_source": source_label,
        "failed_checkpoints": failed_checkpoints,
        "departure_time_ist": departure_dt.strftime("%I:%M %p"),
        "checkpoints": checkpoints,
        "departure_shifts": departure_shifts,
    }

    script, narrator_source = format_script_with_strands_or_fallback(payload)
    payload["audio_script"] = script
    payload["narrator_source"] = narrator_source
    return jsonify(payload)


@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def serve_frontend(path: str):
    if DIST_DIR is None:
        return jsonify({"status": "ok", "service": "fogroute-audio-backend"})
    target = DIST_DIR / path
    if path and target.is_file():
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, "index.html")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=True)