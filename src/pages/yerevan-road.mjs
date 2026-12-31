// Coordinates are metres, west +X, north +Z. See YEREVAN.md for attribution.
import {plaza} from "./yerevan-places.mjs";
import north from "./abovyan-north.json" with {type:"json"};
import data from "./yerevan-map.json" with {type:"json"};
import {CatmullRomCurve3,Vector3,MathUtils} from "three";

export const cars=[
  {title:"Купе",paint:"#bb263d",top:34,power:9.5,height:1.36,length:4.54},
  {title:"Седан",paint:"#23466e",top:30,power:7.8,height:1.5,length:4.88},
  {title:"Внедорожник",paint:"#ede3c9",top:27,power:6.8,height:1.83,length:4.78}
];
export const {clamp,lerp,damp}=MathUtils;
export const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export const route=[],roads=[],stops=[];
const square="Площадь Республики",abovyan="Улица Абовяна";
// Join Abovyan to the north end of the square. Finish on the same node
// so the assisted lane and circulating traffic can keep going.
const line=[...data.path,...data.loop.slice(2),...data.loop.slice(1,3)];
let distance=0;
function segment(a,b,name,width,main){
  const [x,z]=a,dx=b[0]-x,dz=b[1]-z,len=Math.hypot(dx,dz);
  if(len<.1)return;
  const s={x,z,dx:dx/len,dz:dz/len,len,width,name,main,at:distance,yaw:Math.atan2(dx,-dz)};
  roads.push(s);
  if(main){route.push(s);distance+=len}
}
const curve=new CatmullRomCurve3(line.map(([x,z])=>new Vector3(x,0,z)));
// Negative stations leave the original route, traffic and artwork anchored.
const extension=[...north.approach,line[0]];
export const routeStart=-extension.slice(1).reduce((d,[x,z],i)=>
  d+Math.hypot(x-extension[i][0],z-extension[i][1]),0);
