# FogRoute Audio Brief

**Winter Hacks 2026** — A hands-free pre-trip and live-route fog and moisture audio co-pilot built for Indian commercial drivers.

> **Decision-Support Disclaimer:** FogRoute provides fog-risk estimation and weather decision support only. It is not a safety guarantee and does not replace real-time road observation or official advisories.

## Overview

- **Target users:** Indian commercial and fleet drivers—including loaded tanker operators on strict schedules and drivers on flexible or unloaded runs—operating in `Asia/Kolkata` (IST).
- **Fixed Tanker Run:** Flags fog hazards ahead without recommending departure delays or discretionary mid-route stops.
- **Flexible Trip:** Compares `+0m`, `+30m`, and `+60m` departure shifts and highlights candidate lay-by checkpoints.
- **Checkpoint scoring:** Interpolates 5 points (`0%`, `25%`, `50%`, `75%`, `100%`) along the route and scores each ETA against Open-Meteo 2-day hourly forecasts with a `600s` in-memory TTL cache.
- **Optional Demo Fog Mode:** Off by default; switches to a clearly labeled `DEMO SCENARIO — SIMULATED WEATHER` fixture for testing alerts.

## AWS Integration

- **AWS Strands Agents hook:** `backend/app.py` implements `format_script_with_strands_or_fallback` behind `USE_STRANDS=1` to format verified checkpoint JSON into a spoken brief without altering risk levels or numbers.
- **Amazon Bedrock & fallback:** Configures `BedrockModel` via `boto3` with retries and timeouts, and automatically uses `deterministic_fallback` when Bedrock credentials or model access are absent.
- **Deployment status:** Verified locally with Flask and React/Vite; optional `dist/` static serving is supported in `backend/app.py`, with no live AWS URL claimed in this snapshot.

## Workflow & Controls

1. **Choose Mode:** Select **Fixed Tanker Run** or **Flexible Trip**.
2. **Pick Route & Time:** Use `LocationPickerModal.jsx` (Leaflet pin/drag, Open-Meteo geocoding search, browser GPS, and Nominatim reverse geocoding with `zoom=18&accept-language=en`), set departure time with custom dark steppers under locked **Mumbai, India (IST)**, and toggle **Demo Fog Mode** only if needed.
3. **Brief & Drive:** Review the 5 checkpoint cards and listen via **Play Summary**, **Start Live Trip (Auto-Voice)** (`4 km` GPS proximity), or **Simulate Drive** (`onend`-chained speech playback).

## Fog-Risk Thresholds

- **Elevated Fog Concern:** `visibility < 1000 m`, or missing visibility with `dew_spread <= 0.5°C`, `humidity >= 97%`, and `wind <= 4 km/h`.
- **Moderate Mist:** `visibility < 2500 m`, `dew_spread <= 2.5°C`, or `precipitation > 0 mm`.
- **Clear / Data Unavailable:** No threshold triggered, or all core fields missing for the ETA slot.

## Local Setup

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Optional Strands flags:

```powershell
$env:USE_STRANDS="1"
$env:AWS_REGION="us-east-1"
python app.py
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

For single-server `dist/` verification via Flask:

```bash
cd frontend
npm run build
cd ../backend
python app.py
```

## API Endpoints

- `GET /api/health` — Returns service status and `dist_loaded`.
- `POST /api/brief` — Accepts route coordinates, mode, IST time, and `demo_fixture`, returning 5 scored checkpoints, `departure_shifts`, `audio_script`, and `narrator_source`.

## Repository Structure

```text
fogroute-audio/
├── .gitignore
├── README.md
├── backend/
│   ├── app.py
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── LocationPickerModal.jsx
        ├── index.css
        └── main.jsx
```

## Author

Mohitha Bramhanapalli