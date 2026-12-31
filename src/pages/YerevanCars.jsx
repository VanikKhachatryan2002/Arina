import React,{useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {RoundedBox} from "@react-three/drei";
import {GlbVehicle} from "./GlbVehicle";
import {SignatureCar} from "./SignatureCar.jsx";
import {classics} from "./vehicles.mjs";
import {cars} from "./yerevan-road.mjs";

// Cross-sections from the nose to the tail. Positive Z points rearwards.
function shell(rows){
  const p=[],idx=[];
  for(const [z,w,low,top] of rows){
    const n=p.length/3;
    for(const [a,b] of [[-1,low],[-.98,top-.075],[-.87,top-.016],[-.65,top],[0,top+.018],[.65,top],[.87,top-.016],[.98,top-.075],[1,low],[0,low-.03]])p.push(w*a,b,z);
    for(let i=0;n&&i<10;i++){
      const j=(i+1)%10;
      idx.push(n+i,n+j,n+i-10,n+j,n+j-10,n+i-10);
    }
  }
  for(let i=1;i<9;i++){
    const k=p.length/3-10;
    idx.push(0,i,i+1,k,k+i+1,k+i);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Analytic skyline reflections avoid a second render of the city on mobile.
function finish(shader){
  shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float horizon=exp(-abs(ray.y-.09)*9.);
    float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    float windows=pow(max(0.,cos(atan(ray.x,ray.z)*29.)),8.);
    vec3 skyGlow=mix(vec3(.017,.022,.034),vec3(.17,.24,.35),smoothstep(-.05,.75,ray.y));
    outgoingLight+=(.29+edge*.8)*(skyGlow+vec3(1.,.69,.34)*horizon*(.12+.39*windows));
    #include <opaque_fragment>`);
}

function Plate({position=[0,.538,2.225]}){
  const map=useMemo(()=>{
    const c=document.createElement("canvas");c.width=384;c.height=90;
    const g=c.getContext("2d");
    g.fillStyle="#fff6df";g.fillRect(0,0,384,90);
    ["#d32638","#1450ac","#ef9628"].forEach((color,i)=>{g.fillStyle=color;g.fillRect(8,9+10*i,47,10)});
    g.fillStyle="#17162a";g.font="bold 27px Arial";g.fillText("AM",10,75);
    g.font="bold 58px Arial";g.fillText("22  AV  026",66,67);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  },[]);
  React.useEffect(()=>()=>map.dispose(),[map]);
  return <mesh position={position}><planeGeometry args={[.53,.128]}/><meshBasicMaterial map={map}/></mesh>;
}
function Part({p,s,color,lit=false,round=0,rot}){
  const mat=lit?<meshBasicMaterial name="LED" color={color}/>:<meshStandardMaterial metalness={.36} roughness={.28} color={color}/>;
  return round?<RoundedBox args={s} radius={round} smoothness={2} position={p} rotation={rot}>{mat}</RoundedBox>:
    <mesh position={p} rotation={rot}><boxGeometry args={s}/>{mat}</mesh>;
}
const rubber="#13141b",chrome="#c6bbaa";

// A traffic car has no animated child parts. Bake its component transforms
// and paint once, retaining the original shell, glass and wheel geometry.
const TrafficBody=React.memo(function TrafficBody({model,paint}){
  const original=useRef(),batch=useRef();
  React.useLayoutEffect(()=>{
    const root=original.current,parts=[];
    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert();
    root.traverse(o=>{
      if(!o.isMesh||o.material.transparent)return;
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
      g.deleteAttribute("uv");
      const n=g.attributes.position.count;
      const rgb=new Float32Array(n*3);
      for(let i=0;i<n;i++)o.material.color.toArray(rgb,i*3);
      g.setAttribute("color",new T.BufferAttribute(rgb,3));
      parts.push(g);
    });
    const combined=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    if(!combined)return;
    batch.current.geometry=combined;
    root.visible=false;
    const merged=batch.current;
    merged.visible=true;
    return ()=>{combined.dispose();merged.visible=false;root.visible=true};
  },[model,paint]);
  return <>
    <group ref={original}><Vehicle model={model} paint={paint}/></group>
    <mesh ref={batch}>
      <meshLambertMaterial side={T.DoubleSide} vertexColors/>
    </mesh>
  </>;
});

export function Car(props){
  const {model,driver,detail}=props;
  return <GlbVehicle model={model} driver={driver} fallback={<ProceduralCar {...props}/>}>
    {detail&&<><Headlights/><BrakeGlow model={model} driver={driver}/></>}
    <mesh rotation-x={-Math.PI/2} position-y={.044} scale={[1.1,2.34,1]}>
      <circleGeometry args={[1,28]}/>
      <meshBasicMaterial transparent opacity={.5} depthWrite={false} color="#09080d"/>
    </mesh>
  </GlbVehicle>;
}

export function ProceduralCar(props){
  if(props.model>=10)return <Vehicle {...props} model={props.model===10?1:0}/>;
  if(props.model>=classics.length)return <>
    <SignatureCar {...props} finish={finish}><Plate position={[0,0,0]}/></SignatureCar>
    {!props.studio&&<Headlights/>}
  </>;
  return props.detail?<Vehicle {...props}/>:<TrafficBody model={props.model} paint={props.paint}/>;
}

function Pillar({from,to,color,width}){
  const [x,y,z]=from,[a,b,c]=to;
  const direction=new T.Vector3(a-x,b-y,c-z);
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize());
  return <mesh position={[(x+a)/2,(y+b)/2,(z+c)/2]} quaternion={rotation}>
    <boxGeometry args={[.069,direction.length(),width]}/>
    <meshStandardMaterial color={color} onBeforeCompile={finish}/>
  </mesh>;
}

function Vehicle({model,driver,paint,detail=false}){
  const {height:h,length,paint:base}=cars[model];
  const suv=model===2,coupe=model===0,color=paint||base;
  const shellTop=suv?1.08:.91;
  const nose=coupe ? .67:suv?1:.79;
  const glass=useMemo(()=>shell([[-1.3,.87,shellTop-.13,shellTop+.02],[-.52,.757,shellTop-.14,h-.088],
    [-.26,.74,shellTop-.14,h-.027],[coupe ? .47:suv?1.44:.83,.742,shellTop-.14,h-.025],
    [suv?1.92:1.51,.84,shellTop-.16,suv?h-.18:shellTop+.1],[suv?2:1.77,.86,shellTop-.17,shellTop+.04]]),[model]);
  const body=useMemo(()=>shell([[-2.22,.815,.225,nose],[-2.08,.922,.187,nose+.06],[-1.43,.955,.18,shellTop-.03],
    [-.81,.933,.171,shellTop],[.66,.924,.17,shellTop],[1.43,.97,.19,shellTop+.06],
    [2.04,.938,.2,shellTop+.04],[2.21,.87,.239,shellTop-.005]]),[model]);
  const brake=useRef(),wheels=useRef(),coach=useRef();
  const rim=suv?.366:.344;
  useFrame((_,dt)=>{
    if(!driver)return;
    if(brake.current)brake.current.visible=driver.brake;
    const load=T.MathUtils.clamp(driver.speed/11,0,1);
    coach.current.rotation.z=T.MathUtils.damp(coach.current.rotation.z,(driver.steer||0)*load*(suv?.047:.029),8,dt);
    coach.current.rotation.x=T.MathUtils.damp(coach.current.rotation.x,driver.brake?-.025*load:0,9,dt);
    wheels.current.children.forEach(w=>{
      w.rotation.order="YXZ";
      w.rotation.x-=driver.speed*dt/rim;
      if(w.position.z<0)w.rotation.y=-(driver.steer||0)*.47+(driver.slip||0)*.9;
    });
  });
  return <group scale={[suv?1.08:1,1,length/4.44]}>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.044,0]} scale={[1.16,2.54,1]}>
      <circleGeometry args={[1,28]}/><meshBasicMaterial transparent opacity={.52} depthWrite={false} color="#0d0811"/>
    </mesh>
    <group ref={coach}>
    <mesh name="body" geometry={body}><meshStandardMaterial onBeforeCompile={finish} color={color} emissive={color} emissiveIntensity={.13} roughness={.23} metalness={.28} side={T.DoubleSide}/></mesh>
    <mesh name="glass" geometry={glass}><meshStandardMaterial onBeforeCompile={finish} color="#202f41" emissive="#10172b" roughness={.23} metalness={.52} side={T.DoubleSide}/></mesh>
    <Part p={[0,h-.067,suv ? .53:coupe ? .06:.232]} s={[1.487,.117,suv?1.93:coupe ? .98:1.282]} color={color} round={detail ? .046:0}/>
    {detail&&<>
      <Part p={[0,.38,-2.232]} s={[1.29,.195,.044]} color="#0a0c13" round={.02}/>
      <Part p={[0,.211,-2.199]} s={[1.69,.058,.132]} color={rubber} round={.02}/>
      <Part p={[0,.39,2.206]} s={[1.59,.083,.053]} color="#1d1d25" round={.021}/>
      <Part p={[0,.517,2.209]} s={[.646,.208,.027]} color="#17171b" round={.013}/>
      <Part p={[0,.635,2.231]} s={[.55,.017,.021]} color="#ffdeb3" lit/>
      {coupe&&<Part p={[0,shellTop-.142,2.236]} s={[.74,.017,.02]} color="#fc1731" lit/>}
      {suv&&<Part p={[0,h-.049,1.52]} s={[1.53,.081,.33]} color={color} round={.034}/>}
    </>}
    <Part p={[0,.29,2.17]} s={[1.72,.15,.118]} color={rubber}/>
    <Part p={[0,shellTop-.147,2.205]} s={[1.71,.15,.033]} color={rubber}/>
    <Part p={[0,.43,-2.205]} s={[1.43,.24,.045]} color={rubber}/>
    {[-1,1].map(s=><group key={s}>
      <Part p={[s*.576,shellTop-.141,2.23]} s={[.53,.064,.032]} color="#ff2e36" lit/>
      <Part p={[s*.623,nose-.105,-2.222]} s={[.386,.074,.04]} color="#fff5cf" lit/>
      {detail&&<>
        {[-1,1].map(end=><mesh key={end} position={[s*.948,.344,end*1.385]} rotation={[0,Math.PI/2,0]}>
          <torusGeometry args={[rim+.034,.039,6,28,Math.PI]}/>
          <meshStandardMaterial color={suv?rubber:color} onBeforeCompile={finish}/>
        </mesh>)}
        <Part p={[s*.856,shellTop+.006,.18]} s={[.036,.019,2.81]} color={chrome}/>
        <Part p={[s*.989,shellTop+.098,-.61]} s={[.176,.08,.016]} color="#92b7d6" round={.007}/>
        <Part p={[s*.593,.374,2.24]} s={[.286,.025,.02]} color="#bf0f24" lit/>
        <Part p={[s*.553,shellTop-.102,2.245]} s={[.546,.014,.018]} color="#ffb0a0" lit/>
        <Part p={[s*.626,nose-.095,-2.219]} s={[.435,.126,.038]} color={rubber} round={.018}/>
        <Part p={[s*.616,nose-.031,-2.24]} s={[.414,.018,.018]} color="#efffff" lit/>
        <Part p={[s*.57,.42,-2.259]} s={[.019,.119,.012]} color={chrome}/>
        {suv&&<Part p={[s*.62,h+.043,.58]} s={[.049,.069,1.74]} color={chrome} round={.022}/>}
        <Pillar from={[s*.852,shellTop-.006,-1.24]} to={[s*.702,h-.065,-.405]} width={.078} color={color}/>
        <Pillar from={[s*.86,shellTop,.15]} to={[s*.722,h-.062,.15]} width={.087} color={rubber}/>
        <Pillar from={[s*.845,shellTop+.025,suv?1.97:1.64]} to={[s*.695,h-.078,suv?1.42:coupe?.47:.826]} width={suv?.155:.168} color={color}/>
        <Part p={[s*.97,shellTop+.095,-.72]} s={[.25,.123,.2]} color={color} round={.05}/>
        <Part p={[s*.938,.309,.02]} s={[.05,.088,2.25]} color={rubber}/>
        <Part p={[s*.946,shellTop-.11,.26]} s={[.03,.04,.22]} color={chrome}/>
        <Part p={[s*.595,.243,2.244]} s={[.29,.093,.034]} color={chrome} round={.015}/>
        <Part p={[s*.59,.245,2.267]} s={[.245,.057,.018]} color={rubber}/>
        <Part p={[s*.576,shellTop-.189,2.232]} s={[.5,.013,.03]} color="#ffb196" lit/>
        <Part p={[s*.827,shellTop-.145,2.23]} s={[.032,.1,.03]} color="#ff563e" lit/>
      </>}
    </group>)}
    {detail&&<>
      <Part p={[0,shellTop-.16,2.235]} s={[.104,.046,.035]} color={chrome} rot={[0,0,.67]}/>
      <Part p={[0,shellTop+.042,2.098]} s={[1.7,.052,.13]} color={coupe?rubber:color} round={.02}/>
      <Part p={[0,shellTop-.245,2.219]} s={[1.61,.018,.021]} color={chrome}/>
      <Plate/>
      <group ref={brake} visible={false}>
        <Part p={[0,shellTop-.14,2.251]} s={[1.605,.078,.022]} color="#ff4c38" lit/>
        <pointLight color="#ff1625" position={[0,.48,2.59]} intensity={4} distance={3}/>
      </group>
      <Headlights/>
    </>}
    </group>
    <group ref={wheels}>{[-1,1].flatMap(s=>[-1,1].map(z=><group position={[s*.876,rim,z*1.385]} key={s+":"+z}>
      <mesh rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[rim,rim,.25,32]}/><meshStandardMaterial name="tire" color="#15151a"/></mesh>
      {detail&&<group position={[s*.127,0,0]}>
        <mesh rotation={[0,Math.PI/2,0]}><torusGeometry args={[.24,.019,6,24]}/><meshStandardMaterial name="chrome" color={chrome}/></mesh>
        <mesh position={[-s*.007,0,0]} rotation={[0,0,Math.PI/2]}>
          <cylinderGeometry args={[.204,.204,.008,24]}/><meshStandardMaterial color="#4a4e53" metalness={.46}/>
        </mesh>
        <mesh position={[s*.018,0,0]} rotation={[0,0,Math.PI/2]}>
          <cylinderGeometry args={[.063,.063,.036,16]}/><meshStandardMaterial name="chrome" color={chrome}/>
        </mesh>
        <Spokes/>
      </group>}
    </group>))}</group>
  </group>;
}

