import { z } from 'zod';

export const vehicleTypeSchema = z.enum([
  'BICYCLE',
  'MOTORCYCLE',
  'THREE_WHEELER',
  'VAN',
  'TRUCK',
]);

export const operatingDaySchema = z.enum([
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
  'SUN',
]);

export const updateCollectorProfileSchema = z.object({
  body: z.object({
    vehicleType: vehicleTypeSchema.optional(),
    vehicleCapacity: z.number().positive('Vehicle capacity must be positive').optional(),
    licensePlate: z.string().min(2).max(20).optional(),
    serviceAreaRadiusKm: z.number().positive().max(100).optional(),
    primaryZone: z.string().min(2).max(120).optional(),
    subZones: z.array(z.string().min(1).max(80)).max(20).optional(),
    acceptedWasteStreams: z.array(z.string().min(1).max(50)).max(15).optional(),
    operatingDays: z.array(operatingDaySchema).max(7).optional(),
    shiftStart: z.string().min(3).max(16).optional(),
    shiftEnd: z.string().min(3).max(16).optional(),
    isAvailable: z.boolean().optional(),
  }),
});

export const updateCollectorLocationSchema = z.object({
  body: z.object({
    latitude: z
      .number()
      .min(-90, 'Latitude must be between -90 and 90')
      .max(90, 'Latitude must be between -90 and 90'),
    longitude: z
      .number()
      .min(-180, 'Longitude must be between -180 and 180')
      .max(180, 'Longitude must be between -180 and 180'),
  }),
});

export const acceptPickupRequestSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid pickup ID format'),
  }),
});

export const optimizedRouteQuerySchema = z.object({
  query: z.object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  }),
});

export type UpdateCollectorProfileInput = z.infer<typeof updateCollectorProfileSchema>['body'];
export type UpdateCollectorLocationInput = z.infer<typeof updateCollectorLocationSchema>['body'];
