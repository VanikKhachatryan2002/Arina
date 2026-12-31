import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {enhanceVehicleMaterials} from "../src/pages/automotive-materials.mjs";

test("GLTF names, material arrays and shared source materials survive showroom cleanup",()=>{
  const scene=new T.Group(),source=new T.MeshStandardMaterial({map:new T.Texture()});
  const parts=["Body_Paint","Window","Tire_FL","Chrome","Rim","Wheel_Accent","DRL"].map(name=>{
    const mesh=new T.Mesh(undefined,source);
    mesh.name=name;
    scene.add(mesh);
    return mesh;
  });
  const led=new T.MeshBasicMaterial({name:"LED",color:"#ff711e"});
  const originals=[led,source],multi=new T.Mesh(undefined,originals);
  scene.add(multi);
  const cleanup=enhanceVehicleMaterials({scene});
  const [paint,glass,tire,chrome,rim,accent,drl]=parts.map(m=>m.material);
  assert.ok(paint.isMeshPhysicalMaterial && "PHYSICAL" in paint.defines);
  assert.equal(paint.map,source.map);
  assert.deepEqual([paint.clearcoat,paint.clearcoatRoughness,paint.envMapIntensity],[1,.05,1.4]);
  assert.ok(glass.transmission>0 && glass.ior===1.5);
  assert.equal(tire.color.getHex(),0x1b1b1b);
  assert.equal(tire.roughness,.78);
  assert.deepEqual([chrome.metalness,chrome.roughness],[.95,.15]);
  assert.equal(chrome,rim);
  for(const light of [accent,drl,multi.material[0]])assert.ok(!light.toneMapped && light.emissiveIntensity>2);
  assert.equal(multi.material[1],source);
  let disposed=0;
  chrome.addEventListener("dispose",()=>disposed++);
  cleanup();
  assert.equal(disposed,1);
  assert.equal(multi.material,originals);
  assert.ok(parts.every(mesh=>mesh.material===source));
});

test("carbon retains its custom weave and muted clearcoat",()=>{
  const paint=new T.MeshPhysicalMaterial({name:"paint"});
  paint.onBeforeCompile=()=>{};
  const mesh=new T.Mesh(undefined,paint);
  const cleanup=enhanceVehicleMaterials(mesh,{matteCarbon:true});
  assert.equal(mesh.material.onBeforeCompile,paint.onBeforeCompile);
  assert.ok(mesh.material.clearcoat<.2 && mesh.material.roughness>.4);
  cleanup();
});
