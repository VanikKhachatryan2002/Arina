import {Box3,Group,MeshPhysicalMaterial,MeshStandardMaterial,Vector3} from "three";
import {clone} from "three/addons/utils/SkeletonUtils.js";

// Cache the expensive vertex scan, never a live car's transforms.
const measurements=new WeakMap();
const finishes=new WeakMap();

// Cached glTF owns these materials until the last clone has left the cache.
export function disposeFinishes(scene){
  finishes.get(scene)?.forEach(material=>material.dispose());
  finishes.delete(scene);
}
function measure(scene){
  if(measurements.has(scene))return measurements.get(scene);
  scene.traverse(child=>{
    if(child.isMesh&&!child.geometry.attributes.normal)child.geometry.computeVertexNormals();
  });
  const bounds=new Box3().setFromObject(scene,true);
  const size=bounds.getSize(new Vector3());
  const length=Math.max(size.x,size.z);
  if(!Number.isFinite(length)||length<=0)throw Error("Invalid vehicle bounds");
  const offset=bounds.getCenter(new Vector3()).negate();
  offset.y=-bounds.min.y;
  const result={offset,length,alongX:size.x>size.z};
  measurements.set(scene,result);
  return result;
}

function finish(source,preset,vulkan,wheel){
  const m=new MeshPhysicalMaterial();
  if(!source?.map){
    m.setValues(vulkan
      ? {color:"#2b2e33",metalness:.45,roughness:.42,clearcoat:.35,clearcoatRoughness:.25,envMapIntensity:1.4}
      : {color:preset.paint,metalness:.62,roughness:.21,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.4});
  }else{
    // Preserve glTF base color, normal and packed roughness/metalness maps.
    const defines=m.defines;
    if(source.isMeshPhysicalMaterial)m.copy(source);
    else if(source.isMeshStandardMaterial)MeshStandardMaterial.prototype.copy.call(m,source);
    else {m.map=source.map;m.color.copy(source.color)}
    m.defines=defines;
    m.setValues(wheel?{clearcoat:0,metalness:.45,roughness:1}:
      {metalness:m.metalnessMap?.88:.5,roughness:m.roughnessMap?.89:.28,
        clearcoat:.74,clearcoatRoughness:.12,envMapIntensity:1.3});
  }
  return m;
}

export function prepareShowroomModel(scene,preset,vulkan=false,reverse=false){
  const {offset,length,alongX}=measure(scene);
  const root=new Group(),centered=new Group();
  centered.position.copy(offset);
  centered.add(clone(scene));
  root.add(centered);
  root.rotation.y=(alongX?Math.PI/2:0)+(reverse?Math.PI:0);
  root.scale.setScalar((preset.seat?preset.length:vulkan?4.6:Math.min(4.9,Math.max(4.5,preset.length??4.6)))/length);
  if(!finishes.has(scene))finishes.set(scene,new Map());
  const materials=finishes.get(scene),wheels=[],steering=[];
  root.traverse(child=>{
    if(/Steer$/i.test(child.name))steering.push(child);
    if(!child.isMesh)return;
    const wheel=/Wheel$/i.test(child.name);
    if(wheel)wheels.push(child);
    child.castShadow=child.receiveShadow=true;
    const replace=source=>{
      const key=[source.uuid,wheel,vulkan,source.map?"":preset.paint].join(":");
      if(!materials.has(key))materials.set(key,finish(source,preset,vulkan,wheel));
      return materials.get(key);
    };
    child.material=Array.isArray(child.material)?child.material.map(replace):replace(child.material);
  });
  return {root,wheels,steering,dispose:()=>root.traverse(n=>{if(n.isSkinnedMesh)n.skeleton.dispose()})};
}
