import React,{useLayoutEffect,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";

function Batch({count,place,children}){
  const ref=useRef();
  useLayoutEffect(()=>{
    const dummy=new T.Object3D(),color=new T.Color(),mesh=ref.current;
    for(let i=0;i<count;i++){
      const tint=place(dummy,i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,color.set(tint));
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[count,place]);
  return <instancedMesh ref={ref} args={[null,null,count]}>{children}</instancedMesh>;
}

function Fir({level}){
  return <group position={[-1.12,0,-4.65]}>
    <mesh position-y={1.45}><cylinderGeometry args={[.032,.11,2.9,9]}/><meshStandardMaterial color="#68402b"/></mesh>
    <Batch count={640} place={(o,i)=>{
      const t=i/640,a=i*2.39996,r=.76*(1-t)+.04;
      o.position.set(Math.sin(a)*r*.63,.48+2.58*t,Math.cos(a)*r*.63);
      o.rotation.set(0,a,0);o.rotateX(1.84-.86*t+.2*Math.sin(i));
      o.scale.set(.21*r,.9*r+.19,.16*r);
      return ["#17553c","#207250","#13412f","#386044"][i%4];
    }}><coneGeometry args={[1,1,7]}/><meshStandardMaterial flatShading/></Batch>
    <Batch count={216} place={(o,i)=>{
      const t=i/216,a=t*45,r=.84*(1-t)+.09;
      o.position.set(Math.sin(a)*r,.48+2.54*t,Math.cos(a)*r);
      o.scale.setScalar(i%4?.019:.03);
      return i%4?"#ffca67":"#fff5cb";
    }}><sphereGeometry args={[1,7,5]}/><meshBasicMaterial toneMapped={false}/></Batch>
    <Batch count={24+level*14} place={(o,i)=>{
      const t=(i*.381966)%1,a=i*4.6,r=.86*(1-t)+.066;
      o.position.set(r*Math.sin(a),.51+2.4*t,r*Math.cos(a));
      o.scale.setScalar(.06+.025*(1-t));
      return ["#d11939","#ffbb43","#fff3de","#991836","#7dc9da"][Math.floor(i/14)%5];
    }}><sphereGeometry args={[1,12,8]}/><meshStandardMaterial roughness={.18} metalness={.26}/></Batch>
    {[0,Math.PI/4].map(r=><mesh key={r} position-y={3.19} rotation-z={r} scale={[.15,.26,.065]}>
      <octahedronGeometry/><meshBasicMaterial color="#ffe295" toneMapped={false}/>
    </mesh>)}
    <pointLight position={[0,1.95,1.05]} intensity={4} distance={3.9} color="#ffbd66"/>
    {[0,1,2,3,4,5,6].map(i=><group key={i} position={[(i%4-1.5)*.35,.14,i<4?.59:.29]} rotation-y={i*.31}>
      <mesh><boxGeometry args={[.29,.28,.29]}/><meshStandardMaterial color={["#a5203e","#276453","#ca8358"][i%3]}/></mesh>
      <mesh><boxGeometry args={[.056,.29,.3]}/><meshStandardMaterial color="#ffe39d"/></mesh>
      <mesh><boxGeometry args={[.3,.29,.056]}/><meshStandardMaterial color="#ffe39d"/></mesh>
    </group>)}
  </group>;
}

function Fireworks({start,still}){
  const ref=useRef();
  useFrame(()=>{
    const t=(performance.now()-start)/1000;
    ref.current.children.forEach((burst,i)=>{
      const p=(t-i*1.36)/2.1;
      burst.visible=!!start&&p>=0&&p<1;
      if(!burst.visible)return;
      burst.scale.setScalar(still?.48:.65*Math.sqrt(p));
      burst.material.opacity=1-p*p;
    });
  });
  return <group ref={ref}>{[0,1,2].map(i=><points key={i} position={[-.1+i*.68,2.3-(i%2)*.53,-5.58]}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[Float32Array.from({length:270},(_,j)=>{
      const n=Math.floor(j/3),a=n*2.4,r=Math.sqrt(n/90);
      return j%3===2?0:r*(j%3?Math.sin(a):Math.cos(a));
    }),3]}/></bufferGeometry><pointsMaterial transparent size={.026} color={["#ffd681","#ffa9bb","#fff0cb"][i]}/>
  </points>)}</group>;
}

function Drops({start}){
  const ref=useRef();
  useFrame(()=>{
    const t=(performance.now()-start)/1000;
    ref.current.visible=t<2;
    if(t<2)ref.current.children.forEach((drop,i)=>{
      drop.position.y=.98-((t*1.2+i*.13)%1)*.76;
    });
  });
  return <group ref={ref}>{Array.from({length:10},(_,i)=><mesh key={i} position={[.1*Math.sin(i),0,.09*Math.cos(i)]} scale={[.016,.035,.016]}>
    <sphereGeometry args={[1,6,5]}/><meshBasicMaterial color="#adf1ff"/>
  </mesh>)}</group>;
}

export default function FestiveHome({visit,still,sofa}){
  const {holiday,festive,spark,activity,place}=visit;
  const lit=holiday?.lit;
  return <>
    <Fir level={festive.ornaments}/>
    <Fireworks start={spark} still={still}/>
    <group position={[1.56,.32,-5.24]}>
      <mesh position-y={.14}><cylinderGeometry args={[.084,.085,.28,16]}/><meshStandardMaterial color="#ffe7af"/></mesh>
      {lit&&<><mesh position-y={.34} scale={[.029,.067,.029]}><sphereGeometry/><meshBasicMaterial color="#ffdf92"/></mesh>
        <pointLight position-y={.4} intensity={1.4} distance={1.45} color="#ff993c"/></>}
    </group>
    {(holiday?.rose||festive.rose)&&<group position={[.97,.32,-5.24]}>
      {!!visit.water&&!still&&<Drops start={visit.water}/>}
      <mesh position-y={.11}><cylinderGeometry args={[.16,.1,.22,16]}/><meshStandardMaterial color="#ac5539"/></mesh>
      <mesh position-y={.42}><cylinderGeometry args={[.009,.012,.45,6]}/><meshStandardMaterial color="#315332"/></mesh>
      <Batch count={16} place={(o,i)=>{
        const a=i*2.4,r=i<2?.075:.082-i*.004;
        o.position.set(r*Math.sin(a),i<2?.32+i*.12:.615+.004*i,r*Math.cos(a));
        o.rotation.set(0,a,0);o.rotateX(i<2?1.15:.85-i*.047);
        o.scale.set(.065,.088,.026);
        return i<2?"#418542":i%2?"#b82341":"#e34259";
      }}><sphereGeometry args={[1,9,7]}/><meshStandardMaterial/></Batch>
    </group>}
    {festive.blanket&&(sofa||place==="home"&&activity==="sofa")&&<group position={[-3.99,.61,-1.71]} rotation-x={-.25}>
      <mesh scale={[.75,.115,.42]}><sphereGeometry/><meshStandardMaterial color="#982b3d"/></mesh>
      {[-.55,-.49,.49,.55].map(x=><mesh key={x} position-x={x} scale={[.022,.09,.32]}><sphereGeometry/><meshStandardMaterial color="#ffca87"/></mesh>)}
    </group>}
    <mesh position={[-5.72,1.074,1.61]}><cylinderGeometry args={[.25,.21,.038,24]}/><meshStandardMaterial color="#ffedd0"/></mesh>
    <Batch count={5} place={(o,i)=>{
      o.position.set(-5.72+.125*Math.sin(i*1.26),1.117+i*.007,1.61+.125*Math.cos(i*1.26));
      o.scale.set(.088,.035,.088);
      return "#cc853c";
    }}><cylinderGeometry args={[1,1,12]}/><meshStandardMaterial/></Batch>
    <Batch count={10} place={(o,i)=>{
      o.position.set(-5.77+.08*Math.cos(i*2),1.13+Math.max(0,i-7)*.054,2.68+i%4*.145);
      o.scale.set(.076,.068,.076);
      return i%3?"#f28519":"#ffad3d";
    }}><sphereGeometry args={[1,10,8]}/><meshStandardMaterial/></Batch>
  </>;
}
