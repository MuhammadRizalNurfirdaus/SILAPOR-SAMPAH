// Run from frontend: node scripts/test-mobile-ui.mjs (dev server already running).
// Optional: SOPIR_STORAGE_STATE / KABID_STORAGE_STATE / ADMIN_STORAGE_STATE point to existing session JSON.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const base = new URL('http://localhost:3002');
const sizes = [[320, 640], [360, 800], [390, 844], [412, 915], [768, 1024], [844, 390], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
const routes = {
  publik: [['/', /^Layanan Sampah Kuningan$/], ['/peta', /^Peta Armada$/], ['/jadwal', /^Jadwal Armada$/],
    ['/aduan/baru', /^Buat Aduan$/], ['/cek-status', /^Cek Status Aduan$/], ['/login', /^Login Sistem$/]],
  sopir: [['/sopir', /^Beranda Sopir$/], ['/sopir?tab=jadwal', /^Jadwal Saya$/], ['/sopir?tab=mulai', /^Mulai Perjalanan$/]],
  kabid: [['/kabid', /Pemantauan Operasional/], ['/kabid/jadwal', /^Jadwal Armada$/], ['/kabid/galeri', /Bukti Pengangkutan/],
    ['/kabid/aduan', /Daftar Aduan/], ['/kabid/laporan', /Laporan Operasional/]],
  admin: [['/admin', /^Kelola Data$/], ['/admin/armada', /^Kelola Data$/], ['/admin/pengguna', /^Kelola Data$/],
    ['/admin/tps', /^Kelola Data$/], ['/admin/retensi', /Retensi/]],
};
let passed = 0;
let failed = 0;
const httpErrors = new Set();
let pageErrors = 0;
async function check(label, action) {
  try { await action(); passed++; return true; }
  catch (error) {
    failed++;
    const detail = error.code === 'ERR_ASSERTION' ? error.message.split('\n')[0] : error.name;
    console.error(`FAIL ${label}: ${detail}`);
    return false;
  }
}

const cache = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
const installed = existsSync(cache) ? readdirSync(cache).filter((name) => /^chromium-\d+$/.test(name))
  .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  .map((name) => path.join(cache, name, 'chrome-win64', 'chrome.exe')) : [];
const executablePath = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, ...installed, chromium.executablePath()]
  .find((candidate) => candidate && existsSync(candidate));
