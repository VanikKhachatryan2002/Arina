import * as T from "three";
import {routeStart,destination,nearest,sample} from "../yerevan-road.mjs";
import center from "../yerevan-center.json" with {type:"json"};
import {canvasMap} from "./district.mjs";

// Measured along the existing Pushkin → Republic Square route. Keep
// street furniture outside the game lanes, even where the map is narrower.
const crossings=center.fixtures.filter(f=>f.kind==="crossing").map(f=>nearest(...f.p,true))
  .filter(n=>n.dist<10&&n.d<destination).map(n=>n.d);
export function clearSidewalk(d,side,setback=8.18){
  const p=sample(d,side*setback),n=nearest(p.x,p.z,false,true);
  return n.dist>n.s.width+.3&&!crossings.some(at=>Math.abs(at-d)<3.6);
}

export function avenueSites(){
  const sites=[];
  function add(kind,d,side){
    if(side===1&&d>98&&d<127)return;
    if((d<15&&d>-17)||d>365||d<routeStart+16||!clearSidewalk(d,side))return;
    if(sites.some(s=>s.side===side&&Math.abs(s.d-d)<(s.kind===kind?6:2.5)))return;
    sites.push({kind,d,side,...sample(d,side*8.18)});
  }
  // Retain the mapped station and side, then fill long gaps in the survey.
  for(const kind of ["street_lamp","tree"]){
    for(const f of center.fixtures){
      if(f.kind!==kind)continue;
      const p=nearest(...f.p,true);
      if(p.dist<14&&p.d<365)add(kind,p.d,Math.sign(p.offset)||1);
    }
    for(const side of [-1,1])for(let d=-219;d<356;d+=kind==="tree"?10:29){
      if(!sites.some(s=>s.side===side&&s.kind===kind&&Math.abs(s.d-d)<(kind==="tree"?8:21)))add(kind,d,side);
    }
  }
  return sites;
}

export const parkingBays=[147,177,297,315,333];

