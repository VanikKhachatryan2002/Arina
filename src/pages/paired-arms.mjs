import {Vector3,Quaternion,MathUtils} from "three";

// Targets in metres in the avatar's unscaled, forward-facing frame.
// Solve from the actual shoulder and wrist joints of each outfit.
export function pairedArms(bones){
  const shoulder=new Vector3(),aim=new Vector3(),pole=new Vector3(),elbow=new Vector3();
  const target=new Vector3(),from=new Vector3(),to=new Vector3(),origin=new Vector3();
  const inverse=new Quaternion(),turn=new Quaternion();
  function point(bone,child,end,weight){
    bone.getWorldPosition(origin);
    bone.parent.getWorldQuaternion(inverse).invert();
    child.getWorldPosition(from).sub(origin).applyQuaternion(inverse).normalize();
    to.subVectors(end,origin).applyQuaternion(inverse).normalize();
    turn.setFromUnitVectors(from,to).multiply(bone.quaternion);
    bone.quaternion.slerp(turn,weight);
  }
  const arms=["Right","Left"].map((side,i)=>{
    const get=part=>bones.get((side+part).toLowerCase());
    return {upper:get("Arm"),lower:get("ForeArm"),hand:get("Hand"),finger:get("HandMiddle1"),s:i?1:-1};
  });
  return (frame,cue,male,w,t)=>{
    for(const {upper,lower,hand,finger,s} of arms){
      let blend=w;
      const inside=male?s===-1:s===1;
      const giving=cue.from===(male?"vanik":"arina");
      let x,y,z,dx=0,dy=0,dz=1,out=.65,down=-1;
      if(cue.stage.rest){
        const bed=cue.stage.rest==="bed";
        if(!inside){
          if(cue.name==="hands")continue;
          x=-s*(bed?.25:.18);y=cue.name==="kiss"?1.25:1.09;z=.26;dx=-s;dz=-.2;
        }else if(cue.name==="hands"){
          x=s*(bed?.31:.24);y=1.04+(male&&!bed?.07:0);z=bed?.18:.34;dx=s;dz=.45;
        }else{
          x=s*(bed?.6:.52);y=male?1.32:1.14;z=male?-.19:-.17;dx=s;dz=male?.3:-.25;
        }
      }else switch(cue.name){
        case "hands":
          x=s*.19;y=1.07+.018*Math.sin(t*2)+(male?.012:-.012);z=.306;out=.35;
          break;
        case "waltz":
          if(inside){x=s*.35;y=1.37;z=.224;dy=.55}
          else{x=s*.19;y=male?1.2:1.4;z=.455;dy=male?-.25:.1;dx=-s*.55}
          break;
        case "rose":{
          if((s===-1)!==giving)continue;
          const pass=MathUtils.smoothstep(t,1.48,2.72);
          x=s*.13;y=giving?1.25:1.2;z=giving?.25+.18*pass:.35;
          if(!giving)blend*=pass;
          break;
        }
        case "kiss":
          x=s*(male?.19:.17);y=male?1.13:1.408;z=male?.396:.32;
          dx=-s;dz=.52;dy=male?.04:.28;out=1;down=male?-.9:-.45;
          break;
        default:{
          const high=cue.name==="tender"?!male:male;
          x=s*.112-.052;y=high?1.35:1.13;z=high?.443:.45;
          dx=-s;dz=.05;out=1.6;down=high?-.14:-.32;
        }
      }
      upper.getWorldPosition(shoulder);
      const a=lower.getWorldPosition(origin).distanceTo(shoulder);
      const b=hand.getWorldPosition(from).distanceTo(origin);
      frame.localToWorld(target.set(x,y-frame.position.y,z));
      aim.subVectors(target,shoulder);
      const d=MathUtils.clamp(aim.length(),Math.abs(a-b)+.001,a+b-.001);
      aim.normalize();
      const along=(a*a-b*b+d*d)/(2*d);
      pole.set(s*out,down,-.24).transformDirection(frame.matrixWorld);
      pole.addScaledVector(aim,-pole.dot(aim)).normalize();
      elbow.copy(shoulder).addScaledVector(aim,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      point(upper,lower,elbow,blend);
      point(lower,hand,target,blend);
      if(finger){
        hand.getWorldPosition(origin);
        target.set(dx,dy,dz).transformDirection(frame.matrixWorld).add(origin);
        point(hand,finger,target,blend);
      }
    }
  };
}
