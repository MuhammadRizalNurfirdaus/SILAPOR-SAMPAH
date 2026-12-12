import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

assert.ok(process.argv[2], 'Berikan path storageState akun Kabid/Admin.');
const browser = await chromium.launch({ executablePath: '/usr/bin/brave', headless: true });
try {
  const context = await browser.newContext({ storageState: process.argv[2] });
  const start = Date.parse('2026-12-11T01:00:00Z');
  const point = (id, accuracyM = 10) => ({ id, perjalanan_id: 'trip-a', lat: -6.9765, lng: 108.4831 + id * 0.0005,
    direkam_at: new Date(start + id * 10_000).toISOString(), timestampMs: start + id * 10_000,
    accuracyM, speedMps: 5, altitudeM: 601 });
  let poorAccuracy = true;
  await context.route('**/api/kabid/armada-posisi*', async (route) => {
    const history = new URL(route.request().url()).searchParams.has('tanggal');
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify([{
      id: history ? 'trip-a' : 'truck-a', perjalanan_id: 'trip-a', armada_id: 'truck-a',
      plat_nomor: 'E 100 UJI', jenis: 'Arm Roll', mulai_at: new Date(start).toISOString(), selesai_at: history ? new Date(start + 60_000).toISOString() : null,
      lat: -6.9765, lng: 108.4841, direkam_at: new Date(start + 20_000).toISOString(),
      trail: [point(1), point(2, poorAccuracy ? 100 : 10)], distanceM: 55, currentSpeedMps: 5, averageSpeedMps: 5, elevationM: 601,
    }]) });
  });
  const page = await context.newPage();
  await page.goto('http://localhost:3002/kabid', { waitUntil: 'networkidle' });
  const filter = page.getByLabel('Filter riwayat rute berdasarkan tanggal');
  const lines = page.locator('.leaflet-overlay-pane path[stroke-width="4"]');
  const failures = [];
  try {
    await page.getByText('E 100 UJI', { exact: true }).first().waitFor();
    assert.equal(await lines.count(), 0, 'Metadata akurasi dari API harus dipakai saat menggambar garis');
  } catch (error) {
    failures.push(error.message);
  }
  poorAccuracy = false;
  await filter.fill('2026-12-11');
  await page.getByRole('heading', { name: 'Riwayat rute (1)' }).waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.leaflet-overlay-pane path[stroke-width="4"]').length > 0);
  await page.getByRole('button', { name: 'Hari ini', exact: true }).click();
  await page.getByRole('heading', { name: 'Armada di peta (1)' }).waitFor();
  try {
    await page.waitForFunction(() => document.querySelectorAll('.leaflet-overlay-pane path[stroke-width="4"]').length > 0, undefined, { timeout: 3000 }).catch(() => {});
    assert.equal(await lines.count(), 1, 'Kembali ke hari ini harus mengikuti ID armada yang tersedia dan menampilkan garis');
  } catch (error) {
    failures.push(error.message);
  }
  assert.deepEqual(failures, []);
  console.log('LULUS: peta memakai metadata GPS dari API dan mempertahankan garis setelah riwayat kembali ke hari ini.');
} finally {
  await browser.close();
}
