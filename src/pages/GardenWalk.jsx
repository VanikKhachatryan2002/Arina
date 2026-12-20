import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from "react";
import {Canvas, useFrame} from "@react-three/fiber";
import * as THREE from "three";
import {joystickVector} from "./museum-input.mjs";
import {Ball, Piece, row} from "./WinterGift.jsx";

const sides = [-1,1];
const palette = ["#ff91b4","#fff9df","#cba2ff","#ffbe58"];
const stops = [[-2.25,4],[2.25,-1],[-2.25,-6],[2.25,-11]];
const brass = "#dfaa61", teal = "#226164";
const fabric = "#b63d63", hair = "#562c2a", cream = "#fff4dd";

function Girl({control, still, onNear}) {
  const body = useRef(), coat = useRef(), legs = useRef([]), arms = useRef([]);
  const step = useRef(0), near = useRef(-1);
  useFrame(({camera}, delta)=>{
    const dt = Math.min(delta,.09);
    const {keys, stick} = control;
    const held = (...codes)=>Number(codes.some(k=>keys.has(k)));
    control.angle += (held("KeyQ")-held("KeyE"))*dt*1.7;
    const sin = Math.sin(control.angle), cos = Math.cos(control.angle);
    const x = stick.x + held("KeyD","ArrowRight") - held("KeyA","ArrowLeft");
    const y = stick.y + held("KeyW","ArrowUp") - held("KeyS","ArrowDown");
    const length = Math.max(1, Math.hypot(x,y));
    const dx = (x*cos-y*sin)/length, dz = (-x*sin-y*cos)/length;
    const p = body.current.position;
    const beforeX = p.x, beforeZ = p.z;
    p.x = THREE.MathUtils.clamp(p.x+dx*dt*2.05,-1.68,1.68);
    p.z = THREE.MathUtils.clamp(p.z+dz*dt*2.05,-13.4,8.4);
    const distance = Math.hypot(beforeX-p.x,beforeZ-p.z);
    if (x || y) {
      const diff = Math.atan2(-dx,-dz)-body.current.rotation.y;
      body.current.rotation.y += Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(dt*13,1);
    }
    step.current += distance*5.4;
    const swing = !still && distance ? Math.sin(step.current)*.46 : 0;
    coat.current.position.y = Math.abs(swing)*.064;
    sides.forEach((s,i)=>{
      legs.current[i].rotation.x = s*swing;
      arms.current[i].rotation.x = -s*swing*.78;
    });
    const id = stops.findIndex(([a,b])=>Math.hypot(a-p.x,b-p.z)<3.14);
    if(id!==near.current){near.current=id;onNear(id);}
    const radius = camera.aspect<.8 ? 4.25 : 3.65;
    camera.position.set(p.x+radius*sin,2.02,p.z+radius*cos);
    camera.lookAt(p.x,1.22,p.z);
  });
  return <group ref={body} position={[0,0,8]}>
    <Ball p={[0,.012,0]} s={[.39,.009,.28]} c="#775f66"/>
    <group ref={coat}>
      {sides.map((s,i)=><group key={s}>
        <group ref={el=>legs.current[i]=el} position={[s*.115,.74,0]}>
          <Piece kind="pillar" p={[0,-.31,0]} s={[.081,.62,.083]} c="#372c43"/>
          <Piece kind="pillar" p={[0,-.51,0]} s={[.098,.33,.104]} c="#623535"/>
          <Ball p={[0,-.645,-.04]} s={[.109,.095,.169]} c="#43242a"/>
          <Ball p={[0,-.37,0]} s={[.106,.036,.113]} c={cream}/>
        </group>
        <group ref={el=>arms.current[i]=el} position={[s*.206,1.22,0]} rotation={[0,0,s*.14]}>
          <Ball p={[0,-.22,0]} s={[.093,.295,.106]} c={fabric}/>
          <Ball p={[0,-.442,0]} s={[.097,.065,.11]} c={cream}/>
          <Ball p={[0,-.526,0]} s={[.077,.104,.086]} c="#702942"/>
        </group>
      </group>)}
      <mesh position={[0,.756,0]} scale={[1,1,.82]}>
        <cylinderGeometry args={[.188,.362,.49,32]}/>
        <meshStandardMaterial color={fabric}/>
      </mesh>
      <Ball p={[0,.526,0]} s={[.37,.052,.31]} c={cream}/>
      <Ball p={[0,1.1,0]} s={[.244,.271,.19]} c={fabric}/>
      <Ball p={[0,.988,0]} s={[.233,.063,.194]} c="#81213d"/>
      <Ball p={[0,1.307,0]} s={[.285,.095,.23]} c={cream}/>
      <Ball p={[0,1.55,-.038]} s={[.218,.245,.216]} c="#ffd1b4"/>
      <Ball p={[0,1.52,.086]} s={[.254,.287,.207]} c={hair}/>
      {sides.map(s=><group key={s}>
        <Ball p={[s*.087,1.56,-.238]} s={[.021,.029,.02]} c="#33202c"/>
        <Ball p={[s*.126,1.501,-.207]} s={[.036,.019,.015]} c="#ee8b83"/>
        <Ball p={[s*.198,1.54,-.076]} s={[.06,.239,.12]} c={hair}/>
        <Ball p={[s*.139,1.205,.213]} r={[0,0,-s*.28]} s={[.121,.301,.093]} c={hair}/>
        <Ball p={[s*.084,1.428,.288]} r={[0,0,s*.3]} s={[.11,.067,.049]} c="#eb5671"/>
      </group>)}
      <mesh position={[0,1.5,-.25]} rotation={[0,0,-Math.PI*.8]}>
        <torusGeometry args={[.042,.007,6,14,Math.PI*.6]}/>
        <meshStandardMaterial color="#873d46"/>
      </mesh>
      <Ball p={[0,1.43,.32]} s={.046} c={brass}/>
      <Ball p={[0,1.73,0]} s={[.275,.193,.274]} c="#dd537a"/>
      <Ball p={[0,1.684,0]} s={[.289,.067,.288]} c={cream}/>
      <Ball p={[0,1.934,0]} s={.087} c={cream}/>
    </group>
  </group>;
}

