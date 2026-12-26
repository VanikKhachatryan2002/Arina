import React,{Suspense,useEffect,useRef,useState} from "react";
import {Canvas,useFrame} from "@react-three/fiber";
import * as T from "three";
import {City} from "./YerevanCity.jsx";
import {Car} from "./YerevanCars.jsx";
import {Walker} from "./GardenCharacters.jsx";
import {VisitButton} from "./SharedVisit.jsx";
import {cars,spawn,traffic,trafficCount,sample,nearest,roads,stops,destination,step,delta,damp,clamp} from "./yerevan-road.mjs";
import "../styles/yerevan.css";

const lightNames=["Смена дня и ночи","Золотой закат","Ночной Ереван","Ясный день"];
const paint=["#f1c166","#efdfc5","#c53c58","#355478","#797371","#c5dfde","#f8e1b1","#775981"];
const keyMap={KeyW:"gas",ArrowUp:"gas",KeyS:"brake",ArrowDown:"brake",KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",Space:"stop"};
const clock=()=>Date.now()/1000;
function newCar(vanik){
  const car=spawn(vanik);
  return {...car,model:vanik?1:0,keys:{},assist:true,light:0,foot:false,person:{...car},
    walker:{speed:0,phase:0},last:0,look:car.yaw,world:{x:car.x,z:car.z},sky:{current:0}};
}
function motor(){
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  const osc=ctx.createOscillator(),volume=ctx.createGain(),filter=ctx.createBiquadFilter();
  osc.type="sawtooth";volume.gain.value=.02;filter.frequency.value=195;
  osc.connect(filter).connect(volume).connect(ctx.destination);osc.start();
  return {rev(speed){
    osc.frequency.setTargetAtTime(36+Math.abs(speed)*2.5,ctx.currentTime,.13);
    volume.gain.setTargetAtTime(.022+Math.abs(speed)*.002,ctx.currentTime,.13);
  },close:()=>ctx.close()};
}
function plot(canvas,car,peer){
  if(!canvas)return;
  const ctx=canvas.getContext("2d");
  ctx.save();ctx.clearRect(0,0,260,260);ctx.translate(130,130);
  ctx.rotate(-car.yaw);
  ctx.lineCap="round";
  for(const main of [false,true]){
    ctx.beginPath();
    for(const s of roads){
      if(s.main!==main||Math.abs(s.x-car.x)>245||Math.abs(s.z-car.z)>245)continue;
      ctx.moveTo(s.x-car.x,s.z-car.z);ctx.lineTo(s.x+s.dx*s.len-car.x,s.z+s.dz*s.len-car.z);
    }
    ctx.strokeStyle=main?"#f5bd70":"#727286";ctx.lineWidth=main?10:6;ctx.stroke();
  }
  if(peer){
    ctx.fillStyle="#ff7296";ctx.beginPath();ctx.arc(peer.x-car.x,peer.z-car.z,10,0,7);ctx.fill();
  }
  ctx.restore();ctx.fillStyle="#fff";ctx.strokeStyle="#513031";ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(130,111);ctx.lineTo(144,145);ctx.lineTo(130,139);ctx.lineTo(116,145);ctx.closePath();ctx.fill();ctx.stroke();
}
function place(group,p){
  if(!group)return;
  group.position.set(p.x,0,p.z);group.rotation.y=-p.yaw;
}
function packet(c){
  const p=c.person;
  return [c.x,c.z,c.yaw,c.speed,c.model,p.x,p.z,p.yaw,+c.foot,+c.brake,c.light].map(n=>Math.round(n*1000)/1000);
}
function remote(c,p,dt){
  const [x,z,yaw,speed,model,px,pz,turn,foot,brake,light]=p;
  const f=Math.hypot(x-c.x,z-c.z)>14?1:1-Math.exp(-14*dt);
  c.x+=(x-c.x)*f;c.z+=(z-c.z)*f;c.yaw+=delta(c.yaw,yaw)*f;
  c.speed=speed;c.model=model;c.light=light;c.brake=!!brake;
  if(!c.foot)Object.assign(c.person,{x:px,z:pz,yaw:turn});
  c.foot=!!foot;
  const a=c.person;
  c.walker.speed=Math.min(1,Math.hypot(a.x-px,a.z-pz)*5);
  c.walker.phase+=dt*c.walker.speed*9;
  a.x+=(px-a.x)*f;a.z+=(pz-a.z)*f;a.yaw+=delta(a.yaw,turn)*f;
}
function walk(c,dt){
  const p=c.person,k=c.keys;
  p.yaw+=((+!!k.right)-(+!!k.left))*dt*2.2;
  const speed=((+!!k.gas)-(+!!k.brake))*2.9;
  const x=p.x+Math.sin(p.yaw)*dt*speed,z=p.z-Math.cos(p.yaw)*dt*speed;
  const n=nearest(x,z);
  if(n.dist<n.s.width+2.1&&Math.hypot(x-c.x,z-c.z)>1.3){p.x=x;p.z=z}
  c.walker.speed=Math.min(1,Math.abs(speed));c.walker.phase+=dt*speed*4.4;
}
function World({c,peer,visit,garage,view,map,status,still,passenger,aboard,foot,guest,setGuest}){
  const body=useRef(),guestCar=useRef(),person=useRef(),guestPerson=useRef();
  const pool=useRef([]),focus=useRef(new T.Vector3()),cam=useRef(new T.Vector3());
  const lastMode=useRef("");
  useFrame(({camera,clock:timer},dt)=>{
    dt=Math.min(dt,.1);
    const time=clock(),msg=visit.peer.current;
    const same=visit.driving&&msg?.place==="city";
    if(same)remote(peer,msg.pose,dt);
    const next=same?peer.model+3*Number(peer.foot):-1;
    if(next!==guest)setGuest(next);
    const player=passenger&&same?peer:c;
    const target=player.foot?player.person:player;
    const rivals=[];
    for(let i=0;i<trafficCount;i++){
      const v=traffic(i,time);
      const dist=Math.hypot(target.x-v.x,target.z-v.z);
      if(dist<206)rivals.push({...v,dist,id:i});
    }
    rivals.sort((a,b)=>a.dist-b.dist);
    // Keep each visible traffic car's paint and silhouette stable.
    rivals.length=Math.min(rivals.length,pool.current.length);
    for(const group of pool.current){
      if(!group)continue;
      const v=rivals.find(v=>v.id===group.userData.carId);
      group.visible=!!v;
      if(v){v.drawn=true;place(group,v)}
    }
    for(const v of rivals){
      if(v.drawn)continue;
      const group=pool.current.find(g=>g&&!g.visible);
      if(group){group.userData.carId=v.id;group.visible=true;place(group,v)}
    }
    if(same&&!aboard)rivals.push(peer);
    const k=c.keys;
    if(passenger&&same){
      // Rejoin in separate cars a short distance apart on the main route.
      const following=nearest(peer.x,peer.z,true);
      if(following.dist<9)Object.assign(c,sample(Math.max(1,following.d-8),2.6));
      c.speed=0;
    }
    if(!garage&&!passenger){
      if(c.foot)walk(c,dt);
      else{
        const input={gas:!!k.gas,brake:!!k.brake,left:!!k.left,right:!!k.right,stop:!!k.stop,assist:c.assist};
        const n=Math.max(1,Math.ceil(dt*60));
        for(let i=0;i<n;i++)step(c,input,dt/n,rivals);
      }
      if(visit.driving&&time-c.last>.067){
        const pose=packet(c),hash=pose.join();
        if(c.hash!==hash){visit.send({type:"drive",pose});c.hash=hash}
        c.last=time;
      }
    }
    if(garage&&visit.driving&&c.hash){visit.send({type:"roadExit"});c.hash=null}
    c.world.x=target.x;c.world.z=target.z;
    const cycle=Math.sin(time*Math.PI/150);
    c.sky.current=damp(c.sky.current,[cycle,0,-1,1][player.light],1.8,dt);
    place(body.current,c);place(guestCar.current,peer);
    place(person.current,c.person);place(guestPerson.current,peer.person);
    if(guestCar.current)guestCar.current.visible=same&&!garage&&(!aboard||passenger&&view!==2);
    if(body.current)body.current.visible=!passenger&&(garage||view!==2||c.foot);
    const mode=[garage,passenger,player.foot,view].join();
    const snap=mode!==lastMode.current;
    lastMode.current=mode;
    c.look=snap?target.yaw:c.look+delta(c.look,target.yaw)*(1-Math.exp(-dt*8));
    const narrow=camera.aspect<.85;
    const t=timer.elapsedTime;
    const angle=c.look+(garage?-.69+(still?0:.13*Math.cos(t*.45)):c.orbit||0);
    const inset=view===2&&!garage&&!player.foot;
    const radius=garage?(narrow?11.7:6.65):player.foot?4.2:inset?-1.88:view===1?11.8:7.65;
    const h=garage?2.05:player.foot?2.13:inset?1.26:view===1?6.2:3.18;
    cam.current.set(target.x-Math.sin(angle)*radius,h,target.z+Math.cos(angle)*radius);
    const ahead=garage?0:player.foot?1.4:inset?10:5.3;
    focus.current.set(target.x+Math.sin(angle)*ahead,garage?(narrow ? .77:1.05):inset?1.26:1.05,target.z-Math.cos(angle)*ahead);
    camera.position.copy(cam.current);
    if(garage&&!narrow)focus.current.addScaledVector(new T.Vector3(Math.cos(angle),0,Math.sin(angle)),-1.65);
    camera.lookAt(focus.current);
    if(!garage&&time-(c.refresh||0)>.12){
      c.refresh=time;
      plot(map.current,target,same&&!aboard?peer:null);
      const lane=nearest(target.x,target.z,true);
      const road=nearest(target.x,target.z);
      const remaining=lane.dist>15?Math.hypot(target.x,target.z):destination-lane.d;
      const turn=stops.find(s=>s.at>lane.d+3);
      status({speed:Math.round(Math.abs(player.speed)*3.6),back:player.speed<-.1,
        street:road.s.name,remaining:remaining<5?"Вы на площади":(remaining/1000).toFixed(2).replace(".",",")+" км",
        hint:lane.dist>10?"Вне маршрута":turn&&turn.at-lane.d<210?"Далее · "+turn.name:"",
        close:Math.hypot(c.x-c.person.x,c.z-c.person.z)<4,peerParked:same&&!peer.foot&&Math.abs(peer.speed)<.5});
      c.audio?.rev(player.speed);
    }
  });
  return <>
    <City c={c.world} phase={c.sky}/>
    <group ref={body}><Car model={c.model} driver={c} detail/></group>
    {guest>=0&&<group ref={guestCar}><Car model={guest%3} driver={peer} detail/></group>}
    {foot&&<group ref={person}><Suspense fallback={null}><Walker control={c.walker} still={still} vanik={visit.vanik}/></Suspense></group>}
    {guest>=3&&<group ref={guestPerson}><Suspense fallback={null}><Walker control={peer.walker} still={still} vanik={!visit.vanik}/></Suspense></group>}
    {paint.map((color,i)=><group key={color} ref={g=>{pool.current[i]=g}}><Car model={i%3} paint={color}/></group>)}
  </>;
}

function Pedal({c,code,children,label}){
  function up(e){delete c.keys[code];e.currentTarget.classList.remove("held")}
  return <button aria-label={label} className={"pedal "+code} onPointerDown={e=>{
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);c.keys[code]=true;e.currentTarget.classList.add("held");
  }} onLostPointerCapture={up} onPointerUp={up} onPointerCancel={up}>{children}</button>;
}

