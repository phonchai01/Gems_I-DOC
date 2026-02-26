// src/utils/storage.ts

export type StoredUserData = {
  token?: string;
  expire?: string | null;
  username?: string;
};

const KEYS = {
  token: "token",
  expire: "token_expire",
  userData: "user_data",
};

function isBrowser() {
  return typeof window !== "undefined";
}

function readJSON<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getFromStorage(key: string): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(key);
}

function setToStorage(key: string, value: string | null) {
  if (!isBrowser()) return;
  if (value === null) window.localStorage.removeItem(key);
  else window.localStorage.setItem(key, value);
}

export const storage = {
  getToken(): string | null {
    const direct = getFromStorage(KEYS.token);
    if (direct) return direct;

    const userData = readJSON<StoredUserData>(getFromStorage(KEYS.userData));
    return userData?.token || null;
  },

  getTokenExpire(): string | null {
    return getFromStorage(KEYS.expire);
  },

  setUserData(data: StoredUserData) {
    if (!isBrowser()) return;

    if (data.token) setToStorage(KEYS.token, data.token);
    if (data.expire !== undefined) setToStorage(KEYS.expire, data.expire ?? "");

    setToStorage(KEYS.userData, JSON.stringify(data));
  },

  getUserData(): StoredUserData | null {
    return readJSON(getFromStorage(KEYS.userData));
  },

  clear() {
    if (!isBrowser()) return;
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
  },
};
