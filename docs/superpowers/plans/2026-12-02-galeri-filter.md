# Galeri Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Default the evidence gallery date filter to today in WIB while keeping filters immediate, allowing the date to be cleared, and ignoring malformed date query values.

**Architecture:** Resolve an absent date query to the current Jakarta calendar date on the server. Preserve an explicit empty `tanggal` query when the date input is cleared; ignore malformed or repeated date values. Keep the existing searchable Armada/Sopir dropdowns and immediate filtering unchanged.

**Tech Stack:** Next.js 16.4.6 App Router, React 19, TypeScript, Node.js built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-02-galeri-filter-design.md`

## Global Constraints

- UI berbahasa Indonesia; waktu tampil WIB.
- Semua layar responsif 320–1920 px; tanpa scroll horizontal.
- Do not add dependencies or change the database schema for this UI behavior.
- Keep the existing Armada and Sopir searchable dropdowns and immediate filtering.

## Review Focus

- At UTC day boundaries, default date must follow `Asia/Jakarta`, not the server's local timezone; test the expected date immediately before and after WIB midnight.
- An explicitly cleared date must stay empty rather than falling back to today; test that `resolveTanggalFilter('', now)` returns `''`.
- An existing date query must remain unchanged; test that the resolver returns the supplied date.
- Malformed or repeated date query values must not throw while building the date range; test that the resolver returns an empty filter.

---

### Task 1: Default the gallery date filter to today in WIB

**Files:**
- Modify: `frontend/src/lib/format/date.ts`
- Create: `frontend/src/lib/format/date.test.mts`
- Modify: `frontend/src/app/kabid/galeri/page.tsx`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.tsx`

**Interfaces:**
- Produces: `resolveTanggalFilter(tanggal: string | string[] | undefined, now?: Date): string`; default missing values to today's `yyyy-mm-dd` in `Asia/Jakarta`, preserve a supplied empty string or valid date, and normalize malformed/repeated values to `''`.
- Consumes: existing `initialFilters.tanggal`, `navigateWithFilters`, and `SearchableSelect` API.

- [ ] **Step 1: Write the failing date resolver tests**

Add tests asserting:
- `resolveTanggalFilter(undefined, new Date('2026-12-01T16:59:59Z')) === '2026-12-01'`.
- `resolveTanggalFilter(undefined, new Date('2026-12-01T17:00:00Z')) === '2026-12-02'`.
- `resolveTanggalFilter('', now) === ''`.
- `resolveTanggalFilter('2026-11-19', now) === '2026-11-19'`.
- `resolveTanggalFilter('2026-02-31', now) === ''`.
- `resolveTanggalFilter(['2026-12-01', '2026-12-02'], now) === ''`.

- [ ] **Step 2: Run the date tests and confirm the missing resolver fails**

Run from `frontend/`: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test src/lib/format/date.test.mts`
Expected: FAIL because `resolveTanggalFilter` has not been implemented.

- [ ] **Step 3: Implement and use the resolver**

Implement `resolveTanggalFilter` in `frontend/src/lib/format/date.ts` using `Intl.DateTimeFormat(...).formatToParts()` with `timeZone: 'Asia/Jakarta'`; validate supplied ISO dates by round-tripping them through the Jakarta date formatter. Use it in `page.tsx` so only a missing query date defaults to today, with the query type allowing repeated values. In `GaleriClient.tsx`, always serialize `tanggal` (including an empty string) when navigating after any filter change, preserving the user's ability to clear the date.

- [ ] **Step 4: Run the focused tests and frontend checks**

Run from `frontend/`:
- `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test src/lib/format/date.test.mts` — PASS, including WIB-midnight and explicit-empty cases.
- `node node_modules/eslint/bin/eslint.js src/lib/format/date.ts src/lib/format/date.test.mts src/app/kabid/galeri/page.tsx` — PASS on changed logic.
- `node node_modules/eslint/bin/eslint.js --rule 'react-hooks/set-state-in-effect: off' src/app/kabid/galeri/GaleriClient.tsx` — PASS; the disabled rule is an existing finding in the caller's other uncommitted gallery work.
- `node node_modules/next/dist/bin/next build` — PASS.

Review the diff to confirm no changes to gallery queries, status filtering, or the existing searchable dropdowns.
