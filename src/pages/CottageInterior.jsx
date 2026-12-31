import {WindowArt} from "./Frost.jsx";
import React,{useEffect,useMemo,useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";

const base=import.meta.env.BASE_URL+"assets/";
const wood="#673724",cream="#f5d5a8",brass="#c59349";
const many=(n,f)=>Array.from({length:n},(_,i)=><React.Fragment key={i}>{f(i)}</React.Fragment>);
const sides=[-1,1];
function Box({p,s,c=wood,map,r,round=0,lit=0}){
  const geometry=useMemo(()=>round?new RoundedBoxGeometry(...s,2,round):null,[round,...s]);
  useEffect(()=>()=>geometry?.dispose(),[geometry]);
  return <mesh position={p} rotation={r} castShadow receiveShadow>
    {geometry?<primitive object={geometry} attach="geometry"/>:<boxGeometry args={s}/>}
    <meshStandardMaterial map={map} color={c} roughness={.78} emissive={c} emissiveIntensity={lit}/>
  </mesh>;
}
function Pot({p,c,s,lit=0}){
  return <mesh position={p} castShadow>
    <cylinderGeometry args={[...s,24]}/><meshStandardMaterial color={c} emissive={c} emissiveIntensity={lit}/>
  </mesh>;
}
function Furniture({asset,p,turn=0}){
  const model=useLoader(GLTFLoader,base+"cottage/"+asset+"/model.gltf");
  const object=useMemo(()=>{
    const copy=model.scene.clone();
    copy.traverse(child=>{if(child.isMesh)child.castShadow=child.receiveShadow=true;});
    return copy;
  },[model]);
  return <primitive object={object} position={p} rotation={[0,turn,0]} dispose={null}/>;
}

function Stove({brick,still}){
  const fire=useRef(),light=useRef();
  useFrame(({clock})=>{
    if(still)return;
    const t=clock.elapsedTime;
    light.current.intensity=11+1.25*Math.sin(t*7)+.75*Math.sin(t*13);
    fire.current.children.forEach((flame,i)=>{
      flame.scale.y=.82+.19*Math.sin(t*6+i)+.12*Math.sin(t*11-i);
      flame.rotation.z=.14*Math.sin(t*4.7+i);
    });
  });
  return <group position={[-3.48,0,-5.02]}>
    <Box p={[0,2.1,-.2]} s={[2.64,4.2,.77]} map={brick} c="#bd8d6b"/>
    <Box p={[0,.91,.23]} s={[1.98,1.56,.14]} c="#180d12"/>
    {sides.map(s=><Box key={s} p={[s*1.18,.88,.36]} s={[.36,1.76,.64]} map={brick} c="#c99978"/>)}
    <Box p={[0,1.8,.3]} s={[3,.18,1]} round={.035}/>
    <Box p={[0,.1,.47]} s={[2.95,.2,1.2]} c="#473833"/>
    {many(4,i=><Box p={[(i-1.5)*.28,.35,.52+i*.042]} s={[.87,.15,.16]} r={[0,.26,i%2?.22:-.22]} c="#3b2016" round={.055}/>)}
    <group ref={fire} position={[0,.32,.55]}>
      {many(18,i=><group position={[(i%9-4)*.172,0,i<9?0:.12]}>
        <mesh position={[0,.18,0]} scale={[.19,.32+(i*11%7)*.069,.14]}>
          <sphereGeometry args={[1,12,10]}/>
          <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending}
            vertexShader={`varying vec2 v;void main(){v=uv;vec3 p=position;p.x*=1.0-.62*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`}
            fragmentShader={`varying vec2 v;void main(){gl_FragColor=vec4(1.,.74-.68*v.y,.05,(1.-smoothstep(.28,1.,v.y))*.79);}`}/>
        </mesh>
      </group>)}
    </group>
    <pointLight ref={light} color="#ff812f" position={[0,.84,1.12]} intensity={11} distance={6}/>
    {many(5,i=><group position={[(i-2)*.51,1.9,.44]}>
      <Pot p={[0,.15,0]} s={[.069,.07,.3]} c={cream}/>
      <Pot p={[0,.35,0]} s={[.006,.03,.091]} c="#ffbd54" lit={3}/>
    </group>)}
    <mesh position={[0,2.89,.22]}>
      <torusGeometry args={[.59,.082,8,64]}/><meshStandardMaterial color="#264f38"/>
    </mesh>
    {many(16,i=><mesh position={[.59*Math.sin(i*.393),2.89+.59*Math.cos(i*.393),.3]}>
      <sphereGeometry args={[.043,8,6]}/><meshBasicMaterial color={i%2?"#ffd783":"#b33138"}/>
    </mesh>)}
  </group>;
}

