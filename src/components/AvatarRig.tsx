import React,{Suspense,useEffect,useMemo,useRef,useState,useTransition} from "react";
import {createPortal} from "react-dom";
import "../styles/wardrobe.css";
import {useFrame} from "@react-three/fiber";
import {useModel} from "./model-cache.mjs";
import {useGLTF} from "@react-three/drei";
import * as T from "three";
import {clone} from "three/addons/utils/SkeletonUtils.js";
import {characters,moves} from "../data/characters";
import {gesture,ReactionEffect} from "../pages/Reactions.jsx";
import {pairedArms} from "../pages/paired-arms.mjs";
import {timing} from "../pages/paired-motion.mjs";

const base=import.meta.env.BASE_URL;
const key=(s:string)=>s.replace(/^mixamorig[:_]?/i,"").replace(/[^a-z0-9]/gi,"").toLowerCase();

function build(source:T.Group,clips:T.AnimationClip[],height:number){
  const root=clone(source);
  root.updateMatrixWorld(true);
  const bones=new Map<string,T.Bone>(),materials=new Set<T.Material>();
  root.traverse(node=>{
    if(node instanceof T.Bone)bones.set(key(node.name),node);
    if(!(node instanceof T.Mesh))return;
    node.castShadow=node.receiveShadow=true;
    node.frustumCulled=false;
    const tune=(m:T.MeshStandardMaterial)=>{
      const copy=m.clone();
      copy.roughness=.65;copy.envMapIntensity=1.1;
      materials.add(copy);
      return copy;
    };
    node.material=Array.isArray(node.material)?node.material.map(tune):tune(node.material);
  });
  const bounds=new T.Box3().setFromObject(root,true);
  const scale=height/(bounds.max.y-bounds.min.y);
  const mixer=new T.AnimationMixer(root);
  const actions=new Map<string,T.AnimationAction>();
  function bind(clip:T.AnimationClip){
    if(actions.has(clip.name))return;
    const tracks=clip.tracks.flatMap(track=>{
      const [name,property]=track.name.split(".");
      const bone=bones.get(key(name));
      if(!bone)return [];
      const t=track.clone();
      t.name=bone.name+"."+property;
      if(property==="position"&&key(name)==="hips"){
        const ratio=bone.position.y/(clip.name==="Idle"?.984:height===1.76?.984:1.01);
        for(let i=0;i<t.values.length;i+=3){
          // Keep travel in the navigation controller. Retain vertical motion for flips.
          t.values[i]=bone.position.x;t.values[i+1]*=ratio;t.values[i+2]=bone.position.z;
        }
      }
      return [t];
    });
    actions.set(clip.name,mixer.clipAction(new T.AnimationClip(clip.name,clip.duration,tracks)));
  }
  clips.forEach(bind);
  const limbs=["RightUpLeg","LeftUpLeg","RightArm","LeftArm"].map((name,i)=>{
    const arm=i>=2,side=i%2?1:-1;
    const upper=new T.Object3D(),lower=new T.Object3D();
    upper.position.set(side*(arm?.18:.1),arm?.44:0,0);
    lower.position.set(0,arm?-.29:-.42,0);
    return {upper,lower,bone:bones.get(key(name))!,joint:bones.get(key(name.replace("UpLeg","Leg").replace("Arm","ForeArm")))!};
  });
  const neck=new T.Object3D();
  const direction=new T.Vector3(),current=new T.Vector3(),q=new T.Quaternion(),parent=new T.Quaternion();
  function aim(bone:T.Bone,child:T.Object3D,rotation:T.Quaternion,weight:number){
    direction.set(0,-1,0).applyQuaternion(rotation);
    parent.identity();
    for(let p=bone.parent;p&&p!==root;p=p.parent)parent.premultiply(p.quaternion);
    direction.applyQuaternion(parent.invert());
    current.copy(child.position).normalize().applyQuaternion(bone.quaternion);
    q.setFromUnitVectors(current,direction.normalize()).multiply(bone.quaternion);
    bone.quaternion.slerp(q,weight);
  }
  // Three's mixer skips unchanged tracks, so remove the previous gesture before evaluating it.
  const align=pairedArms(bones);
  const torso=["hips","spine","spine1","spine2","neck","head","rightshoulder","leftshoulder"].map(n=>bones.get(n)!).filter(Boolean);
  const neutral=torso.map(b=>b.quaternion.clone());
  const affected=limbs.flatMap(({bone,joint})=>[bone,joint]).concat(torso,bones.get("righthand")!,bones.get("lefthand")!);
  const saved=affected.map(b=>b.quaternion.clone());
  let posed=false;
  function restore(){
    if(posed)affected.forEach((b,i)=>b.quaternion.copy(saved[i]));
    posed=false;
  }
  function pose(body:T.Group,seated:boolean,cue:any,male:boolean,still:boolean,control:any){
    const seat=seated?1:control?.seat||0;
    body.rotation.set(0,0,0);body.position.set(0,0,0);
    if(!cue&&seat<.001)return;
    neck.rotation.set(0,0,0);
    limbs.forEach(({upper,lower},i)=>{
      upper.rotation.set((i<2?-1.45:seated?-.83:-.25)*seat,0,0);
      lower.rotation.set((i<2?1.28:seated?-.62:-.96)*seat,0,0);
    });
    if(cue){
      // Legacy gestures are defined on a forward-facing hip pivot.
      body.rotation.y=Math.PI;
      gesture(cue,{limbs,neck,pairedArms:!!cue.stage},body,male,still,control);
      body.rotation.y-=Math.PI;
    }
    const phase=cue&&timing(cue);
    const weight=Math.max(seat,phase?.weight||0);
    if(!weight)return;
    affected.forEach((b,i)=>saved[i].copy(b.quaternion));
    posed=true;
    if(cue?.stage)torso.forEach((b,i)=>b.quaternion.slerp(neutral[i],phase.weight));
    bones.get("neck")?.quaternion.multiply(neck.quaternion);
    for(const [i,{upper,lower,bone,joint}] of limbs.entries()){
      lower.quaternion.premultiply(upper.quaternion);
      if(i>=2&&cue?.stage)continue;
      aim(bone,joint,upper.quaternion,weight);
      aim(joint,joint.children[0],lower.quaternion,weight);
    }
    if(cue?.stage&&phase.weight)align(body.parent!,cue,male,phase.weight,phase.t);
  }
  return {root,scale,ground:-bounds.min.y*scale,mixer,actions,bind,pose,restore,dispose(){
    mixer.stopAllAction();mixer.uncacheRoot(root);materials.forEach(m=>m.dispose());
    root.traverse(n=>{if(n instanceof T.SkinnedMesh)n.skeleton.dispose()});
  }};
}

