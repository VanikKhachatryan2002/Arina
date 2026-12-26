import test from "node:test";
import assert from "node:assert/strict";
import {Vector3,PerspectiveCamera,MeshBasicMaterial} from "three";
import {District} from "../src/pages/yerevan/district.mjs";
import {roadProfile,streets} from "../src/pages/yerevan/streets.mjs";
import {roads,destination,nearest} from "../src/pages/yerevan-road.mjs";
import data from "../src/pages/yerevan-center.json" with {type:"json"};

test("the local square extract has closed footprints, fountains and fixtures",()=>{
  const ids=new Set(data.buildings.map(b=>b.id));
  assert.equal(ids.size,data.buildings.length);
  for(const id of [31664493,31623413,31854855,31624091])assert.ok(ids.has(id));
  for(const {points} of [...data.buildings,...data.water]){
    assert.deepEqual(points[0],points.at(-1));
    assert.ok(points.flat().every(Number.isFinite));
  }
  assert.ok(data.fixtures.some(o=>o.kind==="crossing"&&nearest(...o.p,true).dist<1));
  assert.ok(data.water[0].points.some(([x,z])=>x< -100&&z>45));
});

test("central profiles follow lane tags, using square clearance through the loop",()=>{
  const approach=roads.filter(s=>s.main&&s.at<destination);
  assert.ok(approach.some(s=>roadProfile(s).lanes===2));
  assert.ok(approach.some(s=>roadProfile(s).lanes===3));
  for(const s of roads){
    const profile=roadProfile(s);
    assert.ok(profile.lanes>=1&&profile.half<=s.width&&profile.half>0);
    if(s.main&&s.at>=destination)assert.equal(profile.half,s.width);
  }
});

test("road cells have finite geometry and can leave and reenter the scene",()=>{
  const city=new District();
  city.stone=city.own(new MeshBasicMaterial());
  city.paving=city.own(new MeshBasicMaterial());
  city.road=city.own(new MeshBasicMaterial());
  streets(city,new Map(roads.map(s=>[s,roadProfile(s)])));
  city.finish();
  const camera=new PerspectiveCamera();
  camera.position.set(3,2,1);
  city.update(camera,210);
  const initial=city.root.children.length;
  assert.ok(initial>0&&initial<city.cells.size);
  for(const cell of city.cells.values()){
    for(const mesh of cell.group.children){
      mesh.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(mesh.geometry.boundingSphere.radius));
      if(mesh.isInstancedMesh)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    }
  }
  camera.position.copy(new Vector3(1400,2,1200));
  city.update(camera,210);
  assert.equal(city.root.children.length,0);
  camera.position.set(3,2,1);
  city.update(camera,210);
  assert.equal(city.root.children.length,initial);
  city.dispose();
});
