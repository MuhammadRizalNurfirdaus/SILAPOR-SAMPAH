import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { createClient } from '@/lib/supabase/server';
import { downloadObject, type StorageBucket } from '@/lib/storage/idrive';
import { formatWIB, resolveTanggalFilter } from '@/lib/format/date';
import { hitungPengangkutanMingguan } from '@/lib/jadwal';

export const dynamic = 'force-dynamic';

type FotoRef = { bucket: StorageBucket; path: string };
type BuktiOperasional = { sopir_id: string; foto_path: string };

function milikSopir(
  row: { personil: string; bukti: BuktiOperasional | null },
  sopir: { id: string; nama_lengkap: string }
) {
  return row.bukti?.sopir_id
    ? row.bukti.sopir_id === sopir.id
    : row.personil.trim().toLowerCase() === sopir.nama_lengkap.trim().toLowerCase();
}

const LAPORAN_PAGE_SIZE = 1000;
const MAX_REPORT_ROWS = 10000;

class BatasBarisLaporanError extends Error {
  constructor(total: number) {
    super(`Data laporan melebihi batas maksimal 10.000 baris (total ${total} baris). Harap perpendek rentang tanggal pencarian Anda.`);
  }
}

async function ambilBarisLaporan<T, E>(query: {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: E | null }>;
}) {
  const rows: T[] = [];
  for (let from = 0; from <= MAX_REPORT_ROWS; from += LAPORAN_PAGE_SIZE) {
    const { data, error } = await query.range(from, Math.min(from + LAPORAN_PAGE_SIZE - 1, MAX_REPORT_ROWS));
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (rows.length > MAX_REPORT_ROWS) throw new BatasBarisLaporanError(rows.length);
    if ((data?.length ?? 0) < LAPORAN_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

// Ukuran dibaca dari header file agar proporsi foto tidak berubah di Excel.
function ukuranGambar(data: Uint8Array, isPng: boolean): { width: number; height: number } | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (isPng) return { width: view.getUint32(16), height: view.getUint32(20) };
  for (let i = 2; i + 9 < data.length && data[i] === 0xff; ) {
    const marker = data[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: view.getUint16(i + 7), height: view.getUint16(i + 5) };
    }
    i += 2 + view.getUint16(i + 2);
  }
  return null;
}

async function ambilGambar({ bucket, path }: FotoRef) {
  try {
    const data = await downloadObject(bucket, path);
    const isPng = data[0] === 0x89 && data[1] === 0x50;
    const isJpeg = data[0] === 0xff && data[1] === 0xd8;
    if (!isPng && !isJpeg) return null;
    const ukuran = ukuranGambar(data, isPng) ?? { width: 160, height: 120 };
    return { data, extension: isPng ? ('png' as const) : ('jpeg' as const), ...ukuran };
  } catch (error) {
    console.error('Gagal memuat foto untuk laporan Excel:', error);
    return null;
  }
}

// Foto disisipkan sebagai gambar nyata di dalam sel Excel; jika tidak ada, sel berisi label.
async function tulisFoto(row: ExcelJS.Row, col: number, foto: FotoRef | null, label: string) {
  const gambar = foto ? await ambilGambar(foto) : null;
  if (!gambar) {
    row.getCell(col).value = foto ? 'Format foto tidak didukung' : label;
    return;
  }
  const skala = Math.min(1, 150 / gambar.width, 105 / gambar.height);
  const imageId = row.worksheet.workbook.addImage({
    base64: Buffer.from(gambar.data).toString('base64'),
    extension: gambar.extension,
  });
  row.worksheet.addImage(imageId, {
    tl: { col: col - 1 + 0.05, row: row.number - 1 + 0.05 },
    ext: { width: Math.round(gambar.width * skala), height: Math.round(gambar.height * skala) },
  });
  row.height = 95;
}

function rapihkanWorksheet(ws: ExcelJS.Worksheet, centerCols: number[] = [1]) {
  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      row.height = 26;
      row.font = { bold: true, color: { argb: 'FF14532D' }, size: 11 };
      row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    } else if (!row.height || row.height < 22) {
      row.height = 22;
    }
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.border = thinBorder;
      cell.alignment = {
        vertical: 'middle',
        horizontal: rowNumber === 1 || centerCols.includes(colNumber) ? 'center' : 'left',
        wrapText: true,
      };
    });
  });
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // 1. Verifikasi Sesi dan Peran (Kabid atau Admin)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Harap masuk terlebih dahulu untuk mengunduh laporan.' },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (
      !profile ||
      !profile.is_active ||
      (profile.role !== 'kabid' && profile.role !== 'admin')
    ) {
      return NextResponse.json(
        { error: 'Hanya Kepala Bidang dan Admin yang memiliki izin mengunduh laporan.' },
        { status: 403 }
      );
    }

    // 2. Ambil parameter query
    const searchParams = request.nextUrl.searchParams;
    const jenis = searchParams.get('jenis') || 'semua'; // 'supir' | 'operasional' | 'aduan' | 'perjalanan' | 'jadwal' | 'semua'
    const sopirId = searchParams.get('sopirId') || 'semua';
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    if (!['supir', 'operasional', 'aduan', 'perjalanan', 'jadwal', 'semua'].includes(jenis)) {
      return NextResponse.json({ error: 'Jenis laporan tidak valid.' }, { status: 400 });
    }

    if (!from || !to) {
      return NextResponse.json(
        { error: 'Tanggal awal dan tanggal akhir wajib diisi.' },
        { status: 400 }
      );
    }

    // Validasi format YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(from) || !dateRegex.test(to)) {
      return NextResponse.json(
        { error: 'Format tanggal harus berupa YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const startDate = new Date(`${from}T00:00:00+07:00`);
    const endDate = new Date(`${to}T23:59:59.999+07:00`);

    if (!resolveTanggalFilter(from) || !resolveTanggalFilter(to)) {
      return NextResponse.json(
        { error: 'Nilai tanggal tidak valid.' },
        { status: 400 }
      );
    }

    // Validasi tanggal terbalik (UAT 12)
    if (startDate > endDate) {
      return NextResponse.json(
        {
          error:
            'Rentang tanggal tidak valid. Tanggal awal tidak boleh lebih baru daripada tanggal akhir.',
        },
        { status: 400 }
      );
    }

    // Batas rentang maksimal 366 hari
    const diffDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 366) {
      return NextResponse.json(
        { error: 'Rentang tanggal maksimal yang dapat diekspor adalah 1 tahun (366 hari).' },
        { status: 400 }
      );
    }

    const startIso = startDate.toISOString();
    const endIso = endDate.toISOString();

    let selectedSopir: { id: string; nama_lengkap: string } | null = null;
    if (sopirId !== 'semua') {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(sopirId)) {
        return NextResponse.json({ error: 'ID sopir tidak valid.' }, { status: 400 });
      }
      const { data: sopirRow, error: sopirErr } = await supabase
        .from('profiles')
        .select('id, nama_lengkap')
        .eq('id', sopirId)
        .maybeSingle();
      if (sopirErr) {
        console.error('Error fetching selected driver for export:', sopirErr);
        return NextResponse.json({ error: 'Gagal mengambil data sopir dari database.' }, { status: 500 });
      }
      if (!sopirRow) {
        return NextResponse.json({ error: 'Data sopir tidak ditemukan.' }, { status: 404 });
      }
      selectedSopir = sopirRow;
    }

    const makeUniqueSheetName = (workbook: ExcelJS.Workbook, rawName: string): string => {
      const cleaned = rawName.replace(/[\\/?*[\]:]/g, ' ').trim() || 'Sopir';
      let base = cleaned.slice(0, 31);
      if (!workbook.getWorksheet(base)) return base;
      let idx = 2;
      while (idx < 100) {
        const suffix = ` (${idx})`;
        base = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
        if (!workbook.getWorksheet(base)) return base;
        idx++;
      }
      return `Sopir-${Date.now()}`.slice(0, 31);
    };

    const wb = new ExcelJS.Workbook();
    wb.creator = 'SILAPOR SAMPAH DLH Kuningan';
    wb.created = new Date();
    const fotos: Parameters<typeof tulisFoto>[] = [];

    let totalRowsCount = 0;

    // 2b. Laporan Per Supir (1 Sheet per Supir: Lokasi & Bukti Pengangkutan)
    if (jenis === 'supir') {
      const sopirQuery = supabase
        .from('profiles')
        .select('id, nama_lengkap')
        .eq('role', 'sopir')
        .eq('is_active', true)
        .order('nama_lengkap')
        .order('id');

      if (selectedSopir) {
        sopirQuery.eq('id', selectedSopir.id);
      }

      let buktiQuery = supabase
        .from('bukti_pengangkutan')
        .select(`
          id,
          sopir_id,
          foto_path,
          keterangan,
          lat,
          lng,
          status_validasi,
          created_at,
          perjalanan:perjalanan_id (
            armada:armada_id (plat_nomor, jenis)
          )
        `)
        .neq('status_validasi', 'tidak_valid')
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: false })
        .order('id');

      if (selectedSopir) {
        buktiQuery = buktiQuery.eq('sopir_id', selectedSopir.id);
      }

      let opsQuery = supabase
        .from('laporan_operasional')
        .select(`
          id,
          tanggal_operasional,
          personil,
          lokasi,
          biaya_bbm,
          foto_path,
          bukti_id,
          catatan,
          armada:armada_id (plat_nomor, jenis),
          bukti:bukti_id (sopir_id, foto_path)
        `)
        .gte('tanggal_operasional', startIso)
        .lte('tanggal_operasional', endIso)
        .order('tanggal_operasional', { ascending: false })
        .order('id');

      if (selectedSopir) {
        opsQuery = opsQuery.ilike('personil', selectedSopir.nama_lengkap.trim());
      }

      const [sopirListRes, buktiRes, opsRes, jadwalRes] = await Promise.all([
        ambilBarisLaporan(sopirQuery),
        ambilBarisLaporan(buktiQuery),
        ambilBarisLaporan(opsQuery),
        ambilBarisLaporan(supabase.from('jadwal_pengangkutan').select('pengemudi, pengangkut').order('id')),
      ]);

      const kruByPengemudi = new Map<string, string>();
      for (const j of (jadwalRes.data || []) as { pengemudi: string | null; pengangkut: string | null }[]) {
        if (j.pengemudi && j.pengangkut && !kruByPengemudi.has(j.pengemudi.trim().toLowerCase())) {
          kruByPengemudi.set(j.pengemudi.trim().toLowerCase(), j.pengangkut.trim());
        }
      }

      if (sopirListRes.error || buktiRes.error || opsRes.error || jadwalRes.error) {
        console.error('Error fetching per-driver report:', {
          sopirErr: sopirListRes.error,
          buktiErr: buktiRes.error,
          opsErr: opsRes.error,
          jadwalErr: jadwalRes.error,
        });
        return NextResponse.json(
          { error: 'Gagal mengambil data laporan per sopir dari database.' },
          { status: 500 }
        );
      }

      interface BuktiDriverRow {
        id: string;
        sopir_id: string;
        foto_path: string;
        keterangan: string | null;
        lat: number | null;
        lng: number | null;
        status_validasi: string | null;
        created_at: string;
        perjalanan: { armada: { plat_nomor: string; jenis: string } | null } | null;
      }

      interface OpsDriverRow {
        id: string;
        tanggal_operasional: string;
        personil: string;
        lokasi: string;
        biaya_bbm: number;
        foto_path: string | null;
        bukti_id: string | null;
        catatan: string | null;
        armada: { plat_nomor: string; jenis: string } | null;
        bukti: BuktiOperasional | null;
      }

      interface DriverReportItem {
        waktuIso: string;
        armada: string;
        lokasi: string;
        foto: FotoRef | null;
        fotoLabel: string;
        biayaBbm: number;
        catatan: string;
      }

      const drivers = sopirListRes.data || [];
      const buktiList = (buktiRes.data || []) as unknown as BuktiDriverRow[];
      const opsList = (opsRes.data || []) as unknown as OpsDriverRow[];

      const wsSummary = wb.addWorksheet('Ringkasan Per Sopir');
      wsSummary.columns = [
        { header: 'No', key: 'no', width: 6 },
        { header: 'Nama Sopir', key: 'nama', width: 28 },
        { header: 'Jumlah Pengangkutan', key: 'jumlah', width: 22 },
        { header: 'Total Biaya BBM (Rp)', key: 'bbm', width: 22 },
      ];

      let driverIdx = 0;
      for (const driver of drivers) {
        driverIdx++;
        const driverNameNorm = driver.nama_lengkap.trim().toLowerCase();
        const driverOps = opsList.filter((o) => milikSopir(o, driver));
        const usedBuktiIds = new Set(
          driverOps.map((o) => o.bukti_id).filter((id): id is string => Boolean(id))
        );
        const driverBukti = buktiList.filter(
          (b) => b.sopir_id === driver.id && !usedBuktiIds.has(b.id)
        );

        const items: DriverReportItem[] = [];

        for (const o of driverOps) {
          items.push({
            waktuIso: o.tanggal_operasional,
            armada: o.armada ? `${o.armada.plat_nomor} (${o.armada.jenis})` : '-',
            lokasi: o.lokasi,
            foto: o.bukti?.foto_path
              ? { bucket: 'bukti-pengangkutan', path: o.bukti.foto_path }
              : o.foto_path
              ? { bucket: 'laporan-operasional', path: o.foto_path }
              : null,
            fotoLabel: 'Tanpa Foto',
            biayaBbm: Number(o.biaya_bbm || 0),
            catatan: o.catatan || '-',
          });
        }

        for (const b of driverBukti) {
          const lokasiMatch = b.keterangan?.match(/\[Lokasi:\s*([^\]]+)\]/i);
          const lokasiText = lokasiMatch
            ? lokasiMatch[1].trim()
            : b.lat != null && b.lng != null
            ? `${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}`
            : '-';

          items.push({
            waktuIso: b.created_at,
            armada: b.perjalanan?.armada
              ? `${b.perjalanan.armada.plat_nomor} (${b.perjalanan.armada.jenis})`
              : '-',
            lokasi: lokasiText,
            foto: b.foto_path ? { bucket: 'bukti-pengangkutan', path: b.foto_path } : null,
            fotoLabel: 'Tanpa Foto',
            biayaBbm: 0,
            catatan: b.keterangan || '-',
          });
        }

        items.sort((a, b) => new Date(b.waktuIso).getTime() - new Date(a.waktuIso).getTime());
        totalRowsCount += items.length;

        const driverTotalBbm = items.reduce((s, it) => s + it.biayaBbm, 0);
        const sumRow = wsSummary.addRow({
          no: driverIdx,
          nama: driver.nama_lengkap,
          jumlah: items.length,
          bbm: driverTotalBbm,
        });
        sumRow.getCell('bbm').numFmt = '#,##0';

        if (items.length > 0) {
          const wsDriver = wb.addWorksheet(makeUniqueSheetName(wb, driver.nama_lengkap));
          wsDriver.addRow([`Laporan Pengangkutan — ${driver.nama_lengkap}`]).font = {
            bold: true,
            size: 12,
          };
          wsDriver.addRow([`Periode: ${from} s/d ${to} (WIB)`]);
          wsDriver.addRow([]);

          const headerRow = wsDriver.addRow([
            'No',
            'Nama Sopir dan Personel',
            'Armada',
            'Lokasi',
            'Foto',
            'Biaya BBM (Rp)',
            'Waktu (WIB)',
            'Catatan',
          ]);
          headerRow.font = { bold: true };
          headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE2E8F0' },
          };

          wsDriver.columns = [
            { width: 6 },
            { width: 34 },
            { width: 24 },
            { width: 42 },
            { width: 28 },
            { width: 18 },
            { width: 24 },
            { width: 34 },
          ];

          const kru = kruByPengemudi.get(driverNameNorm);
          const pengemudiDanPersonil = kru
            ? `${driver.nama_lengkap} (Personel: ${kru})`
            : driver.nama_lengkap;

          for (const [idx, it] of items.entries()) {
            const r = wsDriver.addRow([
              idx + 1,
              pengemudiDanPersonil,
              it.armada,
              it.lokasi,
              '',
              it.biayaBbm,
              formatWIB(it.waktuIso),
              it.catatan,
            ]);
            r.getCell(6).numFmt = '#,##0';
            fotos.push([r, 5, it.foto, it.fotoLabel]);
          }

          const totalDriverRow = wsDriver.addRow([
            '',
            '',
            '',
            'TOTAL BIAYA BBM',
            '',
            driverTotalBbm,
            '',
            '',
          ]);
          totalDriverRow.font = { bold: true };
          totalDriverRow.getCell(6).numFmt = '#,##0';
        }
      }

      wsSummary.getRow(1).font = { bold: true };
      wsSummary.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' },
      };
    }

    // 3. Ambil data Laporan Operasional & BBM (Input Kabid) jika diminta
    if (jenis === 'operasional' || jenis === 'semua') {
      let opsQuery = supabase
        .from('laporan_operasional')
        .select(`
          id,
          tanggal_operasional,
          personil,
          lokasi,
          biaya_bbm,
          foto_path,
          bukti_id,
          catatan,
          armada:armada_id (plat_nomor, jenis),
          pembuat:dibuat_oleh (nama_lengkap),
          bukti:bukti_id (sopir_id, foto_path)
        `)
        .gte('tanggal_operasional', startIso)
        .lte('tanggal_operasional', endIso)
        .order('tanggal_operasional', { ascending: false })
        .order('id');

      if (selectedSopir) {
        opsQuery = opsQuery.ilike('personil', selectedSopir.nama_lengkap.trim());
      }

      const { data: opsRows, error: opsErr } = await ambilBarisLaporan(opsQuery);

      if (opsErr) {
        console.error('Error fetching laporan_operasional for export:', opsErr);
        return NextResponse.json(
          { error: 'Gagal mengambil data laporan operasional dari database.' },
          { status: 500 }
        );
      }

      interface OpsExportRow {
        id: string;
        tanggal_operasional: string;
        personil: string;
        lokasi: string;
        biaya_bbm: number;
        foto_path: string | null;
        bukti_id: string | null;
        catatan: string | null;
        armada: { plat_nomor: string; jenis: string } | null;
        pembuat: { nama_lengkap: string } | null;
        bukti: BuktiOperasional | null;
      }

      const opsList = (opsRows || []) as unknown as OpsExportRow[];
      const rows = selectedSopir ? opsList.filter((o) => milikSopir(o, selectedSopir)) : opsList;
      totalRowsCount += rows.length;

      const wsOps = wb.addWorksheet('Operasional & BBM');
      wsOps.columns = [
        { header: 'No', key: 'no', width: 6 },
        { header: 'Nama Sopir dan Personel', key: 'personil', width: 32 },
        { header: 'Armada Pengangkut', key: 'armada', width: 26 },
        { header: 'Lokasi', key: 'lokasi', width: 42 },
        { header: 'Foto', key: 'foto', width: 24 },
        { header: 'Biaya BBM (Rp)', key: 'biaya_bbm', width: 18 },
        { header: 'Waktu Operasional (WIB)', key: 'tanggal_operasional', width: 26 },
        { header: 'Catatan', key: 'catatan', width: 32 },
        { header: 'Diinput Oleh', key: 'pembuat', width: 22 },
      ];

      let totalBbm = 0;
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        totalBbm += Number(r.biaya_bbm || 0);

        const foto: FotoRef | null = r.bukti?.foto_path
          ? { bucket: 'bukti-pengangkutan', path: r.bukti.foto_path }
          : r.foto_path
          ? { bucket: 'laporan-operasional', path: r.foto_path }
          : null;

        const added = wsOps.addRow({
          no: idx + 1,
          tanggal_operasional: formatWIB(r.tanggal_operasional),
          armada: r.armada ? `${r.armada.plat_nomor} (${r.armada.jenis})` : '-',
          personil: r.personil,
          lokasi: r.lokasi,
          biaya_bbm: Number(r.biaya_bbm || 0),
          foto: '',
          catatan: r.catatan || '-',
          pembuat: r.pembuat?.nama_lengkap || '-',
        });

        added.getCell('biaya_bbm').numFmt = '#,##0';
        fotos.push([added, 5, foto, 'Belum diverifikasi']);
      }

      if (rows.length > 0) {
        const totalRow = wsOps.addRow({
          no: '',
          tanggal_operasional: '',
          armada: '',
          personil: '',
          lokasi: 'TOTAL BIAYA BBM',
          biaya_bbm: totalBbm,
          foto: '',
          catatan: '',
          pembuat: '',
        });
        totalRow.font = { bold: true };
        totalRow.getCell('biaya_bbm').numFmt = '#,##0';
      }

      rapihkanWorksheet(wsOps, [1, 5]);
      if (rows.length > 0) {
        wsOps.lastRow!.font = { bold: true };
      }
    }

    // 4. Ambil data Aduan jika diminta
    if (jenis === 'aduan' || jenis === 'semua') {
      const { data: aduanRows, error: aduanErr } = await ambilBarisLaporan(supabase
        .from('aduan')
        .select(`
          kode_tiket,
          created_at,
          nama_pelapor,
          no_telepon,
          deskripsi_lokasi,
          status,
          ditangani_oleh,
          petugas:ditangani_oleh (nama_lengkap)
        `)
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: false })
        .order('id'));

      if (aduanErr) {
        console.error('Error fetching aduan for export:', aduanErr);
        return NextResponse.json(
          { error: 'Gagal mengambil data aduan dari database.' },
          { status: 500 }
        );
      }

      interface AduanExportRow {
        kode_tiket: string;
        created_at: string;
        nama_pelapor: string;
        no_telepon: string;
        deskripsi_lokasi: string;
        status: string;
        petugas: { nama_lengkap: string } | null;
      }

      const rows = (aduanRows || []) as unknown as AduanExportRow[];
      totalRowsCount += rows.length;

      const wsAduan = wb.addWorksheet('Aduan');
      wsAduan.columns = [
        { header: 'Nomor Aduan', key: 'kode_tiket', width: 22 },
        { header: 'Tanggal (WIB)', key: 'created_at', width: 26 },
        { header: 'Pelapor', key: 'nama_pelapor', width: 24 },
        { header: 'Telepon', key: 'no_telepon', width: 18 },
        { header: 'Lokasi Sampah', key: 'deskripsi_lokasi', width: 50 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Ditangani Oleh', key: 'petugas', width: 24 },
      ];

      rows.forEach((r) => {
        wsAduan.addRow({
          kode_tiket: r.kode_tiket,
          created_at: formatWIB(r.created_at),
          nama_pelapor: r.nama_pelapor,
          no_telepon: r.no_telepon,
          deskripsi_lokasi: r.deskripsi_lokasi,
          status: r.status.toUpperCase(),
          petugas: r.petugas?.nama_lengkap || '-',
        });
      });

      // Style header
      wsAduan.getRow(1).font = { bold: true };
      wsAduan.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE2E8F0' },
      };
    }

    // 4. Ambil data Perjalanan jika diminta
    if (jenis === 'perjalanan' || jenis === 'semua') {
      let perjalanQuery = supabase
        .from('perjalanan')
        .select(`
          id,
          mulai_at,
          selesai_at,
          status,
          ringkasan,
          armada:armada_id (plat_nomor, jenis),
          sopir:sopir_id (nama_lengkap),
          bukti_pengangkutan (id)
        `)
        .gte('mulai_at', startIso)
        .lte('mulai_at', endIso)
        .order('mulai_at', { ascending: false })
        .order('id');

      if (selectedSopir) {
        perjalanQuery = perjalanQuery.eq('sopir_id', selectedSopir.id);
      }

      const { data: perjalananRows, error: perjalanErr } = await ambilBarisLaporan(perjalanQuery);

      if (perjalanErr) {
        console.error('Error fetching perjalanan for export:', perjalanErr);
        return NextResponse.json(
          { error: 'Gagal mengambil data perjalanan dari database.' },
          { status: 500 }
        );
      }

      interface PerjalananExportRow {
        mulai_at: string;
        selesai_at: string | null;
        status: string;
        ringkasan: string | null;
        armada: { plat_nomor: string; jenis: string } | null;
        sopir: { nama_lengkap: string } | null;
        bukti_pengangkutan: { id: string }[] | null;
      }

      const rows = (perjalananRows || []) as unknown as PerjalananExportRow[];
      totalRowsCount += rows.length;

      const wsPerjalanan = wb.addWorksheet('Perjalanan & Bukti');
      wsPerjalanan.columns = [
        { header: 'Plat Nomor', key: 'plat_nomor', width: 18 },
        { header: 'Jenis Armada', key: 'jenis', width: 18 },
        { header: 'Sopir', key: 'sopir', width: 24 },
        { header: 'Waktu Mulai (WIB)', key: 'mulai_at', width: 26 },
        { header: 'Waktu Selesai (WIB)', key: 'selesai_at', width: 26 },
        { header: 'Status Perjalanan', key: 'status', width: 16 },
        { header: 'Jumlah Bukti Foto', key: 'jumlah_bukti', width: 18 },
        { header: 'Ringkasan / Catatan', key: 'ringkasan', width: 45 },
      ];

      rows.forEach((p) => {
        wsPerjalanan.addRow({
          plat_nomor: p.armada?.plat_nomor || '-',
          jenis: p.armada?.jenis || '-',
          sopir: p.sopir?.nama_lengkap || '-',
          mulai_at: formatWIB(p.mulai_at),
          selesai_at: p.selesai_at ? formatWIB(p.selesai_at) : 'Sedang Berjalan',
          status: p.status.toUpperCase(),
          jumlah_bukti: Array.isArray(p.bukti_pengangkutan) ? p.bukti_pengangkutan.length : 0,
          ringkasan: p.ringkasan || '-',
        });
      });

      rapihkanWorksheet(wsPerjalanan, [1, 6, 7]);
    }

    // 4b. Ambil data Jadwal Armada 2026 (Arm Roll 1-7 & Dump Truck 8-22)
    if ((jenis === 'jadwal' || jenis === 'semua') && from <= '2026-12-31' && to >= '2026-01-01') {
      const { data: jadwalRows, error: jadwalErr } = await ambilBarisLaporan(supabase
        .from('jadwal_pengangkutan')
        .select('*')
        .eq('tahun', 2026)
        .order('nomor_urut', { ascending: true })
        .order('lokasi', { ascending: true })
        .order('id'));

      if (jadwalErr) {
        return NextResponse.json(
          { error: `Gagal mengambil data jadwal pengangkutan: ${jadwalErr.message}` },
          { status: 500 }
        );
      }

      const jRows = jadwalRows || [];
      totalRowsCount += jRows.length;

      const wsJadwal = wb.addWorksheet('Jadwal Armada 2026');
      wsJadwal.columns = [
        { header: 'No', key: 'no', width: 6 },
        { header: 'Sopir', key: 'pengemudi', width: 22 },
        { header: 'Pengangkut / Kru', key: 'pengangkut', width: 34 },
        { header: 'Armada', key: 'plat_nomor', width: 14 },
        { header: 'Jenis Armada', key: 'jenis_armada', width: 14 },
        { header: 'Lokasi', key: 'lokasi', width: 46 },
        { header: 'Jml/Minggu', key: 'jml_per_minggu', width: 12 },
        { header: 'Senin', key: 'senin', width: 8 },
        { header: 'Selasa', key: 'selasa', width: 8 },
        { header: 'Rabu', key: 'rabu', width: 8 },
        { header: 'Kamis', key: 'kamis', width: 8 },
        { header: 'Jumat', key: 'jumat', width: 8 },
        { header: 'Sabtu', key: 'sabtu', width: 8 },
        { header: 'Minggu', key: 'minggu', width: 8 },
        { header: 'Keterangan', key: 'keterangan', width: 16 },
      ];

      jRows.forEach((j) => {
        wsJadwal.addRow({
          no: j.nomor_urut,
          pengemudi: j.pengemudi,
          pengangkut: j.pengangkut || '-',
          plat_nomor: j.plat_nomor,
          jenis_armada: j.jenis_armada,
          lokasi: j.lokasi,
          jml_per_minggu: hitungPengangkutanMingguan(j),
          senin: j.senin ? '✓' : '-',
          selasa: j.selasa ? '✓' : '-',
          rabu: j.rabu ? '✓' : '-',
          kamis: j.kamis ? '✓' : '-',
          jumat: j.jumat ? '✓' : '-',
          sabtu: j.sabtu ? '✓' : '-',
          minggu: j.minggu ? '✓' : '-',
          keterangan: j.keterangan || '-',
        });
      });

      rapihkanWorksheet(wsJadwal, [1, 7, 8, 9, 10, 11, 12, 13, 14]);
    }

    // 5. Validasi batas 10.000 baris (BUILD_GUIDE §6.9)
    if (totalRowsCount > MAX_REPORT_ROWS) throw new BatasBarisLaporanError(totalRowsCount);

    // 6. Validasi jika tidak ada data sama sekali (UAT 12)
    if (totalRowsCount === 0) {
      return NextResponse.json(
        {
          error: `Tidak ada data ${
            jenis === 'aduan'
              ? 'aduan'
              : jenis === 'perjalanan'
              ? 'perjalanan'
              : 'operasional'
          } yang ditemukan pada rentang tanggal ${from} sampai ${to}.`,
        },
        { status: 404 }
      );
    }

    // Foto dibaca setelah seluruh sumber lolos batas baris gabungan.
    for (const foto of fotos) await tulisFoto(...foto);

    // 7. Tulis buffer dan kirim response file Excel
    const buffer = await wb.xlsx.writeBuffer();
    const tglFile = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
      .format(new Date())
      .replace(/\s+/g, '-');
    const namaFile = `laporan-operasional-${tglFile}.xlsx`;

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${namaFile}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error: unknown) {
    if (error instanceof BatasBarisLaporanError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Unhandled error in /api/laporan:', error);
    const errorMsg =
      error instanceof Error
        ? error.message
        : 'Terjadi kesalahan sistem saat mengekspor laporan.';
    return NextResponse.json(
      { error: errorMsg },
      { status: 500 }
    );
  }
}
