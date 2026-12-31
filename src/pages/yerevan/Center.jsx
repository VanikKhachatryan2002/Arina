import React,{useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import * as T from "three";
import {reflections} from "./reflections.mjs";
import {shadows} from "./lighting.mjs";
import {promenades} from "./aznavour.mjs";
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
  promenades(city);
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
      const h=.79+.34*Math.cos(u*.6)+.73*Math.exp(-u*u*.03);
      transform.scale.y=h;
      transform.position.set(-81+u*.73,h*.5+.06,69+u*.68);
      transform.updateMatrix();
      m.setMatrixAt(i,transform.matrix);
      m.setColorAt(i,new T.Color(["#8ddaff","#ffe9c1","#ffaecb"][i%3]));
    }
    m.computeBoundingSphere();
  },[]);
  useFrame(({clock})=>{
    pool.current.uniforms.t.value=still?0:clock.elapsedTime;
    pool.current.uniforms.day.value=phase.current;
    jets.current.scale.y=still?3.3:2.9+1.4*Math.sin(clock.elapsedTime*1.75);
    jets.current.material.uniforms.t.value=pool.current.uniforms.t.value;
    jets.current.position.y=-.1;

  });
  return <>
    <mesh geometry={water} position={[0,.085,0]}>
      <shaderMaterial ref={pool} side={T.DoubleSide} uniforms={{t:{value:0},day:{value:-1}}}
        vertexShader="varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={`
          varying vec2 p;
          uniform float t,day;
          void main(){
            vec2 q=p-vec2(-81.,69.);
            float u=dot(q,vec2(.73,.68)),v=dot(q,vec2(-.68,.73));
            float wave=sin(v*14.+u*3.+t*2.)*.22+sin(p.x*5.-t+sin(p.y*8.+t))*.55;
            float night=max(0.,-day);
            float light=pow(.5+.5*cos((u+wave)*3.272),3.)*exp(-abs(v)*.19);
            vec3 water=mix(vec3(.06,.16,.28),vec3(.32,.56,.7),max(day,0.));
            water+=vec3(.35,.13,.04)*(1.-abs(day));
            water+=vec3(.23,.19,.18)*wave*.32;
            water+=mix(vec3(.29,.8,1.),vec3(1.,.41,.64),.5+.5*sin(u))*light*(.41+night);
            gl_FragColor=vec4(water,1.);
          }`}/>
    </mesh>
    <instancedMesh ref={jets} args={[null,null,31]}>
      <cylinderGeometry args={[.067,.16,1,7]} />
      <shaderMaterial transparent depthWrite={false} blending={T.AdditiveBlending} uniforms={{t:{value:0}}}
        vertexShader={`
          varying vec2 v;
          varying vec3 tint;
          uniform float t;
          void main(){
            v=uv;tint=instanceColor;
            vec3 p=position;
            float a=instanceMatrix[3].x;
            p.y=(p.y+.5)*(.87+.13*sin(t*2.+a*.54))-.5;
            p.x+=.055*uv.y*sin(uv.y*33.-t*5.+a);
            gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
          }`}
        fragmentShader={`
          varying vec2 v;
          varying vec3 tint;
          uniform float t;
          void main(){
            float sparkle=.72+.21*sin(v.y*65.-t*13.+v.x*8.);
            gl_FragColor=vec4(tint+.21,sparkle*(1.-smoothstep(.62,1.,v.y)));
          }`}/>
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
