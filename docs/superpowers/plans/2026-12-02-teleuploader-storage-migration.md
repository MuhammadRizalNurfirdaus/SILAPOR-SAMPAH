# Migrasi Storage TeleUploader Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pindahkan seluruh objek dari tiga bucket privat Supabase ke bucket privat TeleUploader dan alihkan alur storage aplikasi ke TeleUploader.

**Architecture:** Next.js server-only storage helpers use the AWS SDK for JavaScript S3 client against TeleUploader's configured endpoint. A resumable, verify-before-cutover migration script preserves the current bucket names and object keys, while Supabase remains the database and a temporary storage backup.

**Tech Stack:** Next.js 16 App Router, TypeScript, Supabase JS, AWS SDK for JavaScript v3, Node.js test runner.

**Spec:** `docs/superpowers/specs/2026-12-02-teleuploader-storage-migration-design.md`

## Global Constraints

- Target buckets stay private: `aduan-foto`, `bukti-pengangkutan`, and `laporan-operasional`.
- Preserve bucket names, object keys, and existing database `foto_path` values.
- Keep S3 credentials on the server; never commit secrets or expose them to client bundles.
- Continue using signed URLs with current lifetimes: 300 seconds for app previews and 604800 seconds for Excel links.
- Do not delete the Supabase source buckets or objects during this migration; do not add a database schema change or public uploads.
- Keep existing server validation, role checks, and database rollback behavior.

## Review Focus

- Missing or malformed S3 endpoint/credentials must fail closed without exposing secret values; test configuration validation.
- Nested object keys and URL-encoded characters must be preserved exactly; test signed URL generation and migration.
- An existing destination key with identical bytes is skipped, while a key with different bytes aborts rather than overwriting; test both cases.
- Nested folders and multiple listing pages must all be visited; test recursive pagination.
- A source download, destination write, or verification failure must stop migration and leave source objects intact; test failure handling.

---

### Task 1: Add the private TeleUploader S3 storage client

**Files:**
- Create: `frontend/src/lib/storage/teleuploader.ts`
- Create: `frontend/src/lib/storage/teleuploader.test.mts`
- Modify: `frontend/package.json`, `frontend/package-lock.json`, `frontend/.env.local.example`

**Interfaces:**
- Produces `uploadObject(bucket: StorageBucket, key: string, body: Uint8Array, contentType: string): Promise<void>`.
- Produces `downloadObject(bucket: StorageBucket, key: string): Promise<Uint8Array>`.
- Produces `objectExists(bucket: StorageBucket, key: string): Promise<boolean>`.
- Produces `createSignedObjectUrl(bucket: StorageBucket, key: string, expiresInSeconds: number): Promise<string>`.
- Produces `deleteObject(bucket: StorageBucket, key: string): Promise<void>`.
- `StorageBucket` is the exact union of `aduan-foto | bukti-pengangkutan | laporan-operasional`.
- Configuration reads server-only `TELEUPLOADER_S3_ENDPOINT`, `TELEUPLOADER_S3_REGION`, `TELEUPLOADER_S3_ACCESS_KEY_ID`, and `TELEUPLOADER_S3_SECRET_ACCESS_KEY`; destination buckets use the existing names.

- [x] **Step 1: Write failing unit tests** for upload key/content type, download bytes, object existence, signed URL expiry and nested-key encoding, deletion, and missing configuration.
- [x] **Step 2: Verify the tests fail** with `node --conditions=react-server --test src/lib/storage/teleuploader.test.mts` from `frontend/`.
- [x] **Step 3: Pin and install** `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`; add a `test` script for the storage tests and add the server-only helpers' environment names to `.env.local.example`.
- [x] **Step 4: Implement the five helpers** with a private S3 client configured from server environment values; reject unsupported bucket names and invalid URL lifetimes.
- [x] **Step 5: Verify the tests pass** with `npm test` and run `node node_modules/typescript/bin/tsc --noEmit --incremental false` from `frontend/`.

### Task 2: Route all application storage operations through TeleUploader

