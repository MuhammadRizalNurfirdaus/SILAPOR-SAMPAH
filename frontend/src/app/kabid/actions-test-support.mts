import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const { resolveTanggalFilter } = await import(new URL('../../lib/format/date.ts', import.meta.url).href);
export const ids = {
  kabid: '11111111-1111-4111-8111-111111111111',
  aduan: '22222222-2222-4222-8222-222222222222',
  bukti: '33333333-3333-4333-8333-333333333333',
  armada: '44444444-4444-4444-8444-444444444444',
  laporan: '55555555-5555-4555-8555-555555555555',
  sopir: '66666666-6666-4666-8666-666666666666',
  laporan2: '77777777-7777-4777-8777-777777777777',
  bukti2: '88888888-8888-4888-8888-888888888888',
};

type Row = Record<string, unknown>;
export type ReportPayload = {
  id: string; tanggal_operasional: string; armada_id: string; personil: string;
  lokasi: string; biaya_bbm: number; bukti_id: string | null; catatan: string | null;
  sopir_id?: string;
};
type Proof = {
  id: string; foto_path: string; status_validasi: string; catatan_validasi: string | null;
  diverifikasi_oleh: string; diverifikasi_at: string;
};
type ActionResult = { success: boolean; error?: string; message?: string };
type Actions = {
  kirimResponAduanAction: (input: unknown) => Promise<ActionResult>;
  validasiBuktiAction: (input: unknown) => Promise<ActionResult>;
  tambahLaporanOperasionalAction: (input: FormData) => Promise<ActionResult>;
  hapusLaporanOperasionalAction: (id: string) => Promise<ActionResult>;
};
export type Hit = { table: string; method: string; url: URL; body: Row; headers: Headers };
export type Options = {
  denied?: boolean; insertFail?: string; insertCode?: string; proofLookupFail?: boolean;
  proofMissing?: boolean; proofUpdateFail?: boolean; proofUpdateMissing?: boolean;
  proofStatus?: 'menunggu' | 'valid' | 'tidak_valid'; reportMissing?: boolean;
  reportReadFail?: boolean; deleteFail?: boolean; deleteMissing?: boolean;
  storageFail?: boolean; noPhoto?: boolean;
};

const dbError = (message: string, code = 'XX000') => Response.json(
  { code, message, details: null, hint: null }, { status: 400 },
);

function rowsResponse(hit: Hit, rows: Row[]) {
  const headers = { 'Content-Range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' };
  if (hit.headers.get('accept')?.includes('vnd.pgrst.object')) {
    return rows.length === 1
      ? Response.json(rows[0], { headers })
      : dbError('JSON object requested, multiple (or no) rows returned', 'PGRST116');
  }
  if (hit.method === 'GET' || hit.headers.get('prefer')?.includes('return=representation')) {
    return Response.json(rows, { headers });
  }
  return new Response(null, { status: 204, headers });
}

