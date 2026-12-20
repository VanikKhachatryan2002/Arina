import React, {useEffect, useMemo, useRef} from "react";
import {vanikBody} from "./VanikBody.mjs";
import GardenPortrait from "./GardenPortrait.jsx";
import {gardenMaterial,WinterOutfit} from "./GardenAppearance.jsx";
import {useFrame,useLoader} from "@react-three/fiber";
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

const smooth=THREE.MathUtils.smoothstep;
const sides=[-1,1];

// The two Mint meshes are static. Bind their limbs in model space, including
// blended weights at each bend. The GLTF loader cache stays untouched.
function rig(source,cat,home,vanik){
  let geometry=source.geometry.clone();
  const joints=[];
  function bone(x,y,z,parent){
    const b=new THREE.Bone();
    b.position.set(x,y,z);
    if(parent) parent.add(b);
    joints.push(b);
    return b;
  }
  const root=bone(0,0,0);
  const neck=bone(0,cat ? .21:.62,cat ? .4:0,root);
  const tail=cat?bone(0,.06,-.51,root):null;
  const limbs=Array.from({length:4},(_,i)=>{
    const s=i%2?1:-1;
    const upper=cat?bone(s*.16,-.06,i<2 ? .5:-.46,root):
      i<2?bone(s*.11,.01,0,root):bone(s*.192,.48,0,root);
    const lower=bone(0,cat?-.42:i<2?-.48:-.29,0,upper);
    return {upper,lower};
  });
  const positions=geometry.attributes.position;
  if(!cat){
    // Vanik keeps only the animated hands and lower body from the base mesh.
    const faces=geometry.index.array,keep=[];
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2];
      const limit=vanik?(Math.abs(positions.getX(a))>.25 ? .048 : .084):.656;
      if(Math.min(positions.getY(a),positions.getY(b),positions.getY(c))<limit)keep.push(a,b,c);
    }
    geometry.setIndex(keep);
  }
  const indices=new Uint16Array(positions.count*4), weights=new Float32Array(indices.length);
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const side=x>0?1:0;
    if(vanik&&!cat){
      const hand=Math.abs(x)>.25&&y>-.19;
      const width=1-.085*smooth(y,-.38,.02);
      positions.setXYZ(i,hand?x:x*width,y,hand?z:z*(1-.17*smooth(y,-.22,.015)));
    }else if(home&&!cat){
      const loose=y>.07 && y<.54 ? .095 : y<-.815 ? .12 : 0;
      positions.setXYZ(i,x*(1+loose*.45),y,z*(1+loose));
    }
    if(cat){
      const cheek=smooth(z,.3,.67)*(1-smooth(y,.44,.7))*smooth(y,.01,.25);
      if(vanik){
        // Lengthen the snout below the eyes and taper the ears and tail.
        const nose=smooth(z,.77,.98)*(1-smooth(y,.34,.47));
        const skull=smooth(z,.28,.63)*smooth(y,.04,.34);
        positions.setXYZ(i,x*(1-.13*skull+.31*nose),y-.02*nose+.052*smooth(y,.56,.75),
          z+.165*nose-.14*smooth(-z,.6,1.1));
      }else positions.setXYZ(i,x*(1.06+cheek*.11),y,z);
    }
    const arm=!cat && y>-.19 && Math.abs(x)>.179+Math.max(0,.43-y)*.144;
    const id=cat?(z>0?side:side+2):arm?side+2:side;
    const limb=limbs[id];
    const special=cat && z<-.5 && y>-.16?tail:neck;
    const top=cat?(special===tail?smooth(-z,.51,.72):smooth(z,.12,.45)*smooth(y,.12,.38)):smooth(y,.61,.725);
    const amount=cat?1-smooth(y,-.32,-.02):arm?1-smooth(y,.32,.565):1-smooth(y,-.185,.002);
    const lower=cat?1-smooth(y,-.58,-.37):arm?1-smooth(y,.09,.26):1-smooth(y,-.59,-.39);
    indices.set([0,joints.indexOf(special),joints.indexOf(limb.upper),joints.indexOf(limb.lower)],i*4);
    weights.set([(1-amount)*(1-top),(1-amount)*top,amount*(1-lower),amount*lower],i*4);
  }
  if(vanik)geometry.computeVertexNormals();
  geometry.setAttribute("skinIndex",new THREE.BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
  if(vanik&&!cat){
    const top=vanikBody(home,limbs,joints);
    const base=geometry;
    geometry=new THREE.BufferGeometry();
    // The indexed base contains discarded vertices. Compact it before joining the shirt.
    const used=[...new Set(base.index.array)],mapping=new Map(used.map((i,k)=>[i,k]));
    geometry.setIndex([...Array.from(base.index.array,i=>mapping.get(i)),...Array.from(top.index.array,i=>i+used.length)]);
    for(const name of ["position","normal","skinWeight","skinIndex","uv"]){
      const a=base.attributes[name],b=top.attributes[name];
      const array=new a.array.constructor((used.length+top.attributes.position.count)*a.itemSize);
      used.forEach((i,k)=>{
        for(let j=0;j<a.itemSize;j++)array[k*a.itemSize+j]=a.getComponent(i,j);
      });
      if(name==="uv")array.fill(-1,used.length*a.itemSize);
      if(b)array.set(b.array,used.length*a.itemSize);
      geometry.setAttribute(name,new THREE.BufferAttribute(array,a.itemSize));
    }
    base.dispose();top.dispose();
  }
  const mesh=new THREE.SkinnedMesh(geometry,gardenMaterial(source.material,cat,home,vanik));
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(joints));
  mesh.castShadow=true;
  mesh.frustumCulled=false;
  return {mesh,limbs,neck,tail};
}