type Props={place?:string;vanik:boolean;visit:any;control?:any;still?:boolean;seated?:boolean};
const soloStarts=new WeakMap<object,number>();
function OptionalMotion({url,rig,event}:{url:string;rig:ReturnType<typeof build>;event:any}){
  const {animations}=useGLTF(url);
  React.useLayoutEffect(()=>{
    animations.forEach(rig.bind);
    // Solo actions can wait for the download. Shared actions follow the room clock.
    if(!event.sync&&!soloStarts.has(event))soloStarts.set(event,performance.now());
  },[animations,rig,event]);
  return null;
}

function Actor({vanik,visit,place="city",control,still=false,seated=false,outfit}:{outfit:number}&Props){
  const person=vanik?"Vanik":"Arina",role=vanik?"vanik":"arina";
  const spec=characters[person];
  const suffix=spec.outfits[outfit]?.[0]||"";
  const {scene}=useModel(base+"models/people/"+person+"/"+person+suffix+".glb");
  const {animations}=useGLTF(base+"motions/"+person+".glb");
  const rig=useMemo(()=>build(scene,animations,spec.height),[scene,animations,spec]);
  useEffect(()=>()=>rig.dispose(),[rig]);
  const body=useRef<T.Group>(null!);
  const last=useRef<T.AnimationAction|null>(null);
  const active=visit.pair?.type==="together"?visit.pair:visit.solo?.[role];
  const cue=!seated&&active?.place===place?active:null;
  const move=visit.cityMoves[role];
  const event=move?.place===place?move:null;
  const name=event?.name==="Flex"?(vanik?"BicepFlex":"CuteReaction"):event?.name;
  useFrame((_,dt)=>{
    const speed=seated?0:control.speed;
    const run=speed>1.45;
    const emote=rig.actions.get(name);
    const elapsed=event?(performance.now()-(soloStarts.get(event)??event.start))/1000:0;
    const duration=event?.sync&&name==="Dance3"?5.93:event?.sync&&event.name==="Flex"?6.93:emote?.getClip().duration||0;
    const playing=!seated&&!(control?.seat>.1)&&!cue&&speed<.1&&!!emote&&elapsed>=0&&elapsed<duration;
    const action=playing?emote!:rig.actions.get(speed>.08?(run||vanik?"Run":"Walk"):"Idle")!;
    if(action!==last.current){
      const old=last.current;
      if(old?.getMixer()===rig.mixer)old.fadeOut(.18);
      action.reset().play();
      if(old?.getMixer()===rig.mixer)action.fadeIn(.18);
      else if(old)action.time=old.time%action.getClip().duration;
      last.current=action;
    }
    action.timeScale=playing||seated?0:vanik&&speed>.08&&!run?.57:1;
    if(playing)action.time=elapsed*action.getClip().duration/duration;
    rig.restore();
    rig.mixer.update(Math.min(dt,.1));
    rig.pose(body.current,seated,cue,vanik,still,control);
  });
  return <group rotation-y={Math.PI} position-y={seated?0:spec.height*.53}>
    {name&&<Suspense fallback={null}>
      <OptionalMotion rig={rig} event={event} url={base+"motions/"+person+"-"+name+".glb"}/>
    </Suspense>}
    <group ref={body}>
      <group scale={rig.scale} position-y={rig.ground-spec.height*.53}><primitive object={rig.root} dispose={null}/></group>
      {cue&&<ReactionEffect cue={cue} male={vanik} still={still}/>}
    </group>
  </group>;
}

