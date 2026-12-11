# GPS, Jadwal Armada, and Gallery Validation Implementation Plan

> **For agentic workers:** Use the native in-session implementation workflow, task by task. Steps use checkbox syntax for tracking.

**Goal:** Improve GPS route recording and per-trip history without losing old points, add a daily fleet-schedule view for Kabid, and stop validation drafts from leaking between gallery photos.

**Architecture:** Keep the current Geolocation, Supabase, Leaflet, App Router, and weekly schedule structures. Add only nullable metadata for new GPS points, derive route metrics from points, group geometry by trip, and reuse the existing Kabid nav and server-side authorization. Handle gallery selection state independently after the GPS and schedule work.

**Tech Stack:** TypeScript, Next.js 16 App Router, Supabase/Postgres, browser Geolocation API, Leaflet/react-leaflet, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-11-gps-riwayat-rute-design.md`

## Global Constraints

- Never delete, rewrite, or backfill existing `lokasi_armada` points.
- GPS capture requires permission and the driver trip page remaining open; browser background tracking is not promised.
- Accept GPS samples at most once per 5 seconds, require accuracy <= 35 meters, and discard derived speeds above 130 km/h.
- Do not connect route points separated by more than 60 seconds; never connect points across `perjalanan_id`.
- GPS metadata columns remain nullable so old data and devices without optional sensor values continue to work.
- Kabid/Admin-only pages remain server-authorized; no access for anonymous users.
- Indonesian UI, WIB date filtering, mobile-first layout, and existing project dependencies/patterns.
- Work in the existing tree without overwriting or reverting the user's unrelated uncommitted changes.

## Review Focus

- A noisy or inaccurate fix must not become a point in the stored route. Test 35m acceptance boundary and >130 km/h jump rejection in Task 1.
- A stationary/jitter fix or zero-time interval must not inflate route distance/speed. Test duplicate timestamps and zero-distance points in Task 1.
- A long GPS outage must create a visible path break rather than a straight connector. Test a >60s gap in Task 1 and Task 2.
- Multiple trips by the same truck on one day must retain all historical points but remain separate paths. Test two trips for one armada in Task 2.
- Old rows and devices with null speed/elevation must render without fabricated sensor values. Test nullable metadata and metric fallbacks in Task 1/2.
- A selected date near a UTC/WIB day boundary must query the intended Indonesian weekday and year. Test the date helper in Task 3.
- A draft validation note must never be submitted for another photo; saved notes should still appear on their own photo. Test selection-state resolution in Task 4.

---

### Task 1: GPS quality, metadata, and trip metrics

**Files:**
- Create: `frontend/src/lib/sopir/tracking.ts`
- Test: `frontend/src/lib/sopir/tracking.test.mts`
- Create: one timestamped migration via `supabase migration new gps_tracking_metadata`
- Modify: `frontend/src/types/database.types.ts`
- Modify: `frontend/src/app/sopir/actions.ts`
- Modify: `frontend/src/app/sopir/perjalanan/PelacakGPS.tsx`
- Modify: `frontend/src/app/sopir/perjalanan/page.tsx`
- Modify: `frontend/package.json` (include new test in the test script)

**Interfaces:**
- Export `GpsPoint = { lat: number; lng: number; accuracyM: number; speedMps: number | null; altitudeM: number | null; timestampMs: number }`.
- `isUsableGpsPoint(point: GpsPoint, previous: GpsPoint | null): boolean` accepts accuracy <= 35m and rejects derived speed > 130km/h; no previous point means only accuracy is checked.
- `summarizeGpsTrack(points: GpsPoint[]): { distanceM: number; currentSpeedMps: number | null; averageSpeedMps: number | null; elevationM: number | null; segments: GpsPoint[][] }` derives distance/speed, latest available altitude, and breaks segments on gaps > 60s.
- `kirimLokasiAction(perjalananId: string, armadaId: string, lat: number, lng: number, accuracyM: number, speedMps: number | null, altitudeM: number | null)` validates server-side and inserts metadata with the existing row.

- [x] **Step 1: Write failing tests** for the GPS acceptance boundary, bad-accuracy rejection, impossible-speed rejection, duplicate timestamp handling, route distance, sensor-null fallback, and >60s segment breaks.
- [x] **Step 2: Run** `cd frontend && node --conditions=react-server --test src/lib/sopir/tracking.test.mts`; confirm the tests fail because the tracking helpers do not exist.
- [x] **Step 3: Implement** pure calculations in `tracking.ts`; create a nullable-only migration adding `accuracy_m`, `speed_mps`, and `altitude_m` with nonnegative checks where applicable; update generated database types and the authorized insert action; feed accepted `watchPosition` fixes no more often than every 5 seconds and show live trip metrics.
- [x] **Step 4: Run** the tracking test and confirm all cases pass; inspect the migration diff to confirm it contains only additive nullable columns and checks.

### Task 2: Separate and render route history per trip

**Files:**
- Test: extend `frontend/src/lib/sopir/tracking.test.mts`
- Modify: `frontend/src/app/api/kabid/armada-posisi/route.ts`
- Modify: `frontend/src/components/map/KabidRealtimeMapClient.tsx`
- Modify: `frontend/package.json` if a test file is added

**Interfaces:**
- Export `groupTrailByTrip(trips, points)` from `tracking.ts`; inputs carry journey ID and armada presentation fields, and GPS points carry `perjalanan_id`. Return one route item per trip with that trip's ordered points and separate geometry segments.
- Historical API response exposes unique `perjalanan_id` items with armada details, trip start/end, and ordered points. Live response retains one item per active armada with its current journey's trail.
- Map geometry uses `summarizeGpsTrack` for route segmentation/metrics; history IDs are journey IDs and Live IDs remain armada IDs.

- [x] **Step 1: Write failing tests** proving two trips for one armada return two route items with no shared points and a 60-second gap creates separate line segments.
- [x] **Step 2: Run** the targeted tracking test and confirm it fails against the current armada-grouping behavior.
- [x] **Step 3: Implement** per-trip aggregation, ordered/paginated point reads that respect the configured 1000-row Data API page size, and render each segment separately. Preserve marker, date filter, realtime updates, existing old points, and the Live fallback refresh.
- [x] **Step 4: Run** targeted tests and inspect the endpoint/map path for both selected-date and Live modes.

### Task 3: Kabid daily fleet schedule

**Files:**
- Create: `frontend/src/app/kabid/jadwal/page.tsx`
- Test: `frontend/src/lib/kabid/jadwal.test.mts`
- Create: `frontend/src/lib/kabid/jadwal.ts`
- Modify: `frontend/src/components/layout/KabidNav.tsx`
- Modify: `frontend/package.json` (include new test)

**Interfaces:**
- `getJadwalHariWib(date: string): { tanggal: string; hariKey: JadwalHariKey; label: string; tahun: number } | null` validates `YYYY-MM-DD` as a WIB calendar date and returns the weekday/year used to query `jadwal_pengangkutan`.
- The page accepts Next.js 16 `searchParams: Promise<{ tanggal?: string | string[] }>` and defaults to today's WIB date; its server query filters by matching weekday boolean and schedule year.

- [x] **Step 1: Write failing tests** for weekday mapping from WIB date strings, invalid dates, and year/day boundaries.
- [x] **Step 2: Run** `cd frontend && node --conditions=react-server --test src/lib/kabid/jadwal.test.mts`; confirm it fails because the date helper does not exist.
- [x] **Step 3: Implement** the helper, server page using the existing authenticated Supabase client/RLS, responsive date selector and schedule list, and add “Jadwal Armada” immediately before “Pemantauan” in the existing navigation.
- [x] **Step 4: Run** the schedule test, lint, and type-check/build; confirm no data mutation or new database access policy is introduced.

### Task 4: Keep gallery validation notes scoped to the selected photo

**Files:**
- Test: `frontend/scripts/test-galeri-validasi.mjs`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.tsx`

