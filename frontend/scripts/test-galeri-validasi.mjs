import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

assert.ok(process.argv[2], 'Berikan path storageState akun Kabid/Admin sebagai argumen.');
const browser = await chromium.launch({ executablePath: '/usr/bin/brave', headless: true });
try {
  const context = await browser.newContext({ storageState: process.argv[2], hasTouch: true });
  // Pemeriksaan hanya membaca dan menavigasi; jangan mengirim validasi ke database.
  await context.route('**/kabid/**', async (route) => {
    assert.equal(route.request().method(), 'GET', 'Uji galeri tidak boleh menulis data');
    await route.continue();
  });
  const page = await context.newPage();
  await page.goto('http://localhost:3002/kabid/galeri?tanggal=', { waitUntil: 'networkidle' });
  assert.equal(new URL(page.url()).pathname, '/kabid/galeri', 'Sesi uji harus memiliki akses Galeri');
  const photos = page.locator('[role="button"]').filter({ has: page.locator('img[alt^="Bukti armada"]') });
  assert.ok(await photos.count() >= 2, 'Diperlukan minimal dua foto untuk uji perpindahan');
  const note = page.getByPlaceholder('Catatan validasi (opsional, mis. foto jelas / foto buram)');
  const close = page.getByRole('button', { name: 'Tutup lightbox' });
  const next = page.getByRole('button', { name: 'Foto selanjutnya' });
  const prev = page.getByRole('button', { name: 'Foto sebelumnya' });

  await photos.nth(0).click();
  const firstSaved = await note.inputValue();
  await close.click();
  await photos.nth(1).click();
  const secondSaved = await note.inputValue();
  await close.click();
  await photos.nth(0).click();

  async function expectNote(expected, label) {
    await page.waitForFunction((value) => document.querySelector('input[maxlength="300"]')?.value === value, expected, { timeout: 3000 }).catch(() => {});
    assert.equal(await note.inputValue(), expected, label);
  }

  await note.fill('__draft_foto_pertama__');
  await next.click();
  await expectNote(secondSaved, 'Tombol berikutnya harus memuat catatan foto kedua');
  await note.fill('__draft_foto_kedua__');
  await prev.click();
  await expectNote(firstSaved, 'Tombol sebelumnya harus memuat catatan foto pertama');

  await note.fill('__draft_keyboard__');
  await close.focus();
  await page.keyboard.press('ArrowRight');
  await expectNote(secondSaved, 'Panah kanan harus memuat catatan foto kedua');
  await close.focus();
  await page.keyboard.press('ArrowLeft');
  await expectNote(firstSaved, 'Panah kiri harus memuat catatan foto pertama');

  await note.fill('__draft_swipe__');
  const lightbox = page.locator('div.fixed.inset-0.z-50');
  await lightbox.dispatchEvent('touchstart', { touches: [{ identifier: 0, clientX: 240, clientY: 200 }] });
  await lightbox.dispatchEvent('touchend', { changedTouches: [{ identifier: 0, clientX: 80, clientY: 200 }] });
  await expectNote(secondSaved, 'Swipe harus memuat catatan foto kedua');

  await note.fill('__draft_tutup__');
  await close.click();
  await photos.nth(0).click();
  await expectNote(firstSaved, 'Membuka ulang foto harus memuat catatan tersimpan');
  console.log('LULUS: catatan tersimpan mengikuti foto; draft tidak terbawa lewat tombol, keyboard, swipe, atau buka ulang.');
} finally {
  await browser.close();
}
