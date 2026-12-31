import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "three";
import draco from "draco3d";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {prepareShowroomModel,disposeFinishes} from "../src/pages/showroom-model.mjs";

function checkFit(root){
  const box=new T.Box3().setFromObject(root,true);
  const center=box.getCenter(new T.Vector3());
  const longest=Math.max(...box.getSize(new T.Vector3()).toArray());
  for(const error of [center.x,center.z,box.min.y,longest-4.6])assert.ok(Math.abs(error)<1e-6);
}

test("Vulkan GLB has grounded geometry, normals and carbon paint",async()=>{
  const bytes=readFileSync(new URL("../public/models/vulkan.glb",import.meta.url));
  // Node has no Web Workers. Decode the actual compressed positions and indices
  // with the native Node entry point of the same Draco codec.
  const lib=await draco.createDecoderModule({});
  const loader=new GLTFLoader().setDRACOLoader({
    preload(){},
    decodeDracoFile(data,done,ids){
      const decoder=new lib.Decoder(),mesh=new lib.Mesh(),array=new lib.DracoFloat32Array(),face=new lib.DracoInt32Array();
      try{
        const result=decoder.DecodeArrayToMesh(new Int8Array(data),data.byteLength,mesh);
        assert.ok(result.ok(),result.error_msg());
        const geometry=new T.BufferGeometry();
        const attr=decoder.GetAttributeByUniqueId(mesh,ids.position);
        decoder.GetAttributeFloatForAllPoints(mesh,attr,array);
        const positions=new Float32Array(mesh.num_points()*3);
        for(let i=0;i<positions.length;i++)positions[i]=array.GetValue(i);
        geometry.setAttribute("position",new T.BufferAttribute(positions,3));
        const indices=new Uint32Array(mesh.num_faces()*3);
        for(let i=0;i<mesh.num_faces();i++){
          decoder.GetFaceFromMesh(mesh,i,face);
          for(let k=0;k<3;k++)indices[i*3+k]=face.GetValue(k);
        }
        geometry.setIndex(new T.BufferAttribute(indices,1));
        done(geometry);
      }finally{
        for(const resource of [face,array,mesh,decoder])lib.destroy(resource);
      }
    }
  });
  const {scene}=await loader.parseAsync(Uint8Array.from(bytes).buffer,"");
  const unit=prepareShowroomModel(scene,{},true);
  checkFit(unit.root);
  unit.root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    assert.ok(mesh.castShadow && mesh.receiveShadow);
    assert.equal(mesh.geometry.attributes.normal.count,mesh.geometry.attributes.position.count);
    const m=mesh.material;
    assert.ok(m.isMeshPhysicalMaterial);
    assert.deepEqual([m.color.getHex(),m.metalness,m.roughness,m.clearcoat,m.clearcoatRoughness,m.envMapIntensity],
      [0x2b2e33,.45,.42,.35,.25,1.4]);
  });
  unit.dispose();
});

test("nested transforms and textured material slots survive fitting",()=>{
  const scene=new T.Group();
  scene.position.set(-7,4,5);
  scene.rotation.y=.54;
  const mapped=new T.MeshStandardMaterial({map:new T.Texture()});
  const mesh=new T.Mesh(new T.BoxGeometry(2,1,4),[mapped,new T.MeshStandardMaterial()]);
  scene.add(mesh);
  const normals=mesh.geometry.attributes.normal;
  const unit=prepareShowroomModel(scene,{paint:"#ee3311"});
  checkFit(unit.root);
  const copy=unit.root.getObjectByProperty('isMesh',true);
  assert.equal(copy.material[0].map,mapped.map);
  assert.ok(copy.material[0].isMeshPhysicalMaterial);
  assert.equal(copy.material[1].color.getHex(),0xee3311);
  assert.equal(copy.geometry.attributes.normal,normals);
  assert.notEqual(copy.material[1],mesh.material[1]);
  unit.dispose();
});

test("X-axis service vehicles turn toward travel and clone independently",()=>{
  const scene=new T.Group();
  scene.add(new T.Mesh(new T.BoxGeometry(12,3,2),new T.MeshStandardMaterial()));
  const preset={seat:[.5,1,-3],length:8,paint:"#111111"};
  const a=prepareShowroomModel(scene,preset),b=prepareShowroomModel(scene,preset);
  const box=new T.Box3().setFromObject(a.root,true);
  assert.ok(Math.abs(box.min.y)<1e-6 && Math.abs(box.max.z-4)<1e-6);
  a.root.position.x=20;
  assert.equal(b.root.position.x,0);
  assert.notEqual(a.root.getObjectByProperty("isMesh",true),b.root.getObjectByProperty("isMesh",true));
  const first=a.root.getObjectByProperty("isMesh",true),second=b.root.getObjectByProperty("isMesh",true);
  assert.equal(first.geometry,second.geometry);
  assert.equal(first.material,second.material);
  let disposed=false;
  first.material.addEventListener("dispose",()=>{disposed=true});
  a.dispose();b.dispose();
  assert.equal(disposed,false);
  disposeFinishes(scene);
  assert.equal(disposed,true);
});
