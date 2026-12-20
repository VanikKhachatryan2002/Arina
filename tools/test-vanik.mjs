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

for(const home of [true,false]){
  test("Vanik "+(home?"shirt":"coat")+" matches skeleton at rest",()=>{
    const base=scene.children[0];
    const rig=vanikBody(base,home,null);
    try{
      const skins=rig.mesh.children.filter(child=>child.isSkinnedMesh);
      assert.equal(skins.length,2);
      assert.equal(skins[0].skeleton,skins[1].skeleton);
      assert.equal(skins.reduce((sum,m)=>sum+m.geometry.index.count,0),base.geometry.index.count);
      const pos=skins[0].geometry.attributes.position;
      const bounds=new THREE.Box3().setFromBufferAttribute(pos);
      assert.ok(Math.abs((bounds.max.y-bounds.min.y)*.998-1.88)<.01);
      const v=new THREE.Vector3();
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i);
        assert.ok(skins[0].applyBoneTransform(i,v.clone()).distanceTo(v)<1e-6);
      }
    }finally{rig.dispose()}
  });
}
