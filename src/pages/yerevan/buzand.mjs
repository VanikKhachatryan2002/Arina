import * as T from "three";
import {canvasMap} from "./district.mjs";
import {nearest} from "../yerevan-road.mjs";
import {tufenkian} from "./tufenkian.mjs";
import {crossing} from "./streets.mjs";

function signTexture(city,type){
  return city.own(canvasMap(192,192,g=>{
    if(type==="noStop"){
      g.fillStyle="#df3d38";g.beginPath();g.arc(96,96,94,0,7);g.fill();
      g.fillStyle="#1157aa";g.beginPath();g.arc(96,96,78,0,7);g.fill();
      g.strokeStyle="#ed4131";g.lineWidth=14;
      g.beginPath();g.moveTo(36,36);g.lineTo(156,156);g.moveTo(156,36);g.lineTo(36,156);g.stroke();
      return;
    }
    const ped=type==="pedestrian";
    g.fillStyle=ped?"#ffbc2e":"white";g.fillRect(0,0,192,192);
    g.fillStyle="#0956b4";const m=ped?18:6;g.fillRect(m,m,192-2*m,192-2*m);
    g.fillStyle="#fff";
    g.beginPath();
    if(ped){
      g.moveTo(96,22);g.lineTo(26,164);g.lineTo(166,164);g.fill();
      g.fillStyle="#1a2430";g.beginPath();g.arc(98,72,9,0,7);g.fill();
      g.strokeStyle="#1a2430";g.lineCap="round";g.lineWidth=10;
      for(const line of [[[93,88],[84,115],[66,138]],[[84,115],[110,126],[116,138]],[[67,108],[92,86],[117,105]]]){
        g.beginPath();for(const [x,y] of line)g.lineTo(x,y);g.stroke();
      }
      for(let x=48;x<151;x+=21)g.fillRect(x,150,13,6);
    }else{
      g.moveTo(96,25);g.lineTo(53,87);g.lineTo(80,87);g.lineTo(80,164);
      g.lineTo(112,164);g.lineTo(112,87);g.lineTo(139,87);g.fill();
    }
  }));
}

export const parked=[
  [2.4,2,"#bbb5ac"],[8,1,"#282b36"],[13.6,0,"#165088"],[19.2,1,"#e8e6de"]
].map(([distance,model,paint])=>{
  const {s}=nearest(-306,-107),off=-6.98;
  const x=-306-s.dx*distance-s.dz*off,z=-107-s.dz*distance+s.dx*off;
  return {x,z,yaw:Math.PI-s.yaw,model,paint};
}).filter(({x,z})=>nearest(x,z,false,true).dist>=6.81);

export function buzand(city){
  tufenkian(city);
  const pole="#34313a",gold="#ffbd5c";
  const plane=city.own(new T.PlaneGeometry(.73,.73));
  const signs=["pedestrian","oneWay","noStop"].map(type=>city.own(
    new T.MeshBasicMaterial({map:signTexture(city,type),alphaTest:.5,side:T.DoubleSide})));
  function post(x,z,yaw,stack){
    city.cylinder(city.stone,x,stack?2.33:1.62,z,.054,stack?4.66:3.24,pole,165);
    const rows=stack?[0,2,1]:[0];
    rows.forEach((slot,i)=>{
      const mesh=new T.Mesh(plane,signs[slot]);
      mesh.rotation.y=yaw;
      mesh.position.set(x+.09*Math.sin(yaw),2.62+i*.772,z+.09*Math.cos(yaw));
      city.cell(x,z).group.add(mesh);
    });
  }
  const {s}=nearest(-306,-107);
  const yaw=-s.yaw;
  const at=(t,off)=>[-306-s.dx*t-s.dz*off,-107-s.dz*t+s.dx*off];
  for(const [x,z] of [[-320.2,-88.5],[-334,-103.1],[-320.6,-99]]){
    const lane=nearest(x,z).s;
    crossing(city,x,z,lane,5.4);
  }
  post(-317.6,-104.1,yaw,false);
  post(-329.7,-106.6,yaw-Math.PI/2,true);
  post(-311,-91.2,yaw,false);
  const snow="#c5d8ef";
  for(const side of [-1,1]){
    for(let i=0;i<29;i++){
      const t=i*1.85-6,[x,z]=at(t,side*7.16);
      if(nearest(x,z,false,true).dist<6.9)continue;
      city.box(city.stone,x,.095,z,2.94,.158,1.87,yaw,"#aab1b6",162);
      const [a,b]=at(t,side*5.75);
      city.box(city.stone,a,.105,b,.21,.192,1.84,yaw,snow,170);
      if(i%4!==0)continue;
      const [px,pz]=at(t,side*6.48);
      city.box(city.stone,px,.39,pz,.54,.49,1.34,yaw,"#714b3e",129);
      city.box(city.stone,px,.66,pz,.56,.07,1.35,yaw,snow,144);
      city.cylinder(city.stone,px,1.1,pz,.37,.91,"#1d4536",140);
      for(let k=0;k<3;k++)city.box(city.lit,px+.32*Math.sin(k*2),1+k*.14,pz+.31*Math.cos(k*2),.066,.061,.065,yaw,gold,108);
    }
  }
  for(const [x,z] of [[-338,-78],[-328,-82],[-320,-76],[-348,-89],[-356,-97]]){
    const d=nearest(x,z,false,true);
    if(d.dist<d.s.width+.7)continue;
    city.cylinder(city.stone,x,3.48,z,.18,7,pole,192);
    for(let j=0;j<31;j++){
      const a=j*.68;
      city.box(city.lit,x+.216*Math.sin(a),1+j*.165,z+.216*Math.cos(a),.061,.074,.063,0,j%4?gold:"#84daff",128);
    }
    city.cylinder(city.stone,x,7.12,z,.39,.26,pole);
    city.cylinder(city.lit,x,6.8,z,.25,.48,"#ffe7ad");
    city.lamps.push({x,y:6.65,z});
  }
}
