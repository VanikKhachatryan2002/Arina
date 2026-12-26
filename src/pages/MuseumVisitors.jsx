import React,{Suspense,useEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {Walker} from "./GardenCharacters.jsx";

function Companion({visit,room,still}){
  const avatar=useRef();
  const gait=useRef({speed:0,phase:0}).current;
  useFrame(({camera},dt)=>{
    const guest=avatar.current;
    const msg=visit.peer.current;
    if(!guest)return;
    if(msg?.place!=="museum"||msg.pose[0]!==room){
      guest.visible=false;
      return;
    }
    const [,x,z,angle]=msg.pose;
    const gap=Math.hypot(x-guest.position.x,z-guest.position.z);
    const blend=gap>3||!guest.visible||still?1:1-Math.exp(-16*dt);
    guest.position.x+=(x-guest.position.x)*blend;
    guest.position.z+=(z-guest.position.z)*blend;
    const turn=angle-guest.rotation.y;
    guest.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
    gait.speed=gap>3?0:Math.min(1,gap*6);
    gait.phase+=dt*gait.speed*7.6;
    guest.visible=Math.hypot(camera.position.x-x,camera.position.z-z)>.46;
  });
  return <group ref={avatar} visible={false}>
    <Suspense fallback={null}>
      <Walker control={gait} still={still} vanik={!visit.vanik}/>
    </Suspense>
  </group>;
}

export default function MuseumVisitors({visit,room,still}){
  const last=useRef(""),next=useRef(0);
  useEffect(()=>{
    last.current="";next.current=0;
    return ()=>{if(visit.crossScene)visit.send({type:"museumExit"})};
  },[visit.send,visit.crossScene]);
  useFrame(({camera,clock})=>{
    if(!visit.crossScene||clock.elapsedTime<next.current)return;
    next.current=clock.elapsedTime+.075;
    const {x,z}=camera.position,yaw=camera.rotation.y;
    const pose=[room,x,z,Math.atan2(Math.sin(yaw),Math.cos(yaw))].map(n=>Math.round(n*1000)/1000);
    const key=pose.join();
    if(last.current!==key){
      visit.send({type:"museum",pose});
      last.current=key;
    }
  });
  return visit.role&&visit.place==="museum"&&visit.peerHall===room?
    <Companion {...{visit,room,still}}/>:null;
}
