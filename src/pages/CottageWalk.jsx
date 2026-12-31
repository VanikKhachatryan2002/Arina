import NewYearSky,{showSeconds} from "./NewYearSky.jsx";
import FestiveHome from "./FestiveHome.jsx";
import Frost from "./Frost.jsx";
import React,{useCallback,useEffect,useRef,useState} from "react";
import {Canvas,useFrame} from "@react-three/fiber";
import * as THREE from "three";
import {Walker,HouseCat} from "./GardenCharacters.jsx";
import RunToggle from "./RunToggle.jsx";
import Emotions from "./Emotions.jsx";
import {together} from "./paired-motion.mjs";
import VisitPlayers from "./VisitPlayers.jsx";
import {VisitButton} from "./SharedVisit.jsx";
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

function Residents({visit,vanik,c,still,mode,ready,onReady,onNear,onAction,onCat}){
  const girl=useRef(),cat=useRef(),frames=useRef(0),last=useRef();
  const focus=useRef(new THREE.Vector3(0,1.17,2));
  useFrame(({camera,clock},delta)=>{
    const dt=Math.min(delta,.074),t=clock.elapsedTime;
    if(frames.current<2&&++frames.current===2)onReady(true);
    if(visit.pair?.type==="together"&&visit.pair.place==="home"&&!mode){
      together(visit.pair,girl.current,c,vanik,camera,still);
      focus.current.set(c.x,1.14,c.z);
      c.yaw=0;
      return;
    }
    const sit=mode==="sofa",lie=mode==="bed",reading=mode==="book";
    const resting=sit||lie||reading;
    const movable=ready&&!mode&&!visit.pair;
    const key=(...keys)=>Number(keys.some(k=>c.keys.has(k)));
    let dx=0,dz=0;
    const fast=c.run||key("ShiftLeft","ShiftRight");
    const stepLength=dt*(fast?3.32:1.86);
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
          const scale=Math.max(dist,stepLength);
          dx=a/scale;dz=b/scale;
        }
      }
    }
    const oldX=c.x,oldZ=c.z;
    if(c.path.length){
      c.x+=dx*stepLength;c.z+=dz*stepLength;
    }else{
      if(free(c.x+dx*stepLength,c.z))c.x+=dx*stepLength;
      if(free(c.x,c.z+dz*stepLength))c.z+=dz*stepLength;
    }
    const dist=Math.hypot(c.x-oldX,c.z-oldZ);
    c.phase+=dist*(fast?3.38:4.55);c.speed=dist/Math.max(dt,.001)/1.86;
    const near=nearby(c.x,c.z);
    if(near!==last.current){onNear(near);last.current=near;}
    const actor=girl.current;
    c.actor=actor;c.animal=cat.current;
    if(dx||dz)c.facing=Math.atan2(-dx,-dz);
    const f=still?1:1-Math.exp(-dt*6);
    c.seat=THREE.MathUtils.lerp(c.seat,sit||reading?1:0,f);
    const pose=sit?[vanik?-4.28:-3.7,vanik?-.36:-.29,-1.36,0]:lie?[vanik?3.66:4.38,.89,2.81,0]:reading?[4.77,-.33,-3.38,Math.PI-.55]:[c.x,0,c.z,c.facing];
    actor.position.lerp(c.destination.set(...pose.slice(0,3)),f);
    actor.rotation.order="YXZ";
    actor.rotation.y=turn(actor.rotation.y,pose[3],f);
    actor.rotation.x=THREE.MathUtils.lerp(actor.rotation.x,lie?Math.PI/2:0,f);

    const kitten=cat.current,p=kitten.position;
    const sleeping=resting || (t>c.awakeUntil && Math.hypot(c.x+3.5,c.z+3)<1.4 && !dist);
    const goal=vanik&&resting?(sit?[-4.48,.024,-2.74]:lie?[2.04,0,3.33]:[3.45,.03,-2.62]):sit?[-3,.56,-1.45]:lie?[4.82,.74,3.5]:reading?[4.05,.03,-2.59]:
      sleeping?[-4.42,.024,-3.04]:[c.x+(vanik?-.78:.65),0,c.z+.28];
    if(!resting&&!free(goal[0],goal[2])){
      const [x,z]=[[-.6,.2],[0,-.6],[0,.6],[.6,0],[0,0]].find(([x,z])=>free(c.x+x,c.z+z));
      goal[0]=c.x+x;goal[2]=c.z+z;
    }
    const a=goal[0]-p.x,b=goal[2]-p.z,gap=Math.hypot(a,b);
    const pace=still?1:1-Math.exp(-dt*4);
    c.catSpeed=Math.min(1,gap*3);c.catPhase+=gap*pace*12;
    c.jump=resting&&!vanik?Math.min(1,c.jump+dt*1.75):0;
    p.x+=a*pace;p.z+=b*pace;
    p.y=damp(p.y,goal[1],8,dt);
    kitten.position.y=p.y;
    kitten.children[0].position.y=still?0:.38*Math.sin(c.jump*Math.PI);
    const friend=visit.peer.current?.place==="home"?visit.peer.current.pose:null;
    const greet=friend&&Math.hypot(p.x-friend[5],p.z-friend[7])<2.6;
    const glance=greet?Math.atan2(p.x-friend[5],p.z-friend[7]):Math.atan2(p.x-c.x,p.z-c.z);
    kitten.rotation.y=turn(kitten.rotation.y,gap>.08?Math.atan2(-a,-b):sleeping?1.4:glance,pace);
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
    if(sit){view=[-3.83,1.53,-3.39];look=[-3.96,1.03,-1.39];}
    if(lie){view=[4.02,3.72,3.34];look=[4.02,.88,3.86];}
    if(reading){view=[3.22,1.55,-.72];look=[4.72,1,-3.4];}
    if(mode==="kitchen"){view=[-5.04,1.62,1.88];look=[-5.65,1.23,2.15];}
    if(mode==="window"){actor.rotation.y=0;actor.position.x=vanik?-.02:.93;}
    if(mode==="kitchen"){actor.rotation.y=Math.PI/2;actor.position.z=vanik?1.8:2.5;}
    if(!mode&&visit.place==="home"&&visit.peer.current&&camera.aspect<.85){
      // Keep nearby companions in frame in portrait without moving through walls.
      const offset=clamp((visit.peer.current.pose[0]-c.x)*.5,-.45,.45);
      look[0]+=offset;
    }
    if(mode==="fireworks"){
      // Dolly towards the clear pane just right of the middle mullion.
      const elapsed=(performance.now()-c.showStart)/1000;
      const push=still?0:1-THREE.MathUtils.smoothstep(elapsed,0,2.45);
      camera.position.set(1.285+push*.28,1.92+push*.14,-5.04+push*1.48);
      focus.current.set(1.285,1.92,-20);
      camera.lookAt(focus.current);
      camera.fov=50;
      camera.updateProjectionMatrix();
      return;
    }
    const wide=visit.place==="home"&&camera.aspect<.85&&!mode;
    const fov=(sit||lie)&&camera.aspect<.72?76:wide?Math.min(94,59+(.85-camera.aspect)*76):59;
    if(Math.abs(camera.fov-fov)>.01){
      camera.fov=damp(camera.fov,fov,9,dt);
      camera.updateProjectionMatrix();
    }
    const ease=still||frames.current<2?1:1-Math.exp(-dt*(resting?2.1:9));
    camera.position.lerp(c.destination.set(...view),ease);
    focus.current.lerp(c.destination.set(...look),ease);
    camera.lookAt(focus.current);
  });
  return <>
    <group ref={girl} position={[0,0,2]}>
      {!["sofa","bed","book"].includes(mode)&&<FloorShadow width={.93}/>}
      <Walker visit={visit} vanik={vanik} control={c} still={still} home/>
    </group>
    <group ref={cat} position={[.65,0,2.28]} onClick={e=>{e.stopPropagation();if(e.delta<6)onCat();}}>
      <group><HouseCat vanik={vanik} control={c} still={still}/></group>
      <FloorShadow width={.59}/>
    </group>
  </>;
}

