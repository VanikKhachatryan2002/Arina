import * as T from "three";
import {canvasMap,seeded} from "./district.mjs";

// Tufenkian's street edges meet on a rounded corner. Fit two tangent
// bearings to the OSM endpoints. Everything else is in metres from that bend.
const base=[-324.78,-112.77],radius=5.48;
const first=-.818,last=.523,mid=(first+last)/2;
const night="#28252a",bronze="#c68d5a",ash="#86818a",tuff="#8e7670";
const frost="#e0ecff",warm="#ffce85",red="#781932";
const polar=(a,y,d)=>[base[0]+Math.sin(a)*d,y,base[1]+Math.cos(a)*d];

function pattern(city){
  const rand=seeded(224539908);
  const map=city.own(canvasMap(512,512,g=>{
    g.fillStyle="#786e6b";g.fillRect(0,0,512,512);
    for(let j=0;j<8;j++)for(let i=-1;i<4;i++){
      const light=181+Math.floor(53*rand()),x=i*128+j%2*64;
      g.fillStyle="rgb("+light+","+(light-1)+","+(light-2)+")";
      g.fillRect(x+1,j*64+1,127,63);
      for(let k=0;k<360;k++){
        g.fillStyle=k%3?"#48292225":"#ffdfc938";
        g.fillRect(x+128*rand(),64*j+64*rand(),3*rand(),3*rand());
      }
    }
  }));
  return city.own(new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}));
}

function doorway(city,stone){
  const label=city.own(canvasMap(2048,128,g=>{
    g.fillStyle="#ffe2a8";g.font="bold 68px Sylfaen, Arial";g.textAlign="center";
    g.fillText("TUFENKIAN BUILDING     ԹՈՒՖԵՆԿՅԱՆ",1024,89,1950);
  }));
  const name=city.own(new T.MeshBasicMaterial({map:label,transparent:true,alphaTest:.32,side:T.DoubleSide}));
  function sweep(a,b,inner,outer,y,tint){
    city.quad(city.detail,polar(a,y,inner),polar(a,y,outer),polar(b,y,outer),polar(b,y,inner),tint);
  }
  for(let i=0;i<32;i++){
    const a=first+(last-first)*i/32,b=first+(last-first)*(i+1)/32;
    const panel=(mat,r,y,h,tint)=>city.quad(mat,polar(a,y,r),polar(b,y,r),polar(b,y+h,r),polar(a,y+h,r),tint,1/32,1,i/32);
    panel(stone,4.07,.1,6.62,night);
    panel(stone,radius,6.5,17.5,tuff);
    panel(city.detail,5.96,5.49,1.31,"#423538");
    panel(name,6.01,5.56,1.12,"white");
    for(const h of [5.51,6.76,11.21,15.84,20.5,23.6]){
      const edge=h>22?6.35:6.07;
      sweep(a,b,4,edge,h,h<6?"#493133":"#846356");
      panel(city.detail,edge,h,.21,bronze);
      sweep(a,b,4,edge,h+.21,h>20?frost:"#c69569");
    }
    for(let k=0;k<7;k++){
      const r=8.01-k*.37,y=.15+k*.185;
      panel(city.detail,r,y,.19,"#706462");
      sweep(a,b,r-.38,r,y+.19,k%2?ash:"#b5a9a1");
    }
    for(let j=0;j<3;j++){
      const y=7.35+j*4.64;
      panel(city.detail,5.52,y,3.27,"#202736");
      if(i%2===0){
        const u=(a+b)/2;
        city.box(city.stone,...polar(u,y+.41,5.83),.09,.82,.13,u,"#663e2c",88);
      }
      if(i%4===0)city.box(city.stone,...polar(a,y+1.6,5.58),.084,3.24,.11,a,"#966956");
      if(j===0)panel(city.detail,5.88,y+.85,.12,bronze);
    }
  }
  for(let i=0;i<=6;i++){
    const a=first+(last-first)*i/6;
    const column=(m,y,r,h,color)=>city.cylinder(m,...polar(a,y,5.71),r,h,color,185);
    column(city.stone,1.46,.48,2.92,ash);
    column(city.stone,3.44,.35,4.1,"#413b3c");
    for(let k=0;k<9;k++)column(city.stone,1.68+k*.445,.38,.409,"#625b5b");
    for(const y of [1.55,5.42,6.92,20.9])column(city.stone,y,.49,.205,bronze);
    column(city.stone,13.9,.326,13.65,"#9a8276");
    city.cylinder(city.lit,...polar(a,5.38,5.06),.142,.075,warm,124);
    for(let j=0;j<12;j++)city.cylinder(city.lit,...polar(a+.064*Math.sin(j*.81),2+j*.28,6.02),.036,.067,warm,104);
  }
  for(let i=-1;i<=1;i++){
    const a=mid+i*.276;
    city.box(city.stone,...polar(a,3.22,4.18),1.02,4.02,.12,a,"#43322b");
    city.box(city.lit,...polar(a,3.27,4.27),.83,3.51,.09,a,i?"#af7950":"#f3b865");
    city.box(city.stone,...polar(a,2.74,4.38),.065,1.09,.07,a,bronze);
  }
}

