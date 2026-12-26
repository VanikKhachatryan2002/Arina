import React,{useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import * as T from "three";
import {reflections} from "./reflections.mjs";
import {shadows} from "./lighting.mjs";
import {District} from "./district.mjs";
import {buildings,loadModels} from "./buildings.mjs";
import {asphalt,paving} from "./surfaces.mjs";
import {roads} from "../yerevan-road.mjs";
import {streets,roadProfile} from "./streets.mjs";
import {buzand} from "./buzand.mjs";
import {streetFurniture} from "./furniture.mjs";
import center from "../yerevan-center.json";

export const presets=[
  {title:"Низкая",range:172,dpr:1},
  {title:"Средняя",range:235,dpr:1.15},
  {title:"Высокая",range:322,dpr:1.4},
  {title:"Ультра",range:420,dpr:1.8}
];

function district(bulbs,bake){
  const city=new District();
  city.lamps=[...bulbs];
  city.night={value:1};

  city.paving=paving(city);
  city.lit=city.own(new T.MeshBasicMaterial());
  buildings(city);
  // Collect fixed street lamps before generating the ground light texture.
  const profiles=new Map(roads.map(s=>[s,roadProfile(s)]));
  streetFurniture(city,profiles);
  buzand(city);
  city.pools=city.own(bake(city.lamps));
  city.occlusion=shadows(city);
  city.road=asphalt(city,city.pools);
  streets(city,profiles);
  for(const cell of city.cells.values()){
    for(const q of cell.batches.values()){
      if(q.material!==city.road&&q.material!==city.paving)continue;
      const span=q.material===city.road?9:5.5;
      for(let i=0;i<q.pos.length/3;i++){
        q.uv[2*i]=q.pos[3*i]/span;
        q.uv[2*i+1]=q.pos[3*i+2]/span;
      }
    }
  }
  return city.finish();
}

function Fountain({phase,still}){
  const water=useMemo(()=>{
    const points=center.water[0].points.map(([x,z])=>new T.Vector2(x,-z));
    const g=new T.ShapeGeometry(new T.Shape(points));
    g.rotateX(-Math.PI/2);
    return g;
  },[]);
  const jets=useRef(),pool=useRef();
  React.useLayoutEffect(()=>{
    const m=jets.current,transform=new T.Object3D();
    for(let i=0;i<m.count;i++){
      const u=(i-15)*1.92;
      transform.position.set(-81+u*.73,.51,69+u*.68);
      transform.updateMatrix();
      m.setMatrixAt(i,transform.matrix);
      m.setColorAt(i,new T.Color(["#8ddaff","#ffe9c1","#ffaecb"][i%3]));
    }
    m.computeBoundingSphere();
  },[]);
  useFrame(({clock})=>{
    jets.current.scale.y=still?3.3:2.9+1.4*Math.sin(clock.elapsedTime*1.75);
    jets.current.material.color.setScalar(1.6-.58*phase.current);
    jets.current.position.y=-.1;
    pool.current.emissiveIntensity=.26*(1-phase.current);
  });
  return <>
    <mesh geometry={water} position={[0,.085,0]}>
      <meshStandardMaterial ref={pool} color="#286881" emissive="#155f8e" roughness={.17} side={T.DoubleSide}/>
    </mesh>
    <instancedMesh ref={jets} args={[null,null,31]}>
      <cylinderGeometry args={[.052,.21,1,7]} />
      <meshBasicMaterial transparent opacity={.89}/>
    </instancedMesh>
  </>;
}

export function Center({phase,quality,bulbs,bake,still}){
  const renderer=useThree(s=>s.gl);
  const city=useMemo(()=>district(bulbs,bake),[bulbs,bake]);
  const last=useRef(new T.Vector3(Infinity,0,0));
  React.useLayoutEffect(()=>{
    city.road.normalMap=quality?city.asphaltNormal:null;
    city.road.needsUpdate=true;
    city.road.map.anisotropy=quality===0?1:quality*2;
    city.road.map.needsUpdate=true;
    last.current.set(Infinity,0,0);
    const enabled=quality===3;
    const stop=enabled?reflections(city):null;
    const previous=renderer.shadowMap.enabled;
    renderer.shadowMap.enabled=enabled;
    for(const cell of city.cells.values()){
      for(const obj of cell.group.children){
        obj.receiveShadow=enabled;
        obj.castShadow=enabled&&[city.facade,city.tuff,city.roof,city.stone].includes(obj.material);
      }
    }
    return ()=>{stop?.();renderer.shadowMap.enabled=previous};
  },[city,quality,renderer]);
  useEffect(()=>{
    const cancel=loadModels(city,renderer);
    return ()=>{cancel?.();city.dispose()};
  },[city,renderer]);
  useFrame(({camera,scene})=>{
    const range=presets[quality].range;
    if(last.current.distanceToSquared(camera.position)>9||!city.root.children.length){
      city.update(camera,range);
      last.current.copy(camera.position);
    }
    city.night.value=T.MathUtils.clamp(.64-.61*phase.current,0,1);
    if(city.curtain)city.curtain.opacity=city.night.value;
    city.flood.emissiveIntensity=city.night.value*2.73;
    city.flood.emissive.set("#ff9e36");
    city.facade.emissiveIntensity=.035+.86*city.night.value;
    scene.fog.near=range*.18;
    scene.fog.far=range;
  });
  return <>
    <primitive object={city.root} dispose={null}/>
    <Fountain phase={phase} still={still}/>
  </>;
}