export default function CottageWalk({visit,ready,onReady,still,exit,garden,drive,openCard,card}){
  const {vanik,night,lamps,light,drink,make,frost,holiday,celebrate,festive}=visit;
  const scene=useRef();
  const [photo,setPhoto]=useState(null);
  function snapshot(){
    const {gl,camera,scene:world}=scene.current;
    gl.render(world,camera);
    setPhoto(gl.domElement.toDataURL("image/jpeg",.92));
    setMode("photo");
  }
  const partner=visit.meeting?.place==="home"?visit.meeting.pose:null;
  const spot=useState(()=>{
    if(partner){
      const [x,,z]=partner;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1.4,1.4],[-1.4,-1.4],[2,0],[-2,0]]){
        if(free(x+dx,z+dz))return {x:x+dx,z:z+dz};
      }
    }
    return {x:vanik?-.85:0,z:2};
  })[0];
  const c=useRef({...spot,yaw:0,facing:0,pitch:0,stick:{x:0,y:0},keys:new Set(),path:[],
    phase:0,catPhase:0,speed:0,catSpeed:0,curl:0,jump:0,seat:0,now:0,awakeUntil:0,petUntil:0,
    destination:new THREE.Vector3()}).current;
  const [mode,setMode]=useState(null),[near,onNear]=useState(null);
  const [sound,mute]=useState(false);
  const activity=card==="candle"?null:card!==null&&mode!=="book"?"gift":["menu","season","photo","fireworks"].includes(mode)?null:mode;
  const rest=mode==="bed"||mode==="sofa"?mode:null;
  const joinLabel={window:"Рисовать вместе",bed:"Прилечь рядом",sofa:"Сесть рядом"};
  const nearbyPartner=visit.place==="home"&&visit.sharedHome?visit.activity:null;
  useEffect(()=>{
    if(visit.sharedHome)visit.send({type:"activity",value:activity});
  },[visit.sharedHome,visit.send,activity]);
  useEffect(()=>()=>visit.send({type:"activity",value:null}),[visit.send]);
  const [purr,pet]=useState(false),[target,travel]=useState(null);
  const knob=useRef(),pointer=useRef(),drag=useRef(),audio=useRef(),timer=useRef();
  const stop=useCallback(()=>{
    c.keys.clear();c.stick={x:0,y:0};pointer.current=null;drag.current=null;
    if(knob.current)knob.current.style.transform="";
  },[c]);
  const close=()=>{stop();setMode(null);};
  const [invitation,invite]=useState(0);
  const lastSpark=useRef(visit.spark);
  function watchShow(start){
    stop();c.path=[];travel(null);invite(0);
    c.showStart=start;c.showDelay=(start-performance.now())/1000;
    setMode("fireworks");
  }
  useEffect(()=>{
    if(mode!=="fireworks")return;
    const timer=setTimeout(()=>setMode(null),showSeconds*1000-(performance.now()-c.showStart));
    return ()=>clearTimeout(timer);
  },[mode,c]);
  useEffect(()=>{
    if(!visit.spark||visit.spark===lastSpark.current)return;
    lastSpark.current=visit.spark;
    if(mode==="fireworks"||!visit.seasonal||visit.place!=="home")return;
    invite(visit.spark);
    const timer=setTimeout(()=>invite(0),11500);
    return ()=>clearTimeout(timer);
  },[visit.spark]);
  const petCat=()=>{
    if(card!==null)return;
    c.petUntil=c.now+2.7;c.awakeUntil=c.now+7;
    if(!vanik)audio.current?.purr();pet(true);clearTimeout(timer.current);timer.current=setTimeout(()=>pet(false),2700);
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
      if(document.querySelector('dialog[open]')||card!==null||!ready||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.code==="Escape"){if(mode)close();else exit();return;}
      if(mode||visit.pair)return;
      if(e.code==="KeyE"&&near&&!e.repeat){onAction(near);return;}
      if(e.code.startsWith("Arrow"))e.preventDefault();
      if(/^(Key[WASD]|Arrow)/.test(e.code))travel(null);
      c.keys.add(e.code);
    }
    const up=e=>c.keys.delete(e.code);
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",stop);
    return ()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",stop);};
  },[ready,card,mode,near,exit,stop,c,visit.pair]);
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
      <Canvas onCreated={state=>{scene.current=state}} camera={{position:[0,2.4,5.1],fov:59,near:.035,far:40}} dpr={[1,1.35]}
        shadows={matchMedia("(pointer:coarse)").matches?false:"percentage"}>
        <CottageInterior {...{night,lamps,drink,still,frost}} showSky={mode==="fireworks"}/>
        {mode==="fireworks"&&<NewYearSky start={c.showStart} still={still}/>}
        <FestiveHome visit={visit} still={still} sofa={mode==="sofa"}/>
        <VisitPlayers visit={visit} c={c} home still={still}/>
        <Residents {...{visit,vanik,c,still,mode:card!==null&&!resting?"card":mode,ready,onReady,onNear,onAction,onCat:petCat}}/>
      </Canvas>
    </div>
    {ready&&card===null&&<>
      {!mode&&<>
        <button className="leave" onClick={exit}>← Назад</button>
        <div className="garden-settings">
          <button onClick={()=>light("night")}>{night?"День":"Ночь"}</button>
          <button aria-pressed={lamps} onClick={()=>light("lamps")}>Свет</button>
          {(window.AudioContext||window.webkitAudioContext)&&<button aria-pressed={sound} onClick={toggle}>{sound?"Звук вкл":"Звук выкл"}</button>}
        </div>
        <div className="guide" role="status">{purr?(vanik?"Пёс виляет хвостом!":"Мур-р-р…"):target?stops[target][0]:
          <><strong>Твой уютный дом</strong><br/><span>Выбери «Куда пойти?» или подойди поближе</span></>}
          <VisitButton visit={visit}/>
          {!!invitation&&<button className="join-rest" onClick={()=>watchShow(invitation)}>Смотреть салют вместе</button>}
          {visit.place==="home"&&<button className="join-rest" onClick={()=>visit.leave()}>Побыть в одиночестве</button>}
          {!target&&joinLabel[nearbyPartner]&&<button className="join-rest" onClick={()=>go(nearbyPartner)}>{joinLabel[nearbyPartner]}</button>}
          {nearbyPartner==="kitchen"&&<span>На кухне {drink==="tea"?"чай":drink?"какао":"готовят напиток"}</span>}
          {nearbyPartner==="book"&&<span>Читает письмо</span>}
          {nearbyPartner==="gift"&&<span>Открывает подарок</span>}</div>
        <div className="home-movement">
          <RunToggle control={c}/>
          <div className="stick" onPointerDown={e=>{
          if(pointer.current!=null)return;
          travel(null);c.path=[];pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);steer(e);
        }} onPointerMove={steer} onLostPointerCapture={()=>{
          c.stick={x:0,y:0};pointer.current=null;if(knob.current)knob.current.style.transform="";
        }}><div ref={knob}>✧</div></div>
        </div>
        <div className="home-actions">
          <button onClick={()=>{stop();c.path=[];travel(null);setMode("season")}}>{visit.present?"🎁 Тебе подарок":"✧ Новый год"}</button>
          <button onClick={petCat} aria-label={vanik?"Погладить пса":"Позвать и погладить котика"}>🐾 {vanik?"Пёс":"Котик"}</button>
          <button onClick={()=>{stop();c.path=[];travel(null);setMode("menu")}}>Куда пойти?</button>
          {near&&!target&&<button className="primary" onClick={()=>go(near)}>{stops[near][0]}</button>}
        </div>
      </>}
      {(!mode||rest)&&(!rest||!visit.role||visit.sharedHome)&&
        <Emotions visit={visit} place="home" rest={rest} stop={()=>{stop();c.path=[];travel(null)}}/>}
      {mode==="fireworks"&&<div className="sky-show">
        <button onClick={close}>← В домик</button>
        <div className="sky-greeting" style={{animationDelay:c.showDelay+"s"}}>
          <span>✧　2 0 2 7　✧</span>
          С Новым годом, Арина!
          <i>С теплом, Ваник ♡</i>
        </div>
      </div>}
      {mode==="present"&&<div className="cottage-menu">
        <h2>Подарок от {vanik?"Арины":"Ваника"}</h2>
        <p style={{fontSize:60,margin:0}}>🧣</p>
        <p>Тёплый шарф на случай долгих зимних прогулок.<br/>Береги себя ♡</p>
        <button onClick={close}>Спасибо</button>
      </div>}
      {mode==="photo"&&<div className="cottage-menu">
        <img src={photo} style={{maxWidth:"90%",maxHeight:"66dvh",marginTop:"auto"}} alt="Зимний вечер дома"/>
        <a style={{color:"#ffe0b9"}} download="winter-2027.jpg" href={photo}>Сохранить фотографию</a>
        <button onClick={()=>{setPhoto(null);close()}}>Закрыть</button>
      </div>}
      {mode==="season"&&<div className="cottage-menu">
        <h2>У новогодней ёлки</h2>
        <button className="show-start" onClick={()=>{watchShow(performance.now());celebrate("fireworks")}}>✧ Новогодний салют</button>
        {visit.present&&<button onClick={()=>{visit.receive(false);setMode("present")}}>Открыть подарок от {vanik?"Арины":"Ваника"}</button>}
        <button onClick={()=>{celebrate("ornaments");close()}}>{festive.ornaments===4?"Снять дополнительные шары":"Нарядить ёлку"}</button>
        {holiday&&<>
          <button onClick={()=>{close();holiday.show("gifts")}}>Семь подарков</button>
          <button onClick={()=>{close();holiday.show("letter")}}>Письмо Ваника</button>
          <button onClick={()=>{close();holiday.show("rose")}}>Зимняя роза</button>
          <button onClick={()=>{close();holiday.show("candle")}}>Свеча памяти</button>
          {holiday.musicButton}
        </>}
        {holiday?.rose&&!festive.rose&&visit.seasonal&&<button onClick={()=>{celebrate("rose");close()}}>Поделиться розой</button>}
        {(holiday?.rose||festive.rose)&&<button onClick={()=>{celebrate("water");close()}}>Полить розу</button>}
        {visit.seasonal&&visit.place==="home"&&<button onClick={()=>{celebrate("present");close()}}>Подарить подарок</button>}
        <button onClick={snapshot}>Сделать фото</button>
        <button onClick={close}>Закрыть</button>
      </div>}
      {mode==="menu"&&<div className="cottage-menu">
        <h2>Куда пойти?</h2>
        {Object.entries(stops).map(([key,[title]])=><button key={key} onClick={()=>go(key)}>{title}</button>)}
        <button onClick={drive}>Поездка по Еревану</button>
        <button onClick={close}>Закрыть</button>
      </div>}
      {resting&&!visit.pair&&<div className="quiet">
        <p>{vanik?"Ваник":"Арина"}, здесь можно просто отдохнуть.<br/>Никуда не нужно спешить. Побудь здесь столько, сколько захочешь. 🤍</p>
        {mode==="sofa"&&<button onClick={()=>celebrate("blanket")}>{festive.blanket?"Убрать плед":"Укрыть пледом"}</button>}
        <button onClick={close}>Встать</button>
        <button onClick={petCat}>{vanik?(purr?"Пёс радуется!":"Погладить пса"):purr?"Мур-р-р…":"Погладить котика"}</button>
      </div>}
      {mode==="kitchen"&&<div className="quiet">
        <p>{drink==="tea"?"Ароматный чай для тебя":drink?"Какао готово. Осторожно, горячее!":"Чего хочется сегодня?"}</p>
        <button onClick={()=>make("cocoa")}>Какао</button>
        <button onClick={()=>make("tea")}>Чай</button>
        <button onClick={close}>Готово</button>
      </div>}
      {mode==="window"&&<Frost visit={visit} close={close}/>}
    </>}
  </section>;
}
