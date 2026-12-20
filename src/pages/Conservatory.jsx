import React, {useEffect, useLayoutEffect, useMemo, useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {Reflector} from "three/examples/jsm/objects/Reflector.js";
import {Ball, Piece, row} from "./WinterGift.jsx";

const sides = [-1,1];
const brass = "#b7894d", metal = "#163438";
const pinks = ["#ff8395","#cb3557","#f7d5b5","#fbafc4","#bd82ce"];
function seeded(){
  let seed=22;
  return ()=> (seed=seed*16807%2147483647)/2147483647;
}

// Make textures in memory so the garden also works with no external asset service.
function useTexture(draw){
  const texture=useMemo(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=512;
    draw(canvas.getContext("2d"));
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    return map;
  },[draw]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return texture;
}

function halo(ctx){
  const g=ctx.createRadialGradient(256,256,0,256,256,256);
  for(const [r,a] of [[0,1],[.08,.69],[.26,.24],[.55,.071],[1,0]])g.addColorStop(r,"rgba(255,255,255,"+a+")");
  ctx.fillStyle=g;
  ctx.fillRect(0,0,512,512);
}

const path=import.meta.env.BASE_URL+"assets/garden/";

function Landscape(){
  const forest=useLoader(THREE.TextureLoader,path+"forest.jpg");
  forest.colorSpace=THREE.SRGBColorSpace;
  return <mesh scale={[-1,1,1]} rotation={[0,.93,0]}>
    <sphereGeometry args={[48,48,24]}/>
    <meshBasicMaterial map={forest} color="#56688a" side={THREE.BackSide} fog={false}/>
  </mesh>;
}

function PathSurface({name,z,length}){
  const [map,normal,arm]=useLoader(THREE.TextureLoader,["","-normal","-arm"].map(s=>path+name+s+".jpg"));
  const maps=useMemo(()=>[map,normal,arm].map((image,i)=>{
    const texture=image.clone();
    texture.wrapT=texture.wrapS=THREE.RepeatWrapping;
    texture.repeat.set(name==="stone"?1.8:1,length/(name==="stone"?2.3:3));
    texture.anisotropy=4;
    texture.colorSpace=i===0?THREE.SRGBColorSpace:THREE.NoColorSpace;
    texture.needsUpdate=true;
    return texture;
  }),[map,normal,arm,name,length]);
  useEffect(()=>()=>maps.forEach(t=>t.dispose()),[maps]);
  return <mesh position={[0,.001,z]} rotation={[-Math.PI/2,0,0]} receiveShadow>
    <planeGeometry args={[4.08,length]}/>
    <meshStandardMaterial map={maps[0]} normalMap={maps[1]} aoMap={maps[2]} roughnessMap={maps[2]}
      roughness={name==="stone" ? .66 : .84} color={name==="stone"?"#9993a1":"#fff4df"}/>
  </mesh>;
}

function Border({name,count}){
  const model=useLoader(GLTFLoader,path+name+".glb");
  const source=model.scene.children.find(o=>o.isMesh);
  const ref=useRef();
  useLayoutEffect(()=>{
    const random=seeded(),tmp=new THREE.Object3D(),box=new THREE.Box3().setFromObject(source);
    const bounds=box.getSize(new THREE.Vector3());
    const center=box.getCenter(new THREE.Vector3());
    for(let i=0;i<count;i++){
      const z=(i%2?1.3:-15)+random()*(i%2?9:11);
      const height=(name==="fern" ? .58:.39)+random()*.36;
      const x=(i%4<2?-1:1)*(2.25+random()*1.56);
      const scale=height/bounds.y;
      tmp.position.set(x,0,z);
      tmp.scale.setScalar(scale);
      tmp.rotation.y=random()*Math.PI*2;
      tmp.updateMatrix();
      const matrix=tmp.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z)).multiply(source.matrixWorld);
      ref.current.setMatrixAt(i,matrix);
    }
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[source,count,name]);
  return <instancedMesh ref={ref} args={[source.geometry,source.material,count]} receiveShadow dispose={null}/>;
}

function Glow({map,p,size,color="#ffad50",opacity=.75}){
  return <sprite position={p} scale={[size,size,1]}>
    <spriteMaterial map={map} transparent opacity={opacity} color={color} depthWrite={false} blending={THREE.AdditiveBlending}/>
  </sprite>;
}

