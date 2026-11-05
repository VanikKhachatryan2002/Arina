import test from "node:test";
import assert from "node:assert/strict";
import { joystickVector } from "../src/pages/museum-input.mjs";
import { stepGalleryMovement, GALLERY_BOUNDS } from "../src/pages/museum-navigation.mjs";
const rect = { left: 20, top: 40, width: 124, height: 124 };
test("joystick stays still at rest and follows the finger in every direction", () => {
  assert.deepEqual(joystickVector(82, 102, rect), { x: 0, y: 0 });
  assert.deepEqual(joystickVector(84, 103, rect), { x: 0, y: 0 });
  assert.ok(joystickVector(110, 102, rect).x > 0);
  assert.ok(joystickVector(82, 75, rect).y > 0);
  assert.ok(joystickVector(45, 130, rect).x < 0);
  assert.ok(joystickVector(45, 130, rect).y < 0);
});
test("dragging beyond the joystick never exceeds normal walking speed", () => {
  for (let i = 0; i < 360; i++) {
    const angle = i * Math.PI / 180;
    const v = joystickVector(82 + Math.cos(angle) * 300, 102 + Math.sin(angle) * 300, rect);
    assert.ok(Math.hypot(v.x, v.y) <= 1.000000001);
  }
});
test("the garden path is walkable and flower beds remain protected", () => {
  const center = { x: 0, z: -51 }, velocity = { x: 0, y: 0 };
  for (let i = 0; i < 1800; i++) stepGalleryMovement(center, velocity, { x: 0, y: 1 }, 0, 1 / 60);
  assert.equal(center.z, GALLERY_BOUNDS.minZ);
  for (let i = 0; i < 600; i++) stepGalleryMovement(center, velocity, { x: 1, y: 0 }, 0, 1 / 60);
  assert.ok(center.x <= 1.6);
  assert.ok(center.x > 1.5);
});
test("visitors can return from the garden to the palace", () => {
  const p = { x: 0, z: -53 }, v = { x: 0, y: 0 };
  for (let i = 0; i < 240; i++) stepGalleryMovement(p, v, { x: 0, y: -1 }, 0, 1 / 60);
  assert.ok(p.z > -49.5);
});
test("visitors cannot walk through the side of the garden entrance", () => {
  const p = { x: 3, z: -48 }, v = { x: 0, y: 0 };
  for (let i = 0; i < 360; i++) stepGalleryMovement(p, v, { x: 0, y: 1 }, 0, 1 / 60);
  assert.ok(p.z >= -49.8);
});
