# FogRoute Audio Brief

**Winter Hacks 2026** — A hands-free pre-trip and live-route fog & moisture audio co-pilot built for Indian commercial drivers.

> **Decision-Support Disclaimer:** FogRoute provides fog-risk estimation and weather decision support only. It is **not** a safety guarantee and does not replace official advisories or real-time road observation.

---

## 01 · Idea and Impact

* **Who it is for:** Indian commercial and fleet drivers—especially loaded tanker operators on fixed schedules and drivers on flexible/unloaded runs—navigating winter highway corridors (such as Tirupati–Chittoor) in `Asia/Kolkata` (IST).
* **Why this season:** Winter mornings bring sudden visibility drops and high-moisture stretches where glancing at a screen is distracting.
* **What it helps them do:** Evaluates 5 interpolated route checkpoints (`0%`, `25%`, `50%`, `75%`, `100%`) against hourly forecasts and delivers short spoken briefings anchored on the lowest-visibility hazard.
* **Schedule-aware guidance:** **Fixed Tanker Run** warns about fog ahead without advising departure delays or discretionary mid-route stops; **Flexible Trip** compares `+0m`, `+30m`, and `+60m` departure shifts and flags candidate lay-by checkpoints.

---

## 02 · Built on AWS

* **AWS open-source integration (in codebase):** `backend/app.py` integrates the **AWS Strands Agents** hook (`format_script_with_strands_or_fallback`) gated by `USE_STRANDS=1` to format verified checkpoint JSON into a concise spoken brief without altering risk levels or numbers.
* **Safe fallback:** When Strands/Bedrock credentials or model access are not configured locally, the backend automatically uses `deterministic_fallback` so core functionality still runs.
* **Current hosting status:** Built and verified locally (Flask + React/Vite); **not yet deployed** to an AWS runtime in this repository snapshot. Optional AWS hosting paths (such as Free Tier / EC2 or App Runner with `dist/` serving) are documented below without claiming live deployment.

---

## 03 · Design and Usability

* **3-step flow:** **1. Choose Mode** → **2. Trip Details** → **3. Audio Brief**, so first-time users know what to do immediately.
* **Map-first Indian route picker (`frontend/src/LocationPickerModal.jsx`):** Leaflet map pin/drag, Open-Meteo geocoding search, browser GPS, and Nominatim reverse geocoding (`zoom=18&accept-language=en`) for English place names.
* **Consistent dark controls (`frontend/src/App.jsx`):** Custom `GlassSelect` dropdowns, `DarkNumberStepper` hour/minute inputs, locked **Mumbai, India (IST)** timezone label, and an optional **Demo Fog Mode** (off by default) with a clear `DEMO SCENARIO — SIMULATED WEATHER` banner.

---

## 04 · The Execution (What Works Today)

* **Backend (`backend/app.py`):** `GET /api/health` and `POST /api/brief` with 5-checkpoint interpolation, Open-Meteo 2-day hourly fetching, `600s` in-memory TTL cache, heuristic fog scoring, and automatic `dist/` static serving when built.
* **Frontend (`frontend/src/App.jsx`):** **Play Summary** (single pre-trip read), **Start Live Trip (Auto-Voice)** (GPS proximity within `4 km`), and **Simulate Drive** (sequential checkpoint voice playback chained on `onend`).
* **Threshold rules:**
  * **Elevated Fog Concern:** `visibility < 1000 m`, or missing visibility with `dew_spread <= 0.5°C`, `humidity >= 97%`, and `wind <= 4 km/h`.
  * **Moderate Mist:** `visibility < 2500 m`, `dew_spread <= 2.5°C`, or `precipitation > 0 mm`.
  * **Clear / Data Unavailable:** No threshold triggered, or all core fields missing for the ETA slot.

---

## 05 · The Demo Video (3-Minute Shot List)

Because judging relies on the recorded **3-minute video**, structure the walkthrough around the rubric:

1. **0:00–0:35 — Idea & Impact:** Show Step 1 and explain Fixed Tanker vs. Flexible Trip for winter drivers in IST.
2. **0:35–1:15 — Design & Usability:** Pick a route in `LocationPickerModal`, confirm English naming, set departure time, and show **Demo Fog Mode** off by default.
3. **1:15–2:05 — Execution:** Run **Check Route & Briefing**, inspect the 5 checkpoint cards, and run **Simulate Drive** to show end-to-end voice playback.
4. **2:05–2:45 — Built on AWS:** Walk through `format_script_with_strands_or_fallback` (`USE_STRANDS=1`), the deterministic fallback, and current local vs. AWS hosting status.
5. **2:45–3:00 — Recap & Disclaimer:** Restate decision-support scope and link the repo.

* **YouTube Demo Link:** Add your 3-minute video URL here once uploaded.

---

## Local Setup & Verification

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py