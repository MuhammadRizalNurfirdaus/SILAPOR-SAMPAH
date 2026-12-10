import { z } from 'zod';

export const sopirSchema = z.object({
  profile_id: z.string().uuid('Akun login sopir wajib dipilih.'),
  nama: z.string().trim().min(2, 'Nama sopir minimal 2 karakter').max(100, 'Nama sopir maksimal 100 karakter'),
  armada_id: z.string().uuid('Armada yang dipakai wajib dipilih.'),
  no_hp: z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    },
    z.string()
      .regex(/^08[1-9][0-9]{7,10}$/, 'Nomor HP harus nomor Indonesia yang diawali 08.')
      .nullable()
  ),
  personil: z.array(z.string().trim().min(1).max(100)).default([]),
  is_active: z.boolean().default(true),
});
