import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {vanikBody} from "../src/pages/VanikBody.mjs";

// Test the actual shipped geometry without a browser image decoder.
const file=readFileSync(new URL("../assets/garden/vanik.glb",import.meta.url));
const gltf=JSON.parse(file.toString("utf8",20,20+file.readUInt32LE(12)));
const bin=20+file.readUInt32LE(12);
delete gltf.materials;
delete gltf.images;
delete gltf.textures;
delete gltf.meshes[0].primitives[0].material;
file.fill(32,20,bin);
file.write(JSON.stringify(gltf),20,bin-20,"utf8");
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),"");

const headData=readFileSync(new URL("../assets/garden/vanik-head.glb",import.meta.url));
const {scene:head}=await new GLTFLoader().parseAsync(
  headData.buffer.slice(headData.byteOffset,headData.byteOffset+headData.length),"");

test("Vanik's head has two working eyelids and separate hair",()=>{
  for(const name of ["Head","LeftEye","RightEye","Smile","Hair"]){
    const part=head.getObjectByName(name);
    assert.ok(part?.isMesh,name);
    for(const attribute of Object.values(part.geometry.attributes)){
      assert.ok(attribute.array.every(Number.isFinite),name);
    }
    if(name==="Hair"||name==="Smile")continue;
    assert.equal(part.morphTargetDictionary.Blink,0);
    const delta=part.geometry.morphAttributes.position[0];
    assert.ok(delta.array.every(Number.isFinite));
    assert.ok(delta.array.some(n=>Math.abs(n)>.004));
    if(name==="Head")continue;
    const {position,uv}=part.geometry.attributes;
    assert.ok(uv.array.some(n=>n<.5)&&uv.array.some(n=>n>.5));
    const closed=i=>new THREE.Vector3().fromBufferAttribute(position,i)
      .add(new THREE.Vector3().fromBufferAttribute(delta,i));
    // Each column has seven samples, from upper to lower eyelid.
    assert.ok(position.getY(28)-position.getY(34)>.006);
    for(let i=0;i<position.count;i+=7){
      assert.ok(closed(i).distanceTo(closed(i+6))<1e-6);
    }
  }
});

test("Vanik's profile fits the neck without remnants of the stock chin",()=>{
  const face=new THREE.Box3().setFromObject(head.getObjectByName("Head"));
  const depth=face.max.z-face.min.z;
  assert.ok(depth>.195&&depth<.222);
  const rig=vanikBody(scene.children[0],true);
  try{
    const {position}=rig.mesh.children[1].geometry.attributes;
    let throatVertices=0;
    for(let i=0;i<position.count;i++){
      const y=position.getY(i);
      if(y<.69||y>face.min.y)continue;
      assert.ok(position.getZ(i)<.035,"old chin protrudes below the jaw");
      throatVertices++;
    }
    assert.ok(throatVertices>0);
  }finally{rig.dispose()}
});

for(const home of [true,false]){
  test("Vanik "+(home?"shirt":"coat")+" matches skeleton at rest",()=>{
    const base=scene.children[0];
    const rig=vanikBody(base,home);
    try{
      const skins=rig.mesh.children.filter(child=>child.isSkinnedMesh);
      assert.equal(skins.length,2);
      assert.equal(skins[0].skeleton,skins[1].skeleton);
      const original=base.geometry.index.array;
      const source=base.geometry.attributes.position;
      const retained=[];
      for(let i=0;i<original.length;i+=3){
        const a=original[i],b=original[i+1],c=original[i+2];
        if(Math.min(source.getY(a),source.getY(b),source.getY(c))<=.72)retained.push(a,b,c);
      }
      assert.ok(retained.length<original.length);
      const rendered=skins.flatMap(m=>Array.from(m.geometry.index.array));
      assert.deepEqual(rendered.sort((a,b)=>a-b),retained.sort((a,b)=>a-b));
      const pos=skins[0].geometry.attributes.position;
      const bounds=new THREE.Box3().setFromObject(head);
      bounds.union(new THREE.Box3().setFromBufferAttribute(pos));
      assert.ok(Math.abs((bounds.max.y-bounds.min.y)*.998-1.88)<.01);
      const v=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i);
        assert.ok(skins[0].applyBoneTransform(i,v.clone()).distanceTo(v)<1e-6);
      }
    }finally{rig.dispose()}
  });
}
