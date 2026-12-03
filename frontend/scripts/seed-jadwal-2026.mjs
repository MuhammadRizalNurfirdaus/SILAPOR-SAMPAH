import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Baca .env.local
const envPath = path.resolve(__dirname, '../.env.local');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
    const [key, ...rest] = trimmed.split('=');
    env[key.trim()] = rest.join('=').trim().replace(/^["']|["']$/g, '');
  }
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const adminClient = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEFAULT_PASSWORD = 'PasswordKuningan2026!';

const ARMADA_DATA = [
  { no: 1, pengemudi: 'IRMAN HADIWIJAYA', username: 'irman.hadiwijaya', plat_nomor: 'E 8063 Z', jenis: 'Arm Roll', wilayah: 'Kuningan / Luragung / Ancaran' },
  { no: 2, pengemudi: 'ASEP SUGIARTO', username: 'asep.sugiarto', plat_nomor: 'E 8040 Z', jenis: 'Arm Roll', wilayah: 'Sindang Agung / Cigugur / Kasturi' },
  { no: 3, pengemudi: 'AMIN', username: 'amin.sopir', plat_nomor: 'E 8328 Z', jenis: 'Arm Roll', wilayah: 'Kertawangunan / Cigugur / Cigadung' },
  { no: 4, pengemudi: 'EMAN SARMAN', username: 'eman.sarman', plat_nomor: 'E 8124 Z', jenis: 'Arm Roll', wilayah: 'Garawangi / Winduherang / Kuningan' },
  { no: 5, pengemudi: 'URI SYAMSURI', username: 'uri.syamsuri', plat_nomor: 'E 8125 Z', jenis: 'Arm Roll', wilayah: 'Cilimus / Linggarjati / Setda' },
  { no: 6, pengemudi: 'ENGKUS KUSDIANA', username: 'engkus.kusdiana', plat_nomor: 'E 8065 Y', jenis: 'Arm Roll', wilayah: 'Purwasari / Cikaso / Cilimus' },
  { no: 7, pengemudi: 'FAJAR ANDRIKA', username: 'fajar.andrika', plat_nomor: 'E 8037 Y', jenis: 'Arm Roll', wilayah: 'Awirarangan / Cipari / Kadugede' },
  { no: 8, pengemudi: 'NANO ROMANSYAH', username: 'nano.romansyah', plat_nomor: 'E 8049 Z', jenis: 'Dump Truck', wilayah: 'Tamkot / Siliwangi / Veteran' },
  { no: 9, pengemudi: 'NORIS SUSANTO', username: 'noris.susanto', plat_nomor: 'E 8005 Z', jenis: 'Dump Truck', wilayah: 'RE. Martadinata / Cijoho / Ciporang' },
  { no: 10, pengemudi: 'MOMON A.R', username: 'momon.ar', plat_nomor: 'E 8007 Z', jenis: 'Dump Truck', wilayah: 'Pramuka / Winduherang / Pagundan' },
  { no: 11, pengemudi: 'INDRA', username: 'indra.sopir', plat_nomor: 'E 8014 Z', jenis: 'Dump Truck', wilayah: 'Otista / Dewi Sartika / Kedung Arum' },
  { no: 12, pengemudi: 'NANA ARYANA', username: 'nana.aryana', plat_nomor: 'E 8015 Z', jenis: 'Dump Truck', wilayah: 'RE. Martadinata / Cijoho / Pasar Baru' },
  { no: 13, pengemudi: 'EDI DARMADI', username: 'edi.darmadi', plat_nomor: 'E 8019 Z', jenis: 'Dump Truck', wilayah: 'Kramatmulya / Caracas / Cilimus' },
  { no: 14, pengemudi: 'SUARDI', username: 'suardi.sopir', plat_nomor: 'E 8016 Z', jenis: 'Dump Truck', wilayah: 'Kadugede / Veteran / Cigadung' },
  { no: 15, pengemudi: 'DURAHIM', username: 'durahim.sopir', plat_nomor: 'E 8017 Z', jenis: 'Dump Truck', wilayah: 'Syeh Maulana Akbar / Karangasem' },
  { no: 16, pengemudi: 'SALMON', username: 'salmon.sopir', plat_nomor: 'E 8018 Z', jenis: 'Dump Truck', wilayah: 'Kuningan / Cigugur / Pasar Cilimus' },
  { no: 17, pengemudi: 'DEDE SANDRIYANTO', username: 'dede.sandriyanto', plat_nomor: 'E 8022 Y', jenis: 'Dump Truck', wilayah: 'Cijoho / Jalaksana / Pasar Ciputat' },
  { no: 18, pengemudi: 'AHMAD NURYANTO', username: 'ahmad.nuryanto', plat_nomor: 'E 8062 Z', jenis: 'Dump Truck', wilayah: 'Sindang Agung / Ancaran / Kasturi' },
  { no: 19, pengemudi: 'DENI SARDENI', username: 'deni.sardeni', plat_nomor: 'E 8006 Z', jenis: 'Dump Truck', wilayah: 'Cirendang / Gunung Keling / Cipicung' },
  { no: 20, pengemudi: 'YAYA', username: 'yaya.sopir', plat_nomor: 'E 8035 Z', jenis: 'Dump Truck', wilayah: 'Winduhaji / Sudirman / Bojong Serang' },
  { no: 21, pengemudi: 'DIDI OREG', username: 'didi.oreg', plat_nomor: 'E 8132 Z', jenis: 'Dump Truck', wilayah: 'Cut Nyak Dien / Windusengkahan' },
  { no: 22, pengemudi: 'YUSUF', username: 'yusuf.sopir', plat_nomor: 'E 8131 Z', jenis: 'Dump Truck', wilayah: 'Cijoho / Ancaran / Cigadung / Cilimus' },
];

async function main() {
  console.log('1. Seeding 22 Armada (No 1-7 Arm Roll, No 8-22 Dump Truck)...');
  for (const item of ARMADA_DATA) {
    const { error } = await adminClient
      .from('armada')
      .upsert(
        {
          plat_nomor: item.plat_nomor,
          jenis: item.jenis,
          wilayah: item.wilayah,
          status: 'garasi',
          is_active: true,
        },
        { onConflict: 'plat_nomor' }
      );
    if (error) {
      console.error(`Gagal upsert armada ${item.plat_nomor}:`, error.message);
    } else {
      console.log(`  [${item.no}] ${item.plat_nomor} (${item.jenis}) -> OK`);
    }
  }

  console.log('\n2. Seeding 22 Akun Pengemudi (Sopir)...');
  const { data: listData } = await adminClient.auth.admin.listUsers({ perPage: 200 });
  const existingUsers = listData?.users || [];

  for (const item of ARMADA_DATA) {
    const email = `${item.username}@silapor.local`;
    let user = existingUsers.find((u) => u.email === email);
    if (!user) {
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email,
        password: DEFAULT_PASSWORD,
        email_confirm: true,
        user_metadata: { role: 'sopir', username: item.username },
      });
      if (createErr) {
        console.error(`Gagal buat user ${item.username}:`, createErr.message);
        continue;
      }
      user = created.user;
    }

    const { error: profErr } = await adminClient.from('profiles').upsert({
      id: user.id,
      username: item.username,
      nama_lengkap: item.pengemudi,
      role: 'sopir',
      is_active: true,
    });
    if (profErr) {
      console.error(`Gagal upsert profile ${item.username}:`, profErr.message);
    } else {
      console.log(`  [${item.no}] ${item.pengemudi} (@${item.username}) -> OK`);
    }
  }

  console.log('\nSelesai! Untuk tabel jadwal_pengangkutan (rute & hari Senin-Minggu),');
  console.log('jalankan file SQL: backend/supabase/migrations/0010_jadwal_pengangkutan_2026.sql di Supabase SQL Editor.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
