import * as T from "three";
import north from "../abovyan-north.json" with {type:"json"};
import center from "../yerevan-center.json" with {type:"json"};
import {avenue,parkingBays} from "./abovyan.mjs";
import {nearest,sample} from "../yerevan-road.mjs";
import {canvasMap,seeded} from "./district.mjs";

// Leave room for balconies and cornices even where the source tree
// locations and the building outlines came from different surveys.
const outlines=[...center.buildings,...north.buildings];
function treeWidth(x,z){
  let gap=4;
  for(const {points} of outlines){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i];
      const u=c-a,v=d-b;
      const f=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
      gap=Math.min(gap,Math.hypot(x-a-u*f,z-b-v*f));
    }
  }
  return Math.max(0,(gap-1.05)*2);
}
function winterTree(city){
  const map=city.own(canvasMap(512,768,g=>{
    const rand=seeded(7203);
    function limb(x,y,angle,len,width,depth){
      const u=x+Math.sin(angle)*len,v=y-Math.cos(angle)*len;
      g.lineCap="round";g.lineWidth=width;
      g.strokeStyle=depth<2?"#493731":"#392a29";
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
      if(depth<3){
        g.strokeStyle="#adc4d785";g.lineWidth=width*.33+.55;
        g.beginPath();g.moveTo(x,y-1);g.lineTo(u,v-1);g.stroke();
      }
      if(!depth)return;
      for(const a of [-1,1]){
        const next=angle*.77+a*(.13+rand()*.82);
        limb(u,v,next,len*(.56+.32*rand()),width*.7,depth-1);
      }
    }
    for(let i=-3;i<=3;i++)limb(256,570,i*.248,78+rand()*37,10,8);
  }));
  return city.own(new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.31}));
}

function sign(city,x,z,yaw,name){
  const map=city.own(canvasMap(640,128,g=>{
    g.fillStyle="#12334a";g.fillRect(0,0,640,128);
    g.strokeStyle="#fff1d3";g.lineWidth=5;g.strokeRect(6,6,628,116);
    g.fillStyle="#fff1d3";g.font="bold 62px Sylfaen, sans-serif";g.textAlign="center";
    g.fillText(name,320,82,596);
  }));
  const plane=city.own(new T.PlaneGeometry(3.5,.7));
  const m=new T.Mesh(plane,city.own(new T.MeshBasicMaterial({map})));
  m.position.set(x,3.35,z);
  m.rotation.y=yaw;
  city.cell(x,z).group.add(m);
}

function vehicle(city,x,z,yaw,tint){
  const box=(u,y,v,w,h,d,color)=>city.box(city.stone,x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw),w,h,d,yaw,color,135);
  box(0,.61,0,1.8,.68,4.4,tint);
  box(0,1.14,.14,1.6,.59,2.54,"#24313b");
  box(0,1.45,.14,1.61,.083,2.55,tint);
  box(0,.18,0,2.17,.08,4.74,"#30282a");
  box(0,.61,2.21,.51,.13,.04,"#dedbce");
  box(0,.36,2.19,1.67,.096,.14,"#21222a");
  for(const side of [-1,1]){
    box(side*.82,1.16,.32,.056,.57,.12,tint);
    box(side*.62,.8,2.21,.4,.1,.036,"#c21d27");
    for(const offset of [-1.39,1.39]){
      city.instance(city.tyre,city.stone,x+side*.83*Math.cos(yaw)+offset*Math.sin(yaw),.355,z-side*.83*Math.sin(yaw)+offset*Math.cos(yaw),.32,.22,.32,yaw,"#15171b",135);
    }
  }
}

