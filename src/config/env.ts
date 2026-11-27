import { z } from 'zod';

/**
 * Public configuration. Every EXPO_PUBLIC_* value is bundled into the app and readable by
 * anyone, so this schema only allows non-secret settings.
 */
const envSchema = z
  .object({
    EXPO_PUBLIC_DATA_MODE: z.enum(['mock', 'api']).default('mock'),
    EXPO_PUBLIC_API_URL: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(
        z.url({ protocol: /^https$/, message: 'EXPO_PUBLIC_API_URL must use https.' }).optional(),
      ),
  })
  .superRefine((env, ctx) => {
    if (env.EXPO_PUBLIC_DATA_MODE === 'api' && !env.EXPO_PUBLIC_API_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['EXPO_PUBLIC_API_URL'],
        message: 'EXPO_PUBLIC_API_URL is required when EXPO_PUBLIC_DATA_MODE=api.',
      });
    }
  });

// Expo inlines EXPO_PUBLIC_* only when accessed as process.env.NAME, so list them explicitly.
const parsed = envSchema.safeParse({
  EXPO_PUBLIC_DATA_MODE: process.env.EXPO_PUBLIC_DATA_MODE || undefined,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

if (!parsed.success) {
  throw new Error(
    `Invalid app configuration:\n${parsed.error.issues.map((i) => `- ${i.message}`).join('\n')}`,
  );
}

export const env = {
  dataMode: parsed.data.EXPO_PUBLIC_DATA_MODE,
  apiUrl: parsed.data.EXPO_PUBLIC_API_URL,
} as const;
