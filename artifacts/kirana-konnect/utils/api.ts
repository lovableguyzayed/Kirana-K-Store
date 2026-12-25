/**
 * The backend. EXPO_PUBLIC_API_URL is baked into the bundle at build time; the
 * production Render URL is the default, so every build talks to the live one.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://kirana-k-store.onrender.com";

export const PRIVACY_URL = `${API_URL.replace(/\/+$/, "")}/privacy`;
