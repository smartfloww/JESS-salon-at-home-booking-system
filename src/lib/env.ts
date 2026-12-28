/**
 * Centralized environment-variable access.
 *
 * Public variables (NEXT_PUBLIC_*) are safe to expose to the browser.
 * Secret variables are server-only and must NEVER be referenced from a
 * client component.
 *
 * Every accessor returns a clear configuration error when the variable
 * is missing, so the app fails loudly instead of pretending to work.
 */

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function getEnv(name: string): string | undefined {
  // process.env is available on both server and client (for NEXT_PUBLIC_ vars).
  const v = process.env[name];
  return v && v.trim().length > 0 ? v.trim() : undefined;
}

/** Whether Supabase is configured (without throwing). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    getEnv('NEXT_PUBLIC_SUPABASE_URL') &&
      getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') &&
      getEnv('SUPABASE_SERVICE_ROLE_KEY'),
  );
}