function wing(city,stone,sign,len){
  const yaw=sign>0?last:first;
  const anchor=polar(yaw,0,radius);
  const at=(u,y,v)=>[anchor[0]+u*Math.cos(yaw)+v*Math.sin(yaw),y,anchor[2]-u*Math.sin(yaw)+v*Math.cos(yaw)];
  const box=(u,y,v,w,h,d,tint,range=0,m=city.stone)=>city.box(m,...at(u,y,v),w,h,d,yaw,tint,range);
  const center=sign*len/2,bays=Math.round(len/4.25),span=len/bays;
  box(center,12,-.29,len,24,.42,night);
  city.quad(stone,at(0,.12,0),at(sign*len,.12,0),at(sign*len,24,0),at(0,24,0),tuff,len/6,5);
  box(center,.84,.06,len,1.68,.37,"#b1a39b");
  for(const [y,d] of [[6.58,.62],[6.99,.26],[11.5,.16],[20.97,.36],[23.94,.83]]){
    box(center,y,.16,len,.25,d,bronze);
  }
  box(center,24.13,.21,len,.097,.91,frost);
  for(let i=0;i<bays;i++){
    const u=sign*(i+.5)*span;
    const pier=u-sign*.5*span;
    box(u,4,.08,span*.79,4.55,.14,"#2d3b46");
    box(u,4,.174,span*.69,4.12,.086,i%2?"#694535":"#af7951",148,city.lit);
    for(const k of [-1,0,1])box(u+k*span*.238,4,.25,.08,4.37,.14,night,116);
    box(u,3,.24,span*.71,.094,.12,night,130);
    for(let k=0;k<13;k++)box(pier,1.84+.364*k,.16,span*.26,.345,.46,k%2?"#51494a":"#494347",154);
    box(pier,13.85,.17,.65,13.64,.46,"#85726c");
    for(let j=0;j<3;j++){
      const y=7.6+j*4.64;
      box(u,y+1.59,.094,2.13,3.25,.24,"#423231");
      city.quad(city.facade,at(u-1.46,y-.53,.23),at(u+1.46,y-.53,.23),at(u+1.46,y+3.72,.23),at(u-1.46,y+3.72,.23),"#a0928a",.249,.498,j===1 ? .5:.75,.001);
      box(u,y-.23,.35,2.56,.33,.67,bronze,139);
      if(j===1||i%3===1){
        for(let k=-4;k<=4;k++)box(u+k*.245,y+.31,.62,.079,.81,.071,"#2b2220",86);
        box(u,y+.76,.58,2.25,.105,.18,"#493026",134);
        box(u,y+.85,.58,2.24,.061,.17,frost,112);
      }
    }
    city.cylinder(city.stone,...at(pier,6.73,.93),.21,.25,night,110);
    city.cylinder(city.lit,...at(pier,6.55,.93),.182,.12,"#ffe7a5",124);
    city.lamps.push({x:at(u,0,1)[0],z:at(u,0,1)[2],y:6.5});
  }
  if(sign===1){
    const slope=city.own(new T.BoxGeometry(10.1,.18,1.48).rotateZ(-.11));
    city.instance(slope,city.stone,...at(9,.73,1.03),1,1,1,yaw,ash,118);
    for(let k=0;k<=20;k++)box(4+k*.5,1.76-k*.055,1.79,.04,1.02,.04,night,92);
    const rail=city.own(new T.BoxGeometry(10.1,.071,.085).rotateZ(-.11));
    city.instance(rail,city.stone,...at(9,2.29,1.79),1,1,1,yaw,night,116);
  }
}

export function tufenkian(city){
  const stone=pattern(city);
  doorway(city,stone);
  wing(city,stone,1,15.9);
  wing(city,stone,-1,23.53);
}
