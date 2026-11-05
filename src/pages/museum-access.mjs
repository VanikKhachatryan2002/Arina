export const MUSEUM_ACCESS_KEY = "museum_ok_v1";
const MUSEUM_ACCESS_HASH = "6cb73bde3b2d5a998119c5dce23c30de47e2fd2e4dcd2c93930440ca854b6b7e";

export async function verifyMuseumPassword(value) {
  const bytes = new TextEncoder().encode(value.trim());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return hash === MUSEUM_ACCESS_HASH;
}