export default function Yerevan({visit,still,exit}){
  const [c]=useState(()=>newCar(visit.vanik)),[peer]=useState(()=>newCar(!visit.vanik));
  const [garage,park]=useState(true),[view,change]=useState(0),[guest,setGuest]=useState(-1);
  const [model,choose]=useState(c.model),[light,setLight]=useState(0),[sound,mute]=useState(false);
  const [foot,onFoot]=useState(false),[assist,help]=useState(true),[hud,status]=useState({});
  const map=useRef(),options=useRef();
  const {ride,send}=visit;
  const aboard=ride?.type==="aboard",passenger=aboard&&ride.driver!==visit.role;
  const offer=ride?.type==="offer",invited=offer&&ride.driver!==visit.role;
  const hasPeer=visit.place==="city"&&visit.driving;
  const cycle=()=>setLight(c.light=(c.light+1)%4);
  const reset=()=>{c.keys={};c.orbit=0};
  const relocate=d=>{
    reset();Object.assign(c,spawn(visit.vanik,d));c.foot=false;onFoot(false);c.look=c.yaw;
    options.current.close();
  };
  function getOut(){
    if(garage||aboard||offer||Math.abs(c.speed)>.55)return;
    if(!c.foot){
      c.speed=0;
      Object.assign(c.person,{x:c.x-Math.cos(c.yaw)*1.72,z:c.z-Math.sin(c.yaw)*1.72,yaw:c.yaw});
    }else if(Math.hypot(c.person.x-c.x,c.person.z-c.z)>4)return;
    reset();onFoot(c.foot=!c.foot);change(0);
  }
  useEffect(()=>{
    function down(e){
      if(document.querySelector("dialog[open]")||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==="Escape"){exit();return}
      if(garage)return;
      if(!e.repeat&&e.code==="KeyC")change(i=>(i+1)%3);
      if(e.code==="KeyF"&&!e.repeat)getOut();
      if(!keyMap[e.code]||passenger)return;
      e.preventDefault();c.keys[keyMap[e.code]]=true;
    }
    const up=e=>delete c.keys[keyMap[e.code]];
    const blur=()=>{reset();c.speed=0};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);
    return ()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur)};
  });
  useEffect(()=>{reset();c.speed=0},[passenger,garage]);
  useEffect(()=>{if(offer){reset();c.speed=0}},[offer]);
  useEffect(()=>()=>{c.audio?.close();if(visit.driving)send({type:"roadExit"})},[c,send,visit.driving]);
  const controls=(code,label,symbol)=><Pedal {...{c,code,label}}>{symbol}</Pedal>;
  return <section className={"drive"+(garage?" garage":"")} aria-label="Поездка по Еревану">
    <div className="drive-scene" onPointerDown={e=>{c.drag=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))c.orbit=(e.clientX-c.drag)*.009}}
      onLostPointerCapture={()=>{c.orbit=0}}>
      <Canvas camera={{position:[0,3,0],fov:56,near:.13,far:520}} dpr={[1,1.4]} gl={{antialias:true}}>
        <World {...{c,peer,visit,garage,view,map,status,still,passenger,aboard,foot,guest,setGuest}}/>
      </Canvas>
    </div>
    <div className="drive-top">
      <button onClick={exit}>← Назад</button>
      <VisitButton visit={visit}/>
      {!garage&&<button onClick={()=>{reset();c.speed=0;options.current.showModal()}} aria-label="Настройки поездки">☰</button>}
    </div>
    {garage?<div className="garage-card">
      <div className="route-tag">Канакер　 →　 Площадь Республики</div>
      <h1>Наш Ереван</h1>
      <div className="garage-select">
        {cars.map((car,i)=><button key={i} onClick={()=>choose(c.model=i)} aria-pressed={i===model}>
          <i style={{background:car.paint}}/>{car.title}
        </button>)}
      </div>
      <button className="time-choice" onClick={cycle}>{["◐","☀","☾","☼"][light]}　{lightNames[light]}　›</button>
      <button className="primary depart" onClick={()=>park(false)}>Поехали　→</button>
      <p>Около 6 км · {Math.round(cars[model].top*3.6)} км/ч</p>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Карта © OpenStreetMap contributors · ODbL</a>
    </div>:<>
      <div className="drive-route"><strong>{hud.street}</strong>
        <div>{hud.remaining} {hud.hint?" · "+hud.hint:""}</div>
      </div>
      <div className="drive-map"><canvas ref={map} width="260" height="260"/>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>
      <div className="drive-tools">
        {!foot&&<button aria-label="Сменить камеру" onClick={()=>change((view+1)%3)}>◉　{["Сзади","Сверху","Капот"][view]}</button>}
        {!ride&&<button onClick={getOut} disabled={hud.speed>1||foot&&!hud.close}>{foot?hud.close?"Сесть":"Подойди к авто":"Выйти"}</button>}
        {!ride&&hasPeer&&!foot&&<button disabled={hud.speed>1} onClick={()=>send({type:"offer"})}>Пригласить</button>}
      </div>
      {!foot&&<div className="speed"><b>{hud.speed||0}</b> км/ч <em>{passenger?"Пассажир":hud.back?"R":assist?"D · Помощь":"D"}</em></div>}
      {!passenger&&<>
        <div className="steer">{controls("left","Влево","‹")}{controls("right","Вправо","›")}</div>
        <div className="pedals">{controls("brake","Тормоз и задний ход",foot?"↓":"Тормоз")}{controls("gas","Вперёд",foot?"↑":"Газ")}</div>
      </>}
      {ride&&<div className="ride-prompt">
        {offer?<>{invited?(visit.vanik?"Арина":"Ваник")+" приглашает тебя прокатиться":"Ждём ответа…"}
          {invited&&<button className="primary" onClick={()=>send({type:"board",id:ride.id})}>Поехали</button>}</>:passenger?"Ты на пассажирском месте":"Вы едете вместе"}
        <button onClick={()=>send({type:"rideEnd",id:ride.id})}>{invited?"Позже":offer?"Отмена":"Ехать отдельно"}</button>
      </div>}
      {(visit.notice||visit.role&&!visit.driving)&&<div className="road-note">{visit.notice||"Сервер пока поддерживает только одиночную поездку"}</div>}
    </>}
    <dialog ref={options} className="visit-dialog road-menu">
      <h2>Поездка</h2>
      <p>WASD или стрелки · Пробел — тормоз · C — камера · F — выйти или сесть. Потяни экран, чтобы осмотреться.</p>
      {!passenger&&<>
        <button onClick={cycle}>{lightNames[light]} ›</button>
        <button onClick={()=>help(c.assist=!c.assist)}>Помощь в поворотах · {assist?"вкл":"выкл"}</button>
      </>}
      {window.AudioContext&&<button onClick={()=>{
        if(c.audio){c.audio.close();c.audio=null}else c.audio=motor();
        mute(!!c.audio);
      }}>Звук мотора · {sound?"вкл":"выкл"}</button>}
      {!ride&&<>
        <button onClick={()=>relocate(9)}>В Канакер</button>
        <button onClick={()=>relocate(destination+62)}>К площади</button>
        <button onClick={()=>relocate(clamp(nearest(c.x,c.z,true).d,0,destination-20))}>На маршрут</button>
        <button onClick={()=>{relocate(9);park(true)}}>Сменить машину</button>
      </>}
      <button className="primary" onClick={()=>options.current.close()}>Продолжить</button>
    </dialog>
  </section>;
}
