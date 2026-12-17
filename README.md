# FogRoute Audio Brief

A hands-free, pre-trip voice co-pilot that gives drivers a 30-second spoken briefing on **stretch-by-stretch winter fog risk** before they start the engine—without screen-watching while driving.

Built for **Winter Hacks 2026**.

## The Problem
Most weather apps show generic city temperatures or tell drivers to "stay home / pull over." For fixed-schedule fleet and fuel tanker runs (like 4:30 AM depot departures), waiting or making random roadside stops while loaded isn't an option. Drivers need clear, corridor-specific visibility warnings *before* rolling out.

## Two Modes
- **Fixed Run (Tanker / Fleet):** Delivers a 30-second spoken advisory naming high-fog checkpoints, minimum expected visibility (in meters), and caution zones for fixed departure schedules.
- **Flexible Trip:** Checks departure windows (+30 / +60 min) and recommends whether delaying departure clears the worst fog pockets.

## Tech Stack
- **Frontend:** React, Tailwind CSS, Web Speech API (`speechSynthesis`) — hosted on **AWS Amplify**
- **Backend:** Python, Flask, Open-Meteo API (`temperature_2m`, `dew_point_2m`, `wind_speed_10m`, `visibility`)

## Project Structure
```text
fogroute-audio/
├── backend/       # Flask API + Open-Meteo fog scoring engine
├── frontend/      # React + Tailwind dark-mode dashboard & voice brief
├── .gitignore
└── README.md