assert.ok(executablePath, 'Chromium belum tersedia; berikan PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ke browser yang terpasang.');
const browser = await chromium.launch({ executablePath, headless: true });
try {
  for (const [role, roleRoutes] of Object.entries(routes)) {
    const state = role === 'publik' ? undefined : process.env[`${role.toUpperCase()}_STORAGE_STATE`];
    if (role !== 'publik' && !state) { console.log(`SKIP ${role}: ${role.toUpperCase()}_STORAGE_STATE tidak diberikan.`); continue; }
    let context;
    try { context = await browser.newContext({ storageState: state, reducedMotion: 'reduce', serviceWorkers: 'block' }); }
    catch { console.log(`SKIP ${role}: storageState tidak dapat dibaca; tidak mencoba login.`); continue; }
    try {
      // Reject writes and auth/logout, including accidental link prefetches.
      await context.route('**/*', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        return !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) || /\/(?:api\/auth|auth\/v1)(?:\/|$)/.test(url.pathname)
          ? route.abort() : route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      let currentRoute = '';
      page.on('pageerror', () => { pageErrors++; });
      page.on('response', (response) => {
        if (response.status() >= 400) httpErrors.add(`${role} ${currentRoute}: HTTP ${response.status()} (${response.request().resourceType()})`);
      });
      for (const [route, heading] of roleRoutes) {
        currentRoute = route;
        const before = failed;
        await page.setViewportSize({ width: 320, height: 640 });
        const loaded = await check(`${role} ${route} navigation`, async () => {
          const response = await page.goto(new URL(route, base).href, { waitUntil: 'load', timeout: 45_000 });
          const actual = new URL(page.url());
          assert.ok(actual.origin === base.origin && actual.pathname + actual.search === route, 'Redirect terdeteksi; halaman tujuan tidak diuji.');
          assert.ok(response && response.status() < 400, `Halaman HTTP ${response?.status() ?? 'tanpa respons'}`);
          await page.getByRole('heading', { level: 1, name: heading }).waitFor({ state: 'visible' });
          assert.equal(await page.locator('h1').count(), 1, 'Halaman harus memiliki satu judul utama.');
          if (route === '/jadwal') await page.locator('main [aria-busy="false"] [role="status"]').waitFor({ state: 'visible' });
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
        });
        if (!loaded) continue;
        if (route === '/login') await check('publik /login sandi dapat ditampilkan dengan keyboard', async () => {
          const password = page.locator('input[autocomplete="current-password"]');
          await password.focus();
          await page.keyboard.press('Tab');
          const toggle = page.getByRole('button', { name: 'Lihat kata sandi', exact: true });
          assert.ok(await toggle.evaluate((element) => element === document.activeElement), 'Tombol tampilkan sandi harus dapat dicapai dengan Tab.');
          await page.keyboard.press('Enter');
          assert.equal(await password.getAttribute('type'), 'text');
          await page.getByRole('button', { name: 'Sembunyikan kata sandi', exact: true }).press('Enter');
          assert.equal(await password.getAttribute('type'), 'password');
        });
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await check(`${role} ${route} ${width}x${height} overflow`, async () => {
            const layout = await page.evaluate(() => {
              const width = document.documentElement.clientWidth;
              const outside = [...document.querySelectorAll('body *')].filter((element) => {
                const rect = element.getBoundingClientRect();
                const style = getComputedStyle(element);
                if (!rect.width || !rect.height || style.visibility === 'hidden' || style.opacity === '0' || element.closest('.leaflet-pane, nextjs-portal')) return false;
                for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
                  if (/auto|scroll/.test(getComputedStyle(parent).overflowX)) return false;
                }
                return rect.left < -1 || rect.right > width + 1;
              }).slice(0, 5).map((element) => {
                const rect = element.getBoundingClientRect();
                return `${element.tagName.toLowerCase()}[${Math.round(rect.left)},${Math.round(rect.right)}]`;
              });
              return { width, scroll: document.documentElement.scrollWidth, outside };
            });
            assert.ok(layout.scroll <= layout.width + 1 && !layout.outside.length,
              `viewport=${layout.width}, scroll=${layout.scroll}, boxes=${layout.outside.join(',')}`);
          });
          if (width === 320 && route === '/') {
            await check('publik / CTA seluruhnya terlihat pada 320x640', async () => {
              const cta = page.getByRole('main').getByRole('link', { name: 'Buat Aduan', exact: true });
              const box = await cta.boundingBox();
              assert.ok(await cta.isVisible() && box && box.y >= 0 && box.y < 640 && box.y + box.height <= 640,
                `CTA top=${box?.y}, bottom=${box ? box.y + box.height : 'tidak terlihat'}, viewport=640`);
            });
            const trigger = page.locator('button[aria-controls="menu-navigasi"]');
            const dialog = page.getByRole('dialog', { name: 'Menu', exact: true });
            const oldOverflow = await page.evaluate(() => document.body.style.overflow);
            await check('publik / modal: fokus wrap, Escape kembali, fokus desktop terlihat', async () => {
              await trigger.click();
              await dialog.waitFor({ state: 'visible' });
              assert.ok(await dialog.evaluate((element) => element.matches(':modal') && element.contains(document.activeElement)), 'Menu harus modal dan mengambil fokus.');
              assert.equal(await trigger.getAttribute('aria-expanded'), 'true', 'Menu terbuka harus aria-expanded=true.');
              const controls = dialog.locator('a[href], button:not([disabled])');
              assert.ok(await controls.count() >= 3, 'Menu harus memiliki kontrol navigasi.');
              await controls.first().focus();
              await page.keyboard.press('Shift+Tab');
              assert.ok(await controls.last().evaluate((element) => element === document.activeElement), 'Shift+Tab harus membungkus ke kontrol terakhir.');
              await page.keyboard.press('Tab');
              assert.ok(await controls.first().evaluate((element) => element === document.activeElement), 'Tab harus membungkus ke kontrol pertama.');
              await page.keyboard.press('Escape');
              await dialog.waitFor({ state: 'hidden' });
              assert.ok(await trigger.evaluate((element) => element === document.activeElement), 'Escape harus mengembalikan fokus ke pemicu.');
              assert.equal(await trigger.getAttribute('aria-expanded'), 'false', 'Menu tertutup harus aria-expanded=false.');
              assert.equal(await page.evaluate(() => document.body.style.overflow), oldOverflow, 'Escape harus memulihkan scroll halaman.');
              await trigger.click();
              await dialog.waitFor({ state: 'visible' });
              await page.setViewportSize({ width: 1024, height: 768 });
              await dialog.waitFor({ state: 'hidden' });
              assert.equal(await trigger.getAttribute('aria-expanded'), 'false', 'Resize desktop harus menutup menu.');
              assert.equal(await page.evaluate(() => document.body.style.overflow), oldOverflow, 'Resize harus memulihkan scroll halaman.');
              const focus = await page.evaluate(() => {
                const element = document.activeElement;
                const rect = element?.getBoundingClientRect();
                return { tag: element?.tagName, current: element?.getAttribute('aria-current'), nav: !!element?.closest('nav'), visible: !!rect?.width && !!rect?.height && getComputedStyle(element).visibility === 'visible' };
              });
              assert.ok(focus.visible && focus.nav && focus.tag === 'A' && focus.current === 'page',
                `Resize desktop harus memfokuskan tautan navigasi aktif yang terlihat: ${JSON.stringify(focus)}`);
            });
            await page.keyboard.press('Escape');
            await check('publik / modal: tekan drawer lalu lepas backdrop tetap terbuka', async () => {
              await page.setViewportSize({ width: 768, height: 1024 });
              await trigger.click();
              await dialog.waitFor({ state: 'visible' });
              const drawer = await dialog.locator(':scope > div').boundingBox();
              assert.ok(drawer && drawer.x > 0, 'Drawer harus menyisakan area backdrop.');
              await page.mouse.move(drawer.x + 4, drawer.y + 4);
              await page.mouse.down();
              await page.mouse.move(drawer.x / 2, drawer.y + 4);
              await page.mouse.up();
              await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              assert.ok(await dialog.isVisible(), 'Pointer yang dimulai di drawer dan dilepas di backdrop tidak boleh menutup menu.');
              assert.equal(await trigger.getAttribute('aria-expanded'), 'true', 'Menu harus tetap terbuka setelah drag keluar.');
            });
            await page.keyboard.press('Escape');
            await check('publik / modal: klik backdrop menutup menu', async () => {
              await page.setViewportSize({ width: 768, height: 1024 });
              await trigger.click();
              await dialog.waitFor({ state: 'visible' });
              const drawer = await dialog.locator(':scope > div').boundingBox();
              assert.ok(drawer && drawer.x > 0, 'Drawer harus menyisakan area backdrop.');
              await page.mouse.click(drawer.x / 2, drawer.y + 4);
              await dialog.waitFor({ state: 'hidden' });
              assert.equal(await trigger.getAttribute('aria-expanded'), 'false', 'Klik backdrop harus menutup menu.');
              assert.equal(await page.evaluate(() => document.body.style.overflow), oldOverflow, 'Klik backdrop harus memulihkan scroll halaman.');
              assert.ok(await trigger.evaluate((element) => element === document.activeElement), 'Klik backdrop harus mengembalikan fokus ke pemicu.');
            });
            await page.keyboard.press('Escape');
          }
          if (width === 320 && route === '/aduan/baru') await check('publik /aduan/baru font dan ruang input', async () => {
            const form = await page.evaluate(() => ({
              minWidth: document.documentElement.clientWidth - 68,
              fields: [...document.querySelectorAll('main input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), main select, main textarea')]
                .filter((element) => element.getBoundingClientRect().width > 0)
                .map((element) => ({ field: element.id || element.tagName.toLowerCase(), width: element.getBoundingClientRect().width, font: parseFloat(getComputedStyle(element).fontSize) })),
            }));
            assert.deepEqual(form.fields.map((field) => field.field).sort(),
              ['deskripsi_lokasi', 'nama_pelapor', 'no_telepon', 'tps_id'], 'Keempat field aduan wajib tampil sebelum layout dinilai.');
            const bad = form.fields.filter((field) => field.font < 16 || field.width < form.minWidth);
            assert.equal(bad.length, 0, bad.map((field) => `${field.field}: font=${field.font}, width=${field.width} (min 16px/${form.minWidth}px)`).join('; '));
          });
        }
        await page.setViewportSize({ width: 320, height: 640 });
        await check(`${role} ${route} teks 200% tanpa scroll horizontal`, async () => {
          const oldStyle = await page.evaluate(() => document.documentElement.getAttribute('style'));
          try {
            await page.evaluate(async () => {
              document.documentElement.style.fontSize = '200%';
              await document.fonts.ready;
              await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            });
            const layout = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
            assert.ok(layout.scroll <= layout.width + 1, `teks 200%: viewport=${layout.width}, scroll=${layout.scroll}`);
          } finally {
            await page.evaluate((style) => {
              if (style === null) document.documentElement.removeAttribute('style');
              else document.documentElement.setAttribute('style', style);
            }, oldStyle);
          }
        });
        console.log(`${before === failed ? 'PASS' : 'FAIL'} ${role} ${route}: ${sizes.length} viewport, navigasi, layout dan teks 200%.`);
      }
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
for (const error of httpErrors) console.error(`FAIL ${error}`);
console.log(`Hasil: ${passed} lulus, ${failed} gagal; HTTP error unik=${httpErrors.size}; pageerror=${pageErrors}.`);
console.log('Tidak mengirim form, login, GPS, atau perubahan data; request abort saat navigasi tidak dihitung sebagai HTTP error.');
process.exitCode = failed || pageErrors || httpErrors.size ? 1 : 0;
