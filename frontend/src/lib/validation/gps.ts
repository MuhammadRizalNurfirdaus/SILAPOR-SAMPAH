import { z } from 'zod';

const MAX_SPEED_MPS = 130 / 3.6;

export const gpsLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().min(0).max(35),
  speedMps: z.number().min(0).max(MAX_SPEED_MPS).nullable(),
  altitudeM: z.number().nullable(),
  timestampMs: z.number().int().min(0),
});
