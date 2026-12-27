import {MathUtils,Vector3} from "three";
import {routeTo} from "./cottage-navigation.mjs";
import {reactions} from "./reactions.mjs";

const {smoothstep,lerp}=MathUtils;
const gap={hands:.74,tender:.34,kiss:.36,hug:.33,waltz:.57,rose:.83};
const look=new Vector3(),target=new Vector3(),direction=new Vector3();

export function timing(cue,now=performance.now()){
  const duration=reactions[cue.name].duration;
  const elapsed=(now-cue.start)/1000;
  const t=elapsed-(cue.stage?.approach||0);
  const fade=cue.stage?1.17:.54;
  const weight=smoothstep(t,0,fade)*smoothstep(duration-t,0,fade);
  return {t,elapsed,weight};
}

function approachPath(cue,male,side){
  const [x,,z,yaw]=male?cue.v:cue.a;
  const goal={x:cue.stage.x+side*.59,z:cue.stage.z};
  const points=cue.place==="home"?routeTo(x,z,goal):[goal];
  const segments=[];
  let prev={x,z},total=0;
  for(const point of points){
    const length=Math.hypot(point.x-prev.x,point.z-prev.z);
    if(length>.001)segments.push({prev,point,length,start:total});
    total+=length;
    prev=point;
  }
  return {segments,total,yaw};
}

// Both devices follow the same path from the server's snapshots. During
// playback only the local actor updates navigation and the camera.
export function together(cue,actor,c,male,camera,still){
  const {stage,name}=cue;
  if(stage.rest)return;
  const side=male?stage.sign:-stage.sign;
  if(c.choreo?.cue!==cue){
    c.choreo={...approachPath(cue,male,side),cue};
    if(camera){
      c.choreo.view=camera.position.clone();
      c.choreo.focus=camera.getWorldDirection(new Vector3()).multiplyScalar(3).add(camera.position);
    }
  }
  const {total,segments,yaw,view,focus}=c.choreo;
  const {t,elapsed,weight}=timing(cue);
  const progress=smoothstep(elapsed,0,stage.approach);
  const distance=total*progress;
  const moving=segments.find(s=>distance<s.start+s.length);
  const close=smoothstep(t,0,1.2)*smoothstep(reactions[name].duration-t,0,1.2);
  const spin=name==="waltz"&&!still?1.07*Math.sin(t*.69)*weight:0;
  const radius=lerp(.59,gap[name]/2,close);
  let x=stage.x+side*radius*Math.cos(spin),z=stage.z-side*radius*Math.sin(spin);
  let facing=side*Math.PI/2+spin;
  if(moving){
    const {prev,point,length,start}=moving;
    const f=(distance-start)/length;
    x=lerp(prev.x,point.x,f);z=lerp(prev.z,point.z,f);
    const walk=Math.atan2(prev.x-point.x,prev.z-point.z);
    const diff=walk-facing;
    facing+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-smoothstep(progress,.72,1))*smoothstep(total,0,.36);
  }
  const diff=facing-yaw;
  facing=yaw+Math.atan2(Math.sin(diff),Math.cos(diff))*smoothstep(elapsed,0,.56);
  c.speed=progress<1?Math.min(1,total*6*progress*(1-progress)/stage.approach/1.6):0;
  c.phase=distance*4.8;
  c.x=x;c.z=z;c.facing=facing;
  actor.position.set(x,0,z);
  actor.rotation.set(0,facing,0,"YXZ");
  if(!camera)return;
  const mix=still?1:smoothstep(elapsed,0,.7);
  const zoom=still?0:weight;
  const full=name==="waltz";
  const height=lerp(1.15,full?1.17:1.42,zoom);
  const portrait=camera.aspect<.8;
  const range=lerp(portrait?3.55:3.1,full?2.6:portrait?1.78:1.48,zoom);
  const centerX=lerp(x,stage.x,progress),centerZ=lerp(z,stage.z,progress);
  target.set(centerX,lerp(2.16,1.62,zoom),centerZ+range);
  if(cue.place==="home")target.z=Math.min(5.28,target.z);
  camera.position.lerpVectors(view,target,mix);
  direction.set(centerX,height,centerZ);
  camera.lookAt(look.lerpVectors(focus,direction,mix));
}