distance=routeStart;
for(let i=1;i<extension.length;i++){
  const [x,z]=extension[i-1],[a,b]=extension[i];
  const count=Math.ceil(Math.hypot(a-x,b-z)/10);
  const point=k=>[lerp(x,a,k/count),lerp(z,b,k/count)];
  for(let k=0;k<count;k++)segment(point(k),point(k+1),abovyan,7.6,true);
}
distance=0;
let prev=line[0];
for(let i=0;i<line.length-1;i++){
  const onSquare=i>=data.path.length;
  if(!i||i===data.path.length)stops.push({at:distance,name:onSquare?square:abovyan});
  const count=Math.max(2,Math.ceil(Math.hypot(line[i][0]-line[i+1][0],line[i][1]-line[i+1][1])/13));
  for(let k=1;k<=count;k++){
    const v=curve.getPoint((i+k/count)/(line.length-1)),p=[v.x,v.z];
    segment(prev,p,stops.at(-1).name,onSquare?11:7.6,true);
    prev=p;
  }
}
export const length=distance,destination=stops.at(-1).at;
for(const [name,points] of data.streets){
  for(let i=1;i<points.length;i++)segment(points[i-1],points[i],name,5.6,false);
}
for(let i=1;i<north.tumanyan.length;i++)segment(north.tumanyan[i-1],north.tumanyan[i],"Улица Туманяна",7,false);
export const lap=length-destination;
export function sample(d,offset=0){
  d=d>=length?destination+(d-destination)%lap:Math.max(routeStart,d);
  let l=0,r=route.length-1;
  while(l<r){
    const m=(l+r)>>1;
    if(route[m].at+route[m].len<d)l=m+1;else r=m;
  }
  const s=route[l],f=d-s.at;
  return {x:s.x+s.dx*f-s.dz*offset,z:s.z+s.dz*f+s.dx*offset,yaw:s.yaw,d};
}
export function nearest(x,z,main=false,allowWidth=false){
  let best=Infinity,hit;
  for(const s of main?route:roads){
    const a=x-s.x,b=z-s.z;
    const width=allowWidth?s.width:0;
    if(Math.abs(a)>s.len+best+width||Math.abs(b)>s.len+best+width)continue;
    const t=clamp(a*s.dx+b*s.dz,0,s.len);
    const dx=a-s.dx*t,dz=b-s.dz*t;
    const dist=Math.hypot(dx,dz);
    if(dist-width>=best)continue;
    best=dist-width;
    hit={s,d:s.at+t,dist,offset:-a*s.dz+b*s.dx,x:x-dx,z:z-dz};
  }
  return hit;
}
function insidePolygon(points,x,z){
  let inside=false;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
  }
  return inside;
}
export function northPlace(x,z){
  if(z>410&&z<480&&insidePolygon(north.square,x,z))return "Площадь Шарля Азнавура";
  if(z>264&&z<352&&Math.abs(x+163+(z-264)*.073)<11)return "Северный проспект";
  return null;
}
// The island inside the loop is open to pedestrians up to the tree base.
export function canWalk(x,z){
  if(Math.hypot(x+365.6,z-438.3)<9.8)return false;
  if(northPlace(x,z))return true;
  const {u,v}=plaza(x,z);
  // The museum forecourt connects to the square around both ends of the basin.
  if(v>=16&&v<108&&Math.abs(u)<38){
    if(v<24||v>58||Math.abs(u)>31)return true;
    return false;
  }
  const radius=Math.hypot(x,z);
  if(radius<9.65)return false;
  const n=nearest(x,z);
  if(n.dist<n.s.width+2.1)return true;
  // Bridge the wider paved aprons between the curb and the mapped plazas.
  if(n.s.main&&n.d>-182&&n.d<-102&&n.offset<0&&n.dist<14)return true;
  if(n.s.main&&n.d>99&&n.d<126&&n.offset>0&&n.dist<16)return true;
  if(radius>62)return false;
  let inside=false;
  for(let i=1;i<data.loop.length;i++){
    const [a,b]=data.loop[i-1],[c,d]=data.loop[i];
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
  }
  return inside;
}
export function spawn(male,d=destination+44){
  return {...sample(d+(male?8:0),2.55),speed:0,steer:0,slip:0,brake:false};
}
export const trafficCount=8;
export function traffic(i,time){
  if(i<5)return sample(destination+i*lap/5+time*7,7.4);
  // Oncoming traffic stays on Abovyan, clear of the square entrance.
  const run=destination-32;
  const car=sample(run-((time*9+(i-5)*run/3)%run),-4.7);
  car.yaw+=Math.PI;
  return car;
}
export function step(c,input,dt,obstacles=[]){
  const spec=cars[c.model];
  const lane=nearest(c.x,c.z,true);
  const turn=Number(!!input.right)-Number(!!input.left);
  const rolling=c.speed>.15;
  const braking=input.brake&&rolling||input.gas&&c.speed<-.15;
  c.brake=!!(input.stop||input.brake);
  const force=input.stop?0:input.gas?spec.power:input.brake?-5:0;
  c.speed=clamp(c.speed+force*dt,-8,spec.top);
  const drag=(input.stop?24:braking?12:force?0:3.8)*dt;
  c.speed=Math.abs(c.speed)<=drag?0:c.speed-Math.sign(c.speed)*drag;
  // Slip is the signed angle between the body and its travel direction.
  // Rear grip breaks only on a deliberate forward turn. The SUV stays planted longer.
  const sliding=!!input.drift&&!input.stop&&!input.brake&&c.speed>5.5;
  const grip=clamp((c.speed-5.5)/6,0,1);
  const targetSlip=sliding?turn*grip*[.68,.57,.44][c.model]:0;
  c.slip=c.speed<2||input.stop?0:damp(c.slip||0,targetSlip,sliding?5.4:7.8,dt);
  if(Math.abs(c.slip)<.001)c.slip=0;
  c.speed*=Math.exp(-Math.abs(c.slip)*.34*dt);
  const assist=input.assist&&!turn&&!c.slip&&c.speed>=0&&lane.dist<9&&Math.abs(delta(c.yaw,lane.s.yaw))<1.32;
  let steering=turn;
  if(assist){
    const ahead=sample(lane.d+6+c.speed*.36,2.55);
    const curve=Math.abs(delta(lane.s.yaw,sample(lane.d+13+c.speed*.9).yaw));
    const cap=Math.max(5,spec.top/(1+curve*5));
    if(c.speed>cap)c.speed=Math.max(cap,c.speed-15*dt);
    steering=clamp(delta(c.yaw,Math.atan2(ahead.x-c.x,c.z-ahead.z))*3,-1,1);
  }
  // Gentle corrections at speed, full lock at city speeds.
  if(!assist)steering/=1+Math.max(0,Math.abs(c.speed)-9)*.08;
  c.steer=damp(c.steer,steering,steering?9:13,dt);
  c.yaw+=c.steer*clamp(c.speed*.24,-1.63,1.63)*(1+Math.abs(c.slip)*.88)*dt;
  const travel=c.yaw-c.slip;
  const x=c.x+Math.sin(travel)*c.speed*dt,z=c.z-Math.cos(travel)*c.speed*dt;
  // At a junction use the full drivable area of both streets.
  const n=nearest(x,z,false,true);
  if(n.dist>n.s.width-1){
    const f=(n.s.width-1)/n.dist;
    c.x=lerp(n.x,x,f);c.z=lerp(n.z,z,f);
    c.speed*=Math.exp(-5*dt);c.slip*=Math.exp(-9*dt);
    // Leave the heading under player control when sliding along a curb.
    return;
  }
  for(const p of obstacles){
    const dx=x-p.x,dz=z-p.z;
    if(Math.hypot(dx,dz)>5)continue;
    if(Math.abs(dx*Math.cos(c.yaw)+dz*Math.sin(c.yaw))<1.94&&Math.abs(dx*Math.sin(c.yaw)-dz*Math.cos(c.yaw))<4.48
      &&Math.hypot(dx,dz)<Math.hypot(c.x-p.x,c.z-p.z)){
      c.speed=0;c.slip=0;return;
    }
  }
  c.x=x;c.z=z;
}
