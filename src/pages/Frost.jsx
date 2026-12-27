import React,{useEffect,useMemo,useRef} from "react";
import * as THREE from "three";

function render(canvas,frost,update){
  const ctx=canvas.getContext("2d");
  if(!update?.length){
    ctx.globalCompositeOperation="source-over";
    ctx.clearRect(0,0,960,600);
    ctx.fillStyle="#e0f4ffe0";
    ctx.fillRect(0,0,960,600);
    ctx.globalCompositeOperation="destination-out";
    ctx.lineCap="round";
    ctx.lineWidth=23;
  }
  const data=update??frost.points;
  ctx.beginPath();
  for(let i=0;i<data.length;i+=4){
    ctx.moveTo(data[i],data[i+1]);
    ctx.lineTo(data[i+2],data[i+3]);
  }
  ctx.stroke();
}

function watch(canvas,frost,refresh){
  const draw=data=>{render(canvas,frost,data);refresh?.()};
  draw(null);
  frost.listeners.add(draw);
  return ()=>frost.listeners.delete(draw);
}

export function WindowArt({frost}){
  const map=useMemo(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=960;canvas.height=600;
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
    return texture;
  },[]);
  useEffect(()=>{
    const off=watch(map.image,frost,()=>{map.needsUpdate=true});
    return ()=>{off();map.dispose()};
  },[map,frost]);
  return <mesh position={[0,1.58,.054]}>
    <planeGeometry args={[4,2.5]}/>
    <meshBasicMaterial transparent opacity={.47} map={map} depthWrite={false}/>
  </mesh>;
}

export default function Frost({visit,close}){
  const canvas=useRef(),active=useRef(),pending=useRef([]);
  const {frost,draw}=visit;
  const send=useRef(draw);
  send.current=draw;
  function flush(){
    if(pending.current.length)send.current(pending.current.splice(0));
  }
  useEffect(()=>{
    const off=watch(canvas.current,frost);
    const timer=setInterval(flush,80);
    return ()=>{clearInterval(timer);off();flush()};
  },[frost]);
  function trace(e){
    const box=e.currentTarget.getBoundingClientRect();
    const x=Math.round(Math.max(0,Math.min(960,(e.clientX-box.left)*960/box.width)));
    const y=Math.round(Math.max(0,Math.min(600,(e.clientY-box.top)*600/box.height)));
    if(e.type==="pointerdown"){
      e.currentTarget.setPointerCapture(e.pointerId);
      active.current={id:e.pointerId,x,y};
    }
    const last=active.current;
    if(last?.id!==e.pointerId)return;
    const segment=[last.x,last.y,x,y];
    last.x=x;last.y=y;
    if(visit.sharedHome)render(canvas.current,frost,segment);
    pending.current.push(...segment);
    if(!visit.sharedHome||pending.current.length>=96)flush();
  }
  return <section className="frost">
    <p>{visit.activity==="window"?"Рисуем вдвоём ♡":"Нарисуй что-нибудь на запотевшем стекле"}</p>
    <canvas width="960" height="600" ref={canvas} aria-label="Запотевшее стекло"
      style={{backgroundImage:"url("+import.meta.env.BASE_URL+"assets/garden/forest.jpg)"}}
      onPointerDown={trace} onPointerMove={trace} onLostPointerCapture={()=>{active.current=null;flush()}}/>
    <div><button onClick={()=>{pending.current=[];draw([])}}>Стереть</button>
      <button onClick={()=>{flush();close()}}>Готово</button></div>
  </section>;
}
