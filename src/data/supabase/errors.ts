import { RepositoryError, type RepositoryErrorCode } from '../contracts';

const KNOWN_CODES: readonly RepositoryErrorCode[] = [
  'network',
  'not_found',
  'forbidden',
  'invalid_credentials',
  'already_exists',
  'invalid_code',
  'expired_code',
  'email_not_confirmed',
  'rate_limited',
  'validation',
];

interface SupabaseLikeError {
  message?: string;
  code?: string;
  hint?: string | null;
  status?: number;
  name?: string;
}

const GENERIC = 'Something went wrong. Please try again.';

/**
 * Turns a Supabase (PostgREST, Auth or fetch) error into a RepositoryError. Messages from the
 * database's own RPC checks are written for people and are passed through; anything else gets
 * a generic message so internal details never reach the screen.
 */
export function toRepositoryError(error: unknown): RepositoryError {
  if (error instanceof RepositoryError) return error;
  const e = (error ?? {}) as SupabaseLikeError;
  const message = typeof e.message === 'string' ? e.message : '';

  // Our RPC functions raise SQLSTATE P0001 with the app's error code in `hint`.
  if (e.code === 'P0001' && e.hint && (KNOWN_CODES as readonly string[]).includes(e.hint)) {
    return new RepositoryError(e.hint as RepositoryErrorCode, message || GENERIC);
  }

  if (
    e.name === 'AuthRetryableFetchError' ||
    /network request failed|failed to fetch|load failed|networkerror/i.test(message)
  ) {
    return new RepositoryError('network', "We couldn't reach the server. Check your connection.");
  }

  // Auth errors.
  if (e.code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return new RepositoryError('invalid_credentials', 'Email or password is incorrect.');
  }
  if (e.code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return new RepositoryError(
      'email_not_confirmed',
      'Confirm your email first. Open the link we sent you, then sign in.',
    );
  }
  if (e.code === 'weak_password') {
    return new RepositoryError(
      'validation',
      'Choose a stronger password: at least 8 characters with letters and numbers.',
    );
  }
  if (e.code === 'email_address_invalid') {
    return new RepositoryError('validation', 'Use a real email address that can receive mail.');
  }
  if (e.code === 'email_address_not_authorized') {
    return new RepositoryError(
      'validation',
      'This project cannot send confirmation mail to that address yet. Ask the app owner to configure email delivery.',
    );
  }
  if (e.code === 'signup_disabled' || e.code === 'email_provider_disabled') {
    return new RepositoryError(
      'forbidden',
      'Email registration is temporarily unavailable. Ask the app owner to enable it.',
    );
  }
  if (
    e.code === 'over_request_rate_limit' ||
    e.code === 'over_email_send_rate_limit' ||
    e.status === 429
  ) {
    return new RepositoryError(
      'rate_limited',
      'Too many tries. Wait a few minutes, then try again.',
    );
  }
  if (e.code === 'session_not_found' || e.code === 'refresh_token_not_found' || e.status === 401) {
    return new RepositoryError('forbidden', 'Please sign in again.');
  }

  // PostgREST / Postgres.
  if (e.code === '42501') return new RepositoryError('forbidden', "You can't do that.");
  if (e.code === 'PGRST116') return new RepositoryError('not_found', "We couldn't find that.");
  if (e.code === '23505') return new RepositoryError('already_exists', 'That already exists.');
  if (e.code?.startsWith('22') || e.code?.startsWith('23')) {
    return new RepositoryError(
      'validation',
      'Some details were not accepted. Check them and try again.',
    );
  }

  return new RepositoryError('validation', GENERIC);
}

/** Unwraps a `{ data, error }` result, throwing a RepositoryError on failure. */
export function unwrap<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw toRepositoryError(result.error);
  return result.data;
}