function BrakeGlow({model,driver}){
  const lamp=useRef();
  useFrame(()=>{lamp.current.visible=!!driver?.brake});
  return <pointLight ref={lamp} visible={false} color="#ff2516" intensity={5} distance={2.4}
    position={[0,.5,Math.min(cars[model].length/2,4)+.14]}/>;
}

function Headlights(){
  const lamp=useRef(),target=useRef();
  React.useLayoutEffect(()=>{lamp.current.target=target.current},[]);
  return <>
    <object3D ref={target} position={[0,0,-15]}/>
    <spotLight ref={lamp} color="#fff0d2" position={[0,.81,-2.25]} intensity={328}
      distance={37} angle={.42} penumbra={.73} decay={1.75}/>
  </>;
}

function Spokes(){
  const mesh=useRef();
  React.useLayoutEffect(()=>{
    const m=mesh.current,transform=new T.Object3D();
    for(let i=0;i<5;i++){
      transform.rotation.x=i*Math.PI/5;
      transform.updateMatrix();
      m.setMatrixAt(i,transform.matrix);
    }
    m.computeBoundingSphere();
  },[]);
  return <instancedMesh ref={mesh} args={[null,null,5]}>
    <boxGeometry args={[.028,.473,.027]}/><meshStandardMaterial name="spokes" color="#928c88"/>
  </instancedMesh>;
}

