import * as Crypto from 'expo-crypto';

/** A random key sent with each create request so retries and double taps are de-duplicated. */
export function newIdempotencyKey(): string {
  return Crypto.randomUUID();
}
