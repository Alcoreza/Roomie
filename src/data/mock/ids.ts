import * as Crypto from 'expo-crypto';

import { JOIN_CODE_ALPHABET, LIMITS } from '@/domain/schemas';

/** Non-sequential IDs, as the real backend will use UUIDs. */
export function newId(): string {
  return Crypto.randomUUID();
}

/** Random join code from the unambiguous alphabet. */
export function newJoinCode(): string {
  const bytes = Crypto.getRandomBytes(LIMITS.joinCodeLength);
  let code = '';
  for (const byte of bytes) {
    code += JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length];
  }
  return code;
}