**Files:**
- Modify: `frontend/src/app/api/aduan/route.ts`
- Modify: `frontend/src/app/sopir/actions.ts`
- Modify: `frontend/src/app/kabid/actions.ts`
- Modify: `frontend/src/app/kabid/aduan/[id]/page.tsx`
- Modify: `frontend/src/app/kabid/galeri/page.tsx`
- Modify: `frontend/src/app/kabid/laporan/page.tsx`
- Modify: `frontend/src/app/kabid/galeri/GaleriClient.tsx`, `frontend/src/app/kabid/laporan/InputLaporanOperasional.tsx`
- Modify: `frontend/src/app/api/laporan/route.ts`
- Modify: `frontend/next.config.ts`
- Modify: `PRD.md`, `BUILD_GUIDE.md`, `README.md`

**Interfaces:**
- Consumes the three helpers and `StorageBucket` from Task 1.
- Aduan upload uses `aduan-foto`; driver evidence uses `bukti-pengangkutan`; operational report objects use `laporan-operasional`.
- The three application preview pages keep 300-second signed URLs; Excel export keeps 604800-second URLs.

- [ ] **Step 1: Record the current storage callsites** using `rg -n "storage\.from|createSignedUrl|\.upload\(|\.remove\(" frontend/src` and confirm Task 1 tests cover upload, private URL, and delete helper behavior.
- [ ] **Step 2: Replace each Storage call** with the matching TeleUploader helper; preserve UUID object keys, content types, DB writes, role checks, input validation, and rollback on failed inserts.
- [ ] **Step 3: Configure the exact TeleUploader endpoint origin/path** in CSP `img-src` and Next.js `remotePatterns`; serve signed image URLs unoptimized so browser requests use the expiring URL directly.
- [ ] **Step 4: Update project docs** to identify TeleUploader as private object storage and document required server environment configuration.
- [ ] **Step 5: Run `npm test`, targeted ESLint on all modified TypeScript files, and `node node_modules/typescript/bin/tsc --noEmit --incremental false`** from `frontend/`; confirm `rg -n "supabase\.storage" frontend/src` returns no application callers.

### Task 3: Add and test the verified object-copy tool

**Files:**
- Create: `frontend/scripts/migrate-storage-to-teleuploader.mjs`
- Create: `frontend/scripts/migrate-storage-to-teleuploader.test.mjs`
- Modify: `frontend/package.json`

**Interfaces:**
- CLI: `npm run storage:migrate -- --dry-run` lists source totals without writing; `npm run storage:migrate -- --apply` copies and verifies objects.
- The tool migrates all objects from each source bucket, including nested keys, with the same bucket and key on TeleUploader.
- The migration uses `objectExists`, `downloadObject`, and `uploadObject` from Task 1 for destination checks/copy; it reads Supabase objects through an injected source adapter.
- Migration logic accepts source/destination adapters in tests; the CLI binds them to Supabase Storage and the S3 client.

- [ ] **Step 1: Write failing tests** for recursive/paginated listing, dry-run no writes, copying and SHA-256 verification, identical-destination resume, conflicting-destination abort, and source/read/write failure.
- [ ] **Step 2: Verify the migration tests fail** with `node --test scripts/migrate-storage-to-teleuploader.test.mjs` from `frontend/`.
- [ ] **Step 3: Implement a sequential, resumable copy** using Supabase list/download and S3 head/get/put operations; log aggregate counts only, never secrets or object names; never delete source objects.
- [ ] **Step 4: Add the `storage:migrate` command** and ensure `--apply` is required for writes; make `npm test` run both storage and migration tests.
- [ ] **Step 5: Verify the migration tests pass** with `npm test`, run targeted ESLint and TypeScript checks, and run `node node_modules/next/dist/bin/next build` from `frontend/`.

### Task 4: Execute the maintenance-window cutover

**Files:**
- Runtime configuration: `frontend/.env.local` and deployment environment (never commit these values).
- Runtime data: the three private TeleUploader buckets and existing Supabase buckets.

- [ ] **Step 1: Confirm** private destination buckets with matching names and verify the TeleUploader endpoint/region/access keys in server environment.
- [ ] **Step 2: Run the dry-run** and review aggregate object counts for all three source buckets.
- [ ] **Step 3: Pause uploads**, run `npm run storage:migrate -- --apply`, and confirm every copied object's byte hash and count.
- [ ] **Step 4: Deploy the application cutover**, smoke-test private image reads, new complaint/evidence uploads, and report export, then resume uploads.
- [ ] **Step 5: Keep Supabase source buckets intact** until post-cutover verification is accepted; no automatic cleanup is included.
