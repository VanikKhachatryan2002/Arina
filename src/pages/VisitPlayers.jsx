import React,{Suspense,useEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {together} from "./paired-motion.mjs";
import {Walker,HouseCat} from "./GardenCharacters.jsx";

function follow(group,x,y,z,yaw,f){
  const p=group.position;
  p.x+=(x-p.x)*f;p.y+=(y-p.y)*f;p.z+=(z-p.z)*f;
  const angle=yaw-group.rotation.y;
  group.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*f;
}

function Guest({visit,home,still,host}){
  const actor=useRef(),pet=useRef();
  const c=useRef({speed:0,phase:0,catSpeed:0,catPhase:0}).current;
  const vanik=!visit.vanik;
  useFrame((_,dt)=>{
    const frame=visit.peer.current;
    if(!frame)return;
    c.actor=actor.current;
    c.partner=host.actor?.position;
    const [x,y,z,yaw,tilt,px,py,pz,turn,speed,seat,curl,touch,pace]=frame.pose;
    const f=c.started&&!still?1-Math.exp(-dt*16):1;
    c.started=true;
    follow(actor.current,x,y,z,yaw,f);
    actor.current.rotation.order="YXZ";
    actor.current.rotation.x+=(tilt-actor.current.rotation.x)*f;
    follow(pet.current,px,py,pz,turn,f);
    c.speed=speed;c.seat=seat;c.curl=curl;c.pet=touch;c.catSpeed=pace;
    c.phase+=dt*speed*(speed>1.3?5.9:7.6);c.catPhase+=dt*pace*17;
    if(visit.pair?.type==='together'&&visit.pair.place===frame.place)together(visit.pair,actor.current,c,vanik,null,still);
  });
  return <>
    <group ref={actor}><Walker {...{home,still,vanik,visit}} control={c}/></group>
    <group ref={pet}><HouseCat {...{still,vanik}} control={c}/></group>
  </>;
}

export default function VisitPlayers({visit,c,home=false,still}){
  const previous=useRef(""),next=useRef(0);
  useEffect(()=>{previous.current="";next.current=0},[visit.role]);
  const place=home?"home":"garden";
  useFrame(({clock})=>{
    const {actor,animal}=c;
    c.partner=visit.peer.current?.place===place?visit.peer.current.pose:null;
    if(!visit.role||!actor||!animal||clock.elapsedTime<next.current)return;
    next.current=clock.elapsedTime+.075;
    const pose=[...actor.position,actor.rotation.y,actor.rotation.x,...animal.position,
      animal.rotation.y,c.speed,c.seat,c.curl,c.pet,c.catSpeed].map(n=>Math.round((n||0)*1000)/1000);
    const key=pose.join();
    if(key!==previous.current){
      visit.send({type:"pose",place,pose});
      previous.current=key;
    }
  });
  return visit.role&&visit.place===place?<Suspense fallback={null}>
    <Guest host={c} {...{visit,home,still}}/>
  </Suspense>:null;
}
