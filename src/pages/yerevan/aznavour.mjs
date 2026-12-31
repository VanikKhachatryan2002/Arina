import * as T from "three";
import north from "../abovyan-north.json" with {type:"json"};
import {nearest} from "../yerevan-road.mjs";
import {canvasMap} from "./district.mjs";

function lettering(city,text,w,h){
  const map=city.own(canvasMap(1024,128,g=>{
    g.font="bold 94px Sylfaen, sans-serif";
    g.fillStyle="#ffe8a1";g.textAlign="center";g.fillText(text,512,94,999);
  }));
  return [city.own(new T.PlaneGeometry(w,h)),city.own(new T.MeshBasicMaterial({map,alphaTest:.35}))];
}

// Follow the five surveyed segments of the concave entrance. Heights,
// detailing and the original star posters are artistic reconstructions.
export function cinemaBay(city,frame,i,size){
  const {box,point,yaw}=frame;
  const stone="#65514c",honey="#e9c282";
  box(0,8.9,0,size,17.8,.5,stone);
  box(0,17.48,.24,size+.38,.65,.93,honey);
  for(let k=0;k<6;k++)box(0,.11+k*.145,1.48-k*.19,size+.68,.22,2.95-k*.38,"#aa9380",165);
  if(i===11||i===15){
    const s=i===11?-1:1;
    box(0,10,.36,size,19.6,1.01,"#b08d66");
    box(0,19.9,.36,size+.6,.46,1.6,honey);
    box(0,11.8,.93,5.3,12.9,.29,"#321e39");
    for(let j=0;j<7;j++){
      box(0,8+j*.88,1.1,4.9-j*.61,.16,.12,j%2?"#d39c58":"#bd5154");
    }
    box(0,14.79,1.14,1.52,1.52,.15,"#efd089",165,Math.PI/4);
    box(0,3.02,1.03,3.55,4.68,.25,"#312531");
    for(const a of [-1,1])box(a*3.08,11.8,.86,.37,13.28,.68,stone);
    box(s*size*.46,10.2,.57,.6,19.7,1.25,stone);
    return;
  }
  const width=size/3;
  for(let j=-1;j<=1;j++){
    const u=j*width;
    box(u,3.3,.32,width-.22,5.5,.15,"#291f29");
    box(u,3.1,.43,width-.55,4.2,.09,"#433d40");
    box(u,3.1,.56,.09,4.2,.13,"#cca879");
    box(u,10.65,.34,width-.29,7.2,.16,"#3e3130");
    box(u,10.6,.49,width-.85,5.73,.14,"#be8b54");
    box(u,10.16,.59,width-.98,4.79,.16,"#4d3832");
    for(const y of [7.2,10.35,14.9])box(u,y,.86,width+.04,.29,1.27,honey);
    for(let k=-3;k<=3;k++)box(u+k*width/8,10.92,1.34,.088,.98,.11,"#d5b787",132);
    box(u,11.42,1.34,width,.16,.22,honey);
    for(const a of [-1,1]){
      box(u+a*width*.47,3,.72,.31,5.98,.8,"#99806a");
      box(u+a*width*.47,11.42,.82,.31,7,.88,honey);
    }
  }
  box(0,6.11,1.44,size+.56,.66,3.15,stone);
  box(0,6.52,1.46,size+.47,.17,3.24,honey);
  box(0,5.81,2.95,size+.46,.086,.08,"#ffe4a2");
  const label=lettering(city,["ԿԻՆՈԹԱՏՐՈՆ","ՄՈՍԿՎԱ   МОСКВА","КИНОТЕАТР"][i-12],size*.93,1.09);
  city.instance(...label,...point(0,16,.49),1,1,1,yaw,"white",210);
}