// Batch repeated leaves, blossoms and lights into a handful of draw calls.
function Cluster({items, glow=false}) {
  const ref = useRef();
  useLayoutEffect(()=>{
    const temp = new THREE.Object3D();
    items.forEach(([x,y,z,a,b,c,color,angle=0],i)=>{
      temp.position.set(x,y,z);
      temp.scale.set(a,b,c);
      temp.rotation.z=angle;
      temp.updateMatrix();
      ref.current.setMatrixAt(i,temp.matrix);
      ref.current.setColorAt(i,new THREE.Color(color));
    });
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[items]);
  return <instancedMesh ref={ref} args={[undefined,undefined,items.length]}>
    <sphereGeometry args={[1,8,6]}/>
    {glow?<meshBasicMaterial/>:<meshStandardMaterial/>}
  </instancedMesh>;
}

function Planting(){
  const [plants,lights] = useMemo(()=>{
    const plants=[], lights=[];
    let seed=22;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(const s of sides){
      for(let i=0;i<620;i++){
        const x=s*(2.65+random()*3), z=13-random()*32, h=.3+random()*.67;
        plants.push([x,h*.57,z,.17,h*.64,.18,i%2?"#337766":"#204e51",random()-.5]);
        if(i%2===0){
          const color=palette[Math.floor(random()*4)];
          for(let k=0;k<5;k++){
            const t=k*Math.PI*.4;
            plants.push([x+.076*Math.cos(t),h*1.15,z+.076*Math.sin(t),.076,.108,.076,color,t]);
          }
        }
      }
      for(let i=0;i<96;i++){
        const z=13-i/3;
        lights.push([s*2.1,3.98+.4*Math.cos((z-1)*Math.PI/2),z,.049,.049,.049,"#ffe4a1"]);
      }
      for(let i=0;i<340;i++){
        lights.push([s*random()*28,random()*16-1,random()*56-31,.028,.028,.028,"#fffbe2"]);
      }
    }
    return [plants,lights];
  },[]);
  return <><Cluster items={plants}/><Cluster items={lights} glow/></>;
}

function WishFlower({index, selected, pick, still}) {
  const head=useRef();
  useFrame(({clock})=>{
    head.current.rotation.z=still?0:Math.sin(clock.elapsedTime*1.3+index)*.15;
  });
  const [x,z]=stops[index];
  return <group position={[x,0,z]} onClick={e=>{e.stopPropagation();pick(index);}}>
    <Piece kind="pillar" p={[0,.84,0]} s={[.034,1.68,.034]} c="#5eb36e"/>
    <group ref={head} position={[0,1.55,0]} scale={selected?1.25:1} rotation={[0,-Math.sign(x)*.73,0]}>
      {row(8,i=><group rotation={[0,0,i*Math.PI/4]}>
        <Ball p={[0,.282,0]} s={[.14,.25,.13]} c={palette[index]} glow={.4}/>
      </group>)}
      <Ball s={[.173,.173,.165]} c="#ffbf44" glow={1}/>
    </group>
  </group>;
}

function Glasshouse(){
  return <>
    <color attach="background" args={["#172349"]}/>
    <fog attach="fog" args={["#564774",8,34]}/>
    <hemisphereLight args={["#ffe7d9","#efb4c1",1.7]}/>
    <directionalLight position={[-4,8,4]} intensity={1.7} color="#fff3d9"/>
    <mesh position={[0,5,-24]}><sphereGeometry args={[1.6,32,20]}/><meshBasicMaterial color="#ffefc1" fog={false}/></mesh>
    <Piece p={[0,-.12,-3]} s={[22,.2,44]} c="#40565b"/>
    {row(32,i=><Piece p={[0,-.051,i-18]} s={[4.1,.1,.978]} c={i%2?"#ba9081":"#c9a395"}/>)}
    {sides.map(s=><group key={s}>
      <Piece p={[2.14*s,.12,-3]} s={[.2,.25,32]} c={brass}/>
      <Piece p={[5.9*s,3,-3]} s={[.14,.14,32]} c={teal}/>
      <Piece p={[2.1*s,4.43,-3]} s={[.07,.07,32]} c={brass}/>
      {row(9,i=><group position={[s*5.92,0,i*4-19]}>
        <Piece kind="pillar" p={[0,2,0]} s={[.104,4,.104]} c={teal}/>
        <Ball p={[0,4,0]} s={.18} c={brass}/>
      </group>)}
      {row(8,i=><group position={[s*2.4,0,i*4-17]}>
        <Piece kind="pillar" p={[0,.68,0]} s={[.042,1.34,.042]} c={teal}/>
        <Ball p={[0,1.38,0]} s={[.14,.23,.14]} c="#ffbd63" glow={2}/>
        <Piece kind="cone" p={[0,1.65,0]} s={[.23,.19,.23]} c={brass}/>
      </group>)}
    </group>)}
    {row(9,i=><mesh position={[0,4,i*4-19]} scale={[1,.55,1]}>
      <torusGeometry args={[5.92,.087,6,32,Math.PI]}/>
      <meshStandardMaterial color={brass}/>
    </mesh>)}
    <Piece p={[0,7.25,-3]} s={[.14,.14,32]} c={brass}/>
    {row(3,i=><Piece kind="pillar" p={[0,.18+i*.32,-16]} s={[2-i*.48,.34,2-i*.48]} c={i===1?brass:cream}/>)}
    <mesh position={[0,1.72,-16]}><torusGeometry args={[.92,.065,8,48]}/><meshStandardMaterial color={brass}/></mesh>
    <Ball p={[0,1.72,-16]} s={.38} c="#ffac63" glow={1.75}/>
    <Planting/>
  </>;
}

export default function GardenWalk({exit, still, wishes}) {
  const control=useRef({keys:new Set(),stick:{x:0,y:0},angle:0}).current;
  const [near,setNear]=useState(-1);
  const [selected,pick]=useState(-1);
  const dial=useRef(), pad=useRef(), drag=useRef();
  function release(){
    control.stick={x:0,y:0};
    pad.current=null;
    if(dial.current)dial.current.style.transform="";
  }
  function steer(e){
    if(pad.current!==e.pointerId)return;
    const v=joystickVector(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect());
    control.stick=v;
    dial.current.style.transform="translate("+v.x*32+"px,"+(-v.y*32)+"px)";
  }
  useEffect(()=>{
    function down(e){
      if(e.altKey || e.metaKey || e.ctrlKey)return;
      if(e.code==="Escape")exit();
      if(e.code.startsWith("Arrow"))e.preventDefault();
      control.keys.add(e.code);
    }
    const up=e=>control.keys.delete(e.code);
    const reset=()=>{control.keys.clear();release();drag.current=null;};
    window.addEventListener("keydown",down);
    window.addEventListener("keyup",up);
    window.addEventListener("blur",reset);
    return ()=>{
      window.removeEventListener("keydown",down);
      window.removeEventListener("keyup",up);
      window.removeEventListener("blur",reset);
    };
  },[control,exit]);
  return <section className="walk" aria-label="Прогулка по саду">
    <div className="viewport" onPointerDown={e=>{
      if(drag.current)return;
      drag.current={id:e.pointerId,x:e.clientX};
      e.target.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{
      if(drag.current?.id!==e.pointerId)return;
      control.angle-=(e.clientX-drag.current.x)*.008;
      drag.current.x=e.clientX;
    }} onLostPointerCapture={()=>drag.current=null}>
      <Canvas camera={{fov:55,near:.06,far:65}} dpr={[1,1.35]}>
        <Glasshouse/>
        <Girl control={control} still={still} onNear={setNear}/>
        {row(4,i=><WishFlower index={i} selected={i===selected} pick={pick} still={still}/>)}
      </Canvas>
    </div>
    <button className="leave" onClick={exit}>← Назад</button>
    <div className="guide" role="status">
      {selected!==-1?wishes[selected]:<><strong>Сад тихих чудес</strong><br/>
        <span className="keys">WASD или стрелки · Поворот мышью · Подойди к цветам</span>
        <span className="touch">Подойди к цветам с помощью джойстика. Проведи пальцем, чтобы повернуться.</span></>}
    </div>
    <div className="stick" aria-label="Направление движения" onPointerDown={e=>{
      if(pad.current!=null)return;
      pad.current=e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);steer(e);
    }} onPointerMove={steer} onLostPointerCapture={release} onPointerCancel={release} onPointerUp={release}>
      <div ref={dial}>✧</div>
    </div>
    {near!==-1 && <button className="wish primary" onClick={()=>pick(near)}>✿ Пожелание</button>}
  </section>;
}
