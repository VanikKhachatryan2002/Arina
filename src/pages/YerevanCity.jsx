import React,{useMemo,useRef} from "react";
import * as T from "three";
import {useFrame} from "@react-three/fiber";
import {roads,sample,nearest,destination,length,clamp} from "./yerevan-road.mjs";
import {NewYear} from "./YerevanHoliday.jsx";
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
  float peak=max(.215-.33*abs(az-.62),.146-.43*abs(az-.29));
  float range=max(peak,.052+.021*sin(az*6.)+.012*cos(az*19.))+cloud;
  vec3 rock=mix(vec3(.068,.07,.15),vec3(.42,.45,.62),day)+gold*vec3(.18,.1,.13);
  float snow=smoothstep(.155,.192,p.y+cloud+.014*sin(az*59.));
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

function texture(kind){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
  const c=canvas.getContext("2d");
  let seed=17;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  c.fillStyle=kind==="road"?"#45424a":"#d9ac97";c.fillRect(0,0,512,512);
  if(kind!=="road"){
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
    const d=(rand()-.5)*(kind==="road"?32:19);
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
  const joints=new Map();
  const main=roads.filter(s=>s.main);
  function join(a,b){
    const scale=1/Math.max(1,1+a.dx*b.dx+a.dz*b.dz);
    return [-(a.dz+b.dz)*scale,(a.dx+b.dx)*scale];
  }
  main.forEach((s,i)=>joints.set(s,[join(main[i-1]||s,s),join(s,main[i+1]||s)]));
  function band(s,l,r,h,tint,kind="flat",start=-.06,end=s.len+.06){
    function point(f,side){
      const m=joints.get(s);
      const fraction=clamp(f/s.len,0,1);
      const offset=k=>m[0][k]*(1-fraction)+m[1][k]*fraction;
      return [s.x+s.dx*f+(m?offset(0):-s.dz)*side,h,s.z+s.dz*f+(m?offset(1):s.dx)*side];
    }
    quad(kind,point(start,l),point(start,r),point(end,r),point(end,l),tint,(r-l)/7,(end-start)/7);
  }
  const props={pole:[],bulb:[],leaves:[],roof:[],shade:[],stripe:[]};
  function prop(key,x,y,z,w,h,d,tint,ry=0){
    props[key].push({x,y,z,w,h,d,tint,ry});
  }
  for(const s of roads){
    const w=s.width;
    band(s,-w-2.75,w+2.75,.002,"#ced7e8");
    band(s,-w,w,s.main ? .013:.009,"white","road",s.main?0:-.91,s.len+(s.main?0:.91));
    if(s.main){
      for(const side of [-1,1]){
        band(s,side*w-.13,side*w+.13,.02,"#e1cfb5");
        band(s,side*.1-.045,side*.1+.045,.02,"#efc679");
      }
      for(let i=8-s.at%8;i<s.len;i+=8){
        for(const side of [-1,1])band(s,side*w*.5-.065,side*w*.5+.065,.021,"#fff5dd","flat",i,i+3.7);
      }
    }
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
    if(p.some(([x,z])=>nearest(x,z,true).dist<8))continue;
    block(p,clamp(levels||Math.floor(3+rand()*5),2,11));
  }
  for(let d=0;d<destination;d+=12){
    const {s}=nearest(sample(d).x,sample(d).z,true);
    for(const side of [-1,1]){
      const {x,z,yaw}=sample(d,(s.width+1.45)*side);
      if(nearest(x,z).dist<s.width+.35)continue;
      if(side>0&&[43,destination-185].some(at=>d>at-25&&d<at+5))continue;
      if(d%36===0){
        prop("pole",x,3.4,z,.14,6.8,.14,"#34333e");
        prop("roof",x-Math.cos(yaw)*side,6.75,z-Math.sin(yaw)*side,2.27,.11,.13,"#434252",-yaw);
        prop("bulb",x-Math.cos(yaw)*side*2,6.62,z-Math.sin(yaw)*side*2,.75,.19,.45,"#fff2c9",-yaw);
      }else{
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

function Building({tower}){
  const block=(x,y,z,w,h,d,color)=><mesh position={[x,y,z]}><boxGeometry args={[w,h,d]}/><meshLambertMaterial color={color}/></mesh>;
  const stone=tower?"#ca8266":"#f4ce9d";
  return <group>
    {block(0,9,0,65,18,14,stone)}
    {block(0,18,0,67,1,15,"#f3c39c")}
    {block(0,1,0,67,2,16,"#8a5547")}
    {Array.from({length:9},(_,i)=><group key={i} position={[(i-4)*7,0,7.14]}>
      {block(0,5.9,0,5.18,8,.23,"#593c3d")}
      <mesh position={[0,9.85,.18]}><circleGeometry args={[2.59,20,0,Math.PI]}/><meshBasicMaterial color="#573b41"/></mesh>
      <mesh position={[0,9.86,.38]}><torusGeometry args={[2.85,.29,8,18,Math.PI]}/><meshLambertMaterial color="#ffe2b7"/></mesh>
      {[-1,1].map(s=><group key={s}>
        {block(s*2.84,5.8,.38,.56,8.1,.7,"#f4c797")}
        <mesh position={[s*1.12,5,.21]}><planeGeometry args={[1.69,5.8]}/><meshBasicMaterial color="#f7b65f"/></mesh>
      </group>)}
      {block(0,15.3,.23,3.27,2.7,.5,"#755450")}
    </group>)}
    {tower&&<group position={[22,0,1]}>
      {block(0,15,0,13,30,14,"#ca8165")}
      {block(0,15,7.15,13.7,.76,.7,"#efd1a4")}
      {block(0,18,7.15,13.7,.38,.7,"#efd1a4")}
      {[-4.8,-2.4,0,2.4,4.8].map(k=><group key={k}>
        {block(k,9.5,7.24,1.3,7,.32,"#874a38")}
        {block(k,9.5,7.42,.94,6.6,.12,"#ffda97")}
        {block(k,16.5,7.18,1.24,1.48,.3,"#7b4234")}
      </group>)}
      {block(0,30,0,15,1.3,15,"#f7d7ae")}
      <mesh position={[0,34,0]}><coneGeometry args={[10,8,4]}/><meshLambertMaterial color="#684740"/></mesh>
      <mesh position={[0,24,7.1]}><circleGeometry args={[4.2,48]}/><meshBasicMaterial color="#3f272d"/></mesh>
      <mesh position={[0,24,7.2]}><torusGeometry args={[4,.18,8,48]}/><meshBasicMaterial color="#ffdc94"/></mesh>
      {Array.from({length:12},(_,i)=><group key={i} position={[0,24,7.22]} rotation={[0,0,i*Math.PI/6]}>{block(0,3.38,0,.17,.66,.1,"#ffeba4")}</group>)}
      {[1,-.86].map((a,i)=><group key={i} position={[0,24,7.3]} rotation={[0,0,a]}>{block(0,1.35-i*.36,0,.23,2.84-i*.7,.12,"#ffedc3")}</group>)}
    </group>}
  </group>;
}
function Square(){
  const jets=useRef();
  useFrame(({clock})=>jets.current.children.forEach((j,i)=>{j.scale.y=3+2*Math.sin(clock.elapsedTime*1.75+i*.55)+i%3}));
  return <group>
    <group position={[-76,0,-58]} rotation={[0,.78,0]}><Building tower/></group>
    <group position={[-70,0,72]} rotation={[0,2.35,0]}><Building/></group>
    <group position={[-42,0,43]} rotation={[0,-.81,0]}>
      <mesh position={[0,.29,0]} scale={[1,1,.42]}><cylinderGeometry args={[28,28,.58,64]}/><meshLambertMaterial color="#edd0af"/></mesh>
      <mesh position={[0,.59,0]} rotation={[-Math.PI/2,0,0]} scale={[1,.42,1]}><circleGeometry args={[27,64]}/><meshStandardMaterial color="#2586aa" roughness={.19}/></mesh>
      <group ref={jets}>{Array.from({length:21},(_,i)=><group key={i} position={[(i-10)*2.35,.6,0]}>
        <mesh position={[0,.5,0]}><cylinderGeometry args={[.064,.24,1,7]}/><meshBasicMaterial transparent opacity={.84} color={["#84e6ff","#ffe7be","#ffa0c4"][i%3]}/></mesh>
      </group>)}</group>
    </group>
    <mesh position={[0,.05,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[13,64]}/><meshStandardMaterial color="#debda7"/></mesh>
    {[10,12.5].map(r=><mesh key={r} position={[0,.06,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[r-.24,r,64]}/><meshBasicMaterial color="#f6d596"/></mesh>)}
  </group>;
}

function Sign({at,caption,armenian}){
  const p=sample(at,8.96);
  const map=useMemo(()=>{
    const c=document.createElement("canvas");c.width=1024;c.height=320;
    const g=c.getContext("2d");
    g.fillStyle="#16416a";g.fillRect(0,0,1024,320);
    g.strokeStyle="#fcf5e1";g.lineWidth=9;g.strokeRect(12,12,1000,296);
    g.fillStyle="#fff9e5";g.textAlign="center";
    g.font="bold 73px Arial";g.fillText(armenian,555,133,814);
    g.font="bold 68px Arial";g.fillText(caption,555,238,814);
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
      const g=group.current.children[i++];
      if(!g)break;
      g.visible=true;g.position.set(x,y-.1,z);g.material.opacity=.72;
    }
    for(;i<group.current.children.length;i++)group.current.children[i].visible=false;
  });
  return <group ref={group}>{Array.from({length:24},(_,i)=><sprite key={i} scale={[5,5,1]}>
    <spriteMaterial map={tex} blending={T.AdditiveBlending} transparent depthWrite={false}/>
  </sprite>)}</group>;
}

export function City({phase,c,still}){
  const {sections,props}=useMemo(city,[]);
  const sky=useRef(),hemi=useRef(),sun=useRef(),square=useRef();
  const uniforms=useMemo(()=>({day:{value:0},gold:{value:0}}),[]);
  const materials=useMemo(()=>{
    const build=map=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
    const wall=build(texture("wall")),road=build(texture("road")),flat=build(null);
    wall.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
      outgoingLight+=vec3(1.,.56,.19)*smoothstep(.62,.91,diffuseColor.g)*smoothstep(.76,.95,diffuseColor.r)*.78;
      #include <opaque_fragment>`)};
    const pools=winterLights(props.bulb);
    for(const m of [flat,road]){
      m.onBeforeCompile=shader=>{
        shader.uniforms.pools={value:pools};
        shader.vertexShader="varying vec2 ground;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
          #include <begin_vertex>
          ground=position.xz/1024.+.5;`);
        shader.fragmentShader="varying vec2 ground;uniform sampler2D pools;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
          float light=texture2D(pools,ground).a;
          outgoingLight+=light*vec3(.19,.085,.027)*(.36+diffuseColor.r);
          #include <opaque_fragment>`);
      };
    }
    return {wall,road,flat,pools};
  },[props]);
  React.useEffect(()=>()=>{for(const m of Object.values(materials)){m.map?.dispose();m.dispose()}},[materials]);
  const dayHaze=useMemo(()=>[new T.Color("#282f53"),new T.Color("#d6dce4"),new T.Color("#edaa8e")],[]);
  useFrame(({camera,scene})=>{
    const f=phase.current,day=clamp(f,0,1),gold=1-Math.abs(f);
    sky.current.material.uniforms.day.value=day;
    sky.current.material.uniforms.gold.value=gold;
    sky.current.position.copy(camera.position);
    scene.fog.color.copy(dayHaze[0]).lerp(dayHaze[1],day).lerp(dayHaze[2],gold);
    hemi.current.intensity=1.42+day*.73+gold*.58;
    sun.current.intensity=.54+day*1.69+gold*1.43;
    square.current.visible=Math.hypot(c.x,c.z)<510;
  });
  return <>
    <fog attach="fog" args={["#df987d",80,372]}/>
    <mesh ref={sky} renderOrder={-10}>
      <sphereGeometry args={[465,48,32]}/>
      <shaderMaterial side={T.BackSide} depthWrite={false} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment}/>
    </mesh>
    <hemisphereLight ref={hemi} args={["#f0edff","#9d98c4",1.6]}/>
    <directionalLight ref={sun} position={[40,38,-65]} color="#ffdeb3"/>
    <mesh position={[0,-.028,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[2600,2600]}/><meshLambertMaterial color="#9ca5bd"/></mesh>
    {sections.map(({g,kind},i)=><mesh key={i} geometry={g} material={materials[kind]}/>)}
    {Object.entries(props).map(([shape,rows])=>rows.length?<Instances key={shape} rows={rows} shape={shape}/>:null)}
    <LampGlow rows={props.bulb}/>
    <NewYear phase={phase} still={still}/>
    <Sign at={43} caption="Ул. Абовяна" armenian="Աբովյան փող."/>
    <Sign at={destination-185} caption="Площадь Республики" armenian="Հանրապետության հր."/>
    <group ref={square}><Square/></group>
  </>;
}