export function AvatarRig(props:Props){
  // Start the small core bundle in parallel with this actor's requested model.
  const person=props.vanik?"Vanik":"Arina";
  useEffect(()=>{useGLTF.preload(base+"motions/"+person+".glb")},[person]);
  const index=props.visit.outfits[props.vanik?"vanik":"arina"];
  const [outfit,set]=useState(index);
  const [,transition]=useTransition();
  useEffect(()=>transition(()=>set(index)),[index]);
  return <Suspense fallback={null}><Actor {...props} outfit={outfit}/></Suspense>;
}

export function Wardrobe({visit,reset,foot,place="city"}:{visit:any;reset:()=>void;foot:boolean;place?:string}){
  const modal=useRef<HTMLDialogElement>(null!);
  useEffect(()=>{if(visit.call||visit.ride?.type==="offer")modal.current?.close()},[visit.call,visit.ride]);
  const [animations,showAnimations]=useState(false);
  const [sync,toggle]=useState(false);
  const role=visit.vanik?"vanik":"arina",spec=characters[visit.vanik?"Vanik":"Arina"];
  const together=visit.avatarSync&&visit.peer.current?.place===place&&
    (place!=="city"||visit.peer.current.pose[8]===1)&&
    (place!=="museum"||(visit.peerHall===visit.room&&visit.peerGarden===visit.roses))&&
    (place!=="home"||!visit.activity);
  return <>
    <button className="wardrobe-open" aria-haspopup="dialog" onClick={()=>{reset();showAnimations(false);modal.current.showModal()}}>Гардероб</button>
    {createPortal(<dialog ref={modal} className="city-wardrobe" aria-label="Гардероб">
      <div className="wardrobe-heading"><strong>{visit.vanik?"Ваник":"Арина"} · {animations&&foot?"Анимации":"Гардероб"}</strong>
        <button aria-label="Закрыть" onClick={()=>modal.current.close()}>×</button></div>
      {foot&&<div className="wardrobe-switch" role="group" aria-label="Раздел">
        <button aria-pressed={!animations} onClick={()=>showAnimations(false)}>Гардероб</button>
        <button aria-pressed={animations} onClick={()=>showAnimations(true)}>Анимации</button>
      </div>}
      {!foot||!animations?<section>{spec.outfits.map(([,label],i)=><button key={label} aria-pressed={visit.outfits[role]===i}
        onClick={()=>{visit.dress(i,place);modal.current.close()}}>{label}</button>)}</section>:<>
        <label><input type="checkbox" checked={!!(sync&&together)} disabled={!together}
          onChange={e=>toggle(e.target.checked)}/> Синхронизировать с партнёром</label>
        <section>{Object.entries(moves).map(([name,label])=>name==="PushUp"&&!visit.vanik?null:
          <button key={name} onClick={()=>{visit.move(name,!!(together&&sync&&name!=="PushUp"),place);modal.current.close()}}>
            {name==="Flex"?(visit.vanik?"Показать силу":"Умилиться"):label}</button>)}</section>
      </>}
    </dialog>,document.body)}
  </>;
}