// A fixed pool of soft particles stays behind the rear tires in world space.
export function TireMist({car}){
  const mesh=useRef();
  const pool=useMemo(()=>({
    points:new Float32Array(48*3),life:new Float32Array(48),next:0,delay:0
  }),[]);
  useFrame(({gl},dt)=>{
    const obj=mesh.current;
    pool.delay-=dt;
    const sliding=Math.abs(car.slip)>.17&&car.speed>5;
    if(sliding&&pool.delay<=0){
      pool.delay=.035;
      const sin=Math.sin(car.yaw),cos=Math.cos(car.yaw);
      for(const side of [-.86,.86]){
        const i=pool.next++%48;
        pool.points[i*3]=car.x+side*cos-1.59*sin;
        pool.points[i*3+1]=.19;
        pool.points[i*3+2]=car.z+side*sin+1.59*cos;
        pool.life[i]=1;
      }
    }
    let visible=false;
    for(let i=0;i<48;i++){
      if(!pool.life[i])continue;
      visible=true;
      pool.points[i*3+1]+=dt*.53;
      pool.life[i]=Math.max(0,pool.life[i]-dt*1.32);
    }
    obj.visible=visible;
    if(!visible)return;
    obj.geometry.attributes.position.needsUpdate=true;
    obj.geometry.attributes.life.needsUpdate=true;
    obj.material.uniforms.height.value=gl.domElement.height;
  });
  return <points ref={mesh} frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[pool.points,3]}/>
      <bufferAttribute attach="attributes-life" args={[pool.life,1]}/>
    </bufferGeometry>
    <shaderMaterial transparent depthWrite={false} uniforms={{height:{value:600}}}
      vertexShader={`
        attribute float life;
        uniform float height;
        varying float fade;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=life>0.?min(148.,height*(1.55-life)/max(-p.z,1.)):1.;
          fade=life;
        }`}
      fragmentShader={`
        varying float fade;
        void main(){
          float a=1.-smoothstep(.02,.49,length(gl_PointCoord-.5));
          gl_FragColor=vec4(.77,.8,.86,.24*a*fade);
        }`}/>
  </points>;
}