function Glass({forest,night,still,frost,showSky}){
  const flakes=useRef(),drapes=useRef();
  const snow=useMemo(()=>Float32Array.from({length:2400},(_,i)=>Math.random()*[9,7,2][i%3]-[4.5,0,0][i%3]),[]);
  useFrame(({clock})=>{
    if(still)return;
    const t=clock.elapsedTime;
    drapes.current.rotation.z=.013*Math.sin(t*.8);
    const attr=flakes.current.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      attr.setY(i,(snow[3*i+1]+7-(t*(.32+i%7*.045))%7)%7-1.5);
    }
    attr.needsUpdate=true;
  });
  return <group position={[.59,0,-5.55]}>
    <group visible={!showSky}>
    <mesh position={[0,1.9,-.12]}>
      <planeGeometry args={[5.8,4.3]}/>
      <meshBasicMaterial color={night?"#243e70":"#9dc8f2"}/>
    </mesh>
    <mesh position={[0,1.9,-.08]}>
      <planeGeometry args={[5.8,4.28]}/>
      <meshBasicMaterial map={forest} color={night?"#779ce4":"#ffffff"}/>
    </mesh>
    <WindowArt frost={frost}/>
    <points ref={flakes} position={[0,0,.01]} scale={[.63,1,.04]}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[snow,3]}/></bufferGeometry>
      <pointsMaterial size={.022} color="#ffffff" transparent opacity={.83}/>
    </points>
    </group>
    {many(5,i=><Box p={[(i-2)*1.39,1.92,.15]} s={[.073,3.84,.14]}/>)}
    {[.28,2.88,3.82].map(y=><Box key={y} p={[0,y,.16]} s={[5.7,.09,.14]}/>)}
    <Box p={[0,.24,.21]} s={[5.85,.15,.45]} round={.03}/>
    <group ref={drapes}>
      {sides.map(s=><group key={s} position={[s*2.59,0,.35]}>
        {many(5,i=><Pot p={[(i-2)*.14,1.96,i%2*.055]} s={[.106,.139,3.77]} c={i%2?"#976d59":"#c99377"}/>)}
      </group>)}
    </group>
    {many(25,i=><mesh position={[-2.7+i*.225,3.55-.31*Math.abs(Math.sin(i*Math.PI/12)),.27]}>
      <sphereGeometry args={[.034,8,6]}/><meshBasicMaterial color="#ffdc85"/>
    </mesh>)}
  </group>;
}

function Lamp({p,on}){
  return <group position={p}>
    <Pot p={[0,.044,0]} s={[.21,.26,.085]} c={brass}/>
    <Pot p={[0,.83,0]} s={[.025,.03,1.62]} c={brass}/>
    <Pot p={[0,1.65,0]} s={[.22,.345,.48]} c={cream} lit={on?.87:0}/>
    <pointLight position={[0,1.43,.28]} intensity={on?5.8:0} distance={5} color="#ffbd79"/>
  </group>;
}

