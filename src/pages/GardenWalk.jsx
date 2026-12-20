import React, {useEffect, useRef, useState} from "react";
import {Canvas, useFrame} from "@react-three/fiber";
import * as THREE from "three";
import Conservatory from "./Conservatory.jsx";
import {gardenAudio} from "./garden-audio.mjs";
import {joystickVector} from "./museum-input.mjs";
import {Ball, Piece, row} from "./WinterGift.jsx";

const sides = [-1,1];
const palette = ["#ff91b4","#fff9df","#cba2ff","#ffbe58"];
const stops = [[-2.25,4],[2.25,-1],[-2.25,-6],[2.25,-11]];
const brass = "#dfaa61";
const fabric = "#b63d63", hair = "#562c2a", cream = "#fff4dd";

function Girl({control, still, onNear}) {
  const body = useRef(), coat = useRef(), legs = useRef([]), arms = useRef([]);
  const step = useRef(0), near = useRef(-1), curls=useRef(), knees=useRef([]);
  useEffect(()=>body.current.traverse(obj=>{if(obj.isMesh)obj.castShadow=true;}),[]);
  useFrame(({camera}, delta)=>{
    const dt = Math.min(delta,.09);
    const {keys, stick} = control;
    const held = (...codes)=>Number(codes.some(k=>keys.has(k)));
    control.angle += (held("KeyQ")-held("KeyE"))*dt*1.7;
    const sin = Math.sin(control.angle), cos = Math.cos(control.angle);
    const x = stick.x + held("KeyD","ArrowRight") - held("KeyA","ArrowLeft");
    const y = stick.y + held("KeyW","ArrowUp") - held("KeyS","ArrowDown");
    const length = Math.max(1, Math.hypot(x,y));
    const dx = (x*cos-y*sin)/length, dz = (-x*sin-y*cos)/length;
    const p = body.current.position;
    const beforeX = p.x, beforeZ = p.z;
    p.x = THREE.MathUtils.clamp(p.x+dx*dt*2.05,-1.68,1.68);
    p.z = THREE.MathUtils.clamp(p.z+dz*dt*2.05,-13.4,8.4);
    const distance = Math.hypot(beforeX-p.x,beforeZ-p.z);
    if (x || y) {
      const diff = Math.atan2(-dx,-dz)-body.current.rotation.y;
      body.current.rotation.y += Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(dt*13,1);
    }
    control.x=p.x;
    control.z=p.z;
    const previousStep=Math.floor(step.current/Math.PI);
    step.current += distance*5.4;
    control.audio?.update(p.z,previousStep!==Math.floor(step.current/Math.PI));
    const swing = !still && distance ? Math.sin(step.current)*.46 : 0;
    coat.current.position.y = Math.abs(swing)*.052;
    coat.current.rotation.y = swing*.105;
    curls.current.rotation.z = swing*.095;
    sides.forEach((s,i)=>{
      legs.current[i].rotation.x = s*swing;
      knees.current[i].rotation.x = swing ? -.47*Math.max(0,s*Math.cos(step.current)) : 0;
      arms.current[i].rotation.x = -s*swing*.78;
    });
    const id = p.z < -12.35 ? 4 : stops.findIndex(([a,b])=>Math.hypot(a-p.x,b-p.z)<3.14);
    if(id!==near.current){near.current=id;onNear(id);}
    const radius = camera.aspect<.8 ? 4.95 : 3.85;
    camera.position.set(p.x+radius*sin,2.36,p.z+radius*cos);
    camera.lookAt(p.x,1.22,p.z);
  });
  return <group ref={body} position={[0,0,8]}>
    <mesh position={[0,.006,0]} rotation={[-Math.PI/2,0,0]} scale={[.36,.24,1]}>
      <circleGeometry args={[1,32]}/><meshBasicMaterial transparent opacity={.28} color="#2a111f" depthWrite={false}/>
    </mesh>
    <group ref={coat}>
      {sides.map((s,i)=><group key={s}>
        <group ref={el=>legs.current[i]=el} position={[s*.115,.74,0]}>
          <Piece kind="pillar" p={[0,-.31,0]} s={[.081,.62,.083]} c="#372c43"/>
          <group ref={el=>knees.current[i]=el} position={[0,-.34,0]}>
          <Piece kind="pillar" p={[0,-.17,0]} s={[.098,.33,.104]} c="#623535"/>
          <Ball p={[0,-.305,-.04]} s={[.109,.095,.169]} c="#43242a"/>
          <Ball p={[0,-.03,0]} s={[.106,.036,.113]} c={cream}/></group>
        </group>
        <group ref={el=>arms.current[i]=el} position={[s*.206,1.22,0]} rotation={[0,0,s*.14]}>
          <Ball p={[0,-.22,0]} s={[.093,.295,.106]} c={fabric}/>
          <Ball p={[0,-.442,0]} s={[.097,.065,.11]} c={cream}/>
          <Ball p={[0,-.526,0]} s={[.077,.104,.086]} c="#702942"/>
        </group>
      </group>)}
      <mesh position={[0,.756,0]} scale={[1,1,.82]}>
        <cylinderGeometry args={[.188,.362,.49,32]}/>
        <meshStandardMaterial color={fabric}/>
      </mesh>
      <Ball p={[0,.526,0]} s={[.37,.052,.31]} c={cream}/>
      <Ball p={[0,1.1,0]} s={[.244,.271,.19]} c={fabric}/>
      <Ball p={[0,.988,0]} s={[.233,.063,.194]} c="#81213d"/>
      <Ball p={[0,1.307,0]} s={[.285,.095,.23]} c={cream}/>
      <Ball p={[0,1.55,-.038]} s={[.218,.245,.216]} c="#ffd1b4"/>
      <Ball p={[0,1.52,.086]} s={[.254,.287,.207]} c={hair}/>
      {sides.map(s=><group key={s}>
        <Ball p={[s*.087,1.56,-.238]} s={[.021,.029,.02]} c="#33202c"/>
        <Ball p={[s*.126,1.501,-.207]} s={[.036,.019,.015]} c="#ee8b83"/>
        <Ball p={[s*.198,1.54,-.076]} s={[.06,.239,.12]} c={hair}/>
        <Ball p={[s*.084,1.428,.288]} r={[0,0,s*.3]} s={[.11,.067,.049]} c="#eb5671"/>
      </group>)}
      <group ref={curls} position={[0,1.44,.196]}>
        {row(13,i=>{
          const x=(i-6)*.029;
          const curve=new THREE.CatmullRomCurve3([
            new THREE.Vector3(x,.16,0),new THREE.Vector3(x*.89,-.04,.046),
            new THREE.Vector3(x*1.27,-.27,.04+.022*Math.sin(i)),
            new THREE.Vector3(x*.94,-.44,.086),
            new THREE.Vector3(x*1.16,-.56+.047*Math.sin(i),.047)
          ]);
          return <mesh><tubeGeometry args={[curve,14,.033,6,false]}/>
            <meshStandardMaterial color={i%3===1?"#68342b":"#492520"} roughness={.47}/>
          </mesh>;
        })}
      </group>
      {row(3,i=><Ball p={[0,.82-i*.119,-.22-i*.031]} s={.021} c={brass}/>)}
      <mesh position={[0,1.5,-.25]} rotation={[0,0,-Math.PI*.8]}>
        <torusGeometry args={[.042,.007,6,14,Math.PI*.6]}/>
        <meshStandardMaterial color="#873d46"/>
      </mesh>
      <Ball p={[0,1.43,.32]} s={.046} c={brass}/>
      <Ball p={[0,1.73,0]} s={[.275,.193,.274]} c="#dd537a"/>
      <Ball p={[0,1.684,0]} s={[.289,.067,.288]} c={cream}/>
      <Ball p={[0,1.934,0]} s={.087} c={cream}/>
    </group>
  </group>;
}

