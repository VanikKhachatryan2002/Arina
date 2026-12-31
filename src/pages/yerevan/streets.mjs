import {parkingBays} from "./abovyan.mjs";
import * as T from "three";
import center from "../yerevan-center.json" with {type:"json"};
import {routeStart,roads,sample,nearest,destination,clamp} from "../yerevan-road.mjs";

// Stations north of Pushkin are negative. Keep the pattern continuous through zero.
const cycle=(d,n)=>((d%n)+n)%n;

// Width tags have priority. A 3.25 m lane and margins are estimates.
// Keep the original clearance for assisted traffic around the holiday island.
export function roadProfile(s){
  const [x,z]=[s.x+s.dx*s.len/2,s.z+s.dz*s.len/2];
  let match,dist=2;
  for(const row of center.lanes){
    for(let i=1;i<row.points.length;i++){
      const [a,b]=row.points[i-1],[c,d]=row.points[i];
      const len=Math.hypot(c-a,d-b);
      if(!len||Math.abs(s.dx*(c-a)+s.dz*(d-b))<len*.91)continue;
      const u=clamp(((x-a)*(c-a)+(z-b)*(d-b))/(len*len),0,1);
      const gap=Math.hypot(x-a-u*(c-a),z-b-u*(d-b));
      if(gap<dist){match=row;dist=gap}
    }
  }
  if(!match)return {half:s.width,lanes:s.main?4:2};
  const half=(match.width||match.count*3.25+1.4)*.5;
  const loop=s.main&&s.at>=destination;
  const drivable=loop?s.width:Math.min(s.width,Math.max(3.8,half));
  return {half:drivable,lanes:match.count};
}

function distance(s,x,z){
  const t=clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len);
  return Math.hypot(x-s.x-s.dx*t,z-s.z-s.dz*t);
}
export function crossing(city,x,z,s,w){
  for(let i=-Math.floor((w-.65)/1.05);i<=Math.floor((w-.65)/1.05);i++){
    city.box(city.stone,x-i*1.05*s.dz,.03,z+i*1.05*s.dx,.52,.008,3.4,-s.yaw,"#dedacf",126);
  }
}

