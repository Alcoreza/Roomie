import { z } from 'zod';

/**
 * Public configuration. Every EXPO_PUBLIC_* value is bundled into the app and readable by
 * anyone, so this schema only allows non-secret settings.
 */

/** Rejects Supabase keys that bypass row-level security. They must never ship in the app. */
function isPrivilegedSupabaseKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  // Legacy JWT keys: the service_role key carries role "service_role" in its payload.
  const parts = key.split('.');
  const body = parts[1];
  if (parts.length !== 3 || !body) return false;
  try {
    const payload = JSON.parse(globalThis.atob(body.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: unknown;
    };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

const optionalTrimmed = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const envSchema = z
  .object({
    // "mock": in-memory demo data. "supabase": the real backend.
    EXPO_PUBLIC_DATA_MODE: z.enum(['mock', 'supabase']).default('mock'),
    EXPO_PUBLIC_SUPABASE_URL: optionalTrimmed.pipe(
      z
        .url({ protocol: /^https$/, message: 'EXPO_PUBLIC_SUPABASE_URL must use https.' })
        .optional(),
    ),
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalTrimmed,
  })
  .superRefine((env, ctx) => {
    if (env.EXPO_PUBLIC_DATA_MODE !== 'supabase') return;
    if (!env.EXPO_PUBLIC_SUPABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['EXPO_PUBLIC_SUPABASE_URL'],
        message: 'EXPO_PUBLIC_SUPABASE_URL is required when EXPO_PUBLIC_DATA_MODE=supabase.',
      });
    }
    const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!key) {
      ctx.addIssue({
        code: 'custom',
        path: ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'],
        message:
          'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required when EXPO_PUBLIC_DATA_MODE=supabase.',
      });
    } else if (isPrivilegedSupabaseKey(key)) {
      ctx.addIssue({
        code: 'custom',
        path: ['EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'],
        message:
          'That is a secret (service role) key. Use the publishable key: secret keys bypass row-level security and must never ship in the app.',
      });
    }
  });

// A release build must say which backend it uses. Without this, a production build whose EAS
// environment is missing EXPO_PUBLIC_DATA_MODE would quietly ship the in-memory demo.
if (!__DEV__ && process.env.NODE_ENV !== 'test' && !process.env.EXPO_PUBLIC_DATA_MODE) {
  throw new Error(
    'Invalid app configuration:\n- EXPO_PUBLIC_DATA_MODE must be set for release builds.',
  );
}

// Expo inlines EXPO_PUBLIC_* only when accessed as process.env.NAME, so list them explicitly.
const parsed = envSchema.safeParse({
  EXPO_PUBLIC_DATA_MODE: process.env.EXPO_PUBLIC_DATA_MODE || undefined,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

if (!parsed.success) {
  throw new Error(
    `Invalid app configuration:\n${parsed.error.issues.map((i) => `- ${i.message}`).join('\n')}`,
  );
}

export const env = {
  dataMode: parsed.data.EXPO_PUBLIC_DATA_MODE,
  supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
} as const;

export { isPrivilegedSupabaseKey };
