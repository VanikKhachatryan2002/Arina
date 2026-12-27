import React, {useEffect, useRef, useState} from "react";
import {Canvas, useFrame} from "@react-three/fiber";
import * as THREE from "three";
import Emotions from "./Emotions.jsx";
import {together as performTogether} from "./paired-motion.mjs";
import VisitPlayers from "./VisitPlayers.jsx";
import {VisitButton} from "./SharedVisit.jsx";
import Conservatory from "./Conservatory.jsx";
import {gardenAudio} from "./garden-audio.mjs";
import {joystickVector} from "./museum-input.mjs";
import {Walker,Companion} from "./GardenCharacters.jsx";

const palette = ["#ff91b4","#fff9df","#cba2ff","#ffbe58"];
const stops = [[-2.25,4],[2.25,-1],[-2.25,-6],[2.25,-11]];
function Player({visit,vanik,control, still, onNear, onReady}) {
  const frames=useRef(0);
  const body = useRef(), near = useRef(-1);
  useFrame(({camera}, delta)=>{
    // Wait until the fully resolved canvas has rendered a frame.
    if(frames.current<2 && ++frames.current===2)onReady(true);
    const dt = Math.min(delta,.09);
    if(visit.pair?.type==="together"&&visit.pair.place==="garden"){
      performTogether(visit.pair,body.current,control,vanik,camera,still);
      control.angle=0;
      return;
    }
    const {keys, stick} = control;
    const held = (...codes)=>Number(codes.some(k=>keys.has(k)));
    control.angle += (held("KeyQ")-held("KeyE"))*dt*1.7;
    const sin = Math.sin(control.angle), cos = Math.cos(control.angle);
    const x = stick.x + held("KeyD","ArrowRight") - held("KeyA","ArrowLeft");
    const y = stick.y + held("KeyW","ArrowUp") - held("KeyS","ArrowDown");
    const length = Math.max(1, Math.hypot(x,y));
    const dx = (x*cos-y*sin)/length, dz = (-x*sin-y*cos)/length;
    const running=keys.has("ShiftLeft")||keys.has("ShiftRight")||control.running;
    const speed=running?2.93:1.53;
    const p = body.current.position;
    const beforeX = p.x, beforeZ = p.z;
    p.x = THREE.MathUtils.clamp(p.x+dx*dt*speed,-1.68,1.68);
    p.z = THREE.MathUtils.clamp(p.z+dz*dt*speed,-13.4,8.4);
    const distance = Math.hypot(beforeX-p.x,beforeZ-p.z);
    if (x || y) {
      const diff = Math.atan2(-dx,-dz)-body.current.rotation.y;
      body.current.rotation.y += Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(dt*13,1);
    }
    control.actor=body.current;
    control.x=p.x;
    control.z=p.z;
    const previousStep=Math.floor(control.phase/Math.PI);
    control.speed=distance/Math.max(dt,.001)/1.53;
    control.phase+=distance*(running?3.26:4.8);
    control.audio?.update(p.z,previousStep!==Math.floor(control.phase/Math.PI));
    const id = p.z < -12.35 ? 4 : stops.findIndex(([a,b])=>Math.hypot(a-p.x,b-p.z)<3.14);
    if(id!==near.current){near.current=id;onNear(id);}
    const radius = camera.aspect<.8 ? 4.45 : 3.5;
    camera.position.set(p.x+radius*sin,2.36+control.pitch,p.z+radius*cos);
    const guest=visit.peer.current;
    const together=guest?.place==="garden"&&camera.aspect<.85;
    const offset=together?THREE.MathUtils.clamp((guest.pose[0]-p.x)*.5,-.42,.42):0;
    camera.lookAt(p.x+offset,1.22,p.z);
    const fov=together?Math.min(88,55+(.85-camera.aspect)*60):55;
    if(Math.abs(camera.fov-fov)>.01){
      camera.fov=THREE.MathUtils.damp(camera.fov,fov,9,dt);
      camera.updateProjectionMatrix();
    }
  });
  return <group ref={body} position={[control.entryX,0,control.entryZ]}>
    <mesh position={[0,.006,0]} rotation={[-Math.PI/2,0,0]} scale={[.36,.24,1]}>
      <circleGeometry args={[1,32]}/><meshBasicMaterial transparent opacity={.28} color="#2a111f" depthWrite={false}/>
    </mesh>
    <Walker visit={visit} vanik={vanik} control={control} still={still}/>
  </group>;
}

