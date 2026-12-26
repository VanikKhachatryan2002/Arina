import React,{useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {RoundedBox} from "@react-three/drei";
import {cars} from "./yerevan-road.mjs";

// Cross-sections from the nose to the tail. Positive Z points rearwards.
function shell(rows){
  const p=[],idx=[];
  for(const [z,w,low,top] of rows){
    const n=p.length/3;
    for(const [a,b] of [[-1,low],[-.98,top-.075],[-.87,top-.016],[-.65,top],[0,top+.018],[.65,top],[.87,top-.016],[.98,top-.075],[1,low],[0,low-.03]])p.push(w*a,b,z);
    for(let i=0;n&&i<10;i++){
      const j=(i+1)%10;
      idx.push(n+i,n+j,n+i-10,n+j,n+j-10,n+i-10);
    }
  }
  for(let i=1;i<9;i++){
    const k=p.length/3-10;
    idx.push(0,i,i+1,k,k+i+1,k+i);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function Plate(){
  const map=useMemo(()=>{
    const c=document.createElement("canvas");c.width=384;c.height=90;
    const g=c.getContext("2d");
    g.fillStyle="#fff6df";g.fillRect(0,0,384,90);
    ["#d32638","#1450ac","#ef9628"].forEach((color,i)=>{g.fillStyle=color;g.fillRect(8,9+10*i,47,10)});
    g.fillStyle="#17162a";g.font="bold 27px Arial";g.fillText("AM",10,75);
    g.font="bold 58px Arial";g.fillText("22  AV  026",66,67);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  },[]);
  React.useEffect(()=>()=>map.dispose(),[map]);
  return <mesh position={[0,.538,2.225]}><planeGeometry args={[.53,.128]}/><meshBasicMaterial map={map}/></mesh>;
}
function Part({p,s,color,lit=false,round=0,rot}){
  const mat=lit?<meshBasicMaterial color={color}/>:<meshStandardMaterial metalness={.36} roughness={.28} color={color}/>;
  return round?<RoundedBox args={s} radius={round} smoothness={2} position={p} rotation={rot}>{mat}</RoundedBox>:
    <mesh position={p} rotation={rot}><boxGeometry args={s}/>{mat}</mesh>;
}
const rubber="#13141b",chrome="#c6bbaa";

// A traffic car has no animated child parts. Bake its component transforms
// and paint once, retaining the original shell, glass and wheel geometry.
const TrafficBody=React.memo(function TrafficBody({model,paint}){
  const original=useRef(),batch=useRef();
  React.useLayoutEffect(()=>{
    const root=original.current,parts=[];
    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert();
    root.traverse(o=>{
      if(!o.isMesh||o.material.transparent)return;
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
      g.deleteAttribute("uv");
      const n=g.attributes.position.count;
      const rgb=new Float32Array(n*3);
      for(let i=0;i<n;i++)o.material.color.toArray(rgb,i*3);
      g.setAttribute("color",new T.BufferAttribute(rgb,3));
      parts.push(g);
    });
    const combined=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    if(!combined)return;
    batch.current.geometry=combined;
    root.visible=false;
    const merged=batch.current;
    merged.visible=true;
    return ()=>{combined.dispose();merged.visible=false;root.visible=true};
  },[model,paint]);
  return <>
    <group ref={original}><Vehicle model={model} paint={paint}/></group>
    <mesh ref={batch}>
      <meshLambertMaterial side={T.DoubleSide} vertexColors/>
    </mesh>
  </>;
});

export function Car(props){
  return props.detail?<Vehicle {...props}/>:<TrafficBody model={props.model} paint={props.paint}/>;
}

function Vehicle({model,driver,paint,detail=false}){
  const {height:h,length,paint:base}=cars[model];
  const suv=model===2,coupe=model===0,color=paint||base;
  const shellTop=suv?1.08:.91;
  const nose=coupe ? .67:suv?1:.79;
  const glass=useMemo(()=>shell([[-1.3,.87,shellTop-.13,shellTop+.02],[-.52,.757,shellTop-.14,h-.088],
    [-.26,.74,shellTop-.14,h-.027],[coupe ? .47:suv?1.44:.83,.742,shellTop-.14,h-.025],
    [suv?1.92:1.51,.84,shellTop-.16,suv?h-.18:shellTop+.1],[suv?2:1.77,.86,shellTop-.17,shellTop+.04]]),[model]);
  const body=useMemo(()=>shell([[-2.22,.815,.225,nose],[-2.08,.922,.187,nose+.06],[-1.43,.955,.18,shellTop-.03],
    [-.81,.933,.171,shellTop],[.66,.924,.17,shellTop],[1.43,.97,.19,shellTop+.06],
    [2.04,.938,.2,shellTop+.04],[2.21,.87,.239,shellTop-.005]]),[model]);
  const brake=useRef(),wheels=useRef();
  useFrame((_,dt)=>{
    if(!driver)return;
    if(brake.current)brake.current.visible=driver.brake;
    wheels.current.children.forEach(w=>{
      w.rotation.order="YXZ";
      w.rotation.x-=driver.speed*dt/.34;
      if(w.position.z<0)w.rotation.y=-(driver.steer||0)*.47;
    });
  });
  return <group scale={[suv?1.08:1,1,length/4.44]}>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.044,0]} scale={[1.16,2.54,1]}>
      <circleGeometry args={[1,28]}/><meshBasicMaterial transparent opacity={.52} depthWrite={false} color="#0d0811"/>
    </mesh>
    <mesh geometry={body}><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.13} roughness={.23} metalness={.28} side={T.DoubleSide}/></mesh>
    <mesh geometry={glass}><meshStandardMaterial color="#3f526b" emissive="#10172b" roughness={.23} metalness={.52} side={T.DoubleSide}/></mesh>
    <Part p={[0,h-.032,suv ? .59:coupe ? .1:.25]} s={[1.43,.095,suv?1.95:coupe ? .98:1.35]} color={color} round={detail ? .046:0}/>
    <Part p={[0,.29,2.17]} s={[1.72,.15,.118]} color={rubber}/>
    <Part p={[0,shellTop-.147,2.205]} s={[1.71,.15,.033]} color={rubber}/>
    <Part p={[0,.43,-2.205]} s={[1.43,.24,.045]} color={rubber}/>
    {[-1,1].map(s=><group key={s}>
      <Part p={[s*.576,shellTop-.141,2.23]} s={[.53,.064,.032]} color="#ff2e36" lit/>
      <Part p={[s*.623,nose-.105,-2.222]} s={[.386,.074,.04]} color="#fff5cf" lit/>
      {detail&&<>
        <Part p={[s*.81,(shellTop+h)/2,.19]} s={[.088,h-shellTop+.065,.128]} rot={[0,0,.18*s]} color={rubber}/>
        <Part p={[s*.97,shellTop+.095,-.72]} s={[.25,.123,.2]} color={color} round={.05}/>
        <Part p={[s*.938,.309,.02]} s={[.05,.088,2.25]} color={rubber}/>
        <Part p={[s*.946,shellTop-.11,.26]} s={[.03,.04,.22]} color={chrome}/>
        <Part p={[s*.595,.243,2.244]} s={[.29,.093,.034]} color={chrome} round={.015}/>
        <Part p={[s*.59,.245,2.267]} s={[.245,.057,.018]} color={rubber}/>
        <Part p={[s*.576,shellTop-.189,2.232]} s={[.5,.013,.03]} color="#ffb196" lit/>
        <Part p={[s*.827,shellTop-.145,2.23]} s={[.032,.1,.03]} color="#ff563e" lit/>
      </>}
    </group>)}
    {detail&&<>
      <Part p={[0,shellTop-.16,2.235]} s={[.104,.046,.035]} color={chrome} rot={[0,0,.67]}/>
      <Part p={[0,shellTop+.042,2.098]} s={[1.7,.052,.13]} color={coupe?rubber:color} round={.02}/>
      <Part p={[0,shellTop-.245,2.219]} s={[1.61,.018,.021]} color={chrome}/>
      <Plate/>
      <group ref={brake} visible={false}>
        <Part p={[0,shellTop-.14,2.251]} s={[1.605,.078,.022]} color="#ff4c38" lit/>
        <pointLight color="#ff1625" position={[0,.48,2.59]} intensity={4} distance={3}/>
      </group>
      <Headlights/>
    </>}
    <group ref={wheels}>{[-1,1].flatMap(s=>[-1,1].map(z=><group position={[s*.871,.344,z*1.385]} key={s+":"+z}>
      <mesh rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.349,.349,.25,22]}/><meshStandardMaterial color="#15151a"/></mesh>
      {detail&&<group position={[s*.127,0,0]}>
        <mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[.24,.019,6,24]}/><meshStandardMaterial color={chrome}/></mesh>
        <Spokes/>
      </group>}
    </group>))}</group>
  </group>;
}

function Headlights(){
  const lamp=useRef(),target=useRef();
  React.useLayoutEffect(()=>{lamp.current.target=target.current},[]);
  return <>
    <object3D ref={target} position={[0,0,-15]}/>
    <spotLight ref={lamp} color="#fff0d2" position={[0,.81,-2.25]} intensity={328}
      distance={37} angle={.42} penumbra={.73} decay={1.75}/>
  </>;
}

function Spokes(){
  const mesh=useRef();
  React.useLayoutEffect(()=>{
    const m=mesh.current,transform=new T.Object3D();
    for(let i=0;i<5;i++){
      transform.rotation.x=i*Math.PI/5;
      transform.updateMatrix();
      m.setMatrixAt(i,transform.matrix);
    }
    m.computeBoundingSphere();
  },[]);
  return <instancedMesh ref={mesh} args={[null,null,5]}>
    <boxGeometry args={[.028,.473,.027]}/><meshStandardMaterial color="#928c88"/>
  </instancedMesh>;
}
