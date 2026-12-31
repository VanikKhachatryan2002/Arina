import React,{useEffect,useLayoutEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {ContactShadows,Environment,Lightformer,MeshReflectorMaterial,OrbitControls} from "@react-three/drei";
import {Bloom,EffectComposer,ToneMapping,Vignette} from "@react-three/postprocessing";
import {ToneMappingMode} from "postprocessing";
import {enhanceVehicleMaterials} from "./automotive-materials.mjs";
import * as T from "three";
import {ProceduralCar} from "./YerevanCars.jsx";
import {cars,classics,collection,touring} from "./vehicles.mjs";
import {vehicles} from "../data/vehicles";
import {GlbVehicle} from "./GlbVehicle";
import "../styles/showroom.css";

const extras=__SHOWROOM_MODELS__.filter(file=>!vehicles.some(v=>v.file===file));

function outdoorPanorama(){
  const width=1024,height=512,values=new Uint16Array(width*height*4);
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let i=0;i<width;i++){
    const az=i/width*2*Math.PI;
    const ridge=.052+.048*Math.sin(az*7)+.026*Math.cos(az*17)+.009*Math.sin(az*83)+.004*Math.cos(az*149);
    for(let j=0;j<height;j++){
      const y=j/height-.5,x=i/width;
      let r,g,b;
      const t=Math.min(1,Math.max(0,y*3.4));
      const sun=Math.exp(-((x-.75)**2+(y-.125)**2)*620);
      r=mix(1.74,.128,t)+sun*8;g=mix(1.27,.43,t)+sun*5;b=mix(.93,.86,t)+sun*2;
      if(y<ridge*.58){r=.46;g=.48;b=.56}
      if(y<ridge*.37+.018*Math.sin(az*11)){r=.23;g=.285;b=.355}
      if(y<0){r=.285;g=.27;b=.255}
      const n=4*(j*width+i);
      values[n]=T.DataUtils.toHalfFloat(r);values[n+1]=T.DataUtils.toHalfFloat(g);
      values[n+2]=T.DataUtils.toHalfFloat(b);values[n+3]=15360;
    }
  }
  const tex=new T.DataTexture(values,width,height,T.RGBAFormat,T.HalfFloatType);
  tex.mapping=T.EquirectangularReflectionMapping;
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

function CameraRig({outdoor,model}){
  const {camera,size}=useThree(),orbit=useRef();
  const aspect=size.width/size.height;
  const distance=Math.max(8.9,9.6/aspect,size.height<550?10.6:0)*Math.max(1,cars[model].length/5,cars[model].height/2.1);
  useLayoutEffect(()=>{
    const ctl=orbit.current;
    camera.fov=35;camera.updateProjectionMatrix();
    ctl.target.set(0,Math.max(.52,cars[model].height*.39),0);
    camera.position.set(.664,outdoor?.109:.172,-.718).normalize().multiplyScalar(distance).add(ctl.target);
    ctl.update();
  },[camera,distance,outdoor,model]);
  return <OrbitControls ref={orbit} makeDefault enablePan={false} enableDamping dampingFactor={.09}
    minDistance={3.65} maxDistance={distance*1.8} minPolarAngle={.28} maxPolarAngle={1.51}/>;
}

function Outdoors(){
  const map=useMemo(outdoorPanorama,[]);
  useEffect(()=>()=>map.dispose(),[map]);
  return <Environment map={map} background environmentIntensity={1.16}/>;
}

function Studio(){
  const fog=useRef();
  useFrame(({camera})=>{
    const distance=camera.position.length();
    fog.current.near=distance+3;
    fog.current.far=distance+26;
  });
  return <>
    <color attach="background" args={["#101724"]}/>
    <fog ref={fog} attach="fog" args={["#101724",12,36]}/>
    <Environment resolution={512} frames={1} environmentIntensity={1.4}>
      <color attach="background" args={["#303948"]}/>
      {[-2,0,2].map(x=><Lightformer key={x} form="rect" intensity={5}
        position={[x,5,0]} rotation-x={Math.PI/2} scale={[x===0?1.2:.45,9,1]}/>)}
      {[-1,1].map(side=><group key={side}>
        <Lightformer form="rect" color={side>0?"#b9dbff":"#ffce99"} intensity={4}
          position={[side*5,1.85,0]} rotation-y={-side*Math.PI/2} scale={[10,.68,1]}/>
        <Lightformer form="rect" color="#edf4ff" intensity={3}
          position={[side*2,2,side*5]} rotation-y={side>0?Math.PI:0} scale={[1,4,1]}/>
      </group>)}
    </Environment>
  </>;
}

function DisplayCar({model}){
  const car=useRef();
  useLayoutEffect(()=>enhanceVehicleMaterials(car.current,{matteCarbon:model===classics.length}),[model]);
  return <group ref={car}><ProceduralCar model={model} detail studio/></group>;
}

function GroundShadow(){
  return <ContactShadows frames={1} position={[0,.001,0]}
    scale={10} far={1.6} opacity={.95} blur={3.4} resolution={512}/>;
}

export function Showroom({model,outdoor,preview}){
  const floor=useRef();
  const scene=useThree(s=>s.scene);
  // Explicit map keeps the floor independent of the paint's environment intensity.
  useLayoutEffect(()=>{
    if(!outdoor && floor.current)floor.current.envMap=scene.environment;
  },[scene,outdoor]);
  return <>
    <CameraRig outdoor={outdoor} model={model}/>
    {outdoor?<Outdoors/>:<Studio/>}
    <directionalLight position={[4,7,-3]} color={outdoor?"#ffe1bb":"#e2ebff"} intensity={outdoor?2.5:1.4}/>
    <directionalLight position={[-3,4,5]} intensity={1.9} color="#c7e2ff"/>
    <mesh rotation-x={-Math.PI/2} position-y={-.008}>
      <planeGeometry args={[224,224]}/>
      {outdoor?<meshStandardMaterial color="#766e67" roughness={.85}/>:
        <MeshReflectorMaterial ref={floor} envMapIntensity={.14} resolution={512} blur={[260,90]} mixBlur={1}
          mirror={.46} mixStrength={2.8} color="#48546a" roughness={.42} metalness={.38}/>}
    </mesh>
    {[3.48,3.57].map(r=>r*Math.max(1,cars[model].length/6)).map((r,i)=><mesh key={r} rotation-x={-Math.PI/2} position-y={-.002}>
      <ringGeometry args={[r,r+(i?.015:.008),192]}/>
      <meshBasicMaterial color={i?"#ffe1b4":"#a2aab4"} transparent opacity={i?.82:.35}/>
    </mesh>)}
    <GlbVehicle model={model} preview={preview} fallback={<><DisplayCar model={model}/><GroundShadow/></>}>
      <GroundShadow/>
    </GlbVehicle>
    {/* Keep HDR highlights for bloom before the composer's final ACES transform. */}
    <EffectComposer multisampling={4}>
      <Bloom luminanceThreshold={1.1} mipmapBlur intensity={0.6}/>
      <Vignette offset={.28} darkness={.32}/>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/>
    </EffectComposer>
  </>;
}

function Profile({car}){
  const roof=36-car.height*14;
  const [a,f,k,d]=car.cabin||[-.55,-.18,.36,.75];
  const x=t=>52+45*t;
  const y=36-(car.belt||1)*14;
  return <svg viewBox="0 0 104 42" aria-hidden="true">
    <path d={`M5 32 L6 ${37-(car.nose||.8)*14} L${x(a)} ${y} Q${x(f)-5} ${roof} ${x(f)} ${roof} L${x(k)} ${roof} Q${x(k)+4} ${roof} ${x(d)} ${y} L98 ${y+1} L99 34 L6 34Z`}
      fill={car.paint} stroke="#e3ebfc" strokeWidth=".9"/>
    <path d={`M${x(a)+4} ${y} L${x(f)} ${roof+2} H${x(k)} L${x(d)-4} ${y}Z`} fill="#263446" stroke="#c3cfd9" strokeWidth=".65"/>
    {[23,80].map(u=><circle key={u} cx={u} cy="33" r="6.2" fill="#12161c" stroke={car.accent||"#d4deee"} strokeWidth="1.4"/>)}
  </svg>;
}

export function GaragePanel({model,select,outdoor,toggle,cycle,light,depart,preview,setPreview}){
  const active=useRef();
  const classic=model<classics.length;
  const list=classic?classics:[...collection,...touring],first=classic?0:classics.length;
  const car=cars[model],index=model-first;
  function move(dir){select(first+(index+dir+list.length)%list.length)}
  useEffect(()=>{
    const resize=()=>active.current?.scrollIntoView({block:"nearest",inline:"center",behavior:"instant"});
    resize();
    window.addEventListener("resize",resize);
    function arrow(e){
      if(document.querySelector("dialog[open]")||e.altKey||e.metaKey||e.ctrlKey)return;
      if(["ArrowLeft","ArrowRight"].includes(e.key)){
        e.preventDefault();move(e.key==="ArrowLeft"?-1:1);
      }
    }
    window.addEventListener("keydown",arrow);
    return ()=>{window.removeEventListener("keydown",arrow);window.removeEventListener("resize",resize)};
  },[model]);
  return <>
    <div className="auto-copy" aria-live="polite">
      <small>ЕРЕВАН　 /　 АВТОСАЛОН　 ·　 {String(index+1).padStart(2,"0")} / {String(list.length).padStart(2,"0")}</small>
      <h1>{car.title}</h1>
      <p>{car.kind||"Классика"}　·　{Math.round(car.top*3.6)} км/ч</p>
    </div>
    <div className="auto-light">
      {extras.length>0&&<select aria-label="Модель для просмотра" value={preview} onChange={e=>setPreview(e.target.value)}>
        <option value="">По умолчанию</option>
        {extras.map(file=><option key={file} value={file}>{file.slice(0,-4)}</option>)}
      </select>}
      <button aria-pressed={!outdoor} onClick={()=>toggle(false)}>Студия</button>
      <button aria-pressed={outdoor} onClick={()=>toggle(true)}>На улице</button>
    </div>
    <div className="auto-bottom">
      <div className="auto-strip">
        <button aria-label="Предыдущая машина" onClick={()=>move(-1)}>‹</button>
        <div className="auto-list">
          {list.map((item,i)=><button key={item.title} ref={index===i?active:null} aria-pressed={index===i}
            onClick={()=>select(first+i)}><Profile car={item}/>{item.title}</button>)}
        </div>
        <button aria-label="Следующая машина" onClick={()=>move(1)}>›</button>
      </div>
      <div className="auto-start">
        <button onClick={()=>select(classic?classics.length:0)}>{classic?"Коллекция":"Классика"}</button>
        <button onClick={cycle} title="Освещение в городе">{["◐ Смена дня","☀ Закат","☾ Ночь","☼ День"][light]}</button>
        <button className="primary depart" onClick={depart}>Поехали　→</button>
      </div>
    </div>
  </>;
}