function DogNose({neck}){
  const head=useRef();
  useFrame(()=>head.current.quaternion.copy(neck.quaternion));
  return <group ref={head} position={[0,.21,.4]}>
    <mesh position={[0,.115,.697]} scale={[.074,.056,.053]}>
      <sphereGeometry args={[1,16,12]}/><meshStandardMaterial color="#241a16" roughness={.53}/>
    </mesh>
  </group>;
}

function Figure({control,still,cat=false,home=false,vanik=false}){
  const file=cat?"cat":"woman";
  const model=useLoader(GLTFLoader,import.meta.env.BASE_URL+"assets/garden/"+file+".glb");
  const {mesh,limbs,neck,tail}=useMemo(()=>rig(model.scene.children[0],cat,home,vanik),[model,cat,home,vanik]);
  const holder=useRef(),blend=useRef(0);
  useEffect(()=>()=>{mesh.geometry.dispose();mesh.material.dispose();mesh.skeleton.dispose();},[mesh]);
  useFrame(({clock},dt)=>{
    const phase=cat?control.catPhase:control.phase;
    const speed=cat?control.catSpeed:control.speed;
    const amp=blend.current=still?0:THREE.MathUtils.damp(blend.current,Math.min(1,speed*1.4),14,dt);
    const t=still?0:clock.elapsedTime;
    const stride=amp*Math.sin(phase);
    const run=cat?0:Math.max(0,speed-1);
    limbs.forEach(({upper,lower},i)=>{
      const s=sides[i%2]*(i>1?-1:1);
      if(cat){
        upper.rotation.x=-s*stride*.56;
        lower.rotation.x=Math.max(0,s*Math.cos(phase))*amp*.43;
      }else if(i<2){
        const bend=Math.max(0,s*Math.cos(phase))*amp*(.58+run*.56);
        upper.rotation.x=-s*stride*(.36+run*.14)-bend*.4;
        lower.rotation.x=bend;
      }else{
        upper.rotation.x=-s*stride*(.29+run*.15);
        upper.rotation.z=-sides[i%2]*.095;
        lower.rotation.x=-.14-amp*(.13+run*.48);
      }
    });
    if(home){
      const seated=control.seat||0, curled=control.curl||0;
      limbs.forEach(({upper,lower},i)=>{
        if(cat){
          upper.rotation.x+=curled*(i<2 ? .68 : -.75);
          lower.rotation.x*=1-curled;
        }else if(i<2){
          upper.rotation.x-=seated*1.49;
          lower.rotation.x+=seated*1.38;
        }else{
          upper.rotation.x-=seated*.22;
          upper.rotation.z+=sides[i%2]*seated*.13;
          lower.rotation.x-=seated*.93;
        }
      });
    }
    const glance=cat&&!still?(1-amp)*smooth(Math.cos(t*.86),.57,.96):0;
    neck.rotation.y=.06*Math.sin(t*1.24)-stride*.05+.58*glance;
    neck.rotation.x=-.43*glance;
    holder.current.rotation.y=Math.PI+stride*.042;
    holder.current.position.y=(cat ? .834:.956)+(cat ? .068:.027)*Math.abs(stride)+.004*Math.sin(t*2);
    if(home&&cat){
      holder.current.position.y-=.37*(control.curl||0);
      neck.rotation.x+=.36*(control.curl||0)-.44*(control.pet||0);
    }
    if(tail)tail.rotation.y=vanik?.57*Math.sin(t*(control.pet?13:6)):.27*Math.sin(2*t)+stride*.12+(control.curl||0)*1.33;
  });
  return <group scale={vanik?(cat ? .495 : 1):cat ? .31:.94}>
    <group ref={holder} rotation={[0,Math.PI,0]} position={[0,cat ? .834:.956,0]}>
      <primitive object={mesh}/>
      {!cat && <GardenPortrait vanik={vanik} neck={neck} still={still}/>}
      {vanik&&cat&&<DogNose neck={neck}/>}
      {vanik&&cat&&<mesh position={[0,.192,.354]} rotation={[1.05,0,0]}>
        <torusGeometry args={[.305,.033,8,32]}/>
        <meshStandardMaterial color="#44291c"/>
      </mesh>}
      {!vanik&&!cat && <WinterOutfit control={control} still={still} home={home}/>}
    </group>
  </group>;
}