// Keep the SDK and action real; only external HTTP, auth, cache and object storage are fixtures.
globalThis.fetch = async () => { throw new Error('Network forbidden in isolated Kabid tests'); };
const compiled = ts.transpileModule(readFileSync(new URL('./actions.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;

export function setup(options: Options = {}) {
  const stored: Row[] = [];
  const invalidated: string[] = [];
  const storage: { bucket: string; path: string }[] = [];
  const roles: string[][] = [];
  const hits: Hit[] = [];
  const fixtureErrors: Error[] = [];
  const logs: unknown[][] = [];
  const proofs = new Map<string, Proof>(options.proofMissing ? [] : [[ids.bukti, {
    id: ids.bukti, foto_path: 'fixture/trip/tps.jpg', status_validasi: options.proofStatus ?? 'menunggu',
    catatan_validasi: null, diverifikasi_oleh: ids.sopir, diverifikasi_at: '2026-12-11T01:00:00.000Z',
  }]]);
  let report = options.reportMissing ? null : {
    id: ids.laporan, foto_path: options.noPhoto ? null : 'fixture/report.jpg',
  };
  let clients = 0;

  const respond = (hit: Hit): Response => {
    if (hit.url.pathname === '/rest/v1/rpc/simpan_laporan_operasional_batch' && hit.method === 'POST') {
      // shortcut: RPC state is simulated; verify transactions and RLS separately against PostgreSQL.
      if (options.insertFail) return dbError(options.insertFail, options.insertCode);
      const rows = hit.body.p_laporan as ReportPayload[];
      assert.ok(Array.isArray(rows), 'RPC must receive p_laporan as an array');
      const nextStored = structuredClone(stored);
      const nextProofs = structuredClone(proofs);
      for (const row of rows) {
        const existing = nextStored.find((saved) => saved.id === row.id);
        if (existing) {
          const payload = { ...existing };
          delete payload.dibuat_oleh;
          if (JSON.stringify(payload) !== JSON.stringify(row)) return dbError('fixture ID payload conflict', '23505');
          continue;
        }
        if (row.bukti_id) {
          const proof = nextProofs.get(row.bukti_id);
          if (!proof || proof.status_validasi === 'tidak_valid') return dbError('fixture proof invalid or missing', '23514');
          if (proof.status_validasi === 'menunggu') {
            if (options.proofUpdateFail || options.proofUpdateMissing) return dbError('fixture proof update failed');
            Object.assign(proof, {
              status_validasi: 'valid', diverifikasi_oleh: ids.kabid, diverifikasi_at: new Date().toISOString(),
            });
          }
        }
        nextStored.push({ ...row, dibuat_oleh: ids.kabid });
      }
      stored.splice(0, stored.length, ...nextStored);
      proofs.clear();
      for (const [id, proof] of nextProofs) proofs.set(id, proof);
      return Response.json(null);
    }
    if (hit.table === 'bukti_pengangkutan') {
      if (hit.method === 'GET' && options.proofLookupFail) return dbError('fixture proof lookup failed');
      let rows = [...proofs.values()];
      for (const column of ['id', 'status_validasi'] as const) {
        const filter = hit.url.searchParams.get(column);
        if (filter?.startsWith('eq.')) rows = rows.filter((row) => row[column] === filter.slice(3));
      }
      if (hit.method === 'PATCH') {
        if (options.proofUpdateFail) return dbError('fixture proof update failed');
        if (options.proofUpdateMissing) rows = [];
        rows.forEach((row) => Object.assign(row, hit.body));
      }
      return rowsResponse(hit, rows);
    }
    if (hit.table === 'respon_aduan' && hit.method === 'POST') {
      if (options.insertFail) return dbError(options.insertFail, options.insertCode);
      stored.push(hit.body);
      return new Response(null, { status: 201 });
    }
    if (hit.table === 'laporan_operasional') {
      if (hit.method === 'POST') {
        if (options.insertFail) return dbError(options.insertFail, options.insertCode);
        stored.push(hit.body);
        return new Response(null, { status: 201 });
      }
      if (hit.method === 'GET') {
        if (options.reportReadFail) return dbError('fixture report select failed');
        return rowsResponse(hit, report ? [report] : []);
      }
      if (hit.method === 'DELETE') {
        if (options.deleteFail) return dbError('fixture report delete failed');
        const deleted = options.deleteMissing || !report ? [] : [report];
        report = null;
        return rowsResponse(hit, deleted);
      }
    }
    throw new Error(`Unexpected fixture request: ${hit.method} ${hit.url.pathname}`);
  };
  const client = createClient('https://supabase.example.test', 'fixture-non-secret-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      try {
        const url = new URL(String(input));
        assert.equal(url.origin, 'https://supabase.example.test');
        assert.ok(url.pathname.startsWith('/rest/v1/'), 'No auth/live HTTP allowed');
        const hit = {
          table: url.pathname.split('/').at(-1)!, method: init?.method ?? 'GET', url,
          body: init?.body ? JSON.parse(String(init.body)) as Row : {}, headers: new Headers(init?.headers),
        };
        hits.push(hit);
        return respond(hit);
      } catch (error) {
        fixtureErrors.push(error instanceof Error ? error : new Error(String(error)));
        throw error;
      }
    } },
  });
  const dependencies: Record<string, unknown> = {
    'next/cache': { revalidatePath: (path: string) => invalidated.push(path) },
    '@/lib/auth/guard': { requireRole: async (allowed: string[]) => {
      roles.push(allowed);
      assert.deepEqual(allowed, ['kabid', 'admin']);
      if (options.denied) throw new Error('Akses ditolak');
      return { user: { id: ids.kabid } };
    } },
    '@/lib/supabase/server': { createClient: async () => { clients++; return client; } },
    '@/lib/storage/idrive': { deleteObject: async (bucket: string, path: string) => {
      storage.push({ bucket, path });
      if (options.storageFail) throw new Error('fixture storage deletion failed');
    } },
    '@/lib/format/date': { resolveTanggalFilter },
    zod: require('zod'),
  };
  const loaded = { exports: {} as Actions };
  new Function('require', 'module', 'exports', 'console', compiled)(
    (id: string) => {
      if (Object.hasOwn(dependencies, id)) return dependencies[id];
      throw new Error(`Unmocked import forbidden: ${id}`);
    }, loaded, loaded.exports, { error: (...args: unknown[]) => logs.push(args) },
  );
  return {
    ...loaded.exports, hits, stored, invalidated, storage, roles, proofs, fixtureErrors, logs,
    clients: () => clients, report: () => report,
  };
}
