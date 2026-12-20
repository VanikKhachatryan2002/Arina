import React,{useCallback,useEffect,useRef,useState} from "react";
import {Canvas,useFrame} from "@react-three/fiber";
import * as THREE from "three";
import {Walker,HouseCat} from "./GardenCharacters.jsx";
import CottageInterior from "./CottageInterior.jsx";
import {joystickVector} from "./museum-input.mjs";
import {free,nearby,route,stops} from "./cottage-navigation.mjs";
import {cottageAudio} from "./cottage-audio.mjs";
import "../styles/cottage.css";

const damp=THREE.MathUtils.damp;
const clamp=THREE.MathUtils.clamp;
function turn(current,goal,f){
  const delta=goal-current;
  return current+Math.atan2(Math.sin(delta),Math.cos(delta))*f;
}
function FloorShadow({width}){
  return <mesh position={[0,.022,0]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[width,.69]}/>
    <shaderMaterial transparent depthWrite={false}
      vertexShader={`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
      fragmentShader={`varying vec2 v;void main(){gl_FragColor=vec4(.07,.03,.02,.58*(1.-smoothstep(.0,.5,length(v-.5))));}`}/>
  </mesh>;
}

function Residents({c,still,mode,ready,onReady,onNear,onAction,onCat}){
  const girl=useRef(),cat=useRef(),frames=useRef(0),last=useRef();
  const focus=useRef(new THREE.Vector3(0,1.17,2));
  useFrame(({camera,clock},delta)=>{
    const dt=Math.min(delta,.074),t=clock.elapsedTime;
    if(frames.current<2&&++frames.current===2)onReady(true);
    const sit=mode==="sofa",lie=mode==="bed",reading=mode==="book";
    const resting=sit||lie||reading;
    const movable=ready&&!mode;
    const key=(...keys)=>Number(keys.some(k=>c.keys.has(k)));
    let dx=0,dz=0;
    if(movable){
      c.yaw+=(key("KeyQ")-key("KeyE"))*1.7*dt;
      const u=c.stick.x+key("KeyD","ArrowRight")-key("KeyA","ArrowLeft");
      const v=c.stick.y+key("KeyW","ArrowUp")-key("KeyS","ArrowDown");
      const div=Math.max(1,Math.hypot(u,v));
      const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw);
      if(u||v){
        c.path=[];
        dx=(u*cos-v*sin)/div;dz=(-v*cos-u*sin)/div;
      }else if(c.path.length){
        const next=c.path[0],a=next.x-c.x,b=next.z-c.z;
        const dist=Math.hypot(a,b);
        if(dist<.025){
          c.x=next.x;c.z=next.z;
          c.path.shift();
          if(!c.path.length)onAction(c.target);
        }else{
          const scale=Math.max(dist,dt*1.86);
          dx=a/scale;dz=b/scale;
        }
      }
    }
    const oldX=c.x,oldZ=c.z;
    if(c.path.length){
      c.x+=dx*dt*1.86;c.z+=dz*dt*1.86;
    }else{
      if(free(c.x+dx*dt*1.86,c.z))c.x+=dx*dt*1.86;
      if(free(c.x,c.z+dz*dt*1.86))c.z+=dz*dt*1.86;
    }
    const dist=Math.hypot(c.x-oldX,c.z-oldZ);
    c.phase+=dist*4.55;c.speed=dist/Math.max(dt,.001)/1.86;
    const near=nearby(c.x,c.z);
    if(near!==last.current){onNear(near);last.current=near;}
    const actor=girl.current;
    if(dx||dz)c.facing=Math.atan2(-dx,-dz);
    const f=still?1:1-Math.exp(-dt*6);
    c.seat=THREE.MathUtils.lerp(c.seat,sit||reading?1:0,f);
    const pose=sit?[-3.7,-.29,-1.36,0]:lie?[4.13,.89,2.81,0]:reading?[4.77,-.33,-3.38,Math.PI-.55]:[c.x,0,c.z,c.facing];
    actor.position.lerp(c.destination.set(...pose.slice(0,3)),f);
    actor.rotation.order="YXZ";
    actor.rotation.y=turn(actor.rotation.y,pose[3],f);
    actor.rotation.x=THREE.MathUtils.lerp(actor.rotation.x,lie?Math.PI/2:0,f);

    const kitten=cat.current,p=kitten.position;
    const sleeping=resting || (t>c.awakeUntil && Math.hypot(c.x+3.5,c.z+3)<1.4 && !dist);
    const goal=sit?[-3,.56,-1.45]:lie?[4.82,.74,3.5]:reading?[4.05,.03,-2.59]:
      sleeping?[-4.42,.024,-3.04]:[c.x+.65,0,c.z+.28];
    if(!resting&&!free(goal[0],goal[2])){
      const [x,z]=[[-.6,.2],[0,-.6],[0,.6],[.6,0],[0,0]].find(([x,z])=>free(c.x+x,c.z+z));
      goal[0]=c.x+x;goal[2]=c.z+z;
    }
    const a=goal[0]-p.x,b=goal[2]-p.z,gap=Math.hypot(a,b);
    const pace=still?1:1-Math.exp(-dt*4);
    c.catSpeed=Math.min(1,gap*3);c.catPhase+=gap*pace*12;
    c.jump=resting?Math.min(1,c.jump+dt*1.75):0;
    p.x+=a*pace;p.z+=b*pace;
    p.y=damp(p.y,goal[1],8,dt);
    kitten.position.y=p.y;
    kitten.children[0].position.y=still?0:.38*Math.sin(c.jump*Math.PI);
    kitten.rotation.y=turn(kitten.rotation.y,gap>.08?Math.atan2(-a,-b):sleeping?1.4:Math.atan2(p.x-c.x,p.z-c.z),pace);
    c.curl=damp(c.curl,sleeping&&gap<.23?1:0,4,dt);
    c.pet=t<c.petUntil?1:0;
    c.now=t;

    const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw);
    const radius=camera.aspect<.78?4.15:3.48;
    // Keep the camera on the inside of all four walls.
    const limit=(pos,direction,wall)=>Math.abs(direction)<.001?Infinity:(Math.sign(direction)*wall-pos)/direction;
    const r=Math.min(radius,limit(c.x,sin,6.18),limit(c.z,cos,5.34));
    let view=[c.x+r*sin,Math.min(3.72,2.15+c.pitch+(radius-r)*.57),c.z+r*cos];
    let look=[c.x,1.11,c.z];
    if(sit){view=[-1.35,1.59,-3.86];look=[-3.48,.96,-1.41];}
    if(lie){view=camera.aspect<.85?[3.96,3.77,2.63]:[1.84,3.25,3.27];look=[4.36,.8,3.69];}
    if(reading){view=[3.22,1.55,-.72];look=[4.72,1,-3.4];}
    if(mode==="kitchen"){view=[-4.08,1.66,1.6];look=[-5.88,1.23,2.2];}
    const ease=still||frames.current<2?1:1-Math.exp(-dt*(resting?2.1:9));
    camera.position.lerp(c.destination.set(...view),ease);
    focus.current.lerp(c.destination.set(...look),ease);
    camera.lookAt(focus.current);
  });
  return <>
    <group ref={girl} position={[0,0,2]}>
      {!["sofa","bed","book"].includes(mode)&&<FloorShadow width={.93}/>}
      <Walker control={c} still={still} home/>
    </group>
    <group ref={cat} position={[.65,0,2.28]} onClick={e=>{e.stopPropagation();if(e.delta<6)onCat();}}>
      <group><HouseCat control={c} still={still}/></group>
      <FloorShadow width={.59}/>
    </group>
  </>;
}

function Frost({close}){
  const canvas=useRef(),active=useRef();
  function reset(){
    const ctx=canvas.current.getContext("2d");
    ctx.globalCompositeOperation="source-over";
    ctx.fillStyle="#e0f4ffe0";ctx.clearRect(0,0,960,600);ctx.fillRect(0,0,960,600);
    ctx.globalCompositeOperation="destination-out";ctx.lineCap="round";ctx.lineWidth=23;
  }
  useEffect(reset,[]);
  function draw(e){
    if(active.current!==e.pointerId)return;
    const bounds=e.currentTarget.getBoundingClientRect(),ctx=canvas.current.getContext("2d");
    const x=(e.clientX-bounds.x)*960/bounds.width,y=(e.clientY-bounds.y)*600/bounds.height;
    if(e.type==="pointerdown"){ctx.beginPath();ctx.moveTo(x,y);}
    ctx.lineTo(x,y);ctx.stroke();
  }
  return <section className="frost">
    <p>Нарисуй что-нибудь на запотевшем стекле</p>
    <canvas width="960" height="600" ref={canvas} aria-label="Запотевшее стекло"
      style={{backgroundImage:"url("+import.meta.env.BASE_URL+"assets/garden/forest.jpg)"}}
      onPointerDown={e=>{active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);draw(e);}}
      onPointerMove={draw} onLostPointerCapture={()=>active.current=null}/>
    <div><button onClick={reset}>Стереть</button><button onClick={close}>Готово</button></div>
  </section>;
}

export default function CottageWalk({ready,onReady,still,exit,garden,openCard,card}){
  const c=useRef({x:0,z:2,yaw:0,facing:0,pitch:0,stick:{x:0,y:0},keys:new Set(),path:[],
    phase:0,catPhase:0,speed:0,catSpeed:0,curl:0,jump:0,seat:0,now:0,awakeUntil:0,petUntil:0,
    destination:new THREE.Vector3()}).current;
  const [mode,setMode]=useState(null),[near,onNear]=useState(null);
  const [night,time]=useState(true),[lamps,light]=useState(true),[sound,mute]=useState(false);
  const [drink,make]=useState(null),[purr,pet]=useState(false),[target,travel]=useState(null);
  const knob=useRef(),pointer=useRef(),drag=useRef(),audio=useRef(),timer=useRef();
  const stop=useCallback(()=>{
    c.keys.clear();c.stick={x:0,y:0};pointer.current=null;drag.current=null;
    if(knob.current)knob.current.style.transform="";
  },[c]);
  const close=()=>{stop();setMode(null);};
  const petCat=()=>{
    if(card!==null)return;
    c.petUntil=c.now+2.7;c.awakeUntil=c.now+7;
    audio.current?.purr();pet(true);clearTimeout(timer.current);timer.current=setTimeout(()=>pet(false),2700);
  };
  const onAction=key=>{
    stop();c.path=[];travel(null);
    if(key==="garden")return garden();
    if(key==="gift")return openCard("box");
    if(key==="book")openCard(3);
    setMode(key);
  };
  function go(key){
    close();
    c.path=route(c.x,c.z,key);
    c.target=key;travel(key);
  }
  function toggle(){
    if(audio.current){audio.current.close();audio.current=null;}
    else audio.current=cottageAudio();
    mute(!!audio.current);
  }
  useEffect(()=>()=>{audio.current?.close();clearTimeout(timer.current);},[]);
  useEffect(()=>{
    function down(e){
      if(card!==null||!ready||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.code==="Escape"){if(mode)close();else exit();return;}
      if(mode)return;
      if(e.code==="KeyE"&&near&&!e.repeat){onAction(near);return;}
      if(e.code.startsWith("Arrow"))e.preventDefault();
      if(/^(Key[WASD]|Arrow)/.test(e.code))travel(null);
      c.keys.add(e.code);
    }
    const up=e=>c.keys.delete(e.code);
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",stop);
    return ()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",stop);};
  },[ready,card,mode,near,exit,stop,c]);
  function steer(e){
    if(pointer.current!==e.pointerId)return;
    const v=joystickVector(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect());
    c.stick=v;knob.current.style.transform="translate("+v.x*32+"px,"+(-v.y*32)+"px)";
  }
  const resting=["sofa","bed","book"].includes(mode);
  return <section className="walk cottage" aria-label="Твой уютный дом">
    <div className="viewport" onPointerDown={e=>{
      if(mode||drag.current)return;
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};
      e.target.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{
      const d=drag.current;if(!d||d.id!==e.pointerId)return;
      c.yaw-=(e.clientX-d.x)*.008;c.pitch=clamp(c.pitch+(e.clientY-d.y)*.004,-.46,.86);
      d.x=e.clientX;d.y=e.clientY;
    }} onLostPointerCapture={()=>drag.current=null}>
      <Canvas camera={{position:[0,2.4,5.1],fov:59,near:.035,far:40}} dpr={[1,1.35]}
        shadows={matchMedia("(pointer:coarse)").matches?false:"percentage"}>
        <CottageInterior {...{night,lamps,drink,still}}/>
        <Residents {...{c,still,mode:card!==null&&!resting?"card":mode,ready,onReady,onNear,onAction,onCat:petCat}}/>
      </Canvas>
    </div>
    {ready&&card===null&&<>
      {!mode&&<>
        <button className="leave" onClick={exit}>← Назад</button>
        <div className="garden-settings">
          <button onClick={()=>time(!night)}>{night?"День":"Ночь"}</button>
          <button aria-pressed={lamps} onClick={()=>light(!lamps)}>Свет</button>
          {(window.AudioContext||window.webkitAudioContext)&&<button aria-pressed={sound} onClick={toggle}>{sound?"Звук вкл":"Звук выкл"}</button>}
        </div>
        <div className="guide" role="status">{purr?"Мур-р-р…":target?stops[target][0]:
          <><strong>Твой уютный дом</strong><br/><span>Выбери «Куда пойти?» или подойди поближе</span></>}</div>
        <div className="stick" onPointerDown={e=>{
          if(pointer.current!=null)return;
          travel(null);c.path=[];pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);steer(e);
        }} onPointerMove={steer} onLostPointerCapture={()=>{
          c.stick={x:0,y:0};pointer.current=null;if(knob.current)knob.current.style.transform="";
        }}><div ref={knob}>✧</div></div>
        <div className="home-actions">
          <button onClick={petCat} aria-label="Позвать и погладить котика">🐾 Котик</button>
          <button onClick={()=>{stop();c.path=[];travel(null);setMode("menu")}}>Куда пойти?</button>
          {near&&!target&&<button className="primary" onClick={()=>go(near)}>{stops[near][0]}</button>}
        </div>
      </>}
      {mode==="menu"&&<div className="cottage-menu">
        <h2>Куда пойти?</h2>
        {Object.entries(stops).map(([key,[title]])=><button key={key} onClick={()=>go(key)}>{title}</button>)}
        <button onClick={close}>Закрыть</button>
      </div>}
      {resting&&<div className="quiet">
        <p>Арина, здесь можно просто отдохнуть.<br/>Никуда не нужно спешить. Побудь здесь столько, сколько захочешь. 🤍</p>
        <button onClick={close}>Встать</button>
        <button onClick={petCat}>{purr?"Мур-р-р…":"Погладить котика"}</button>
      </div>}
      {mode==="kitchen"&&<div className="quiet">
        <p>{drink==="tea"?"Ароматный чай для тебя":drink?"Какао готово. Осторожно, горячее!":"Чего хочется сегодня?"}</p>
        <button onClick={()=>make("cocoa")}>Какао</button>
        <button onClick={()=>make("tea")}>Чай</button>
        <button onClick={close}>Готово</button>
      </div>}
      {mode==="window"&&<Frost close={close}/>}
    </>}
  </section>;
}