export function Walker(props){
  return <Figure {...props}/>;
}

export function HouseCat(props){
  return <Figure {...props} cat home/>;
}

export function Companion({control,still,vanik,visit}){
  const cat=useRef();
  useFrame((_,dt)=>{
    const p=cat.current.position;
    control.animal=cat.current;
    const dx=THREE.MathUtils.clamp(control.x+(vanik?-.73:.64),-1.77,1.77)-p.x;
    const dz=control.z+.3-p.z;
    const gap=Math.hypot(dx,dz);
    const f=1-Math.exp(-dt*6);
    control.catSpeed=gap>.015?Math.min(1,gap*5):0;
    if(control.catSpeed){
      p.x+=dx*f;
      p.z+=dz*f;
      control.catPhase+=gap*f*13;
      const angle=Math.atan2(-dx,-dz)-cat.current.rotation.y;
      cat.current.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*f;
    }else if(visit.peer.current?.place==="garden"){
      const pose=visit.peer.current.pose;
      if(Math.hypot(p.x-pose[5],p.z-pose[7])<2.5){
        const angle=Math.atan2(p.x-pose[5],p.z-pose[7])-cat.current.rotation.y;
        cat.current.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*f;
      }
    }
  });
  return <group ref={cat} position={[vanik?-1.38:.64,0,8.3]}>
    <Figure control={control} still={still} cat vanik={vanik}/>
    <mesh position={[0,.009,0]} rotation={[-Math.PI/2,0,0]} scale={vanik?[.23,.44,1]:[.114,.22,1]}>
      <circleGeometry args={[1,24]}/><meshBasicMaterial transparent opacity={.32} color="#190f19" depthWrite={false}/>
    </mesh>
  </group>;
}
