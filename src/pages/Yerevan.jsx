import React,{Suspense,useEffect,useRef,useState} from "react";
import {Environment,Lightformer} from "@react-three/drei";
import {Canvas,useFrame} from "@react-three/fiber";
import * as T from "three";
import {byMuseum,nearDoor,galleryPath,galleryFront,parking,outsideGallery,buzandStart,corner} from "./yerevan-places.mjs";
import {presets} from "./yerevan/Center.jsx";
import {focusDisplay} from "./yerevan/Nork.jsx";
import {SquareFireworks,showSeconds} from "./NewYearSky.jsx";
import {Showroom,GaragePanel} from "./Showroom.jsx";
import {classics} from "./vehicles.mjs";
import {trafficModels} from "../data/vehicles";
import {City} from "./YerevanCity.jsx";
import {Car,TireMist} from "./YerevanCars.jsx";
import {together} from "./paired-motion.mjs";
import Emotions from "./Emotions.jsx";
import RunToggle from "./RunToggle.jsx";
import {AvatarRig,Wardrobe} from "../components/AvatarRig";
import {VisitButton} from "./SharedVisit.jsx";
import {routeStart,northPlace,cars,spawn,traffic,trafficCount,sample,nearest,roads,step,delta,damp,canWalk} from "./yerevan-road.mjs";
import "../styles/yerevan.css";

