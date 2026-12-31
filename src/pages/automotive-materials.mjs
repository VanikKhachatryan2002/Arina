import * as T from "three";

function role(name){
  const key=name.toLowerCase().replace(/[^a-z0-9]/g,"");
  if(/wheelaccent|drl|ledlight|^led|ledstrip|ledaccent|ledwheel|lightaccent|headlight|taillight|brakelight|emissive|headlamp/.test(key))return "light";
  if(/glass|window|windscreen|windshield/.test(key))return "glass";
  if(/tyre|tire|rubber/.test(key))return "tire";
  if(/rim|chrome|alloy|spoke/.test(key))return "metal";
  if(/body|paint|coachwork|carpaint/.test(key))return "paint";
}

function upgrade(source,type,matte){
  const m=new T.MeshPhysicalMaterial();
  if(source.isMeshPhysicalMaterial)m.copy(source);
  else if(source.isMeshStandardMaterial){
    // Standard.copy resets the physical shader flag.
    const defines=m.defines;
    T.MeshStandardMaterial.prototype.copy.call(m,source);
    m.defines=defines;
  }
  else {
    m.name=source.name;
    if(source.color)m.color.copy(source.color);
    m.map=source.map??null;
    m.side=source.side;
    m.vertexColors=source.vertexColors;
  }
  if(type==="paint"){
    m.setValues(matte
      ? {metalness:.52,roughness:.44,clearcoat:.13,clearcoatRoughness:.32,envMapIntensity:1}
      : {metalness:.62,roughness:.21,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.4});
    if(matte)m.onBeforeCompile=source.onBeforeCompile;
  }else if(type==="glass"){
    m.setValues({color:"#314761",metalness:0,transmission:.52,ior:1.5,roughness:.065,
      thickness:.035,transparent:false,opacity:1,depthWrite:true,emissive:0});
  }else if(type==="tire"){
    m.setValues({color:"#1b1b1b",metalness:0,roughness:.78,clearcoat:0});
  }else if(type==="metal"){
    m.setValues({metalness:.95,roughness:.15});
  }else{
    if(!m.emissive.getHex())m.emissive.copy(m.color);
    m.emissiveMap??=m.map;
    m.color.set(0);
    m.emissiveIntensity=m.emissive.g<.4?6:3;
    m.toneMapped=false;
  }
  return m;
}

// Accept a GLTF result or mounted group. Textures remain owned by the source.
export function enhanceVehicleMaterials(vehicle,{matteCarbon=false}={}){
  const cache=new Map(),originals=new Map();
  (vehicle.scene??vehicle).traverse(mesh=>{
    if(!mesh.isMesh)return;
    const replace=source=>{
      const type=role(source.name)||role(mesh.name);
      if(!type)return source;
      const key=source.uuid+type;
      if(!cache.has(key))cache.set(key,upgrade(source,type,matteCarbon));
      return cache.get(key);
    };
    originals.set(mesh,mesh.material);
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(replace):replace(mesh.material);
  });
  return ()=>{
    originals.forEach((material,mesh)=>{mesh.material=material});
    cache.forEach(material=>material.dispose());
  };
}