// Curved, cupped petals and folded leaves share geometry across the beds.
function botanicalShape(leaf,detail=false){
  const grid=new THREE.PlaneGeometry(1,1,detail?14:4,detail?14:5);
  const pos=grid.attributes.position;
  for(let i=0;i<pos.count;i++){
    const t=pos.getY(i)+.5, u=pos.getX(i)*2;
    const w=leaf?Math.sin(Math.PI*t)*.27:Math.pow(Math.sin(Math.PI*t),.43)*.57;
    const curve=u*u*Math.sin(Math.PI*t);
    pos.setXYZ(i,u*w,t-(leaf ? .48:.21)*t*t-.036*curve,leaf?t*t+.09*Math.abs(u):.52*t*t-.135*curve);
  }
  grid.computeVertexNormals();
  return grid;
}

function Batch({items,geometry,shine=false}){
  const ref=useRef();
  useLayoutEffect(()=>{
    const obj=new THREE.Object3D();
    items.forEach(([x,y,z,w,h,d,color,turn=0,tilt=0,roll=0],i)=>{
      obj.position.set(x,y,z);
      obj.scale.set(w,h,d);
      obj.rotation.set(tilt,turn,roll,"YXZ");
      obj.updateMatrix();
      ref.current.setMatrixAt(i,obj.matrix);
      ref.current.setColorAt(i,new THREE.Color(color));
    });
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[items]);
  return <instancedMesh ref={ref} args={[geometry,undefined,items.length]} castShadow={!shine} receiveShadow>
    {shine?<meshBasicMaterial/>:<meshStandardMaterial side={THREE.DoubleSide} roughness={.74}/>}
  </instancedMesh>;
}

function blossom(list,x,y,z,size,color,count=13){
  for(let j=0;j<count;j++){
    const angle=j*2.39996, f=j/count, r=size*f*.31;
    const tint=new THREE.Color(color).multiplyScalar(.55+.55*f);
    list.push([x+Math.sin(angle)*r,y-size*f*.19,z+Math.cos(angle)*r,
      size*(.58+f*.43),size,size,tint,angle,f*.78-.12]);
  }
}

function Flowerbeds({high,eco,geo}){
  const beds=useMemo(()=>{
    const random=seeded(), leaves=[],petals=[],stems=[],lights=[];
    for(const s of sides){
      for(let i=0;i<(high?330:eco?105:190);i++){
        const z=random()*32-19, depth=random();
        if(z<1.1 && z>-3.5)continue;
        const x=s*(2.13+depth*3.6), h=.36+random()*.44+depth*.7;
        const green=["#2c6847","#184533","#507947","#31715e"][i%4];
        stems.push([x,h/2,z,.013,h,.013,green]);
        for(let j=0;j<8;j++){
          const k=.24+random()*.36;
          leaves.push([x,h*(.24+j*.075),z,k,k,k,green,j*2.4+i,random()*.84-.47]);
        }
        const color=z<-11?"#fff3da":pinks[Math.floor(random()*pinks.length)];
        if(i%5===0){
          for(let j=0;j<9;j++)petals.push([x,h+j*.036,z,.068,.083,.075,"#ab8ada",j*2.4,.66]);
        }else blossom(petals,x,h,z,.105+random()*.11,color,i%3?11:6);
      }
      for(let i=0;i<128;i++){
        const z=13-i*.25;
        lights.push([s*2.35,3.93+.39*Math.cos((z-1)*Math.PI/2),z,.033,.033,.033,"#ffdb93"]);
      }
      for(let i=0;i<320;i++)lights.push([s*random()*24,random()*19+1,random()*48-28,.022,.022,.022,"#fff5dc"]);
    }
    return {leaves,petals,stems,lights};
  },[high,eco]);
  return <>
    <Batch geometry={geo.leaf} items={beds.leaves}/>
    <Batch geometry={geo.petal} items={beds.petals}/>
    <Batch geometry={geo.stem} items={beds.stems}/>
    <Batch geometry={geo.dot} items={beds.lights} shine/>
    <Border name="fern" count={high?54:eco?16:31}/><Border name="gazania" count={high?112:eco?40:68}/>
  </>;
}

function WishRose({index,position,color,selected,pick,still,geo,map}){
  const head=useRef();
  const petals=useMemo(()=>{
    const items=[];
    blossom(items,0,0,0,.45,color,26);
    return items;
  },[color]);
  useFrame(({clock},dt)=>{
    const target=selected?1.24:1;
    head.current.scale.setScalar(still?target:THREE.MathUtils.damp(head.current.scale.x,target,4,dt));
    head.current.rotation.z=still?0:.075*Math.sin(clock.elapsedTime+index);
  });
  const [x,z]=position;
  return <group position={[x,0,z]} onClick={e=>{if(e.delta<6){e.stopPropagation();pick(index);}}}>
    <Piece kind="pillar" p={[0,.73,0]} s={[.025,1.46,.025]} c="#387446"/>
    <group ref={head} position={[0,1.44,0]} rotation={[.82,-Math.sign(x)*.87,0,"YXZ"]}>
      <Batch geometry={geo.rose} items={petals}/>
      <Glow p={[0,.24,.08]} size={1.6} color={color} map={map}/>
    </group>
  </group>;
}

function Bridge({high,still,map}){

  const water=useMemo(()=>{
    if(!high)return null;
    const shader=Reflector.ReflectorShader;
    const mirror=new Reflector(new THREE.PlaneGeometry(12,4.8),{
      color:0x58969a,textureWidth:512,textureHeight:256,multisample:0,
      shader:{...shader,fragmentShader:"uniform float phase;\n"+shader.fragmentShader.replace(
        "texture2DProj( tDiffuse, vUv )",
        "texture2DProj(tDiffuse,vUv+vec4(0.0,0.008*sin(vUv.x*8.0+phase+60.0*vUv.y),0.0,0.0))"
      )}
    });
    mirror.material.uniforms.phase={value:0};
    return mirror;
  },[high]);
  useEffect(()=>()=>{if(water){water.geometry.dispose();water.dispose();}},[water]);
  useFrame(({clock})=>{if(water&&!still)water.material.uniforms.phase=clock.elapsedTime*2;});
  return <>
    <PathSurface name="stone" z={6.9} length={12.2}/>
    <PathSurface name="stone" z={-10.8} length={14.4}/>
    <PathSurface name="oak" z={-1.4} length={4.4}/>
    {row(18,i=><Piece p={[0,.002,-3.6+i*.25]} s={[4,.002,.009]} c="#311f1a"/>)}
    <Piece p={[0,-.12,-3]} s={[4.06,.22,32]} c="#422922"/>
    {[-10.6,8.2].map(z=><Piece key={z} p={[0,-.31,z]} s={[12,.57,14]} c="#193934"/>)}
    {water?<primitive object={water} position={[0,-.24,-1.2]} rotation={[-Math.PI/2,0,0]}/>:
      <Piece p={[0,-.28,-1.2]} s={[12,.08,4.8]} c="#265467"/>}
    {sides.map(s=><group key={s}>
      <Piece p={[s*2.02,.045,-3]} s={[.095,.09,32]} c={brass}/>
      <Piece p={[s*2,.86,-1.2]} s={[.085,.09,5.1]} c="#552d21"/>
      {row(9,i=><Piece kind="pillar" p={[s*2,.42,-3.6+i*.6]} s={[.027,.84,.027]} c={brass}/>)}
      {row(3,i=><group position={[s*2,.48,-3.6+i*2.4]}>
        <Piece kind="pillar" s={[.085,.96,.085]} c={metal}/>
        <Ball p={[0,.52,0]} s={.099} c={brass}/>
      </group>)}
      <Glow p={[s*3,-.17,-1.1]} size={1.5} map={map} opacity={.4}/>
    </group>)}
  </>;
}

function Pavilion({map,still,geo,pick}){
  const note=useRef();
  const {roses,greens}=useMemo(()=>{
    const items=[],greens=[];
    const random=seeded();
    for(const side of sides){
      for(let i=0;i<38;i++){
        const angle=i*2.4,r=Math.sqrt(random())*.47;
        const x=.83*side+Math.sin(angle)*r,z=-1.53+Math.cos(angle)*r;
        const h=1.54-r*.6+.2*random();
        blossom(items,x,h,z,.17,"#fff4e4");
        for(let j=0;j<5;j++){
          greens.push([x,.86+(h-.9)*j*.2,z,.35,.36,.33,j%2?"#21503b":"#437242",angle+j*2.4,.12]);
        }
      }
    }
    for(let j=0;j<54;j++){
      const t=j*2*Math.PI/54;
      blossom(items,2.52*Math.cos(t),3.1+.09*Math.sin(t*6),2.52*Math.sin(t),.2,"#ffefd9");
    }
    return {roses:items,greens};
  },[]);
  useFrame(({clock})=>{if(!still)note.current.position.y=2.19+.055*Math.sin(clock.elapsedTime*2);});
  return <group position={[0,0,-15]}>
    <Piece kind="pillar" p={[0,-.12,0]} s={[2.85,.23,2.85]} c="#c29770"/>
    {row(8,i=><group rotation={[0,(i+.5)*Math.PI/4,0]}>
      <Piece kind="pillar" p={[0,1.58,2.45]} s={[.085,3.16,.085]} c="#f2dfba"/>
      <Piece kind="pillar" p={[0,2.95,2.45]} s={[.16,.24,.16]} c={brass}/>
      <mesh position={[0,2.45,2.26]}>
        <torusGeometry args={[.37,.032,6,24]}/><meshStandardMaterial color={brass}/>
      </mesh>
    </group>)}
    {sides.map(s=><group key={s} position={[s*.83,0,-1.53]}>
      <Piece kind="pillar" p={[0,.43,0]} s={[.46,.86,.46]} c="#ac7754"/>
      <Piece kind="pillar" p={[0,.86,0]} s={[.52,.13,.52]} c={brass}/>
      </group>)}
    <Piece kind="pillar" p={[0,3.23,0]} s={[2.66,.18,2.66]} c={brass}/>
    <mesh position={[0,3.32,0]} scale={[1,.57,1]}>
      <sphereGeometry args={[2.6,32,16,0,Math.PI*2,0,Math.PI/2]}/>
      <meshStandardMaterial color="#296360" side={THREE.DoubleSide}/>
    </mesh>
    <Batch items={greens} geometry={geo.leaf}/>
    <Batch items={roses} geometry={geo.petal}/>
    <Ball p={[0,4.92,0]} s={.16} c={brass}/>
    <pointLight position={[0,2.58,.64]} color="#ffb862" intensity={8} distance={6}/>
    <Glow p={[0,2.19,.13]} size={2.6} map={map}/>
    <group ref={note} position={[0,2.19,.4]} onClick={e=>{if(e.delta<6 && e.distance<8){e.stopPropagation();pick(4);}}}>
      <Piece s={[.78,.48,.05]} c="#fff2d6"/>
      {sides.map(s=><Piece key={s} p={[s*.19,.107,.031]} r={[0,0,s*.58]} s={[.46,.017,.018]} c="#9c6033"/>)}
      <Ball p={[0,0,.048]} s={[.084,.084,.018]} c="#af2144"/>
    </group>
  </group>;
}

function Life({still,map,high}){
  const flies=useRef(),wings=useRef(),fall=useRef(),snow=useRef();
  const [dots,flakes]=useMemo(()=>{
    const random=seeded();
    const points=(n,outer)=>Float32Array.from({length:n*3},(_,i)=>{
      if(i%3===0)return (random()<.5?-1:1)*(outer?6.1+random()*5:1.9+random()*2.4);
      return i%3===1?random()*(outer?12:2.3):random()*30-18;
    });
    return [points(high?135:60,false),points(high?1300:550,true)];
  },[high]);
  useFrame(({clock})=>{
    if(still)return;
    const t=clock.elapsedTime;
    flies.current.position.y=.32+.24*Math.sin(t);
    flies.current.position.x=.34*Math.sin(t*.8);
    snow.current.position.y=-(t*.45%4);
    for(const [i,butterfly] of wings.current.children.entries()){
      butterfly.position.y=1.28+.29*Math.sin(t+i);
      butterfly.position.z=5-i*3.4+.43*Math.sin(t*.84+i);
      butterfly.scale.x=.65+.34*Math.sin(t*13+i);
    }
    for(const [i,drop] of fall.current.children.entries())
      drop.position.y=1.3-1.5*((t*1.4+i*.071)%1)**2;
  });
  return <>
    <points ref={flies} position={[0,.32,0]}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[dots,3]}/></bufferGeometry>
      <pointsMaterial color="#ffe67e" size={.19} map={map} transparent depthWrite={false} blending={THREE.AdditiveBlending}/>
    </points>
    <points ref={snow}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[flakes,3]}/></bufferGeometry>
      <pointsMaterial color="#e6efff" size={.052} transparent opacity={.76}/>
    </points>
    <group ref={wings}>
      {row(6,i=><group position={[i%2?1.77:-1.77,1.3,5-i*3.4]} rotation={[.34,i%2?-.65:.65,.24]}>
        {sides.map(s=><group key={s}>
          <Ball p={[s*.065,.035,0]} r={[0,0,-s*.78]} s={[.046,.092,.012]} c={i%2?"#71c2fa":"#ff9930"} glow={.29}/>
          <Ball p={[s*.042,-.035,0]} s={[.046,.045,.009]} c={i%2?"#4067be":"#e94c33"}/>
        </group>)}
      </group>)}
    </group>
    <group position={[-4.55,0,-1.3]}>
      {row(4,i=><Ball p={[-.4,i*.33,0]} s={[.85-i*.08,.4,.94-i*.08]} c="#495259"/>)}
      <mesh position={[.18,.5,0]}><boxGeometry args={[.1,1.55,.83]}/><meshStandardMaterial color="#96d6db" transparent opacity={.6}/></mesh>
      <group ref={fall}>{row(15,i=><Ball p={[.25,.06*i,-.4+i*.056]} s={[.028,.24,.03]} c="#d8faff" glow={.4}/>)}</group>
    </group>
  </>;
}