const lightNames=["Смена дня и ночи","Золотой закат","Ночной Ереван","Ясный день"];
const keyMap={KeyW:"gas",ArrowUp:"gas",KeyS:"brake",ArrowDown:"brake",KeyA:"left",ArrowLeft:"left",KeyD:"right",ArrowRight:"right",Space:"stop",ShiftLeft:"shiftL",ShiftRight:"shiftR"};
const clock=()=>Date.now()/1000;
function newCar(vanik){
  const car=spawn(vanik);
  return {...car,model:classics.length,keys:{},assist:true,light:2,foot:false,person:{...car},
    walker:{speed:0,phase:0,place:"city"},last:0,look:car.yaw,world:{x:car.x,z:car.z},sky:{current:-1}};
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
  ctx.fillStyle="#ffe29a";ctx.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?6:14;
    ctx.lineTo(-car.x+Math.sin(a)*r,-car.z-Math.cos(a)*r);
  }
  ctx.fill();
  for(const [x,z,name] of [[-93,80,"М"],[...corner,"Б"]]){
    ctx.save();ctx.translate(x-car.x,z-car.z);ctx.rotate(car.yaw);
    ctx.fillStyle="#ffe0a5";ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#25182c";ctx.textAlign="center";ctx.font="bold 16px Arial";ctx.fillText(name,0,6);
    ctx.restore();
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
  const gait=Math.min(2,Math.hypot(a.x-px,a.z-pz)*4.2);
  c.walker.speed=damp(c.walker.speed,gait,8,dt);
  c.walker.phase+=dt*c.walker.speed*9;
  a.x+=(px-a.x)*f;a.z+=(pz-a.z)*f;a.yaw+=delta(a.yaw,turn)*f;
}
function walk(c,dt){
  const p=c.person,k=c.keys;
  if(k.gas||k.brake||k.left||k.right||k.stop)c.guide=false;
  if(c.guide){
    if(nearDoor(p.x,p.z)){
      c.guide=false;p.yaw=-galleryFront.yaw;
    }else{
      const goal=galleryPath(p.x,p.z);
      const angle=Math.atan2(goal.x-p.x,p.z-goal.z);
      p.yaw+=delta(p.yaw,angle)*(1-Math.exp(-9*dt));
    }
  }
  p.yaw+=((+!!k.right)-(+!!k.left))*dt*2.2;
  const fast=c.run||k.shiftL||k.shiftR;
  const speed=c.guide?(fast?5.8:3.85):((+!!k.gas)-(+!!k.brake))*(fast?5.8:2.9);
  const x=p.x+Math.sin(p.yaw)*dt*speed,z=p.z-Math.cos(p.yaw)*dt*speed;
  if(canWalk(x,z)&&Math.hypot(x-c.x,z-c.z)>1.3){p.x=x;p.z=z}
  else if(speed){c.guide=false;c.walker.speed=0;return}
  c.walker.speed=Math.min(2,Math.abs(speed)/2.9);c.walker.phase+=dt*speed*(fast?3.24:4.4);
}
function Occupants({model,visit,driver,both}){
  const [x,y,z]=cars[model].seat||[.39,model===3?.29:.48,0];
  return <>
    <group position={[-x,y,z]}><AvatarRig seated vanik={driver} visit={visit}/></group>
    {both&&<group position={[x,y,z]}><AvatarRig seated vanik={!driver} visit={visit}/></group>}
  </>;
}
function World({zoomed,postcard,quality,c,peer,visit,garage,view,map,status,still,passenger,aboard,foot,guest,setGuest}){
  const body=useRef(),guestCar=useRef(),person=useRef(),guestPerson=useRef();
  const [trafficMask,setTrafficMask]=useState(0);
  const pool=useRef([]),focus=useRef(new T.Vector3()),cam=useRef(new T.Vector3());
  const lastMode=useRef("");
  const lastHud=useRef({});
  useFrame(({camera,clock:timer},dt)=>{
    dt=Math.min(dt,.1);
    const time=clock(),msg=visit.peer.current;
    const same=visit.driving&&msg?.place==="city";
    if(same)remote(peer,msg.pose,dt);
    const next=same?peer.model+cars.length*Number(peer.foot):-1;
    if(next!==guest)setGuest(next);
    const player=passenger&&same?peer:c;
    const target=player.foot?player.person:player;
    const rivals=[];
    let nextMask=0;
    for(let i=0;i<trafficCount;i++){
      const v=traffic(i,time);
      const dist=Math.hypot(target.x-v.x,target.z-v.z);
      const group=pool.current[i];
      if(dist<((trafficMask&(1<<i))?265:230))nextMask|=1<<i;
      const visible=dist<206&&(!garage||dist>22);
      if(group)group.visible=visible;
      if(!visible)continue;
      place(group,v);
      if(group?.children.length)rivals.push({...v,model:trafficModels[i]});
    }
    if(nextMask!==trafficMask)setTrafficMask(nextMask);
    if(same&&!aboard)rivals.push(peer);
    const k=c.keys;
    if(passenger&&same){
      // Rejoin in separate cars a short distance apart on the main route.
      const following=nearest(peer.x,peer.z,true);
      if(following.dist<9)Object.assign(c,sample(Math.max(routeStart,following.d-8),2.6));
      else{
        const side=nearest(peer.x,peer.z);
        const direction=Math.cos(side.s.yaw-peer.yaw)>0?1:-1;
        const t=Math.max(0,Math.min(side.s.len,(peer.x-side.s.x)*side.s.dx+(peer.z-side.s.z)*side.s.dz-7*direction));
        c.x=side.s.x+side.s.dx*t;c.z=side.s.z+side.s.dz*t;c.yaw=peer.yaw;
      }
      c.hash=null;
      c.speed=0;
    }
    const dance=c.foot&&visit.pair?.place==="city"&&visit.pair.type==="together";
    if(!garage&&!passenger){
      if(dance&&person.current){
        together(visit.pair,person.current,c.walker,visit.vanik,camera,still);
        Object.assign(c.person,{x:c.walker.x,z:c.walker.z,yaw:-c.walker.facing});
        c.look=c.person.yaw;
      }else if(c.foot&&!visit.pair)walk(c,dt);
      else if(!c.foot){
        const input={gas:!!(k.gas||(k.drift&&!k.brake&&c.speed>5.5)),brake:!!k.brake,left:!!k.left,right:!!k.right,stop:!!k.stop,drift:!!(k.drift||k.shiftL||k.shiftR),assist:c.assist};
        const n=Math.max(1,Math.ceil(dt*60));
        for(let i=0;i<n;i++)step(c,input,dt/n,rivals);
      }
      if(visit.driving&&time-c.last>.067){
        const pose=packet(c);
        // Older room deployments only relay the three classic vehicle IDs.
        if(c.model>=visit.vehicleCount)pose[4]=[0,1,1,2,1,2,1,1,0,2,1,2,2][c.model-classics.length];
        const hash=pose.join();
        if(c.hash!==hash){visit.send({type:"drive",pose});c.hash=hash}
        c.last=time;
      }
    }
    if(garage&&visit.driving&&c.hash){visit.send({type:"roadExit"});c.hash=null}
    const fireworks=postcard===4;
    c.world.x=fireworks?49:postcard?-32:target.x;c.world.z=fireworks?-48:postcard?92:target.z;
    const cycle=Math.sin(time*Math.PI/150);
    c.sky.current=postcard?[0,0,-1,1,-1][postcard]:damp(c.sky.current,[cycle,0,-1,1][player.light],1.8,dt);
    place(body.current,c);place(guestCar.current,peer);
    if(!dance){
      place(person.current,c.person);
      c.walker.choreo=null;
    }
    if(dance&&guestPerson.current)together(visit.pair,guestPerson.current,peer.walker,!visit.vanik,null,still);
    else place(guestPerson.current,peer.person);
    if(guestCar.current)guestCar.current.visible=same&&!garage&&(!aboard||passenger&&view!==2);
    if(body.current)body.current.visible=!passenger&&(garage||view!==2||c.foot);
    const mode=[garage,passenger,player.foot,view].join();
    const snap=mode!==lastMode.current;
    lastMode.current=mode;
    if(garage||passenger||player.foot||view!==0||Math.abs(c.speed)>.05)c.previewYaw=null;
    const heading=c.previewYaw??target.yaw;
    c.look=snap?heading:c.look+delta(c.look,heading)*(1-Math.exp(-dt*8));
    const narrow=camera.aspect<.85;
    const t=timer.elapsedTime;
    const toTree=Math.atan2(-target.x,target.z);
    const angle=garage?toTree-(narrow?0:.12)+(still||narrow?0:.065*Math.cos(t*.45)):c.look+(c.orbit||0);
    const inset=view===2&&!garage&&!player.foot;
    const extra=Math.max(0,cars[player.model].length-5);
    const radius=garage?(narrow?Math.max(13,6.1/camera.aspect):7.3):player.foot?5.3:inset?-1.88:view===1?11.8+extra:7.65+extra;
    const h=garage?1.52:player.foot?2.13:inset?1.26:view===1?6.2+extra:3.18+extra*.65;
    cam.current.set(target.x-Math.sin(angle)*radius,h,target.z+Math.cos(angle)*radius);
    const ahead=garage?0:player.foot?1.4:inset?10:5.3;
    const focusHeight=garage?(narrow?h+radius*.093:2.65):player.foot?1.8:inset?1.26:1.05;
    focus.current.set(target.x+Math.sin(angle)*ahead,focusHeight,target.z-Math.cos(angle)*ahead);
    if(!dance)camera.position.copy(cam.current);
    if(garage&&!narrow){
      focus.current.x-=1.85*Math.cos(angle);
      focus.current.z-=1.85*Math.sin(angle);
    }
    if(player.foot){
      // The parked SUV can otherwise fill the screen when leaving the car.
      const dx=c.x-target.x,dz=c.z-target.z;
      const behind=dz*Math.cos(angle)-dx*Math.sin(angle);
      const lateral=dx*Math.cos(angle)+dz*Math.sin(angle);
      if(body.current&&behind>0&&behind<radius+2.5&&Math.abs(lateral)<2.3)body.current.visible=false;
      focus.current.y+=Math.max(-1.5,Math.min(10,c.tilt||0));
    }
    if(!dance)camera.lookAt(focus.current);
    else cam.current.copy(camera.position);
    if(fireworks){
      const sweep=still?0:Math.sin((performance.now()-c.salute)/1000*Math.PI/showSeconds);
      camera.position.set(49+6*sweep,27+4*sweep,-48+6*sweep);
      camera.lookAt(-106,65+4*sweep,95);
    }else if(postcard){
      camera.position.set(-32,2.45,92);
      camera.lookAt(-132,narrow?15:19,narrow?52:45);
    }
    const fov=fireworks?52:postcard?(zoomed?focusDisplay(camera):narrow?46:44):56;
    if(camera.fov!==fov){
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
    if(!garage&&time-(c.refresh||0)>.12){
      c.refresh=time;
      plot(map.current,target,same&&!aboard?peer:null);
      const lane=nearest(target.x,target.z,true);
      const road=lane.dist<lane.s.width?lane:nearest(target.x,target.z);
      const distance=Math.round(Math.hypot(target.x,target.z));
      const byTree=player.foot&&distance<15;
      const museum=byMuseum(target.x,target.z);
      const doorway=player.foot&&nearDoor(target.x,target.z);
      const display={sliding:Math.abs(player.slip)>.14,museum,doorway,guided:!!c.guide,speed:Math.round(Math.abs(player.speed)*3.6),back:player.speed<-.1,
        street:northPlace(target.x,target.z)|| (Math.hypot(target.x-corner[0],target.z-corner[1])<50?"Анрапетутян × Бузанда":museum?"Музей истории и Национальная галерея":byTree?"У главной ёлки":road.s.name),
        remaining:museum?(doorway?"У главного входа":"К арке музея — обойди фонтан сбоку"):byTree?"С Новым годом!":"До ёлки · "+distance+" м",
        close:Math.hypot(c.x-c.person.x,c.z-c.person.z)<4,peerParked:same&&!peer.foot&&Math.abs(peer.speed)<.5};
      if(Object.keys(display).some(name=>lastHud.current[name]!==display[name])){
        lastHud.current=display;
        status(display);
      }
      c.audio?.rev(player.speed);
    }
  });
  return <>
    {postcard===4&&<SquareFireworks start={c.salute} still={still}/>}
    {/* Single, low-resolution capture for the skyline and warm shop windows. */}
    <Environment resolution={128} frames={1} environmentIntensity={1.3}>
      <color attach="background" args={["#222b44"]}/>
      <Lightformer form="rect" position={[0,6,0]} rotation-x={Math.PI/2} scale={[18,18,1]} intensity={.45} color="#bddaff"/>
      {[-1,1].map(side=><Lightformer key={side} form="rect" position={[side*6,1.5,0]}
        rotation-y={-side*Math.PI/2} scale={[12,.45,1]} intensity={2} color="#ffcc92"/>)}
    </Environment>
    <City quality={quality} c={c.world} phase={c.sky} still={still}/>
    {!still&&!garage&&!postcard&&!passenger&&!foot&&<TireMist car={c}/>}
    <group ref={body}><Car model={c.model} driver={c} detail/>
      {!foot&&!passenger&&<Occupants model={c.model} visit={visit} driver={visit.vanik} both={aboard}/>}
    </group>
    {guest>=0&&<group ref={guestCar}><Car model={guest%cars.length} driver={peer} detail/>
      {guest<cars.length&&<Occupants model={guest} visit={visit} driver={!visit.vanik} both={aboard}/>}
    </group>}
    {foot&&<group ref={person}><Suspense fallback={null}><AvatarRig visit={visit} control={c.walker} still={still} vanik={visit.vanik}/></Suspense></group>}
    {guest>=cars.length&&<group ref={guestPerson}><Suspense fallback={null}><AvatarRig visit={visit} control={peer.walker} still={still} vanik={!visit.vanik}/></Suspense></group>}
    {trafficModels.map((id,i)=><group key={i} ref={g=>{pool.current[i]=g}}>{!!(trafficMask&(1<<i))&&<Car model={id}/>}</group>)}
  </>;
}

function Pedal({c,code,children,label,press}){
  function up(e){delete c.keys[code];e.currentTarget.classList.remove("held")}
  return <button aria-label={label} className={"pedal "+code} onPointerDown={e=>{
    e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(code);e.currentTarget.classList.add("held");
  }} onLostPointerCapture={up} onPointerUp={up} onPointerCancel={up}>{children}</button>;
}

export default function Yerevan({visit,still,exit,openMuseum,returning=false}){
  const boarding=visit.ride?.type==="aboard"&&visit.ride.driver!==visit.role;
  const [c]=useState(()=>{
    const car=newCar(visit.vanik);
    if(returning&&!boarding)Object.assign(car,parking(visit.vanik),{foot:true,assist:false,person:outsideGallery(visit.vanik)});
    const pose=visit.meeting?.place==="city"&&visit.meeting.pose;
    if(pose&&!boarding){
      const [,,,,,x,z,yaw]=pose;
      const stop=nearest(x,z);
      Object.assign(car,{x:stop.x,z:stop.z,yaw:stop.s.yaw,assist:false,foot:true});
      for(const dx of [1.55,-1.55,0]){
        const px=x+dx,pz=dx?z:z+1.6;
        if(canWalk(px,pz)&&Math.hypot(px-car.x,pz-car.z)>1.3){
          Object.assign(car.person,{x:px,z:pz,yaw});
          break;
        }
      }
    }
    return car;
  });
  const [peer]=useState(()=>{
    const other=newCar(!visit.vanik);
    if(boarding&&visit.peer.current?.place==="city")remote(other,visit.peer.current.pose,1);
    return other;
  });
  const [zoomed,zoom]=useState(false);
  const [postcard,showTower]=useState(0);
  useEffect(()=>{if(visit.pair||visit.call||visit.ride?.type==="offer")showTower(0)},[visit.pair,visit.call,visit.ride]);
  useEffect(()=>{
    if(postcard!==4)return;
    const id=setTimeout(()=>showTower(0),showSeconds*1000-(performance.now()-c.salute));
    return ()=>clearTimeout(id);
  },[postcard,c]);
  const [garage,park]=useState(!boarding&&!returning&&!c.foot),[view,change]=useState(0),[guest,setGuest]=useState(-1);
  const [outdoor,toggle]=useState(false);
  const [preview,setPreview]=useState("");
  const [model,choose]=useState(c.model),[light,setLight]=useState(c.light),[sound,mute]=useState(false);
  const [quality,setQuality]=useState(()=>{
    try{
      const saved=localStorage.getItem("yerevan-quality");
      if(saved!==null&&presets[saved])return Number(saved);
    }catch{}
    return matchMedia("(pointer:coarse)").matches?1:2;
  });
  function changeQuality(){
    const next=(quality+1)%presets.length;
    setQuality(next);
    try{localStorage.setItem("yerevan-quality",String(next))}catch{}
  }
  const [foot,onFoot]=useState(c.foot),[assist,help]=useState(c.assist),[hud,status]=useState({});
  const map=useRef(),options=useRef();
  const {ride,send}=visit;
  const notes=Object.values(visit.solo).filter(cue=>cue?.place==="ride");
  const aboard=ride?.type==="aboard",passenger=aboard&&ride.driver!==visit.role;
  const offer=ride?.type==="offer",invited=offer&&ride.driver!==visit.role;
  const hasPeer=visit.driving&&(visit.place==="city"||visit.crossScene&&["home","garden","museum"].includes(visit.place));
  const cycle=()=>setLight(c.light=(c.light+1)%4);
  const reset=()=>{c.keys={};c.slip=0;c.guide=false;c.previewYaw=null;c.orbit=0;c.tilt=0};
  function launch(){
    reset();c.speed=0;
    options.current.close();
    const now=performance.now();
    const joining=visit.squareSalute&&now-visit.squareSalute<11500;
    c.salute=joining?visit.squareSalute:now;
    c.delay=(c.salute-now)/1000;
    visit.inviteToSquare(0);
    if(!joining&&visit.seasonal)send({type:"festive",key:"square"});
    showTower(4);
  }
  function press(code){
    if(offer||passenger)return;
    c.keys[code]=true;
    if(!c.foot&&c.assist&&(code==="left"||code==="right")){
      c.assist=false;
      help(false);
    }
  }
  const relocate=d=>{
    reset();Object.assign(c,spawn(visit.vanik,d));c.hash=null;c.foot=false;onFoot(false);c.look=c.yaw;
    options.current.close();
  };
  function districtSpot(spot){
    relocate();
    Object.assign(c,spot(visit.vanik),{assist:false});
    c.look=c.previewYaw??c.yaw;help(false);change(0);c.hash=null;
  }
  function enterMuseum(){
    if(!c.foot||ride||visit.pair||!nearDoor(c.person.x,c.person.z))return;
    reset();openMuseum?.();
  }
  function getOut(){
    if(visit.pair)return;
    if(garage||aboard||offer||visit.pair||Math.abs(c.speed)>.55)return;
    if(!c.foot){
      c.speed=0;
      const x=c.x-Math.cos(c.yaw)*1.72,z=c.z-Math.sin(c.yaw)*1.72;
      Object.assign(c.person,{x,z,yaw:Math.hypot(x,z)<65?Math.atan2(-x,z):c.previewYaw??c.yaw});
    }else if(Math.hypot(c.person.x-c.x,c.person.z-c.z)>4)return;
    if(!c.foot&&byMuseum(c.person.x,c.person.z)){
      const goal=galleryPath(c.person.x,c.person.z);
      c.person.yaw=Math.atan2(goal.x-c.person.x,c.person.z-goal.z);
    }
    reset();onFoot(c.foot=!c.foot);change(0);
  }
  useEffect(()=>{
    function down(e){
      if(document.querySelector("dialog[open]")||e.altKey||e.ctrlKey||e.metaKey)return;
      if(postcard){if(e.code==="Escape")showTower(0);return}
      if(e.code==="Escape"){if(visit.pair){send({type:"cancel",id:visit.pair.id});return}exit();return}
      if(garage||offer||visit.call||visit.pair)return;
      if(e.code==="KeyG"&&c.foot&&!e.repeat){
        document.querySelector(".street-actions .emote-open")?.click();return;
      }
      if(e.code==="KeyE"&&!e.repeat){enterMuseum();return}
      if(!e.repeat&&e.code==="KeyC")change(i=>(i+1)%3);
      if(e.code==="KeyF"&&!e.repeat)getOut();
      if(!keyMap[e.code]||passenger)return;
      e.preventDefault();press(keyMap[e.code]);
    }
    const up=e=>delete c.keys[keyMap[e.code]];
    const blur=()=>{reset();c.speed=0};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);
    return ()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur)};
  });
  useEffect(()=>{reset();c.speed=0},[passenger,garage]);
  useEffect(()=>{if(offer||visit.call){reset();c.speed=0}},[offer,visit.call]);
  useEffect(()=>()=>{c.audio?.close();if(visit.driving)send({type:"roadExit"})},[c,send,visit.driving]);
  const controls=(code,label,symbol)=><Pedal {...{c,code,label,press}}>{symbol}</Pedal>;
  return <section className={"drive"+(postcard?" tower-view":"")+(garage?" autosalon":"")} aria-label="Поездка по Еревану">
    <div className="drive-scene" onPointerDown={e=>{if(garage)return;c.drag=e.clientX;c.dragY=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
        c.orbit=(e.clientX-c.drag)*.009;
        c.tilt=(e.clientY-c.dragY)*.036;
      }}
      onLostPointerCapture={()=>{c.orbit=0;c.tilt=0}}>
      <Canvas camera={{position:[0,3,0],fov:56,near:.13,far:520}} dpr={[1,presets[quality].dpr]} gl={{antialias:true}} onCreated={({gl})=>{gl.toneMapping=T.ACESFilmicToneMapping;gl.shadowMap.type=T.PCFShadowMap}}>
        {garage?<Showroom preview={preview} model={model} outdoor={outdoor}/>:
          <World {...{zoomed,postcard,quality,c,peer,visit,garage,view,map,status,still,passenger,aboard,foot,guest,setGuest}}/>}
      </Canvas>
    </div>
    {postcard===4&&<div className="tower-card square-show">
      <button onClick={()=>showTower(0)}>← Вернуться</button>
      <div className="square-wish" style={{animationDelay:c.delay+"s"}}>С Новым годом, Арина!<i>С теплом, Ваник ♡　·　2027</i></div>
    </div>}
    {postcard!==0&&postcard!==4&&<div className="tower-card">
      <button onClick={()=>showTower(0)}>← Вернуться</button>
      <button className="tower-zoom" aria-pressed={zoomed} onClick={()=>zoom(!zoomed)}
        aria-description="Vanik + Arina = Love ♥">
        {zoomed?"Вид с площади":"Приблизить экран башни ♡"}
      </button>
      <div className="tower-time">
        {[3,1,2].map(i=><button key={i} aria-pressed={postcard===i} onClick={()=>showTower(i)}>
          {["","Закат","Ночь","День"][i]}
        </button>)}
      </div>
    </div>}
    <div className="drive-top">
      <button onClick={exit}>← Назад</button>
      <VisitButton visit={visit} onOpen={reset}/>
      {!garage&&<button onClick={()=>{reset();c.speed=0;options.current.showModal()}} aria-label="Настройки поездки">☰</button>}
    </div>
    {garage?<GaragePanel {...{model,outdoor,toggle,cycle,light,preview,setPreview}} select={i=>{setPreview("");choose(c.model=i)}} depart={()=>park(false)}/>:<>
      <div className="drive-route"><strong>{hud.street}</strong>
        <div>{hud.remaining}</div>
      </div>
      <div className="drive-map"><canvas ref={map} width="260" height="260"/>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a></div>
      {foot&&!ride&&hud.doorway&&openMuseum&&<button className="primary city-museum" onClick={enterMuseum}>Войти в музей · E</button>}
      {foot&&!ride&&<div className="street-actions">
        <RunToggle control={c}/>
        <Emotions place="city" visit={visit} stop={reset}/>
      </div>}
      <div className="drive-tools">
        {!offer&&!visit.pair&&<Wardrobe visit={visit} foot={foot} reset={reset}/>}
        {!offer&&!visit.pair&&!visit.call&&<button className="square-launch" onClick={launch}>{visit.squareSalute?"✧ Смотреть вместе":"✧ Салют"}</button>}
        {!foot&&<button aria-label="Сменить камеру" onClick={()=>change((view+1)%3)}>◉　{["Сзади","Сверху","Капот"][view]}</button>}
        {!ride&&hud.museum&&foot&&!hud.doorway&&<button onClick={()=>{
          c.keys={};c.guide=!c.guide;
        }}>{hud.guided?"Остановиться":"Идти ко входу ↗"}</button>}
        {!ride&&<button onClick={getOut} disabled={hud.speed>1||foot&&!hud.close}>{foot?hud.close?"Сесть":"Подойди к авто":"Выйти"}</button>}
        {!ride&&hasPeer&&!foot&&<button disabled={hud.speed>1} onClick={()=>send({type:"offer"})}>Пригласить</button>}
      </div>
      {!foot&&<div className="speed"><b>{hud.speed||0}</b> км/ч <em>{passenger?"Пассажир":hud.sliding?"Дрифт":hud.back?"R":assist?"D · Помощь":"D"}</em></div>}
      {!passenger&&<>
        <div className="steer">{controls("left","Влево","‹")}{controls("right","Вправо","›")}</div>
        {!foot&&<div className="drift-control">{controls("drift","Дрифт","Дрифт")}</div>}
        <div className="pedals">{controls("brake","Тормоз и задний ход",foot?"↓":"Тормоз")}{controls("gas","Вперёд",foot?"↑":"Газ")}</div>
      </>}
      {aboard&&visit.calls&&<div className="ride-romance">
        {notes.map(note=><span key={note.id} role="status">{note.from==="vanik"?"Ваник":"Арина"} · воздушный поцелуй 💋</span>)}
        <button type="button" aria-label="Послать воздушный поцелуй"
          disabled={visit.solo[visit.role]?.place==="ride"}
          onClick={()=>visit.perform("air","ride")}>💌 Отправить поцелуй</button>
      </div>}
      {ride&&<div className="ride-prompt">
        {offer?<>{invited?(visit.vanik?"Арина":"Ваник")+" приглашает тебя прокатиться":"Ждём ответа…"}
          {invited&&<button className="primary" onClick={()=>send({type:"board",id:ride.id})}>Поехали</button>}</>:passenger?"Ты на пассажирском месте":"Вы едете вместе"}
        <button onClick={()=>send({type:"rideEnd",id:ride.id})}>{invited?"Позже":offer?"Отмена":"Ехать отдельно"}</button>
      </div>}
      {(visit.notice||visit.role&&!visit.driving)&&<div className="road-note">{visit.notice||"Сервер пока поддерживает только одиночную поездку"}</div>}
    </>}
    <dialog ref={options} className="visit-dialog road-menu">
      <h2>Поездка</h2>
      {!offer&&!visit.pair&&!visit.call&&<button className="square-launch" onClick={launch}>✧ Салют над площадью Республики</button>}
      <button className="quality" onClick={changeQuality}>Графика · {presets[quality].title} ›</button>
      <p>WASD или стрелки · Пробел — тормоз · C — камера · F — выйти или сесть. Потяни экран, чтобы осмотреться. От 20 км/ч удерживай Shift или «Дрифт» в повороте. Кнопка «Дрифт» поддерживает газ. Отпусти её, чтобы выровнять машину.</p>
      {!passenger&&<>
        <button onClick={cycle}>{lightNames[light]} ›</button>
        <button onClick={()=>help(c.assist=!c.assist)}>Помощь в поворотах · {assist?"вкл":"выкл"}</button>
      </>}
      {window.AudioContext&&<button onClick={()=>{
        if(c.audio){c.audio.close();c.audio=null}else c.audio=motor();
        mute(!!c.audio);
      }}>Звук мотора · {sound?"вкл":"выкл"}</button>}
      {!offer&&<button className="tower-open" onClick={()=>{reset();options.current.close();zoom(false);showTower(2)}}>
        ♥ Телебашня · вид с площади
      </button>}
      {!passenger&&!offer&&<button onClick={()=>districtSpot(parking)}>К Музею истории</button>}
      {!ride&&<>
        <button onClick={()=>relocate(routeStart+12)}>Абовяна × Туманяна</button>
        <button onClick={()=>districtSpot(male=>({...sample(-153+(male?7:0),-4.1),previewYaw:-1.02}))}>Кинотеатр «Москва» · площадь Азнавура</button>
        <button onClick={()=>districtSpot(male=>({...sample(104+(male?7:0),4.5),previewYaw:2.62}))}>Северный проспект</button>
        <button onClick={()=>relocate(9)}>На улицу Абовяна</button>
        <button onClick={()=>relocate()}>К ёлке</button>
        <button onClick={()=>districtSpot(buzandStart)}>Анрапетутян × Бузанда</button>
        <button onClick={()=>relocate(nearest(c.x,c.z,true).d)}>На маршрут</button>
        <button onClick={()=>{relocate();if(visit.driving)send({type:'roadExit'});park(true)}}>Сменить машину</button>
      </>}
      <button className="primary" onClick={()=>options.current.close()}>Продолжить</button>
    </dialog>
  </section>;
}
