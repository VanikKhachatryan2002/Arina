export const GALLERY_BENCHES = [-14, -30];
export const GALLERY_SPEED = 1.45;
export const GALLERY_BOUNDS = { minX: -4.85, maxX: 4.85, minZ: -72.5, maxZ: 4.8 };
export function stepGalleryMovement(position, velocity, intent, yaw, delta) {
  const dt = Math.max(0, Math.min(delta, 0.05));
  const length = Math.max(1, Math.hypot(intent.x, intent.y));
  const blend = 1 - Math.exp(-9 * dt);
  velocity.x += (intent.x / length * GALLERY_SPEED - velocity.x) * blend;
  velocity.y += (intent.y / length * GALLERY_SPEED - velocity.y) * blend;
  const dx = (velocity.x * Math.cos(yaw) - velocity.y * Math.sin(yaw)) * dt;
  const dz = (-velocity.x * Math.sin(yaw) - velocity.y * Math.cos(yaw)) * dt;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const blocked = (x, z) => (z < -49.8 && Math.abs(x) > 1.6) || GALLERY_BENCHES.some(bz => Math.abs(x) < 1.72 && Math.abs(z - bz) < 0.78);
  const nx = clamp(position.x + dx, GALLERY_BOUNDS.minX, GALLERY_BOUNDS.maxX);
  const nz = clamp(position.z + dz, GALLERY_BOUNDS.minZ, GALLERY_BOUNDS.maxZ);
  if (!blocked(nx, position.z)) position.x = nx;
  if (!blocked(position.x, nz)) position.z = nz;
}