function Companion({control,still}){
  const cat=useRef(),tail=useRef(),feet=useRef(),phase=useRef(0);
  useFrame(({clock},dt)=>{
    const p=cat.current.position;
    const dx=THREE.MathUtils.clamp(control.x+.68,-1.77,1.77)-p.x;
    const dz=control.z+.32-p.z;
    const gap=Math.hypot(dx,dz);
    if(gap>.025){
      const f=1-Math.exp(-dt*5);
      p.x+=dx*f;
      p.z+=dz*f;
      phase.current+=gap*f*10;
      const angle=Math.atan2(-dx,-dz)-cat.current.rotation.y;
      cat.current.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*f;
    }
    if(still)return;
    tail.current.rotation.z=.37*Math.sin(clock.elapsedTime*2);
    feet.current.children.forEach((foot,i)=>{
      foot.rotation.x=gap>.03?Math.sin(phase.current)*(i===0||i===3?1:-1)*.55:0;
    });
  });
  return <group ref={cat} position={[.68,0,8.32]}>
    <Ball p={[0,.26,0]} s={[.126,.142,.265]} c={cream}/>
    <group ref={tail} position={[0,.29,.19]}>
      <Ball p={[0,.13,.094]} s={[.043,.237,.044]} r={[.51,0,0]} c={cream}/>
    </group>
    <group ref={feet}>{row(4,i=><group position={[i%2?.077:-.077,.21,i<2?.142:-.142]}>
      <Ball p={[0,-.091,0]} s={[.041,.12,.048]} c={cream}/>
    </group>)}</group>
    <Ball p={[0,.343,-.19]} s={[.151,.061,.144]} c={fabric}/>
    <Ball p={[0,.455,-.21]} s={[.163,.151,.14]} c={cream}/>
    {sides.map(s=><group key={s}>
      <Piece kind="cone" p={[s*.101,.594,-.21]} r={[0,0,-s*.28]} s={[.064,.156,.063]} c={cream}/>
      <Ball p={[s*.063,.46,-.337]} s={[.016,.022,.013]} c="#122932"/>
    </group>)}
    <Ball p={[0,.43,-.35]} s={.014} c="#bd6875"/>
  </group>;
}

