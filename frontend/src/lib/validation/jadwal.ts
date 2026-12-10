import { z } from 'zod';

const jadwalFields = z.object({
  sopir_id: z.string().uuid('Pilih sopir yang menerima jadwal.'),
  armada_id: z.string().uuid('Armada tidak valid'),
  pengemudi: z.string().trim().min(2, 'Nama pengemudi minimal 2 karakter').max(100),
  pengangkut: z.string().trim().max(300).optional().nullable(),
  lokasi: z.string().trim().min(2, 'Lokasi / TPS wajib diisi').max(500),
  senin: z.boolean().default(false),
  selasa: z.boolean().default(false),
  rabu: z.boolean().default(false),
  kamis: z.boolean().default(false),
  jumat: z.boolean().default(false),
  sabtu: z.boolean().default(false),
  minggu: z.boolean().default(false),
  keterangan: z.enum(['Pagi', 'Siang'], { message: 'Pilih Sesi 1: Pagi atau Siang.' }),
  sesi_2: z.enum(['Pagi', 'Siang'], { message: 'Sesi 2 harus Pagi atau Siang.' })
    .nullable().optional(),
});

function sesiBerbeda(jadwal: { keterangan: string; sesi_2?: string | null }) {
  return !jadwal.sesi_2 || jadwal.sesi_2 !== jadwal.keterangan;
}

const sesiError = { message: 'Sesi 2 harus berbeda dari Sesi 1.', path: ['sesi_2'] };

export const jadwalSchema = jadwalFields.refine(sesiBerbeda, sesiError);

const jadwalPerTpsSchema = z
  .object({
    lokasi: jadwalFields.shape.lokasi,
    senin: z.boolean().default(false),
    selasa: z.boolean().default(false),
    rabu: z.boolean().default(false),
    kamis: z.boolean().default(false),
    jumat: z.boolean().default(false),
    sabtu: z.boolean().default(false),
    minggu: z.boolean().default(false),
    keterangan: jadwalFields.shape.keterangan,
    sesi_2: jadwalFields.shape.sesi_2,
  })
  .refine(sesiBerbeda, sesiError);

export const tambahJadwalBatchSchema = z.object({
  sopir_id: jadwalFields.shape.sopir_id,
  armada_id: jadwalFields.shape.armada_id,
  pengemudi: jadwalFields.shape.pengemudi,
  pengangkut: jadwalFields.shape.pengangkut,
  items: z
    .array(jadwalPerTpsSchema)
    .min(1, 'Pilih minimal 1 TPS / lokasi.')
    .refine(
      (items) => new Set(items.map((item) => item.lokasi.toLowerCase())).size === items.length,
      { message: 'TPS / lokasi tidak boleh dipilih lebih dari sekali.' }
    ),
});

export const tambahJadwalSchema = jadwalFields.extend({
  lokasi: z.array(jadwalFields.shape.lokasi)
    .min(1, 'Pilih minimal 1 TPS / lokasi.')
    .refine(
      (lokasi) => new Set(lokasi.map((nama) => nama.toLowerCase())).size === lokasi.length,
      { message: 'TPS / lokasi tidak boleh dipilih lebih dari sekali.' }
    ),
}).refine(sesiBerbeda, sesiError);
