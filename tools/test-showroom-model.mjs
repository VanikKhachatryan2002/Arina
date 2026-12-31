import test from "node:test";
import assert from "node:assert/strict";
import {NodeIO} from "@gltf-transform/core";
import {KHRDracoMeshCompression} from "@gltf-transform/extensions";
import * as T from "three";
import draco from "draco3d";
import {cars,firstCollectionId} from "../src/pages/vehicles.mjs";
import {prepareShowroomModel,disposeFinishes} from "../src/pages/showroom-model.mjs";

function checkFit(root,length=4.6){
  const box=new T.Box3().setFromObject(root,true);
  const center=box.getCenter(new T.Vector3());
  const longest=Math.max(...box.getSize(new T.Vector3()).toArray());
  for(const error of [center.x,center.z,box.min.y,longest-length])assert.ok(Math.abs(error)<1e-6);
}

test("the default sports car decodes, grounds, and generates missing normals",async()=>{
  const io=new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    "draco3d.decoder":await draco.createDecoderModule({})
  });
  const doc=await io.read("public/models/cyberpunk-sports-car.glb");
  const scene=new T.Group();
  for(const mesh of doc.getRoot().listMeshes()){
    for(const primitive of mesh.listPrimitives()){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute("position",new T.BufferAttribute(primitive.getAttribute("POSITION").getArray(),3));
      geometry.setIndex(new T.BufferAttribute(primitive.getIndices().getArray(),1));
      scene.add(new T.Mesh(geometry,new T.MeshStandardMaterial()));
    }
  }
  const preset=cars[firstCollectionId];
  const unit=prepareShowroomModel(scene,preset,true);
  checkFit(unit.root,4.9);
  unit.root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    assert.ok(mesh.castShadow && mesh.receiveShadow);
    assert.equal(mesh.geometry.attributes.normal.count,mesh.geometry.attributes.position.count);
    const m=mesh.material;
    assert.ok(m.isMeshPhysicalMaterial);
    assert.deepEqual([m.color.getHex(),m.metalness,m.roughness,m.clearcoat,m.clearcoatRoughness,m.envMapIntensity],
      [new T.Color(preset.paint).getHex(),.62,.21,1,.05,1.4]);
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