export function streets(city,profiles){
  const wear=city.own(new T.MeshLambertMaterial({
    transparent:true,opacity:.135,depthWrite:false,side:T.DoubleSide,vertexColors:true
  }));
  const markings=city.own(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const crossings=[];
  for(const {kind,p:[x,z]} of center.fixtures){
    if(kind!=="crossing")continue;
    const {s,dist}=nearest(x,z);
    if(dist>1.4)continue;
    crossings.push([x,z]);
    crossing(city,x,z,s,profiles.get(s).half);
  }
  // Buzand is mapped with a side crossing. Add the approach zebra, as
  // seen in the reference. The stop bars are visual, like the signals.
  const approach=sample(274);
  const lane=nearest(approach.x,approach.z,true).s;
  if(!crossings.some(([x,z])=>Math.hypot(x-approach.x,z-approach.z)<4)){
    crossing(city,approach.x,approach.z,lane,profiles.get(lane).half);
    crossings.push([approach.x,approach.z]);
  }
  for(const d of [200.5,274,351]){
    const p=sample(d-3.65);
    const w=profiles.get(nearest(p.x,p.z,true).s).half;
    city.box(city.stone,p.x,.027,p.z,2*w-.76,.009,.32,-p.yaw,"#e2dacc",128);
    // Direction arrows follow the inbound lane and leave opposing traffic free.
    const at=(u,t)=>{
      const q=sample(d-14+t,2.55+u);
      return [q.x,.029,q.z];
    };
    city.quad(markings,at(-.11,-1.5),at(.11,-1.5),at(.11,.42),at(-.11,.42),"#ede7dc");
    city.quad(markings,at(-.56,.38),at(.56,.38),at(.01,1.55),at(-.01,1.55),"#ede7dc");
  }
  for(const d of [routeStart+12,-11]){
    const p=sample(d);
    crossing(city,p.x,p.z,nearest(p.x,p.z,true).s,7);
    crossings.push([p.x,p.z]);
  }
  const route=roads.filter(s=>s.main);
  const ends=new Map();
  for(let i=0;i<route.length;i++){
    const s=route[i],before=route[i-1]||s,after=route[i+1]||s;
    function corner(a,b){
      const f=1/Math.max(1,1+a.dx*b.dx+a.dz*b.dz);
      return [-(a.dz+b.dz)*f,(a.dx+b.dx)*f,(profiles.get(a).half+profiles.get(b).half)/2];
    }
    ends.set(s,[corner(before,s),corner(s,after)]);
  }
  for(const s of roads){
    const {half:w,lanes}=profiles.get(s);
    const corners=ends.get(s)||[[-s.dz,s.dx,w],[-s.dz,s.dx,w]];
    const at=(t,u,h)=>{
      const f=clamp(t/s.len,0,1);
      const [a,b]=corners;
      return [s.x+s.dx*t+a[0]*(a[2]+u)*(1-f)+b[0]*(b[2]+u)*f,h,
        s.z+s.dz*t+a[1]*(a[2]+u)*(1-f)+b[1]*(b[2]+u)*f];
    };
    function strip(mat,left,right,start,end,y,color){
      const a=at(start,left,y),b=at(start,right,y),c=at(end,right,y),d=at(end,left,y);
      city.quad(mat,a,b,c,d,color);
    }
    // +Y winding. Asphalt and paving use continuous world UVs.
    const start=s.main?0:-.84,end=s.main?s.len:s.len+.84;
    const roadHeight=s.main ? .013:.009;
    // Keep curb faces outside the original collision envelope. Paved shoulders
    // occupy any difference between the lane estimate and the game envelope.
    const shoulder=s.width-w;
    if(shoulder>.01){
      for(const side of [-1,1]){
        const u=side===1?0:-2*w;
        strip(city.road,u,u+shoulder*side,start,end,roadHeight,"#cdc6c5");
      }
    }
    city.quad(city.road,at(start,-2*w,roadHeight),at(end,-2*w,roadHeight),at(end,0,roadHeight),at(start,0,roadHeight),"#ffffff");
    if(s.name!=="Улица Туманяна"&&Math.hypot(s.x,s.z)>150&&!s.main&&Math.hypot(s.x+327,s.z+95)>93)continue;
    const nearby=roads.filter(r=>r!==s&&Math.abs(r.dx*s.dx+r.dz*s.dz)<.85&&distance(r,s.x,s.z)<s.len+21);
    const spans=Math.ceil(s.len/2);
    for(let i=0;i<spans;i++){
      const start=i*s.len/spans,end=(i+1)*s.len/spans,t=(start+end)/2;
      const x=s.x+t*s.dx,z=s.z+t*s.dz;
      const junction=nearby.some(r=>distance(r,x,z)<profiles.get(r).half+2);
      const marked=crossings.some(([a,b])=>Math.hypot(x-a,z-b)<3);
      for(const side of [-1,1]){
        const edge=side===1?0:-2*w;
        const off=edge+side*shoulder;
        const [px,,pz]=at(t,off+side*1.35,0);
        if(nearby.some(r=>distance(r,px,pz)<profiles.get(r).half+1.7))continue;
        const bay=side===1&&s.main&&parkingBays.some(d=>Math.abs(s.at+t-d)<3.05);
        if(bay){
          strip(city.road,off,off+2.6,start,end,.014,"#ada6a0");
          strip(city.paving,off+2.6,off+5.1,start,end,.145,"#ebdfda");
          strip(markings,off+2.6,off+2.8,start,end,.15,"#ccc1ac");
          if(cycle(s.at+t,4)<2)strip(markings,off-.52,off-.37,start,end,.021,"#d4444b");
          continue;
        }
        const base=[start,end].map(d=>at(d,off,.015));
        const top=[start,end].map(d=>at(d,off,.145));
        city.quad(city.paving,top[0],top[1],at(end,off+side*3,.145),at(start,off+side*3,.145),"#ebdfda");
        city.quad(markings,base[0],base[1],top[1],top[0],"#978987");
        strip(markings,off,off+side*.19,start,end,.15,"#ccc1ac");
        if(!marked&&!junction){
          if(s.main&&s.at<destination-32){
            if(side<0)strip(markings,off+.32,off+.46,start,end,.021,"#e6b048");
            else if(cycle(s.at+t,4)<2)strip(markings,off-.52,off-.37,start,end,.021,"#d4444b");
          }else strip(markings,edge-side*.32,edge-side*.44,start,end,.019,"#c7c3af");
          strip(markings,off,off-side*.29,start,end,.018,"#37353b");
          if(cycle(s.at+t,24)<2.1&&s.main){
            const [a,,b]=at(t,off-side*.25,0);
            city.box(city.stone,a,.024,b,.33,.012,.7,-s.yaw,"#2a2725",91);
            for(let k=-3;k<=3;k++){
              city.box(city.stone,a+s.dx*k*.081,.034,b+s.dz*k*.081,.3,.006,.033,-s.yaw,"#635e58",85);
            }
          }
        }
      }
      if(!s.main||junction||marked)continue;
      // Keep broken lines out of junctions and across the mapped crossings.
      for(const side of [-1,1]){
        const u=-w+side*w*.48;
        for(const tyre of [-.78,.78]){
          strip(wear,u+tyre-.112,u+tyre+.112,start,end,.017,"#524d51");
        }
      }
      if(cycle(s.at+t,63)<1.9){
        const [x,,z]=at(t,-w+1.7,0);
        city.cylinder(city.stone,x,.024,z,.36,.012,"#312d2e",98);
        city.cylinder(city.stone,x,.031,z,.301,.01,"#665d5a",98);
      }
      for(let k=1;k<lanes;k++){
        const u=-2*w*k/lanes;
        const mid=lanes===2&&s.at<destination;
        if(mid||cycle(s.at+t,7.8)<3.65)strip(markings,u-.07,u+.07,start,end,.022,"#e1decf");
      }
    }
  }
}