export function avenue(city,tree,limbs,treeWidth){
  const iron="#29272a",light="#ffe2a1";
  const lantern=city.own(new T.CylinderGeometry(.204,.13,.47,6));
  const cap=city.own(new T.ConeGeometry(.27,.22,6));
  const shrub=city.own(new T.IcosahedronGeometry(1,1));
  const sites=avenueSites();
  const crowns=[-1,1].map(side=>{
    const plane=city.own(new T.PlaneGeometry(1,1,1,5));
    const p=plane.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      p.setX(i,p.getX(i)-side*.38*Math.max(0,y+.245));
    }
    return plane;
  });
  for(const {kind,x,z,yaw,d,side} of sites){
    const width=treeWidth(x,z);
    if(width<.01&&kind!=="street_lamp")continue;
    const dx=Math.cos(yaw),dz=Math.sin(yaw);
    if(kind==="street_lamp"){
      city.cylinder(city.stone,x,2.32,z,.078,4.48,iron);
      for(const [y,r,h] of [[.51,.22,.81],[1,.147,.22],[3.84,.13,.13],[4.36,.12,.16]])
        city.cylinder(city.stone,x,y,z,r,h,iron,135);
      city.box(city.stone,x,4.15,z,1.47,.075,.08,-yaw,iron,145);
      for(const u of [-.68,0,.68]){
        const a=x+dx*u,b=z+dz*u,y=u?4.46:4.88;
        city.cylinder(city.stone,a,y-.34,b,.058,.26,iron,142);
        city.instance(lantern,city.lit,a,y,b,1,1,1,-yaw,light,166);
        city.instance(cap,city.stone,a,y+.33,b,1,1,1,-yaw,iron,157);
        for(const s of [-1,1])city.box(city.stone,a+dx*.153*s,y,b+dz*.153*s,.026,.48,.036,-yaw,iron,84);
      }
      city.lamps.push({x,y:4.5,z});
    }else{
      const height=10.5+1.8*Math.sin(d*7);
      const radius=.205+.062*Math.cos(d*6);
      city.cylinder(city.stone,x,2.2,z,radius,4.36,"#483434",169);
      city.cylinder(city.stone,x,.64,z,radius+.012,1.03,"#dedacf",120);
      // Spread crowns along the street and lean the upper boughs over the curb.
      city.instance(limbs,tree,x,height*.5+1.1,z,8.8,height,1,Math.PI/2-yaw,"white",178);
      city.instance(crowns[side===1?1:0],tree,x,height*.5+1.1,z,8.3,height,1,-yaw,"white",177);
      if(width>3.3){
        city.box(city.stone,x,.2,z,.88,.13,3.36,-yaw,"#534238",117);
        for(const i of [-1,1])city.instance(shrub,city.stone,x+dz*i,.53,z-dx*i,.38,.39,.62,-yaw,"#40563e",100);
      }
    }
  }
  const direction=city.own(new T.MeshBasicMaterial({map:city.own(canvasMap(384,192,g=>{
    g.fillStyle="#18488a";g.fillRect(0,0,384,192);
    g.strokeStyle="#f6f3da";g.lineWidth=6;g.strokeRect(4,4,376,184);
    g.lineWidth=14;
    for(const x of [72,180,288]){
      g.beginPath();g.moveTo(x,163);g.lineTo(x,42);
      g.moveTo(x-25,72);g.lineTo(x,36);g.lineTo(x+25,72);g.stroke();
    }
    g.beginPath();g.moveTo(288,128);g.lineTo(323,93);g.lineTo(355,93);
    g.moveTo(335,71);g.lineTo(356,93);g.lineTo(335,115);g.stroke();
  }))}));
  const sign=city.own(new T.PlaneGeometry(2.16,1.08));
  for(const d of [188,263]){
    const {x,z,yaw}=sample(d,2.4);
    const mid=sample(d);
    for(const side of [-1,1]){
      const post=sample(d,side*8.01);
      city.cylinder(city.stone,post.x,3.32,post.z,.047,6.53,iron,145);
    }
    city.box(city.stone,mid.x,6.54,mid.z,16.04,.033,.033,-yaw,iron,145);
    city.box(city.stone,x,5.96,z,2.23,1.16,.072,-yaw,iron,145);
    city.instance(sign,direction,x-.043*Math.sin(yaw),5.96,z+.043*Math.cos(yaw),1,1,1,-yaw,"white",145);
  }
  // Original illustrated winter posters on the wider sidewalk sections.
  const poster=city.own(new T.MeshBasicMaterial({map:city.own(canvasMap(256,448,g=>{
    const sky=g.createLinearGradient(0,0,0,448);
    sky.addColorStop(0,"#102c51");sky.addColorStop(1,"#874457");
    g.fillStyle=sky;g.fillRect(0,0,256,448);
    g.fillStyle="#ffecba";g.textAlign="center";g.font="bold 35px Sylfaen, serif";
    g.fillText("ԵՐԵՎԱՆ",128,68,234);
    g.font="25px Georgia";g.fillText("✦  2027  ✦",128,111);
    for(let i=0;i<10;i++){
      const w=10+i*9;
      g.fillRect(128-w,167+i*22,w*2,5);
    }
    g.font="43px Georgia";g.fillText("★",128,163);
    g.strokeStyle="#edc794";g.lineWidth=4;g.strokeRect(8,8,240,432);
  })),side:T.DoubleSide}));
  const panel=city.own(new T.PlaneGeometry(1.06,1.82));
  for(const [d,side] of [[36,1],[117,-1],[151,1],[228,-1],[261,-1],[316,1]]){
    const {x,z,yaw}=sample(d,9.24*side);
    if(!clearSidewalk(d,side,9.24)||treeWidth(x,z)<1.6||sites.some(s=>s.side===side&&Math.abs(s.d-d)<1.55))continue;
    city.box(city.stone,x,1.37,z,1.18,2.14,.19,-yaw,iron,115);
    city.box(city.stone,x,.33,z,1.18,.46,.33,-yaw,"#89857e",115);
    for(const s of [-1,1])city.instance(panel,poster,x-s*.1*Math.sin(yaw),1.45,z+s*.1*Math.cos(yaw),1,1,1,-yaw+(s===1?0:Math.PI),"white",115);
  }
}