function Kitchen({oak,drink,still}){
  const wisps=useRef();
  useFrame(({clock})=>{
    if(!wisps.current||still)return;
    wisps.current.children.forEach((p,i)=>{
      const f=(clock.elapsedTime*.58+i/8)%1;
      p.position.set(.034*Math.sin(f*6+i),f*.48,0);
      p.material.uniforms.fade.value=.28*(1-f);
      p.scale.setScalar(.75+f);
    });
  });
  return <group position={[-5.92,0,2.15]} rotation={[0,Math.PI/2,0]}>
    <Box p={[0,.49,0]} s={[4.3,.98,.86]} c="#234541"/>
    <Box p={[0,1,0]} s={[4.45,.11,.98]} c="#eedabc" round={.03}/>
    {many(6,i=><group position={[(i-2.5)*.7,.51,.45]}>
      <Box p={[0,0,0]} s={[.65,.81,.04]} c="#315f57" round={.015}/>
      <Box p={[0,.22,.046]} s={[.27,.032,.052]} c={brass}/>
    </group>)}
    {[1.72,2.34].map(y=><group key={y} position={[0,y,0]}>
      <Box p={[0,0,-.21]} s={[4.3,.073,.45]} map={oak} c="#c28b68"/>
      {many(8,i=><Pot p={[(i-3.5)*.49,.154,-.19]} s={[.076,.088,.23]} c={[cream,"#bd7048","#386864"][i%3]}/>)}
    </group>)}
    <Pot p={[1,1.26,.13]} s={[.17,.22,.41]} c="#558f86"/>
    <Pot p={[1,1.484,.13]} s={[.047,.175,.056]} c={brass}/>
    <group position={[0,1.065,.27]}>
      <Pot p={[0,.089,0]} s={[.102,.082,.17]} c="#fae9ce"/>
      <mesh position={[.098,.088,0]}><torusGeometry args={[.052,.013,8,16]}/><meshStandardMaterial color={cream}/></mesh>
      <Pot p={[0,.177,0]} s={[.09,.09,.008]} c={drink==="tea"?"#ae6626":drink?"#492116":"#dcc3af"}/>
      {drink&&<group ref={wisps} position={[0,.2,0]}>{many(8,i=><mesh position={[0,i*.052,0]}>
        <planeGeometry args={[.126,.235]}/>
        <shaderMaterial transparent depthWrite={false} uniforms={{fade:{value:.14}}}
          vertexShader={`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
          fragmentShader={`varying vec2 v;uniform float fade;void main(){gl_FragColor=vec4(1.,.94,.86,fade*pow(max(0.,1.-2.*length(v-.5)),2.));}`}/>
      </mesh>)}</group>}
    </group>
    <pointLight position={[0,2,1.16]} color="#ffc387" intensity={4} distance={4}/>
  </group>;
}

function FurnitureSet({knit,oak,lamps}){
  return <>
    <Furniture asset="sofa_03" p={[-3.48,.022,-1.27]} turn={Math.PI}/>
    <Lamp p={[-5.35,0,-1.64]} on={lamps}/>
    <Furniture asset="mid_century_lounge_chair" p={[4.77,0,-3.42]} turn={-.55}/>
    <Lamp p={[5.84,0,-3.94]} on={lamps}/>
    <group position={[4.86,0,-5.18]}>
      <Box p={[0,1.32,0]} s={[2.58,2.64,.25]} c="#48271e"/>
      {many(5,i=><group position={[0,.14+i*.54,.2]}>
        <Box s={[2.6,.061,.4]} p={[0,0,0]}/>
        {many(13,j=><Box p={[(j-6)*.174,.23,.01]} s={[.158,.41-.02*((i+j)%4),.24]}
          c={["#9f5c3a","#864341","#cab184","#324c48","#693d38"][(i*3+j)%5]}/>)}
      </group>)}
    </group>
    <group position={[4.18,0,3.66]}>
      <Box p={[0,.19,0]} s={[2.84,.38,3.15]} map={oak} c="#986443"/>
      <Box p={[0,.46,0]} s={[2.79,.29,3.13]} round={.11} c={cream}/>
      <Box p={[0,.88,1.56]} s={[2.98,1.7,.16]} c="#74534e" round={.08}/>
      {sides.map(s=><Box key={s} p={[s*.625,.687,1.04]} s={[1.19,.26,.68]} c="#fff3e1" round={.124}/>)}
      <Box p={[0,.63,-.39]} s={[2.86,.16,2.34]} map={knit} c="#cb8082" round={.07}/>
      <Box p={[0,.727,-1.13]} s={[2.88,.126,.69]} map={knit} c="#e3c6aa" round={.055}/>
    </group>
    <Lamp p={[2.27,0,4.59]} on={lamps}/>
    <group position={[2.23,0,-2.9]}>
      <Box p={[0,.31,0]} s={[.72,.62,.72]} c="#b13648" round={.035}/>
      <Box p={[0,.64,0]} s={[.78,.1,.78]} c="#ba2b49"/>
      <Box p={[0,.35,0]} s={[.096,.715,.79]} c={brass}/>
      <Box p={[0,.35,0]} s={[.79,.714,.096]} c={brass}/>
      {sides.map(s=><mesh key={s} position={[s*.111,.765,0]} rotation={[0,0,s*.36]} scale={[1,.52,1]}>
        <torusGeometry args={[.115,.025,8,22]}/><meshStandardMaterial color={brass}/></mesh>)}
    </group>
    <group position={[6.32,0,-.27]} rotation={[0,-Math.PI/2,0]}>
      <Box p={[0,1.35,0]} s={[1.84,2.7,.14]} c="#263f39"/>
      <Box p={[0,1.74,.09]} s={[1.5,1.57,.06]} c="#386679" lit={.48}/>
      <Box p={[0,1.74,.14]} s={[.046,1.59,.04]} c={brass}/>
      <Box p={[0,1.74,.14]} s={[1.55,.045,.04]} c={brass}/>
      <Pot p={[.66,.824,.21]} s={[.06,.06,.18]} c={brass}/>
    </group>
  </>;
}

export default function CottageInterior({night,lamps,drink,still,frost,showSky}){
  const images=useLoader(THREE.TextureLoader,["cottage/planks.jpg","cottage/hearth.jpg","cottage/knit.jpg","garden/forest.jpg","garden/oak.jpg"].map(n=>base+n));
  const maps=useMemo(()=>images.map((img,i)=>{
    const map=img.clone();
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.repeat.set(...[[3,3],[1,2],[3,3],[.267,.23],[1,1]][i]);
    if(i===3)map.offset.set(.32,.36);
    map.anisotropy=4;map.needsUpdate=true;
    return map;
  }),[images]);
  useEffect(()=>()=>maps.forEach(map=>map.dispose()),[maps]);
  const [floor,brick,knit,forest,oak]=maps;
  return <>
    <color attach="background" args={[night?"#172039":"#c4deeb"]}/>
    <hemisphereLight args={[night?"#ffe2bf":"#fff8eb","#a16b59",night?(lamps?.86:.49):1.67]}/>
    <directionalLight position={[.6,4,-5]} intensity={night?.36:1.81} color="#c2e1ff" castShadow
      shadow-mapSize={[1024,1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-normalBias={.025}/>
    <mesh rotation={[-Math.PI/2,0,0]} receiveShadow>
      <planeGeometry args={[13,11.2]}/><meshStandardMaterial map={floor} roughness={.52} color="#ae8062"/>
    </mesh>
    <Box p={[0,4.23,0]} s={[13,.12,11.2]} map={floor} c="#66432c"/>
    {many(7,i=><Box p={[(i-3)*2.06,4.05,0]} s={[.19,.31,11.2]} map={oak} c="#79472e"/>)}
    {sides.map(s=><group key={s}>
      <Box p={[6.5*s,2.08,0]} s={[.14,4.2,11.24]} map={floor} c="#936752"/>
      <Box p={[6.39*s,.12,0]} s={[.15,.23,11.25]}/>
    </group>)}
    <Box p={[0,2.08,5.61]} s={[13,4.2,.16]} map={floor} c="#79523f"/>
    <Box p={[-4.32,2.08,-5.61]} s={[4.44,4.2,.11]} map={floor} c="#82533e"/>
    <Box p={[4.91,2.08,-5.61]} s={[3.2,4.2,.11]} map={floor} c="#82533e"/>
    <Box p={[-3.46,.009,-2.3]} s={[4.24,.017,3.68]} map={knit} c="#a13d43"/>
    <Box p={[3.93,.009,-3.18]} s={[3.43,.016,2.99]} map={knit} c="#618185"/>
    <Box p={[.59,4.05,-5.54]} s={[5.72,.3,.22]} map={oak}/>
    <Glass {...{forest,night,still,frost,showSky}}/>
    <Stove {...{brick,still}}/>
    <Kitchen {...{oak,drink,still}}/>
    <FurnitureSet {...{knit,oak,lamps}}/>
  </>;
}
