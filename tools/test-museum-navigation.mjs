import test from "node:test";
import assert from "node:assert/strict";
import { besideVisitor,stepGalleryMovement, GALLERY_SPEED, GALLERY_BENCHES, GALLERY_BOUNDS } from "../src/pages/museum-navigation.mjs";
function walk(intent, { x = 3, z = 2, yaw = 0, seconds = 2, fps = 60 } = {}) {
  const position = { x, z }, velocity = { x: 0, y: 0 };
  for (let i = 0; i < seconds * fps; i++) stepGalleryMovement(position, velocity, intent, yaw, 1 / fps);
  return position;
}
test("slow gallery pace is independent of frame rate", () => {
  const a = walk({ x: 0, y: 1 }), b = walk({ x: 0, y: 1 }, { fps: 30 });
  assert.ok(a.z < 0 && a.z > 2 - GALLERY_SPEED * 2);
  assert.ok(Math.abs(a.z - b.z) < 0.02);
});
test("diagonal walking has the same speed as straight walking", () => {
  const straight = walk({ x: 0, y: 1 }, { x: 0 });
  const diagonal = walk({ x: 1, y: 1 }, { x: 0 });
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z - 2) - Math.abs(straight.z - 2)) < 1e-8);
});
test("forward follows the camera heading", () => {
  const position = walk({ x: 0, y: 1 }, { x: 0, yaw: Math.PI / 2 });
  assert.ok(position.x < -2);
  assert.ok(Math.abs(position.z - 2) < 1e-8);
});
test("walls and benches block visitors while allowing sideways movement", () => {
  assert.equal(walk({ x: 1, y: 0 }, { seconds: 10 }).x, 4.85);
  assert.equal(walk({ x: 0, y: 1 }, { x: 0, z: -52, seconds: 60 }).z, GALLERY_BOUNDS.minZ);
  for (const z of GALLERY_BENCHES) {
    const stopped = walk({ x: 0, y: 1 }, { x: 0, z: z + 2, seconds: 5 });
    assert.ok(stopped.z >= z + 0.78);
    const passed = walk({ x: 0, y: 1 }, { x: 3, z: z + 2, seconds: 5 });
    assert.ok(passed.z < z - 0.78);
  }
});
test("stalled frames cannot jump through furniture", () => {
  const position = { x: 0, z: -13.1 }, velocity = { x: 0, y: GALLERY_SPEED };
  stepGalleryMovement(position, velocity, { x: 0, y: 1 }, 0, 5);
  assert.ok(position.z >= -13.22);
});

test("running covers more ground with the same diagonal speed limit and bench collisions",()=>{
  const run=walk({x:0,y:1,run:true},{x:0,z:2,seconds:1});
  const normal=walk({x:0,y:1},{x:0,z:2,seconds:1});
  const diagonal=walk({x:1,y:1,run:true},{x:0,z:2,seconds:1});
  assert.ok(2-run.z>(2-normal.z)*2);
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z-2)-(2-run.z))<1e-6);
  assert.ok(walk({x:0,y:1,run:true},{x:0,z:-10,seconds:5}).z>-14);
});

test("accepting a meeting keeps the path and benches clear and faces the caller",()=>{
  for(const [x,z] of [[0,-51],[-1.5,-72.5],[1.52,-60],[1.8,-14],[0,-31],[4.7,4.3],[-4.8,-49.5]]){
    const next=besideVisitor([0,x,z,0]);
    const distance=Math.hypot(next.x-x,next.z-z);
    assert.ok(distance>=1&&distance<2.3);
    assert.ok(next.z>=GALLERY_BOUNDS.minZ&&next.z<=GALLERY_BOUNDS.maxZ);
    if(next.z<-49.8)assert.ok(Math.abs(next.x)<=1.6);
    assert.ok(!GALLERY_BENCHES.some(b=>Math.abs(next.z-b)<.78&&Math.abs(next.x)<1.72));
    assert.ok(Math.abs(next.x-x-distance*Math.sin(next.yaw))<1e-5);
    assert.ok(Math.abs(next.z-z-distance*Math.cos(next.yaw))<1e-5);
  }
});