export default function GardenWalk({visit,exit, still, wishes,ready,onReady}) {
  const pose=visit.meeting?.place==="garden"?visit.meeting.pose:null;
  const control=useRef({entryX:pose?pose[0]+(pose[0]>0?-1:1):visit.vanik?-.74:0,entryZ:pose?.[2]??8,keys:new Set(),stick:{x:0,y:0},angle:0,pitch:0,x:0,z:8,audio:null,phase:0,speed:0,catPhase:0,catSpeed:0,running:false}).current;
  const [running,setRunning]=useState(false);
  const [level,choose]=useState(()=>matchMedia("(pointer: coarse), (max-width:760px)").matches?1:2);
  const high=level===2;
  const eco=level===0;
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
      if(document.querySelector("dialog[open]"))return;
      if(e.altKey || e.metaKey || e.ctrlKey)return;
      if(e.code==="Escape")exit();
      if(!ready||visit.pair)return;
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
  },[control,exit,ready,visit.pair]);
  return <section className="walk" aria-label="Прогулка по саду">
    <div className="viewport" onPointerDown={e=>{
      if(drag.current)return;
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};
      e.target.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{
      if(drag.current?.id!==e.pointerId)return;
      control.angle-=(e.clientX-drag.current.x)*.008;
      control.pitch=THREE.MathUtils.clamp(control.pitch+(e.clientY-drag.current.y)*.004,-.42,1.05);
      drag.current.y=e.clientY;
      drag.current.x=e.clientX;
    }} onLostPointerCapture={()=>drag.current=null}>
      <Canvas shadows={high?"percentage":false} camera={{fov:55,near:.06,far:90}} dpr={[1,[1,1.32,1.65][level]]}
        gl={{antialias:true, powerPreference:"high-performance"}}>
        <Conservatory {...{high,eco,still,stops,palette,pick,selected}}/>
        <Player visit={visit} vanik={visit.vanik} control={control} still={still} onNear={setNear} onReady={onReady}/>
        <VisitPlayers visit={visit} c={control} still={still}/>
        <Companion visit={visit} vanik={visit.vanik} control={control} still={still}/>
      </Canvas>
    </div>
    {ready && <>
    <div className="garden-settings">
      <button onClick={()=>choose((level+1)%3)}>Графика · {["Эко","Выс.","Ультра"][level]}</button>
      {(window.AudioContext||window.webkitAudioContext) && <button aria-pressed={sound} onClick={toggleSound}>{sound?"Звук вкл":"Звук выкл"}</button>}
    </div>
    <div className="guide" role="status">
      {selected===4?"Арина, пусть в твоей жизни всегда будет место, где твоему сердцу спокойно. 🤍":selected!==-1?wishes[selected]:<><strong>Сад тихих чудес</strong><br/>
        <span className="keys">WASD или стрелки · Shift для бега · Поворот мышью</span>
        <span className="touch">Подойди к цветам с помощью джойстика. Проведи пальцем, чтобы повернуться.</span></>}
      <VisitButton visit={visit}/>
    </div>
    <Emotions visit={visit} place="garden" stop={()=>{control.keys.clear();release();drag.current=null}}/>
    <button className="run-toggle" title="Бег · Shift" aria-label="Бег" aria-pressed={running} onClick={()=>{
      control.running=!running;
      setRunning(!running);
    }}>{running?"Перейти на шаг":"Бежать"}</button>
    <div className="stick" aria-label="Направление движения" onPointerDown={e=>{
      if(pad.current!=null)return;
      pad.current=e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);steer(e);
    }} onPointerMove={steer} onLostPointerCapture={release} onPointerCancel={release} onPointerUp={release}>
      <div ref={dial}>✧</div>
    </div>
    {near!==-1 && <button className="wish primary" onClick={()=>pick(near)}>{near===4?"✉ Открыть письмо":"✿ Пожелание"}</button>}
    </>}
  </section>;
}
