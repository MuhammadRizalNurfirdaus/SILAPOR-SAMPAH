import { z } from 'zod';

export const tpsSchema = z.object({
  nama: z.string().trim().min(2, 'Nama TPS minimal 2 karakter').max(100),
  alamat: z.string().trim().max(300).optional().nullable(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  is_active: z.boolean().default(true),
  is_container: z.boolean().default(false),
});
