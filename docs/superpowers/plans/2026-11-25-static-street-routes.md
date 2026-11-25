# Static street routes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace fabricated lines with locally saved street geometry for car and actual bus services.

**Architecture:** Generate snapshots once from OSRM (car) and OpenStreetMap bus relations (bus). Client reads local JSON, makes no routing requests. Real stops define demonstration locations so both modes share endpoints.

**Tech Stack:** Existing React / Leaflet / TypeScript; Python standard library for one-time data preparation.

**Spec:** User selected static real routes in this conversation.

## Global Constraints
- No backend and no runtime routing API.
- Never label car geometry as a bus route.
- Store attribution, source URLs, relation IDs and download date.
- Estimates are not live timetable data.

## Review Focus
- Disconnected ways must not be joined with straight lines.
- Route ends must match user and vacancy points.
- Bus direction must match the source relation.
- Pedestrian access must be distinguished from in-vehicle geometry.
- Both endpoints and the entire route must fit around the mobile panel.

### Task 1: Data snapshot
- [x] Add failing tests for route source, street geometry and common endpoints.
- [x] Fetch OSM bus relations; choose connected stops and derive directed paths without inventing edges.
- [x] Fetch nine OSRM car paths; retain only road-snapped geometries and provenance.
- [x] Replace synthetic generator with static JSON; adjust fictional office locations to real stop areas.
- [x] Run tests; document any incomplete bus coverage rather than inventing it.

### Task 2: Presentation
- [x] Show real stop names, source/date and explicit estimate assumptions.
- [x] Fit full selected route with padding for the detail panel.
- [x] Update README and attribution.
- [x] Run full test suite and production build. No commits: directory is not a Git repository.
