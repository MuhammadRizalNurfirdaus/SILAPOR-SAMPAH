import assert from 'node:assert/strict';
import test from 'node:test';
import type { Element } from '../../app/kabid/test-helpers.mjs';

const { loadTs, text }: typeof import('../../app/kabid/test-helpers.mjs') = await import(
  new URL('../../app/kabid/test-helpers.mts', import.meta.url).href
);

test('menu desktop dan drawer Kabid mengikuti urutan navigasi yang ditetapkan', () => {
  const component = loadTs<{ KabidNav: (props: unknown) => Element }>(
    new URL('./KabidNav.tsx', import.meta.url),
    {
      react: {
        useEffect: () => {},
        useRef: (current: unknown) => ({ current }),
      },
      'next/link': { default: 'a' },
      'next/navigation': { usePathname: () => '/kabid' },
      '@/components/auth/LogoutButton': { LogoutButton: 'button' },
    },
  );

  const tree = component.KabidNav({ namaPetugas: 'Petugas Uji', isAdmin: false });
  const navs: Element[] = [];
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const element = node as Element;
    if (element.type === 'nav' && element.props?.['aria-label'] === 'Navigasi Bidang Pengelolaan Sampah') {
      navs.push(element);
    }
    visit(element.props?.children);
  };
  visit(tree);

  const expected = [
    ['Jadwal Armada', '/kabid/jadwal'],
    ['Pemantauan', '/kabid'],
    ['Bukti Pengangkutan', '/kabid/galeri'],
    ['Daftar Aduan', '/kabid/aduan'],
    ['Laporan Operasional', '/kabid/laporan'],
  ];
  assert.equal(navs.length, 2, 'desktop dan drawer harus sama-sama merender navigasi Kabid');
  for (const nav of navs) {
    const links: Array<[string, string]> = [];
    const visitLinks = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(visitLinks);
      if (!node || typeof node !== 'object') return;
      const element = node as Element;
      if (element.type === 'a' && typeof element.props?.href === 'string') {
        links.push([text(element.props.children), element.props.href]);
      }
      visitLinks(element.props?.children);
    };
    visitLinks(nav.props?.children);
    assert.deepEqual(links, expected);
  }
});
