import React,{Suspense,useEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {together} from "./paired-motion.mjs";
import {Walker} from "./GardenCharacters.jsx";

function Companion({visit,room,still}){
  const avatar=useRef();
  const gait=useRef({speed:0,phase:0,place:"museum"}).current;
  useFrame(({camera},dt)=>{
    const guest=avatar.current;
    const msg=visit.peer.current;
    if(!guest)return;
    if(msg?.place!=="museum"||msg.pose[0]!==room){
      guest.visible=false;
      return;
    }
    if(visit.pair?.type==="together"&&visit.pair.place==="museum"){
      guest.visible=true;
      together(visit.pair,guest,gait,!visit.vanik,null,still);
      return;
    }
    const [,x,z,angle]=msg.pose;
    const gap=Math.hypot(x-guest.position.x,z-guest.position.z);
    const blend=gap>3||!guest.visible||still?1:1-Math.exp(-16*dt);
    guest.position.x+=(x-guest.position.x)*blend;
    guest.position.z+=(z-guest.position.z)*blend;
    const turn=angle-guest.rotation.y;
    guest.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
    gait.speed=gap>3?0:Math.min(2,gap*5);
    gait.phase+=dt*gait.speed*7.6;
    guest.visible=Math.hypot(camera.position.x-x,camera.position.z-z)>.46;
  });
  return <group ref={avatar} visible={false}>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.024,0]} scale={[.38,.29,1]}>
      <circleGeometry args={[1,28]}/><meshBasicMaterial color="#201828" transparent opacity={.26} depthWrite={false}/>
    </mesh>
    <Suspense fallback={null}>
      <Walker visit={visit} control={gait} still={still} vanik={!visit.vanik}/>
    </Suspense>
  </group>;
}

// First-person walking switches to a shared view only for an accepted gesture.
function Portrait({visit,still,onFinish}){
  const avatar=useRef(),saved=useRef();
  const gait=useRef({speed:0,phase:0,place:"museum"}).current;
  useFrame(({camera})=>{
    const actor=avatar.current;
    if(!actor)return;
    const pair=visit.pair?.type==="together"&&visit.pair.place==="museum"?visit.pair:null;
    const solo=visit.solo[visit.role||"arina"];
    const preview=solo?.place==="museum"||visit.museumPreview;
    if(!pair&&!preview){
      actor.visible=false;
      if(saved.current){
        const {position,quaternion}=saved.current;
        camera.position.copy(position);camera.quaternion.copy(quaternion);
        saved.current=null;
        if(gait.choreo){
          onFinish({x:gait.x,z:gait.z,yaw:gait.facing,pitch:0});
          gait.choreo=null;
        }
      }
      return;
    }
    if(!saved.current)saved.current={position:camera.position.clone(),quaternion:camera.quaternion.clone()};
    actor.visible=true;
    if(pair){
      together(pair,actor,gait,visit.vanik,camera,still);
      return;
    }
    const {x,z}=saved.current.position;
    actor.position.set(x,0,z);
    const dir=z>2.3?-1:1;
    actor.rotation.y=dir===1?Math.PI:0;
    camera.position.set(x,1.48,z+dir*(camera.aspect<.8?2.55:2.12));
    camera.lookAt(x,1.11,z);
  });
  return <group ref={avatar} visible={false}>
    <Suspense fallback={null}><Walker control={gait} visit={visit} still={still} vanik={visit.vanik}/></Suspense>
  </group>;
}

export default function MuseumVisitors({visit,room,still,onFinish}){
  const last=useRef(""),next=useRef(0);
  useEffect(()=>{
    last.current="";next.current=0;
    return ()=>{if(visit.crossScene)visit.send({type:"museumExit"})};
  },[visit.send,visit.crossScene]);
  useFrame(({camera,clock})=>{
    if(!visit.crossScene||visit.pair?.type==="together"||clock.elapsedTime<next.current)return;
    // The close-up camera used during a solo gesture isn't a walking position.
    if(visit.solo[visit.role||"arina"]?.place==="museum"||visit.museumPreview)return;
    next.current=clock.elapsedTime+.075;
    camera.updateMatrixWorld();
    const {x,z}=camera.position,yaw=Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]);
    const pose=[room,x,z,Math.atan2(Math.sin(yaw),Math.cos(yaw))].map(n=>Math.round(n*1000)/1000);
    const key=pose.join();
    if(last.current!==key){
      visit.send({type:"museum",pose});
      last.current=key;
    }
  });
  return <>
    <Portrait {...{visit,still,onFinish}}/>
    {visit.role&&visit.place==="museum"&&visit.peerHall===room&&
      <Companion {...{visit,room,still}}/>}
  </>;
}