export function promenades(city){
  const surface=city.own(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  const path=(x,z)=>[x,.108,z];
  // Fan across the convex paved forecourt, with a raised fountain rim.
  for(let i=1;i<north.square.length;i++){
    const p=path(...north.square[i-1]),q=path(...north.square[i]),c=path(-364,444);
    city.quad(surface,c,p,q,c,"#d8bf9b");
  }
  const x=-365.6,z=438.3;
  city.cylinder(city.stone,x,.36,z,9.2,.55,"#c2aa91");
  city.cylinder(city.stone,x,.65,z,8.65,.08,"#377b90");
  city.cylinder(city.stone,x,.98,z,1.63,.69,"#9c816d");
  const stream=city.own(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0,0,0),new T.Vector3(.8,2.6,0),new T.Vector3(2.4,3.4,0),
    new T.Vector3(4.4,2.25,0),new T.Vector3(5.9,-.7,0)
  ]),16,.034,5,false));
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    const h=i%2?.62:1;
    city.instance(stream,city.lit,x+Math.cos(a)*1.17,1.26,z+Math.sin(a)*1.17,h,h,1,-a,i%2?"#729fcd":"#bde8ff",157);
    city.cylinder(city.lit,x+Math.cos(a)*8.91,.656,z+Math.sin(a)*8.91,.078,.048,"#ffcf77",129);
  }
  const prints=city.own(canvasMap(512,384,g=>{
    g.fillStyle="#db995d";g.fillRect(0,0,512,384);
    g.fillStyle="#fff1bc";g.beginPath();g.arc(347,124,62,0,Math.PI*2);g.fill();
    for(let k=0;k<3;k++){
      g.fillStyle=["#885d65","#49394d","#241d2d"][k];
      g.beginPath();g.moveTo(0,384);
      for(let j=0;j<=64;j++)g.lineTo(j*8,220+56*k-135*Math.exp(-(((j-18-k*12)/10)**2))+6*Math.sin(j*1.7));
      g.lineTo(512,384);g.fill();
    }
  }));
  const art=city.own(new T.MeshBasicMaterial({map:prints}));
  for(let i=0;i<6;i++){
    const a=-.2+i*.35;
    const px=x+Math.cos(a)*11,pz=z+Math.sin(a)*11;
    city.box(city.stone,px,1.21,pz,2,2.2,.2,1.57-a,"#ede1c6",147);
    city.box(art,px,1.37,pz,1.72,1.51,.24,1.57-a,["#bbdfff","#ffc5ae","#95bbed"][i%3],147);
  }
  // Northern Avenue opens northward between the pale stone blocks.
  const [a,b]=north.avenue.at(-1);
  const foliage=city.own(new T.IcosahedronGeometry(1,1));
  // Trim the diagonal entrance to the existing Abovyan curb.
  const edge=(j,side)=>{
    let x=a-.36*j+side*10.7,z=b+5*j+side*.77;
    const {offset,s}=nearest(x,z,true);
    const shift=Math.max(0,s.width+.24-offset);
    return [x-shift*s.dz,.099,z+shift*s.dx];
  };
  for(let j=0;j<18;j++){
    const x=a-.36*j,z=b+5*j;
    city.quad(surface,edge(j,-1),edge(j,1),edge(j+1,1),edge(j+1,-1),j%2?"#ddc6a9":"#d5bb9e");
    for(const s of [-1,1]){
      if(j%2||j<2||(j===2&&s<0))continue;
      const px=x+s*8.55;
      city.box(city.stone,px,.43,z,1.7,.72,1.7,-.072,"#937665",145);
      city.cylinder(city.stone,px,1.04,z,.09,.6,"#503935",145);
      city.instance(foliage,city.stone,px,1.63,z,.77,.75,.77,j,"#34503c",145);
      city.cylinder(city.lit,px,1.92,z,.12,.16,"#ffdb87",145);
    }
  }
  // Ribbed glass entrance pavilion on the pedestrian axis.
  const roof=city.own(new T.CylinderGeometry(3.25,3.25,10,20,1,true,0,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2));
  const glass=city.own(new T.MeshStandardMaterial({color:"#73979a",roughness:.23,transparent:true,opacity:.62,side:T.DoubleSide}));
  const rib=city.own(new T.TorusGeometry(3.27,.066,5,20,Math.PI));
  city.instance(roof,glass,a-2,.52,b+27,1,1,1,0,"white",175);
  for(let j=0;j<=8;j++)city.instance(rib,city.stone,a-2,.52,b+22+j*1.25,1,1,1,0,"#655344",175);
  for(const s of [-1,1])city.box(city.stone,a-2+s*3.24,.32,b+27,.34,.54,10.3,0,"#98745a",175);
  const label=lettering(city,"ՀՅՈՒՍԻՍԱՅԻՆ ՊՈՂՈՏԱ",5.2,.51);
  city.box(city.stone,a-2,1.84,b+21.95,5.55,.85,.36,0,"#43383a",135);
  city.instance(...label,a-2,1.84,b+21.75,1,1,1,Math.PI,"white",135);
  for(const x of [a-4.4,a+.4])city.cylinder(city.stone,x,.78,b+21.95,.083,1.5,"#4b3c34",135);
}