export default function Conservatory({high,eco,still,stops,palette,pick,selected}){
  const map=useTexture(halo);
  const geo=useMemo(()=>({
    leaf:botanicalShape(true),petal:botanicalShape(false),rose:botanicalShape(false,true),
    stem:new THREE.CylinderGeometry(1,1,1,5),
    dot:new THREE.OctahedronGeometry(1)
  }),[]);
  useEffect(()=>()=>Object.values(geo).forEach(g=>g.dispose()),[geo]);
  return <>
    <Landscape/>
    <color attach="background" args={["#0d1732"]}/>
    <fog attach="fog" args={["#3c4c65",10,44]}/>
    <hemisphereLight args={["#c3dfff","#d5a4bd",1.3]}/>
    <directionalLight castShadow={high} position={[-7,12,4]} intensity={1.36} color="#cde3ff"
      shadow-mapSize={[1024,1024]} shadow-camera-left={-13} shadow-camera-right={13}
      shadow-camera-top={14} shadow-camera-bottom={-14} shadow-normalBias={.025}/>
    <mesh position={[0,7,-25]}><sphereGeometry args={[1.6,32,20]}/><meshBasicMaterial color="#fff2ce" fog={false}/></mesh>
    <Glow p={[0,7,-23]} size={10} color="#ffefdb" map={map}/>
    {!eco && row(4,i=><pointLight position={[i%2?1.93:-1.93,1.56,5-i*4]} intensity={5.6} distance={5.4} decay={1.65} color="#ffb456"/>)}
    <Bridge high={high} still={still} map={map}/>
    <Flowerbeds high={high} geo={geo} eco={eco}/>
    <Life still={still} map={map} high={high}/>
    <Pavilion pick={pick} still={still} map={map} geo={geo}/>
    <mesh position={[0,4,-3]} rotation={[Math.PI/2,0,0]} scale={[1,1,.55]}>
      <cylinderGeometry args={[5.96,5.96,32,48,1,true,Math.PI/2,Math.PI]}/>
      <meshPhongMaterial transparent opacity={.09} color="#89d6ee" side={THREE.DoubleSide} depthWrite={false}/>
    </mesh>
    {sides.map(s=><group key={s}>
      <mesh position={[s*5.95,2,-3]}>
        <boxGeometry args={[.025,4,32]}/>
        <meshPhongMaterial transparent color="#81d6e0" opacity={.09} depthWrite={false}/>
      </mesh>
      <Piece p={[s*5.92,3.9,-3]} s={[.14,.18,32]} c={metal}/>
      {row(9,i=><group position={[s*5.92,0,i*4-19]}>
        <Piece kind="pillar" p={[0,2,0]} s={[.104,4,.104]} c={metal}/>
        <Ball p={[0,4,0]} s={.18} c={brass}/>
      </group>)}
      {row(7,i=><group position={[s*2.4,0,i*4-15]}>
        <Piece kind="pillar" p={[0,.68,0]} s={[.044,1.34,.044]} c={metal}/>
        <Piece kind="pillar" p={[0,1.36,0]} s={[.14,.32,.14]} c="#ffcb76" glow={2.1}/>
        <Piece kind="cone" p={[0,1.63,0]} s={[.24,.23,.24]} c={metal}/>
        <Glow p={[-s*.17,1.4,.12]} size={2.1} map={map}/>
      </group>)}
    </group>)}
    {row(9,i=><mesh position={[0,4,i*4-19]} scale={[1,.55,1]}>
      <torusGeometry args={[5.92,.085,6,40,Math.PI]}/>
      <meshStandardMaterial color={brass} metalness={.25}/>
    </mesh>)}
    {row(11,i=><Piece p={[5.92*Math.cos(i*Math.PI/10),4+3.26*Math.sin(i*Math.PI/10),-3]} s={[.058,.06,32]} c={metal}/>)}
    {stops.map((p,i)=><WishRose key={i} position={p} index={i} color={palette[i]} selected={i===selected} {...{pick,geo,still,map}}/>)}
  </>;
}