export default function GardenWalk({exit, still, wishes}) {
  const control=useRef({keys:new Set(),stick:{x:0,y:0},angle:0,x:0,z:8,audio:null}).current;
  const [high,quality]=useState(()=>!matchMedia("(pointer: coarse), (max-width: 760px)").matches);
  const [sound,setSound]=useState(false);
  const [near,setNear]=useState(-1);
  const [selected,pick]=useState(-1);
  const dial=useRef(), pad=useRef(), drag=useRef();
  useEffect(()=>()=>control.audio?.close(),[control]);
  function toggleSound(){
    if(control.audio){
      control.audio.close();
      control.audio=null;
    }else control.audio=gardenAudio();
    setSound(!!control.audio);
  }
  function release(){
    control.stick={x:0,y:0};
    pad.current=null;
    if(dial.current)dial.current.style.transform="";
  }
  function steer(e){
    if(pad.current!==e.pointerId)return;
    const v=joystickVector(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect());
    control.stick=v;
    dial.current.style.transform="translate("+v.x*32+"px,"+(-v.y*32)+"px)";
  }
  useEffect(()=>{
    function down(e){
      if(e.altKey || e.metaKey || e.ctrlKey)return;
      if(e.code==="Escape")exit();
      if(e.code.startsWith("Arrow"))e.preventDefault();
      control.keys.add(e.code);
    }
    const up=e=>control.keys.delete(e.code);
    const reset=()=>{control.keys.clear();release();drag.current=null;};
    window.addEventListener("keydown",down);
    window.addEventListener("keyup",up);
    window.addEventListener("blur",reset);
    return ()=>{
      window.removeEventListener("keydown",down);
      window.removeEventListener("keyup",up);
      window.removeEventListener("blur",reset);
    };
  },[control,exit]);
  return <section className="walk" aria-label="Прогулка по саду">
    <div className="viewport" onPointerDown={e=>{
      if(drag.current)return;
      drag.current={id:e.pointerId,x:e.clientX};
      e.target.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{
      if(drag.current?.id!==e.pointerId)return;
      control.angle-=(e.clientX-drag.current.x)*.008;
      drag.current.x=e.clientX;
    }} onLostPointerCapture={()=>drag.current=null}>
      <Canvas shadows={high?"percentage":false} camera={{fov:55,near:.06,far:65}} dpr={[1,high?1.5:1]}>
        <Conservatory {...{high,still,stops,palette,pick,selected}}/>
        <Girl control={control} still={still} onNear={setNear}/>
        <Companion control={control} still={still}/>
      </Canvas>
    </div>
    <button className="leave" onClick={exit}>← Назад</button>
    <div className="garden-settings">
      <button aria-pressed={high} onClick={()=>quality(!high)}>Графика · {high?"Макс":"Эко"}</button>
      {typeof AudioContext!=="undefined" && <button aria-pressed={sound} onClick={toggleSound}>{sound?"Звук вкл":"Звук выкл"}</button>}
    </div>
    <div className="guide" role="status">
      {selected===4?"Арина, пусть в твоей жизни всегда будет место, где твоему сердцу спокойно. 🤍":selected!==-1?wishes[selected]:<><strong>Сад тихих чудес</strong><br/>
        <span className="keys">WASD или стрелки · Поворот мышью · Подойди к цветам</span>
        <span className="touch">Подойди к цветам с помощью джойстика. Проведи пальцем, чтобы повернуться.</span></>}
    </div>
    <div className="stick" aria-label="Направление движения" onPointerDown={e=>{
      if(pad.current!=null)return;
      pad.current=e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);steer(e);
    }} onPointerMove={steer} onLostPointerCapture={release} onPointerCancel={release} onPointerUp={release}>
      <div ref={dial}>✧</div>
    </div>
    {near!==-1 && <button className="wish primary" onClick={()=>pick(near)}>{near===4?"✉ Открыть письмо":"✿ Пожелание"}</button>}
  </section>;
}
