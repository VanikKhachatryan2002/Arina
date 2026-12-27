import React,{useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";

// West is +X. Compress the distant skyline inside the game's 520 m far plane.
// Approximate artistic ridge and enlarged truss widths for phone readability.
const site=new T.Vector3(-1950,198,-670);
const skylineScale=1.23;
const displayHeight=173;

// Aim the square's telephoto view at the front face of the physical panel.
export function focusDisplay(camera){
  const {x,y,z}=camera.position;
  const range=Math.hypot(site.x-x,site.z-z);
  const front=range-8.5*skylineScale;
  camera.lookAt(site.x, y+(site.y-y+displayHeight*skylineScale)*range/front,site.z);
  const span=Math.max(camera.aspect>1.8?63:55,23/camera.aspect);
  return T.MathUtils.radToDeg(2*Math.atan(span*skylineScale/(2*front)));
}

function dedication(){
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=1024;
  const g=canvas.getContext("2d");
  const bg=g.createLinearGradient(0,0,0,1024);
  bg.addColorStop(0,"#471333");bg.addColorStop(.48,"#170b23");bg.addColorStop(1,"#60112f");
  g.fillStyle=bg;g.fillRect(0,0,512,1024);
  g.textAlign="center";g.textBaseline="middle";
  g.shadowBlur=22;g.shadowColor="#ff668c";
  for(const [text,y] of [["Vanik",145],["+",282],["Arina",416],["=",549],["Love",678]]){
    g.font=text.length>1?"bold italic 144px Georgia, serif":"bold 100px Georgia, serif";
    g.fillStyle=text.length>1?"#fff5da":"#ffbcc2";
    g.fillText(text,256,y,446);
  }
  g.shadowColor="#ff0028";g.shadowBlur=38;
  g.fillStyle="#ff092b";
  g.beginPath();g.moveTo(256,953);
  g.bezierCurveTo(45,816,211,730,256,822);
  g.bezierCurveTo(301,730,467,816,256,953);
  g.fill();
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

function TowerDisplay({still}){
  const map=useMemo(dedication,[]);
  const material=useRef();
  React.useEffect(()=>()=>map.dispose(),[map]);
  const uniforms=useMemo(()=>({art:{value:map},pulse:{value:1}}),[map]);
  useFrame(({clock})=>{
    material.current.uniforms.pulse.value=still?1:1+.18*Math.sin(clock.elapsedTime*3);
  });
  return <group position={[0,displayHeight,0]}>
    <mesh rotation={[0,.12,0]}>
      <boxGeometry args={[17,33.4,17]}/>
      <shaderMaterial ref={material} uniforms={uniforms}
        vertexShader={`
          varying vec2 v;
          varying float shade;
          void main(){
            v=uv;shade=normal.z>.5?1.:.56;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`}
        fragmentShader={`
          uniform sampler2D art;
          uniform float pulse;
          varying vec2 v;
          varying float shade;
          void main(){
            vec2 grid=v*vec2(80.,160.);
            float dots=1.-smoothstep(.32,.51,length(fract(grid)-.5));
            float detail=1.-smoothstep(.42,1.1,fwidth(grid.y));
            vec3 light=texture2D(art,v).rgb;
            light*=mix(1.,pulse,1.-smoothstep(.21,.26,v.y));
            light+=vec3(.12,.022,.018)*smoothstep(.452,.5,abs(v.x-.5));
            gl_FragColor=vec4(light*shade*mix(1.,.36+.96*dots,detail),1.);
            #include <colorspace_fragment>
          }`}/>
    </mesh>
    {[-1,1].map(s=><mesh key={s} position={[0,s*16.96,0]} rotation={[0,.12,0]}>
      <boxGeometry args={[19,.53,19]}/>
      <meshBasicMaterial fog={false} color="#452939"/>
    </mesh>)}
  </group>;
}

const tiers=[[0,32],[34,22],[70,16],[105,12],[137,9],[155,7],[190,6]];
function lattice(){
  const bars=[],up=new T.Vector3(0,1,0);
  function beam(a,b,r,white=false){
    const d=b.clone().sub(a);
    const m=new T.Object3D();
    m.position.lerpVectors(a,b,.5);
    m.scale.set(r,d.length(),r);
    m.quaternion.setFromUnitVectors(up,d.normalize());
    m.updateMatrix();
    bars.push({matrix:m.matrix,white});
  }
  function corner([y,r],i){
    const a=i*2*Math.PI/3+.45;
    return new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
  }
  tiers.slice(1).forEach((end,j)=>{
    for(let i=0;i<3;i++){
      const a=corner(tiers[j],i),b=corner(end,i);
      const c=corner(tiers[j],i+1),d=corner(end,i+1);
      beam(a,b,1.72,j%2===1);
      beam(a,d,.86,j%2===0);beam(c,b,.86,j%2===0);
      beam(b,d,1.3,true);
      beam(a.clone().lerp(b,.5),c.clone().lerp(d,.5),.74);
    }
  });
  const shaft=(y,h,r,white)=>beam(new T.Vector3(0,y,0),new T.Vector3(0,h,0),r,white);
  shaft(0,190,2.25,true);
  shaft(137,153,10,false);shaft(153,155.7,9.4,true);
  shaft(156,190,5,false);
  for(let i=0;i<6;i++){
    const y=190+i*20;
    shaft(y,i===5?311.7:y+20,3.8-.49*i,i%2===0);
    shaft(y,y+1.8,6-.68*i,true);
  }
  return bars;
}

const fragment=`
varying vec2 v;
uniform float night,gold,clock;
float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.1)))*43758.545);}
void main(){
  vec2 p=(v-.5)*vec2(2400.,1060.)+vec2(0.,200.);
  float x=abs(p.x);
  float ridge=7.-x*.13+9.*sin(.023*p.x)+4.*cos(.053*p.x)+hash(floor(p*vec2(.6,0.)))*4.;
  vec3 tint=mix(vec3(.23,.34,.26),vec3(.069,.093,.17),night)+gold*vec3(.15,.045,.012);
  float fade=1.-smoothstep(650.,1180.,x);
  if(p.y<ridge){
    float noise=hash(floor(p*.46));
    tint*=.79+.27*noise+.08*cos(p.y*.21+p.x*.04);
    vec2 block=floor(p/vec2(29.,18.));
    if(hash(block)>.61&&p.y<ridge-6.){
      tint+=vec3(.08,.069,.067);
      if(hash(floor(p/4.))>.63&&fract(p.x/4.)<.55&&fract(p.y/4.)<.44)
        tint+=night*vec3(.97,.66,.32);
    }
    gl_FragColor=vec4(tint,fade);
  }else{
    vec2 q=p-vec2(0.,190.);
    float r=length(q),angle=atan(q.y,max(.1,x));
    float fan=smoothstep(-.045,.12,angle)*(1.-smoothstep(1.08,1.39,angle));
    float ray=pow(max(0.,cos(angle*120.+sin(clock*.38)*2.)),8.)*smoothstep(50.,165.,r);
    float glow=fan*(.31+.52*ray)*exp(-r*.0038)+.74*exp(-r*.042);
    glow+=.32*exp(-x*.06)*smoothstep(-196.,-100.,q.y)*(1.-smoothstep(60.,140.,q.y));
    vec3 light=mix(vec3(1.,.21,.66),vec3(.61,.42,1.),smoothstep(.03,.75,angle));
    gl_FragColor=vec4(mix(light,vec3(1.),.72*exp(-r*.02)),night*glow*fade*(1.-smoothstep(420.,719.,p.y)));
  }
}`;

export default function Nork({phase,still}){
  const backdrop=useRef(),root=useRef(),steel=useRef(),beacon=useRef();
  const bars=useMemo(lattice,[]);
  const uniforms=useMemo(()=>({night:{value:1},gold:{value:0},clock:{value:0}}),[]);
  const direction=useMemo(()=>new T.Vector3(),[]);
  const colors=useMemo(()=>["#c23d2e","#fff8e7","#ff57b6","#faf3ff"].map(c=>new T.Color(c)),[]);
  React.useLayoutEffect(()=>{
    bars.forEach((bar,i)=>steel.current.setMatrixAt(i,bar.matrix));
    steel.current.instanceMatrix.needsUpdate=true;
    steel.current.computeBoundingSphere();
  },[bars]);
  useFrame(({camera,clock})=>{
    direction.subVectors(site,camera.position);
    // Preserve parallax while travelling, keeping the tower behind the city.
    const scale=360/direction.length();
    root.current.position.copy(camera.position).addScaledVector(direction,scale);
    root.current.rotation.y=Math.atan2(-direction.x,-direction.z);
    root.current.scale.setScalar(scale*skylineScale);
    const night=T.MathUtils.smoothstep(-phase.current,.18,.9);
    const u=backdrop.current.uniforms;
    u.night.value=night;u.gold.value=1-Math.abs(phase.current);
    u.clock.value=still?0:clock.elapsedTime;
    beacon.current.material.opacity=still?1:.72+.28*Math.sin(clock.elapsedTime*3);
    if(steel.current.userData.phase!==Math.round(night*100)){
      const paint=new T.Color();
      bars.forEach(({white},i)=>steel.current.setColorAt(i,paint.copy(colors[+white]).lerp(colors[2+Number(white)],night)));
      steel.current.instanceColor.needsUpdate=true;
      steel.current.userData.phase=Math.round(night*100);
    }
  });
  return <group ref={root}>
    <mesh position={[0,200,-3]} renderOrder={-2}>
      <planeGeometry args={[2400,1060]}/>
      <shaderMaterial ref={backdrop} transparent depthWrite={false} uniforms={uniforms} fragmentShader={fragment}
        vertexShader="varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"/>
    </mesh>
    <instancedMesh ref={steel} args={[null,null,bars.length]}>
      <cylinderGeometry args={[1,1,1,6]}/>
      <meshBasicMaterial fog={false}/>
    </instancedMesh>
    <TowerDisplay still={still}/>
    <mesh ref={beacon} position={[0,312,0]}>
      <sphereGeometry args={[2.8,8,6]}/>
      <meshBasicMaterial color="#ff3743" fog={false} transparent/>
    </mesh>
  </group>;
}