**Interfaces:**
- All photo navigation uses `openPreview`, loading the destination's saved note or `''` and clearing the previous validation message. Navigation waits while validation is being saved.
- Ruling: use a real-browser regression rather than a trivial getter test, so failing to wire a navigation path is caught. No database writes are performed by this test.

- [x] **Step 1: Write a failing browser regression** for unsaved drafts crossing photo boundaries through buttons, keyboard, swipe, and reopening.
- [x] **Step 2: Run** `cd frontend && node scripts/test-galeri-validasi.mjs <storage-state>`; observe the first draft leaking onto the empty second photo before the fix.
- [x] **Step 3: Implement** shared selection through initial open, previous/next buttons, keyboard arrows, and touch swipe. Ignore navigation arrows inside text input and block photo changes during save.
- [x] **Step 4: Run** the gallery browser regression and lint; both pass.

### Integration follow-up: support the current GPS schema

- [x] Reproduce HTTP 500 when reading existing hosted GPS history before metadata migration.
- [x] Add `route.test.mts` tests for reading and writing both schema versions; observe both legacy cases fail first.
- [x] Read the existing table's available fields and normalize absent sensors to null. Retry GPS inserts without metadata only for an explicit missing-metadata-column error.
- [x] Run the five integration tests and read the actual hosted history again: HTTP 200, old GPS points retained. No hosted migration or data change was made.

### Task 5: Full verification

**Files:**
- No additional source files.

- [x] Run `cd frontend && npm test` (96 tests pass after review fixes).
- [x] Run `cd frontend && npm run lint` (0 errors, 6 pre-existing Admin warnings).
- [x] Run `cd frontend && npm run build` (includes TypeScript and the new route).
- [x] Review `git diff` and `git status --short`; retain the pre-existing driver edits, confirm the GPS migration only adds nullable columns/checks, and pass `git diff --check`.
- [x] Check local Supabase availability: project container absent, so local migration application is skipped; hosted project remains unchanged. Legacy GPS read/write compatibility is covered by integration tests, and existing hosted history was read successfully.

## Final verification

- Fresh review identified six important GPS/gallery state and timing gaps; reproduced each and fixed them in one pass. The rejected-elevation issue was included because discarded GPS fixes must not change the displayed altitude.
- `npm test`: 96/96 pass. `npm run lint`: exit 0 with six existing Admin unused-variable warnings. `npm run build`: exit 0, including TypeScript.
- Schedule browser checks pass for seven weekdays, default today WIB, date/year/empty/error states, anonymous redirect, and ten viewport sizes from 320 to 1920 px.
- `node scripts/test-galeri-validasi.mjs <storage-state>` passes button, keyboard, swipe, and reopen scenarios. The component regression covers selected-photo removal after filtered refresh.
- `node scripts/test-gps-map.mjs <storage-state>` passes metadata filtering and history→Live geometry transitions. Hosted GPS history reads return HTTP 200 without changing hosted data.
- GPS hardware was not tested on a physical phone. Hosted migration remains unapplied; the legacy schema persists coordinates and measurement time, while sensor metadata requires the prepared migration.
