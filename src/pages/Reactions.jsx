import React,{useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as THREE from "three";
import {timing} from "./paired-motion.mjs";

const {sin,cos}=Math;
const {smoothstep,lerp}=THREE.MathUtils;

// Solve a two-link arm in the torso's coordinate system. Elbows bend
// towards the pole while the palm follows its target through the blend.
const aim=new THREE.Vector3(),pole=new THREE.Vector3(),rest=new THREE.Vector3();
const inverse=new THREE.Quaternion();
const elbow=new THREE.Vector3(),upperQ=new THREE.Quaternion(),lowerQ=new THREE.Quaternion();
function reach(limb,male,side,x,y,z,amount,out=.8,down=-1){
  const {upper,lower}=limb;
  const a=lower.position.length();
  rest.set(side*(male ? .054:.061),male?-.285:-.231,male ? .077:.055);
  const b=rest.length();
  aim.set(side*x,y,z).sub(upper.position);
  const d=THREE.MathUtils.clamp(aim.length(),Math.abs(a-b)+.001,a+b-.001);
  aim.normalize();
  const along=(d*d+a*a-b*b)/(2*d);
  pole.set(side*out,down,.04);
  pole.addScaledVector(aim,-pole.dot(aim)).normalize();
  elbow.copy(aim).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  upperQ.setFromUnitVectors(pole.copy(lower.position).normalize(),elbow.normalize());
  aim.multiplyScalar(d).addScaledVector(elbow,-a);
  lowerQ.setFromUnitVectors(rest.normalize(),aim.applyQuaternion(inverse.copy(upperQ).invert()).normalize());
  upper.quaternion.slerp(upperQ,amount);
  lower.quaternion.slerp(lowerQ,amount);
}

// Blend gestures over the normal walking pose. Bone axes are in model space:
// -X raises a forearm forward and Z spreads the arms away from the ribs.
export function gesture(cue,rig,body,male,still,control){
  const {limbs,neck,blink}=rig;
  const {weight:w,t}=timing(cue);
  if(!w)return;
  const me=male?"vanik":"arina",giving=cue.from===me;
  const time=still ? .8:t;
  const swing=sin(time*5),bounce=sin(time*10);
  function arm(i,lift,bend,spread,turn=0,elbow=0,amount=w){
    const {upper,lower}=limbs[i];
    const s=i===2?-1:1;
    upper.rotation.x=lerp(upper.rotation.x,-lift,amount);
    upper.rotation.z=lerp(upper.rotation.z,s*spread,amount);
    upper.rotation.y=s*turn*amount;
    lower.rotation.x=lerp(lower.rotation.x,-bend,amount);
    lower.rotation.z=s*elbow*amount;
  }
  const hand=(i,x,y,z,amount=w,out,down)=>!rig.pairedArms&&reach(limbs[i],male,i===2?-1:1,x,y,z,amount,out,down);
  function bendKnees(bend){
    for(const {upper,lower} of limbs.slice(0,2)){
      upper.rotation.x-=w*bend;
      lower.rotation.x+=2*w*bend;
    }
    body.position.y-=w*.91*(1-cos(bend));
  }
  function lean(angle){
    body.rotation.x+=angle*w;
    for(const {upper} of limbs.slice(0,2))upper.rotation.x-=angle*w;
  }
  const resting=cue.stage?.rest||control.seat>.1||control.actor?.rotation.x>.4;
  if(cue.stage?.rest){
    // Both rigs face the same way. Keep their hips on the cushions and
    // reach with the inside hands, including when the root is reclined.
    const side=male?-1:1,inside=male?2:3;
    const bed=cue.stage.rest==="bed",holding=cue.name==="hands";
    const kiss=cue.name==="kiss",snuggle=cue.name==="tender";
    const sway=still?0:.014*sin(t*2);
    const offset=holding?0:(bed?.07:0)+(kiss?.102:.108);
    body.position.x=side*offset*w;
    if(kiss)body.position.y=side*(bed?.039:-.007)*w;
    body.rotation.z=-side*(holding?.035:(kiss?.19:.185)+sway)*w;
    body.rotation.y+=side*(holding?.08:kiss?.5:.19)*w;
    if(!bed){
      // Counter the torso turn so both pairs of knees stay over their own feet.
      inverse.copy(body.quaternion).invert().multiply(upperQ.set(0,1,0,0));
      for(const leg of [limbs[0],limbs[1]])leg.upper.quaternion.premultiply(inverse);
    }
    neck.rotation.y=side*(kiss?.88:holding?.29:.47)*w;
    neck.rotation.z=-side*(snuggle?.19:.055)*w;
    neck.rotation.x+=(kiss&&male?.04:kiss?.12:.04)*w;
    if(holding)hand(inside,bed?.37:.303,bed?.12:.09,bed?.205:.33);
    else{
      hand(inside,.37,male?.36:.21,male?-.145:.205,w,.3,-1);
      hand(male?3:2,kiss?-.18:-.067,kiss?.42:snuggle?.32:.22,.26);
      if(kiss||snuggle){
        neck.userData.eyesClosed=w;
        if(blink)blink.value=Math.max(blink.value,w);
      }
    }
    return;
  }
  if(!cue.stage&&!resting){
    // Face the other walker, or the viewer when alone.
    const actor=control.actor;
    if(actor){
      const p=control.partner;
      const dx=p?actor.position.x-(p.x??p[0]):0,dz=p?actor.position.z-(p.z??p[2]):0;
      const yaw=Math.hypot(dx,dz)>.05?Math.atan2(dx,dz):Math.PI+(control.yaw??control.angle??0);
      const diff=yaw-actor.rotation.y;
      body.rotation.y+=Math.atan2(sin(diff),cos(diff))*w;
    }
  }
  switch(cue.name){
    case "heart":
      for(const i of [2,3])hand(i,.059,.424+.024*swing,.315);
      neck.rotation.z=.125*w;
      break;
    case "hands":
      for(const i of [2,3])hand(i,.213,.215+.027*swing,.375);
      neck.rotation.x+=(male?.13:-.08)*w;
      break;
    case "tender":
      lean(.184+.009*swing);
      for(const i of [2,3])hand(i,.105,male?.392:.512,.431,w,1,.2);
      body.position.x=.052*w;
      neck.rotation.y+=.28*w;
      neck.rotation.z=-.33*w;
      neck.userData.eyesClosed=w;
      if(blink)blink.value=Math.max(blink.value,w);
      break;
    case "wave":
      hand(2,.445+.102*swing,.771+.025*bounce,.17,w,.45,-1);
      neck.rotation.z=.085*w;
      break;
    case "laugh":
      arm(2,.31,1.22,.12,-1.16);
      arm(3,.41,1.09,.25,-.86);
      neck.rotation.x-=w*(.24+.075*bounce);
      lean(.11+.045*bounce);
      bendKnees(.11+.055*bounce);
      break;
    case "air":{
      const release=smoothstep(t,1.06,1.91);
      hand(2,.047+.095*release,.65-.13*release,.19+.29*release);
      neck.rotation.x+=w*.12*(1-release);
      lean(.09*release);
      break;
    }
    case "groove":
      arm(2,.53+.47*swing,1.26+.45*swing,.75+.59*swing);
      arm(3,.53-.47*swing,1.26-.45*swing,.75-.59*swing);
      bendKnees(.24+.13*bounce);
      body.rotation.y+=.41*swing*w;
      body.rotation.z=.105*swing*w;
      body.position.x=-.072*swing*w;
      neck.rotation.z=-.16*swing*w;
      break;
    case "rose":{
      const reach=smoothstep(t,1.48,2.72);
      const show=giving?1-smoothstep(t,2.9,4.5):reach;
      hand(giving?2:3,.13,male ? .334:.43,giving ? .31+.19*reach:.348,w*show);
      neck.rotation.x+=w*(.13+.17*(giving?1-reach:reach));
      lean(.07*show);
      break;
    }
    case "hug":
      lean(.205);
      for(const i of [2,3])hand(i,male ? .1:.12,male ? .395:.443,male ? .41:.485,w,1.1,male ? .26:-.51);
      body.position.x=.052*w;
      neck.rotation.y+=.36*w;
      neck.rotation.z=-.33*w;
      break;
    case "kiss":
      lean(male ? .185:.216);
      if(male)bendKnees(.145);
      else body.position.y+=.003*w;
      neck.rotation.x+=(male ? .05:-.29)*w;
      neck.rotation.z=.12*w;
      body.position.x=.043*w;
      for(const i of [2,3])hand(i,male ? .143:.21,male ? .29:.594,male ? .42:.38,w,1,male?-.82:.17);
      neck.userData.eyesClosed=smoothstep(t,.86,1.41)*smoothstep(5-t,.8,1.3);
      if(blink)blink.value=Math.max(blink.value,neck.userData.eyesClosed);
      break;
    case "waltz":{
      const sway=sin(time*2.76);
      hand(male?2:3,.405,male ? .433:.515,.312,w,.7,-1);
      hand(male?3:2,.243,male ? .337:.59,.5,w,.74,-.6);
      body.position.x=(male?1:-1)*w*.046*sway;
      body.rotation.z=w*.046*sway;
      neck.rotation.x+=(male ? .16:-.1)*w;
      limbs[0].upper.rotation.x+=w*.09*sway;
      limbs[1].upper.rotation.x-=w*.09*sway;
      break;
    }
  }
}

function Rose(){
  return <>
    <mesh><cylinderGeometry args={[.005,.006,.38,7]}/><meshStandardMaterial color="#397447"/></mesh>
    {[-1,1].map(s=><mesh key={s} position={[s*.037,.028*s,0]} rotation={[0,0,-s*.89]} scale={[.019,.062,.009]}>
      <sphereGeometry args={[1,9,7]}/><meshStandardMaterial color="#579453"/>
    </mesh>)}
    {Array.from({length:12},(_,i)=>{
      const a=i*2.4,r=.008+.003*i;
      return <mesh key={i} position={[r*sin(a),.212-.002*i,r*cos(a)]} rotation={[0,a,.16]} scale={[.036,.044,.016]}>
        <sphereGeometry args={[1,10,8]}/><meshStandardMaterial color={i%2?"#e62b56":"#a20934"}/>
      </mesh>;
    })}
  </>;
}

export function ReactionEffect({cue,male,still}){
  const ref=useRef();
  const heart=useMemo(()=>{
    const path=new THREE.Shape();
    path.moveTo(0,-.85);
    path.bezierCurveTo(-2, .58,-.55,1.4,0,.55);
    path.bezierCurveTo(.55,1.4,2,.58,0,-.85);
    return path;
  },[]);
  const rose=cue.name==="rose",air=cue.name==="air";
  const giving=cue.from===(male?"vanik":"arina");
  useFrame(({camera})=>{
    const g=ref.current;
    if(!g)return;
    const {t,weight}=timing(cue);
    if(rose){
      const pass=smoothstep(t,1.7,3.18);
      g.position.set(-.13,male ? .353:.439,.31+.19*pass);
      g.rotation.z=(giving?-1:1)*.31;
      g.scale.setScalar(weight);
    }else{
      g.children.forEach((h,i)=>{
        const f=THREE.MathUtils.clamp((t-(air?1.13:1.38)-i*.29)/1.46,0,1);
        h.position.set((i-1)*.105,.83+f*(still ? .12:.39),air ? .31+.76*f:.11);
        if(cue.name==="heart")h.position.set((i-1)*.08,.47+.38*f,.41);
        if(cue.stage?.rest)h.position.set((male?-1:1)*.19+(i-1)*.08,.96+f*.23,.27+.25*f);
        h.quaternion.copy(h.parent.getWorldQuaternion(inverse).invert()).multiply(camera.quaternion);
        h.scale.setScalar((.043+i*.009)*sin(Math.PI*f));
      });
    }
  });
  if(rose)return <group ref={ref}>{giving&&<Rose/>}</group>;
  if(!giving||!["heart","tender","hands","kiss","hug","air"].includes(cue.name))return null;
  return <group ref={ref}>{[0,1,2].map(i=><mesh key={i}>
    <shapeGeometry args={[heart]}/><meshBasicMaterial side={THREE.DoubleSide} color={i===1?"#ff759d":"#ffb3c2"}/>
  </mesh>)}</group>;
}
