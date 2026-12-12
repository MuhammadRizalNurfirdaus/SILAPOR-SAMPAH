import assert from 'node:assert/strict';
import test from 'node:test';
import type { Element } from '../../test-helpers.mjs';

const { find, hooks, loadTs, text }: typeof import('../../test-helpers.mjs') = await import(new URL('../../test-helpers.mts', import.meta.url).href);

const { Alert } = loadTs<{ Alert: (props: unknown) => Element }>(new URL('../../../../components/ui/Alert.tsx', import.meta.url));

for (const mode of ['throw', 'returned', 'prefixed']) {
  test(`gangguan jaringan respon ${mode} ditampilkan dalam bahasa Indonesia dan isian tetap`, async () => {
    const h = hooks();
    let refreshes = 0;
    const submissions: unknown[] = [];
    const { FormResponAduan } = loadTs<{ FormResponAduan: (props: unknown) => Element }>(new URL('./FormResponAduan.tsx', import.meta.url), {
      react: h.react,
      'next/image': { default: 'img' },
      'next/navigation': { useRouter: () => ({ refresh: () => refreshes++ }) },
      '@/components/ui/Button': { Button: 'button' },
      '@/components/ui/Textarea': { Textarea: 'textarea' },
      '@/components/ui/Select': { Select: 'select' },
      '@/components/ui/Alert': { Alert },
      '@/lib/format/date': {},
      '@/app/kabid/actions': { kirimResponAduanAction: async (input: unknown) => {
        submissions.push(input);
        if (mode === 'throw') throw new TypeError('Failed to fetch');
        return { success: false, error: mode === 'prefixed' ? 'Gagal menyimpan respons aduan: TypeError: fetch failed' : 'Failed to fetch' };
      } },
    });
    const render = () => h.render(() => FormResponAduan({ aduanId: 'aduan-a', currentStatus: 'baru' }));
    (find(render(), node => node.type === 'textarea')!.props!.onChange as (e: unknown) => void)({ target: { value: 'Petugas akan menindaklanjuti.' } });
    await (find(render(), node => node.type === 'form')!.props!.onSubmit as (e: unknown) => Promise<void>)({ preventDefault() {} });
    const tree = render();
    const banner = find(tree, node => node.type === Alert);
    assert.ok(banner);
    const visible = Alert(banner.props);
    assert.equal(visible.props?.role, 'alert');
    assert.match(text(visible), /koneksi/i);
    assert.match(text(visible), /riwayat/i, 'Pengguna perlu memeriksa hasil sebelum mengirim ulang respon yang mungkin sudah tersimpan');
    assert.doesNotMatch(text(visible), /Failed to fetch|fetch failed|TypeError/);
    assert.equal(find(tree, node => node.type === 'textarea')?.props?.value, 'Petugas akan menindaklanjuti.');
    assert.equal(find(tree, node => node.type === 'button')?.props?.isLoading, false);
    assert.equal(submissions.length, 1);
    assert.equal(refreshes, 0);
  });
}
