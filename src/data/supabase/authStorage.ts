// Web: the browser's own localStorage. Android/iOS use authStorage.native.ts.
// During static rendering there is no window, so sessions are kept in memory only.
const memory = new Map<string, string>();

const memoryStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key),
};

export const authStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> =
  typeof window !== 'undefined' && window.localStorage ? window.localStorage : memoryStorage;
