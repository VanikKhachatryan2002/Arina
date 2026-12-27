import React,{useLayoutEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {galleryFront} from "../yerevan-places.mjs";
import {seeded} from "./district.mjs";

const {PI,sin,cos}=Math;
const gold="#ffca65",white="#fff1c3",ice="#d9f3ff";

// Seasonal installation in gallery coordinates. Keep the central landing,
// the two paths around the pool and the driving lanes free of props.
function installation(){
  const random=seeded(1222),lamps=[],tubes=[],boxes=[],branches=[],balls=[];
  const axis=new T.Vector3(0,1,0),object=new T.Object3D();
  function line(a,b,r=.036,tint=white){
    const vector=new T.Vector3().subVectors(b,a);
    object.position.lerpVectors(a,b,.5);
    object.scale.set(r,vector.length()+r*.55,r);
    object.quaternion.setFromUnitVectors(axis,vector.normalize());
    object.updateMatrix();
    tubes.push([object.matrix.clone(),tint]);
  }
  function solid(rows,x,y,z,w,h,d,tint){
    rows.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),tint]);
  }
  function curve(steps,at,r,color,spacing=3){
    let last;
    for(let i=0;i<=steps;i++){
      const p=at(i/steps);
      if(last)line(last,p,r,color);
      if(i%spacing===0)lamps.push([...p.toArray(),color,r*14]);
      last=p;
    }
  }
  function star(x,y,z,r,color,turn=0){
    curve(16,t=>{
      const a=t*2*PI,d=Math.round(t*16)%2?r*.43:r;
      return new T.Vector3(x+sin(a)*d*cos(turn),y+cos(a)*d,z+sin(a)*d*sin(turn));
    },.039,color,2);
    lamps.push([x,y,z,color,1.68]);
  }
  // Overlapping scallops on burgundy plinths, following the pool perimeter.
  function rim(x,z,dx,dz,count){
    const length=count*1.65;
    solid(boxes,x+dx*length/2,.34,z+dz*length/2,dx?length:.49,.57,dz?length:.49,"#99152a");
    for(let i=0;i<count;i++){
      curve(12,t=>{
        const u=(i+t)*1.65;
        return new T.Vector3(x+dx*u,.62+.71*sin(PI*t),z+dz*u);
      },.055,white,4);
    }
  }
  rim(-27.2,54.5,1,0,33);
  rim(-32.6,22,0,1,15);
  rim(34.6,22,0,1,15);
  for(const s of [-1,1]){
    rim(s<0?-29:12.5,22,1,0,10);
    // Warm miniature bulbs along the cornice and around each arcade.
    for(let i=0;i<244;i++){
      const u=i*.15;
      lamps.push([s*u,18.36+Math.max(0,2.92-u*.23)-random()*.32,u<13?15.57:14.28,gold,.48+random()*.6]);
    }
    for(let i=0;i<4;i++){
      const u=s*(15.7+6.02*i);
      curve(24,t=>new T.Vector3(u+2.31*cos(t*PI),7.78+2.31*sin(t*PI),14.53),.065,white,2);
      for(let k=0;k<94;k++)lamps.push([u+s*2.68+(random()-.5)*.54,.86+random()*6.77,14.44,gold,.41]);
    }
    for(let i=0;i<1550;i++){
      const u=6.76+random()*6,y=1.2+random()*16.8;
      if((y>16&&y<17.55)||(y<10.2&&Math.abs(u-9.4)<2.25))continue;
      lamps.push([u*s,y,14.71,random()>.78?white:gold,.36+random()*.32]);
    }
    for(const [x,y] of [[8,11.8],[11.4,14.9],[11.4,9.5],[6.9,15.3],[3.4,18.7]])
      star(s*x,y,15.57,.53,ice);
  }
  curve(48,t=>new T.Vector3(6.33*cos(PI*t),9.16+6.33*sin(PI*t),15.53),.094,white,2);
  function tree(x,z,h){
    const radius=.214*h;
    solid(boxes,x,.34,z,1.73*radius,.69,1.73*radius,"#921d2e");
    solid(boxes,x,.59,z,1.76*radius,.052,1.76*radius,"#ffc565");
    for(let k=0;k<9;k++){
      const f=k/9,r=radius*(1-f);
      solid(branches,x,.56+h*(.17+f*.83),z,r,h*(.34-.13*f),r,k%2?"#124739":"#12382c");
    }
    for(let i=0;i<340;i++){
      const f=i/340,a=f*PI*23,r=radius*(1-f*.91);
      const p=[x+cos(a)*r,.63+h*f,z+sin(a)*r];
      lamps.push([...p,i%3?gold:white,.35+random()*.56]);
      if(i%9===0)solid(balls,...p,.092,.092,.092,i%2?"#cf142d":"#ffb735");
    }
    star(x,h+.82,z,.32,white,1.15);
  }
  for(const s of [-1,1]){
    tree(s*10,22.8,5.2);
    tree(s*25,23.7,3.6);
    tree(s*28.7,51.6,4.1);
    tree(s*30.6,49.6,2.4);
  }
  // Openwork light trees, each made of eight curved ribs and two rings.
  for(const x of [-18.8,19.4]){
    const z=x<0?25:29.5;
    solid(boxes,x,.28,z,3.7,.51,3.7,"#a41b32");
    for(let j=0;j<8;j++){
      const a=PI*j/4;
      curve(27,t=>{
        const r=1.83*(1-t)*(.85+.31*sin(PI*t*4));
        return new T.Vector3(x+r*cos(a),.54+t*7.86,z+r*sin(a));
      },.055,j%2?white:gold);
    }
    for(const [y,r] of [[.56,1.84],[3.7,1.27]])
      curve(32,t=>new T.Vector3(x+r*cos(t*2*PI),y,z+r*sin(t*2*PI)),.069,white);
    star(x,8.74,z,.63,white,1.16);
  }
  return {boxes,branches,balls,tubes,lamps};
}

function Batch({rows,children}){
  const ref=useRef();
  useLayoutEffect(()=>{
    const obj=ref.current,color=new T.Color();
    rows.forEach(([matrix,tint],i)=>{
      obj.setMatrixAt(i,matrix);
      obj.setColorAt(i,color.set(tint));
    });
    obj.instanceMatrix.needsUpdate=obj.instanceColor.needsUpdate=true;
    obj.computeBoundingSphere();
  },[rows]);
  return <instancedMesh ref={ref} args={[null,null,rows.length]}>{children}</instancedMesh>;
}

export default function PlazaHoliday({phase,still,Lights}){
  const {boxes,branches,balls,tubes,lamps}=useMemo(installation,[]);
  const root=useRef(),trim=useRef();
  const {x,z,yaw}=galleryFront;
  useFrame(({camera})=>{
    root.current.visible=Math.hypot(camera.position.x-x,camera.position.z-z)<215;
    trim.current.color.setScalar(1.51-.62*phase.current);
  });
  return <group ref={root} position={[x,0,z]} rotation={[0,yaw,0]}>
    <Batch rows={boxes}><boxGeometry/><meshLambertMaterial/></Batch>
    <Batch rows={branches}><coneGeometry args={[1,1,15]}/><meshLambertMaterial/></Batch>
    <Batch rows={balls}><sphereGeometry args={[1,7,5]}/><meshPhongMaterial shininess={48}/></Batch>
    <Batch rows={tubes}><cylinderGeometry args={[1,1,1,5]}/><meshBasicMaterial ref={trim} toneMapped={false}/></Batch>
    <Lights rows={lamps} phase={phase} still={still}/>
  </group>;
}
