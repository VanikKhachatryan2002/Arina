import React,{useMemo,useRef} from "react";
import * as T from "three";
import {useFrame} from "@react-three/fiber";
import {roads,sample,nearest,destination,length,clamp} from "./yerevan-road.mjs";
import Nork from "./yerevan/Nork.jsx";
import {NewYear} from "./YerevanHoliday.jsx";
import {Car} from "./YerevanCars.jsx";
import {streetParking} from "./yerevan/furniture.mjs";
import {parked} from "./yerevan/buzand.mjs";
import {Center} from "./yerevan/Center.jsx";
import {detailed,key} from "./yerevan/buildings.mjs";
import data from "./yerevan-map.json";

const skyVertex=`
varying vec3 ray;
void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const skyFragment=`
varying vec3 ray;
uniform float day;
uniform float gold;
void main(){
  vec3 p=normalize(ray);
  float az=atan(p.x,-p.z);
  float cloud=.008*sin(az*67.)+.005*cos(az*132.)+.002*sin(az*263.);
  vec3 top=mix(vec3(.018,.034,.102),vec3(.14,.47,.8),day);
  vec3 horizon=mix(vec3(.18,.235,.42),vec3(.89,.901,.95),day);
  horizon=mix(horizon,vec3(1.,.56,.32),gold);
  top=mix(top,vec3(.193,.16,.4),gold);
  vec3 sky=mix(horizon,top,smoothstep(-.035,.48,p.y));
  vec3 sun=normalize(vec3(.39,.126+day*.38,-1.));
  float glow=distance(p,sun);
  sky+=mix(vec3(.32,.45,.8),vec3(1.,.62,.34),max(day,gold))*(.45*exp(-5.*glow)+.25*exp(-20.*glow));
  sky=mix(sky,vec3(1.,.97,.79),1.-smoothstep(.037,.039,glow));
  vec2 cell=vec2(az,asin(clamp(p.y,-1.,1.)))*315.;
  float stars=fract(sin(dot(floor(cell),vec2(13.73,94.87)))*19717.);
  sky+=step(.995,stars)*(1.-smoothstep(.06,.48,length(fract(cell)-.5)))*(1.-max(day,gold))*smoothstep(.06,.23,p.y);
  // Ararat lies south-west of the square (+X west, -Z south).
  float peak=max(.116-.32*abs(az-.58),.077-.38*abs(az-.44));
  float range=max(peak,.039+.013*sin(az*6.)+.008*cos(az*19.))+cloud*.56;
  vec3 rock=mix(vec3(.068,.07,.15),vec3(.42,.45,.62),day)+gold*vec3(.18,.1,.13);
  float snow=smoothstep(.074,.108,p.y+cloud+.011*sin(az*59.));
  if(p.y<range)sky=mix(rock,mix(vec3(.42,.46,.63),vec3(1.,.85,.75),max(gold,day)),snow);
  if(p.y<.044+.019*sin(az*8.)+.47*cloud)sky=rock*.72;
  gl_FragColor=vec4(sky,1.);
}`;

// Cutout branches use a shared, seeded atlas on two crossed planes.
function foliage(){
  const c=document.createElement("canvas");c.width=c.height=512;
  const g=c.getContext("2d");
  let seed=11;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const branches=[];
  for(let i=0;i<105;i++){
    const a=rand()*6.28,r=Math.sqrt(rand());
    const x=256+187*r*Math.sin(a),y=234+178*r*Math.cos(a);
    branches.push([x,y]);g.beginPath();g.moveTo(256,510);
    g.quadraticCurveTo(256,384,x,y);g.lineWidth=1+rand()*4;g.strokeStyle="#403931";g.stroke();
  }
  for(const [x,y] of branches){
    for(let i=0;i<270;i++){
      const a=rand()*6.28,r=rand()**.68;
      const tone=Math.floor(63+rand()*78+(1-y/465)*71+(i/270)*33);
      g.fillStyle="rgb("+tone+","+tone+","+(tone*.86)+")";
      g.beginPath();g.ellipse(x+54*r*Math.cos(a),y+57*r*Math.sin(a),2+rand()*7,2+rand()*4,a,0,6.29);g.fill();
    }
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}

function texture(){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
  const c=canvas.getContext("2d");
  let seed=17;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.fillStyle="#d9ac97";c.fillRect(0,0,512,512);
  {
    for(let j=0;j<32;j++)for(let i=-1;i<9;i++){
      c.fillStyle="rgba(84,24,26,"+rand()*.25+")";
      c.fillRect(i*64+j%2*32,j*16,63,15);
    }
    for(let j=0;j<4;j++){
      c.fillStyle="#553945";c.fillRect(0,j*128,512,7);
      c.fillStyle="#ffdfc2";c.fillRect(0,j*128,512,3);
      for(let i=0;i<5;i++){
        const x=i*102+20,y=j*128+19;
        c.fillStyle="#805c56";c.fillRect(x-7,y-3,73,93);
        c.fillStyle="#f8d5ae";c.fillRect(x-4,y-5,68,91);
        const lit=rand()<.39;
        c.fillStyle=lit?"#ffe7a8":"#384052";c.fillRect(x,y,60,83);
        c.fillStyle=lit?"#edab6d":"#192739";c.fillRect(x,y,60,18);
        c.fillStyle="#5a4541";c.fillRect(x+28,y,4,83);c.fillRect(x,y+24,60,4);
        c.fillRect(x-9,y+85,78,8);
        c.fillStyle="#eec2a2";c.fillRect(x-10,y+83,80,4);
        if((i+j)%3===0){
          c.fillStyle="#2d2a36";
          for(let k=0;k<=8;k++)c.fillRect(x-8+9*k,y+63,3,22);
          c.fillRect(x-9,y+61,78,4);
        }
      }
    }
  }
  const im=c.getImageData(0,0,512,512);
  for(let i=0;i<im.data.length;i+=4){
    const d=(rand()-.5)*19;
    for(let k=0;k<3;k++)im.data[i+k]+=d;
  }
  c.putImageData(im,0,0);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  return tex;
}

// Bake pools of golden light into a single local XZ map. This keeps
// the lamp count independent of the number of lights in the renderer.
function winterLights(bulbs){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=1024;
  const ctx=canvas.getContext("2d");
  ctx.translate(512,512);ctx.globalCompositeOperation="lighter";
  function pool(x,z,r,opacity){
    const g=ctx.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,"rgba(255,255,255,"+opacity+")");
    g.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  pool(0,0,43,1);
  for(const {x,z} of bulbs)pool(x,z,14,.34);
  for(let d=12;d<length-11;d+=d<destination?29:24){
    const p=sample(d);pool(p.x,p.z,13,.54);
  }
  const tex=new T.CanvasTexture(canvas);tex.flipY=false;
  return tex;
}

// Batch facades, road surfaces and street furniture into neighbourhoods.
// The camera only submits nearby neighbourhoods to WebGL.
function city(){
  let seed=44;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const tiles=new Map(),color=new T.Color();
  function quad(kind,a,b,c,d,tint,u=1,v=1){
    const key=Math.floor(a[0]/222)+":"+Math.floor(a[2]/222)+":"+kind;
    if(!tiles.has(key))tiles.set(key,{p:[],uv:[],rgb:[],idx:[],kind});
    const q=tiles.get(key),i=q.p.length/3;
    q.p.push(...a,...b,...c,...d);q.uv.push(0,0,u,0,u,v,0,v);
    color.set(tint);
    for(let k=0;k<4;k++)q.rgb.push(color.r,color.g,color.b);
    q.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  const props={pole:[],bulb:[],leaves:[],roof:[],shade:[],stripe:[]};
  function prop(key,x,y,z,w,h,d,tint,ry=0){
    props[key].push({x,y,z,w,h,d,tint,ry});
  }
  const walls=["#fff6e5","#dbb9bb","#dfaea2","#fffdf6","#cca8a2"];
  function block(points,floors){
    const h=floors*3.45,tint=walls[Math.floor(rand()*walls.length)];
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[a,b]=points[i],w=Math.hypot(x-a,z-b);
      if(w<.8)continue;
      quad("wall",[x,0,z],[a,0,b],[a,h,b],[x,h,z],tint,Math.max(1,Math.round(w/3))/5,floors/4);
      if(w>6)prop("roof",(x+a)/2,h,(z+b)/2,w+.4,.48,.65,"#e2dfdb",Math.atan2(z-b,a-x));
    }
  }
  for(const [levels,p] of data.blocks){
    if(detailed.has(key(p[0]))||p.some(([x,z])=>nearest(x,z,true).dist<8))continue;
    block(p,clamp(levels||Math.floor(3+rand()*5),2,11));
  }
  for(let d=0;d<destination;d+=12){
    if(d>=15&&d<365)continue;
    const {s}=nearest(sample(d).x,sample(d).z,true);
    for(const side of [-1,1]){
      const {x,z,yaw}=sample(d,(s.width+1.28)*side);
      const near=nearest(x,z);
      if(near.dist<near.s.width+.34)continue;
      if(side>0&&[43,destination-185].some(at=>d>at-25&&d<at+5))continue;
      if(d%36===0){
        prop("pole",x,3.4,z,.14,6.8,.14,"#34333e");
        prop("roof",x-Math.cos(yaw)*side,6.75,z-Math.sin(yaw)*side,2.27,.11,.13,"#434252",-yaw);
        prop("bulb",x-Math.cos(yaw)*side*2,6.62,z-Math.sin(yaw)*side*2,.75,.19,.45,"#fff2c9",-yaw);
      }else if(d<destination-340){
        const y=3.5+rand()*2;
        prop("pole",x,y/2,z,.31,y,.31,"#604039");
        prop("shade",x,.025,z,3,.01,3,"#45343e");
        const tint=["#719693","#507f7e","#9eaebb","#668e86","#bccedb"][Math.floor(rand()*5)];
        const height=4.7+rand()*2;
        for(let j=0;j<2;j++)prop("leaves",x,y+height*.18,z,5+rand()*2,height,1,tint,j*Math.PI/2-yaw+.28);
      }
    }
  }
  for(let d=destination+12;d<length-8;d+=16){
    const {x,z,yaw}=sample(d,14.1);
    if(nearest(x,z).dist<12)continue;
    prop("pole",x,3.72,z,.22,7.44,.22,"#342f37");
    prop("roof",x,.58,z,.65,1.16,.65,"#644e44");
    prop("roof",x,7.2,z,3.3,.13,.17,"#55434a",-yaw);
    for(const offset of [-1.5,0,1.5]){
      prop("bulb",x+offset*Math.cos(yaw),offset?7.53:7.97,z+offset*Math.sin(yaw),.54,.76,.54,"#ffe2a1",-yaw);
    }
  }
  const sections=[];
  for(const {p,uv,rgb,idx,kind} of tiles.values()){
    const g=new T.BufferGeometry();
    for(const [name,a,n] of [["position",p,3],["uv",uv,2],["color",rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(a,n));
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
    sections.push({g,kind});
  }
  return {sections,props};
}

function Instances({rows,shape}){
  const ref=useRef();
  const map=useMemo(()=>shape==="leaves"?foliage():null,[shape]);
  React.useEffect(()=>()=>map?.dispose(),[map]);
  React.useLayoutEffect(()=>{
    const dummy=new T.Object3D(),m=ref.current;
    rows.forEach(({x,y,z,w,h,d,tint,ry},i)=>{
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=ry;dummy.updateMatrix();
      m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,new T.Color(tint));
    });
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();
  },[rows]);
  return <instancedMesh ref={ref} args={[null,null,rows.length]}>
    {shape==="leaves"?<planeGeometry/>:<boxGeometry/>}
    {map?<meshLambertMaterial side={T.DoubleSide} map={map} alphaTest={.42}/>:shape==="bulb"?<meshBasicMaterial/>:shape==="shade"?<meshBasicMaterial transparent opacity={.32} depthWrite={false}/>:<meshLambertMaterial/>}
  </instancedMesh>;
}

function Square(){
  return <group>
    <mesh position={[0,.05,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[13,64]}/><meshStandardMaterial color="#debda7"/></mesh>
    {[10,12.5].map(r=><mesh key={r} position={[0,.06,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[r-.24,r,64]}/><meshBasicMaterial color="#f6d596"/></mesh>)}
  </group>;
}

function Sign({at,caption,armenian}){
  const p=sample(at,10.15);
  const map=useMemo(()=>{
    const c=document.createElement("canvas");c.width=1024;c.height=320;
    const g=c.getContext("2d");
    g.fillStyle="#16416a";g.fillRect(0,0,1024,320);
    g.strokeStyle="#fcf5e1";g.lineWidth=9;g.strokeRect(12,12,1000,296);
    g.fillStyle="#fff9e5";g.textAlign="center";
    g.font="bold 73px Sylfaen, Arial";g.fillText(armenian,555,133,814);
    g.font="bold 62px Arial";g.fillText(caption,555,238,814);
    g.font="bold 138px Arial";g.fillText("↑",93,201);
    const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
  },[caption,armenian]);
  React.useEffect(()=>()=>map.dispose(),[map]);
  return <group position={[p.x,0,p.z]} rotation={[0,-p.yaw,0]}>
    <mesh position={[0,2,0]}><cylinderGeometry args={[.065,.085,4,8]}/><meshLambertMaterial color="#666474"/></mesh>
    <mesh position={[0,4.37,0]}><planeGeometry args={[5.1,1.6]}/><meshBasicMaterial map={map}/></mesh>
  </group>;
}

function LampGlow({rows}){
  const group=useRef();
  const positions=useMemo(()=>new T.BufferAttribute(new Float32Array(72),3).setUsage(T.DynamicDrawUsage),[]);
  const tex=useMemo(()=>{
    const c=document.createElement("canvas");c.width=c.height=96;
    const ctx=c.getContext("2d"),g=ctx.createRadialGradient(48,48,0,48,48,47);
    g.addColorStop(0,"#fff7d6");g.addColorStop(.14,"#ffd99099");g.addColorStop(.42,"#ffb65840");g.addColorStop(1,"#ff9d4000");
    ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
  },[]);
  React.useEffect(()=>()=>tex.dispose(),[tex]);
  useFrame(({camera})=>{
    let i=0;
    for(const {x,y,z} of rows){
      if(Math.hypot(x-camera.position.x,z-camera.position.z)>178)continue;
      positions.setXYZ(i++,x,y-.1,z);
      if(i===24)break;
    }
    positions.needsUpdate=true;
    group.current.geometry.setDrawRange(0,i);
  });
  return <points ref={group} frustumCulled={false}>
    <bufferGeometry><primitive attach="attributes-position" object={positions}/></bufferGeometry>
    <pointsMaterial map={tex} size={5.2} transparent opacity={.72} blending={T.AdditiveBlending} depthWrite={false}/>
  </points>;
}

function Plaza(){
  const stone=useMemo(()=>{
    const surface=document.createElement("canvas");surface.width=surface.height=512;
    const g=surface.getContext("2d");
    g.fillStyle="#594942";g.fillRect(0,0,512,512);
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){
      g.fillStyle=["#aa9285","#bea591","#ccab94","#bd9a87"][(i*19+j*37+i*j)%4];
      if((i+j)%8===0||Math.abs(i-j)%8===0)g.fillStyle="#7c5e58";
      g.fillRect(i*32,j*32,31.6,31.6);
    }
    const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(242,242);map.anisotropy=4;
    return map;
  },[]);
  React.useEffect(()=>()=>stone.dispose(),[stone]);
  return <mesh position={[0,-.028,0]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[2600,2600]}/><meshLambertMaterial map={stone}/>
  </mesh>;
}

const spaces=[...parked,...streetParking];
function Parking(){
  const group=useRef();
  const [nearby,setNearby]=React.useState(new Set());
  useFrame(({camera})=>{
    let next;
    group.current.children.forEach((space,i)=>{
      const distance=space.position.distanceToSquared(camera.position);
      space.visible=distance<135*135;
      const loaded=nearby.has(i);
      const radius=loaded?185:155;
      if(loaded===(distance<radius*radius))return;
      next??=new Set(nearby);
      if(loaded)next.delete(i);else next.add(i);
    });
    if(next)setNearby(next);
  });
  return <group ref={group}>
    {spaces.map(({x,z,yaw,model},i)=><group key={i} position={[x,.02,z]} rotation={[0,yaw,0]}>
      {nearby.has(i)&&<Car model={model}/>}
    </group>)}
  </group>;
}

export function City({phase,c,still,quality}){
  const {sections,props}=useMemo(city,[]);
  const sky=useRef(),hemi=useRef(),sun=useRef(),square=useRef();
  const origin=useRef();
  React.useLayoutEffect(()=>{sun.current.target=origin.current},[]);
  const uniforms=useMemo(()=>({day:{value:0},gold:{value:0}}),[]);
  const materials=useMemo(()=>{
    const build=map=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
    const wall=build(texture());
    wall.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      outgoingLight+=vec3(1.,.56,.19)*smoothstep(.62,.91,diffuseColor.g)*smoothstep(.76,.95,diffuseColor.r)*.78;
      #include <opaque_fragment>`)};
    return {wall};
  },[props]);
  React.useEffect(()=>()=>{for(const m of Object.values(materials)){m.map?.dispose();m.dispose()}},[materials]);
  const dayHaze=useMemo(()=>[new T.Color("#282f53"),new T.Color("#d6dce4"),new T.Color("#edaa8e")],[]);
  useFrame(({camera,scene})=>{
    const f=phase.current,day=clamp(f,0,1),gold=1-Math.abs(f);
    sky.current.material.uniforms.day.value=day;
    sky.current.material.uniforms.gold.value=gold;
    sky.current.position.copy(camera.position);
    scene.fog.color.copy(dayHaze[0]).lerp(dayHaze[1],day).lerp(dayHaze[2],gold);
    hemi.current.intensity=1.64+day*.51+gold*.49;
    hemi.current.color.set("#cbd7ff").lerp(dayHaze[1],day).lerp(dayHaze[2],gold*.28);
    sun.current.color.set("#ffcc9c").lerp(dayHaze[1],day).lerp(dayHaze[2],gold);
    sun.current.intensity=1.12+day*1.29+gold*1.38;
    const x=Math.floor(c.x/8)*8,z=Math.floor(c.z/8)*8;
    origin.current.position.set(x,0,z);
    sun.current.position.set(x+66,43+day*48-gold*17,z-94);
    square.current.visible=Math.hypot(c.x,c.z)<425;
  });
  return <>
    <fog attach="fog" args={["#df987d",80,372]}/>
    <mesh ref={sky} renderOrder={-10}>
      <sphereGeometry args={[465,48,32]}/>
      <shaderMaterial side={T.BackSide} depthWrite={false} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}/>
    </mesh>
    <hemisphereLight ref={hemi} args={["#f0edff","#9d98c4",1.6]}/>
    <directionalLight ref={sun} color="#ffdeb3" castShadow={quality===3}
      shadow-mapSize={[1024,1024]} shadow-normalBias={.085} shadow-bias={-.00035}
      shadow-camera-left={-68} shadow-camera-right={68} shadow-camera-top={68}
      shadow-camera-bottom={-68} shadow-camera-near={1} shadow-camera-far={285}/>
    <object3D ref={origin}/>
    <Nork phase={phase} still={still}/>
    <Plaza/>
    {sections.map(({g,kind},i)=><mesh key={i} geometry={g} material={materials[kind]}/>)}
    {Object.entries(props).map(([shape,rows])=>rows.length?<Instances key={shape} rows={rows} shape={shape}/>:null)}
    <Parking/>
    <Center still={still} phase={phase} quality={quality} bulbs={props.bulb} bake={winterLights}/>
    <LampGlow rows={props.bulb}/>
    <NewYear phase={phase} still={still}/>
    <Sign at={destination-155} caption="Площадь Республики" armenian="Հանրապետության հր."/>
    <group ref={square}><Square/></group>
  </>;
}
