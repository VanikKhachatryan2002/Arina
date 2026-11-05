export function joystickVector(clientX, clientY, rect) {
  const dx = clientX - rect.left - rect.width / 2;
  const dy = clientY - rect.top - rect.height / 2;
  const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.32);
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return { x: 0, y: 0 };
  const divisor = Math.max(radius, distance);
  return { x: dx / divisor, y: -dy / divisor };
}
