import React,{useEffect,useLayoutEffect,useMemo,useRef} from "react";
import {useThree} from "@react-three/fiber";
import {OrbitControls} from "@react-three/drei";
import * as T from "three";
import {Car} from "./YerevanCars.jsx";
import {cars,classics,collection} from "./vehicles.mjs";
import "../styles/showroom.css";

// Local HDR panorama: soft boxes and high strip lights, or a sunlit mountain horizon.
// The renderer builds the prefiltered radiance map once per lighting change.
function panorama(outdoor){
  const width=1024,height=512,values=new Uint16Array(width*height*4);
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let i=0;i<width;i++){
    const az=i/width*2*Math.PI;
    const ridge=.052+.048*Math.sin(az*7)+.026*Math.cos(az*17)+.009*Math.sin(az*83)+.004*Math.cos(az*149);
    for(let j=0;j<height;j++){
      const y=j/height-.5,x=i/width;
      let r,g,b;
      if(outdoor){
        const t=Math.min(1,Math.max(0,y*3.4));
        const sun=Math.exp(-((x-.75)**2+(y-.125)**2)*620);
        r=mix(1.74,.128,t)+sun*8;g=mix(1.27,.43,t)+sun*5;b=mix(.93,.86,t)+sun*2;
        if(y<ridge*.58){r=.46;g=.48;b=.56}
        if(y<ridge*.37+.018*Math.sin(az*11)){r=.23;g=.285;b=.355}
        if(y<0){r=.285;g=.27;b=.255}
      }else{
        const glow=.012+.12*Math.exp(-((y-.012)**2)*400);
        r=glow*.59;g=glow*.77;b=glow;
        if(y<0){r=.033;g=.041;b=.056}
        if((y>.205&&y<.35&&x%.25<.195)||(y>.074&&y<.102&&x%.25<.18)){
          r=3.2;g=3.7;b=4.3;
        }
        if(x%.25<.012&&y>0&&y<.18){r=4;g=3.3;b=2.7}
      }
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

function CameraRig({outdoor}){
  const {camera,size}=useThree(),orbit=useRef();
  const aspect=size.width/size.height;
  const distance=Math.max(8.9,9.6/aspect,size.height<550?10.6:0);
  useLayoutEffect(()=>{
    const ctl=orbit.current;
    camera.fov=35;camera.updateProjectionMatrix();
    ctl.target.set(0,.52,0);
    camera.position.set(.664,outdoor?.109:.172,-.718).normalize().multiplyScalar(distance).add(ctl.target);
    ctl.update();
  },[camera,distance,outdoor]);
  return <OrbitControls ref={orbit} makeDefault enablePan={false} enableDamping dampingFactor={.09}
    minDistance={3.65} maxDistance={distance*1.8} minPolarAngle={.28} maxPolarAngle={1.51}/>;
}

export function Showroom({model,outdoor}){
  const scene=useThree(s=>s.scene);
  const map=useMemo(()=>panorama(outdoor),[outdoor]);
  useLayoutEffect(()=>{
    scene.environment=map;scene.background=map;
    scene.backgroundBlurriness=outdoor?0:.28;
    scene.environmentIntensity=outdoor?1.16:1.45;
    return ()=>{
      scene.background=null;scene.environment=null;scene.backgroundBlurriness=0;scene.environmentIntensity=1;
      map.dispose();
    };
  },[map,scene,outdoor]);
  return <>
    <CameraRig outdoor={outdoor}/>
    <directionalLight position={[4,7,-3]} color={outdoor?"#ffe1bb":"#e2ebff"} intensity={outdoor?2.5:1.4}/>
    <directionalLight position={[-3,4,5]} intensity={1.9} color="#c7e2ff"/>
    <mesh rotation-x={-Math.PI/2} position-y={-.037}>
      <circleGeometry args={[outdoor?112:23,120]}/>
      <meshStandardMaterial color={outdoor?"#766e67":"#141c27"} metalness={.18} roughness={.85} envMapIntensity={.09}/>
    </mesh>
    <mesh position-y={-.025}><cylinderGeometry args={[3.59,3.61,.044,128]}/>
      <meshStandardMaterial color={outdoor?"#827e7a":"#303846"} roughness={.76} metalness={.12} envMapIntensity={.12}/>
    </mesh>
    {[3.48,3.57].map((r,i)=><mesh key={r} rotation-x={-Math.PI/2} position-y={-.002}>
      <ringGeometry args={[r,r+(i?.015:.008),192]}/>
      <meshBasicMaterial color={i?"#ffe1b4":"#a2aab4"} transparent opacity={i?.82:.35}/>
    </mesh>)}
    <mesh position-y={.002} rotation-x={-Math.PI/2}>
      <planeGeometry args={[4.8,7.6]}/>
      <shaderMaterial transparent depthWrite={false}
        vertexShader="varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
        fragmentShader={`varying vec2 v;
          void main(){
            vec2 p=abs(v-.5)*vec2(4.8,7.6);
            float d=length(max(p-vec2(.78,1.82),0.));
            float wheels=length((p-vec2(.9,1.45))*vec2(1.35,.72));
            float shade=.96*exp(-d*d*4.)+.8*exp(-wheels*wheels*20.);
            gl_FragColor=vec4(.008,.011,.022,min(.98,shade));
          }`}/>
    </mesh>
    <Car key={model} model={model} detail studio/>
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

export function GaragePanel({model,select,outdoor,toggle,cycle,light,depart}){
  const active=useRef();
  const classic=model<classics.length;
  const list=classic?classics:collection,first=classic?0:classics.length;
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
      <small>ЕРЕВАН　 /　 АВТОСАЛОН　 ·　 0{index+1} / 0{list.length}</small>
      <h1>{car.title}</h1>
      <p>{car.kind||"Классика"}　·　{Math.round(car.top*3.6)} км/ч</p>
    </div>
    <div className="auto-light">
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
