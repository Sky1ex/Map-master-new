# SDD ledger — plan: docs/superpowers/plans/2026-11-25-static-street-routes.md

Ruling: Work directly in the current folder — it is not a Git repository, so no worktree/commit helper can run — no history-based rollback is available.
Pre-flight: Task 1 produces route geometry/provenance consumed by Task 2; keep existing Coordinates order [latitude, longitude].
Task 1: RED — npm test fails on the regression assertion geometry.length > 3; existing three selector tests pass.
Task 1: complete — 18 real road geometries saved, TS 7/7 and Python chain/source tests 4/4 pass.
Ruling: Use one real bus line per city and three downstream stops as demo office locations — gives reliable connected snapshots without inventing pedestrian connectors — destinations differ from the original fictional coordinates.
Ruling: Allow the connected Kirov legacy relation section, oriented by its stop order — PTv2 tagging absent; source-way oneway audit finds no conflicts — current service and all turn restrictions remain unverified.
Task 2: complete — source/date, stops, estimates and endpoint offset disclosure shown; route fitBounds uses sheet padding; README updated; rendering tests added RED→GREEN.
Final review: independent conceptual reviewer (no files inspected) flagged bus direction and OSRM endpoint offsets. Direction audit run for all nine bus paths: no oneway conflicts; car endpoint offsets disclosed up to 60 m. Does not certify current service or comprehensive access rules.
Final verification: npm test 9/9; Python tests 4/4; npm run build succeeds. Browser visual verification not performed.
Deferred minor: early research scripts and car-routes.json remain unused; client only imports street-routes.json.