export function streetFurniture(city,profiles){
  city.tyre=city.own(new T.CylinderGeometry(1,1,1,12).rotateZ(Math.PI/2));
  const signal=city.own(new T.MeshBasicMaterial());
  const tree=winterTree(city);
  const limbs=city.own(new T.PlaneGeometry());
  avenue(city,tree,limbs,treeWidth);
  const paint=["#922234","#e2ded5","#3a4860","#242931","#b5b7b9","#64545a"];
  parkingBays.forEach((d,i)=>{
    const {x,z,yaw}=sample(d,8.96);
    vehicle(city,x,z,-yaw,paint[i]);
  });
  const occupied=[];
  const iron="#31333b",wood="#965640";
  for(const {kind,p:[x,z]} of center.fixtures){
    const {dist,s,offset}=nearest(x,z);
    const w=profiles.get(s).half,yaw=-s.yaw;
    if(kind==="crossing")continue;
    if(kind==="tree"||kind==="street_lamp"){
      const n=nearest(x,z,true);
      if(n.d>=15&&n.d<365&&n.dist<14)continue;
    }
    if(kind==="traffic_signals"){
      const side=offset>=0?1:-1;
      const clearance=Math.max(w,s.width)+.92;
      const a=x-s.dz*(side*clearance-offset),b=z+s.dx*(side*clearance-offset);
      const hit=nearest(a,b,false,true);
      if(hit.dist<hit.s.width+.24||occupied.some(([px,pz])=>Math.hypot(a-px,b-pz)<3))continue;
      occupied.push([a,b]);
      city.cylinder(city.stone,a,2.45,b,.085,4.9,iron);
      city.box(city.stone,a,4,b,.51,1.42,.39,yaw,iron);
      for(let i=-1;i<=1;i++){
        city.box(signal,a-.22*s.dx,4-i*.41,b-.22*s.dz,.26,.26,.04,yaw,i===1?"#4ef7ad":"#49262a",115);
      }
      continue;
    }
    if(dist<s.width+.42||dist>w+14||Math.hypot(x,z)<16)continue;
    if(occupied.some(([a,b])=>Math.hypot(x-a,z-b)<2.35))continue;
    occupied.push([x,z]);
    if(kind==="street_lamp"){
      city.cylinder(city.stone,x,3.2,z,.093,6.4,iron);
      city.cylinder(city.stone,x,.64,z,.21,1.22,iron);
      city.cylinder(signal,x,6.32,z,.35,.58,"#ffdfa6");
      city.cylinder(city.stone,x,6.71,z,.55,.18,iron);
      city.lamps.push({x,y:6.35,z});
    }
    if(kind==="tree"){
      const width=treeWidth(x,z);
      if(width<1.55)continue;
      city.cylinder(city.stone,x,2.12,z,.18,4.24,"#503737",158);
      const height=7+(Math.abs(x*31+z*53)%3);
      for(const rotation of [yaw,yaw+Math.PI/2]){
        city.instance(limbs,tree,x,height/2+.66,z,Math.min(height*.77,width),height,1,rotation,"white",174);
      }
    }
    if(kind==="bench"){
      for(let k=-2;k<=2;k++)city.box(city.stone,x-k*.11*s.dz,.62,z+k*.11*s.dx,1.9,.09,.094,yaw,wood,100);
      for(const side of [-1,1])city.box(city.stone,x+side*.68*s.dx,.36,z+side*.68*s.dz,.092,.56,.55,yaw,iron,100);
    }
    if(kind==="waste_basket"){
      city.cylinder(city.stone,x,.57,z,.31,.95,iron,100);
      city.cylinder(city.stone,x,1.05,z,.334,.05,"#968774",100);
    }
  }
  for(const [id,index,text] of [[1531851468,0,"ԱՐԱՄԻ ՓՈՂՈՑ"],[1364266511,1,"ՓԱՎՍՏՈՍ ԲՈՒԶԱՆԴԻ ՓՈՂՈՑ"]]){
    const row=center.lanes.find(l=>l.id===id);
    const p=row?.points[index];
    if(!p)continue;
    const {s}=nearest(...p,true);
    const setback=s.width+1.13;
    const x=p[0]-s.dx*13-s.dz*setback,z=p[1]-s.dz*13+s.dx*setback;
    const n=nearest(x,z,false,true);
    if(n.dist<n.s.width+.22||occupied.some(([a,b])=>Math.hypot(x-a,z-b)<1.65))continue;
    city.cylinder(city.stone,x,1.78,z,.072,3.56,iron);
    sign(city,x,z,-s.yaw,text);
  }
  for(const [x,z,yaw,tint] of [[79,36,-.1,"#eee7de"],[80,29,-.1,"#454855"],[36,73,1.72,"#692938"],[45,72,1.72,"#beb6ad"]]){
    const hit=nearest(x,z,false,true);
    if(hit.dist>hit.s.width+3)vehicle(city,x,z,yaw,tint);
  }
}
