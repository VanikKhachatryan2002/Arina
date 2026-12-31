import React,{useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import * as T from "three";

export const showSeconds=18;
const gold="#ffbf61",rose="#ff558b",ice="#94caff",pearl="#fff0ba";
function seeded(){
  let n=2027;
  return ()=> (n=n*16807%2147483647)/2147483647;
}

// A static distant shore. All shells and their reflections run in a single GPU batch.
function lakeside(){
  const canvas=document.createElement("canvas");
  const w=canvas.width=3072,h=canvas.height=1024,g=canvas.getContext("2d"),rand=seeded();
  const sky=g.createLinearGradient(0,0,0,h);
  ["#020619","#0b193c","#343564","#ad6380","#151638","#020819"].forEach((c,i)=>sky.addColorStop([0,.33,.53,.68,.7,1][i],c));
  g.fillStyle=sky;g.fillRect(0,0,w,h);
  for(let i=0;i<4200;i++){
    g.fillStyle="rgba(230,239,255,"+rand()*.8+")";
    g.fillRect(rand()*w,rand()*660,rand()*2,1.4);
  }
  const glow=(x,y,r,c)=>{
    const light=g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,c);light.addColorStop(1,"transparent");
    g.fillStyle=light;g.fillRect(x-r,y-r,r*2,r*2);
  };
  glow(1410,185,72,"#fff6cf66");
  g.fillStyle="#fff4ca";g.beginPath();g.arc(1410,185,15,0,Math.PI*2);g.fill();
  for(let layer=0;layer<4;layer++){
    g.fillStyle=["#42456c","#292d53","#181d40","#0a1030"][layer];
    g.beginPath();g.moveTo(0,716);
    for(let x=0;x<=w;x+=2){
      const ridge=32*Math.sin(.014*x+layer)+19*Math.cos(.046*x)+8*Math.sin(.119*x);
      g.lineTo(x,581+layer*36+ridge*(1-layer*.21)+rand()*(layer===3?14:5));
    }
    g.lineTo(w,716);g.fill();
  }
  for(let i=0;i<340;i++){
    const x=rand()*w,y=712-rand()*28,s=5+rand()*12;
    g.fillStyle="#10102a";g.fillRect(x-s,y-s,s*2,s);
    g.beginPath();g.moveTo(x-s-3,y-s);g.lineTo(x,y-s*1.73);g.lineTo(x+s+3,y-s);g.fill();
    g.strokeStyle="#77799c";g.stroke();
    for(let j=-1;j<=1;j++){
      if(rand()<.3)continue;
      glow(x+j*s*.57,y-s*.6,s*.75,"#ff973888");
      g.fillStyle=rand()>.4?"#ffe89f":"#ff9f52";g.fillRect(x+j*s*.57,y-s*.6,2,3);
    }
  }
  for(let y=716;y<h;y++){
    const d=y-716;
    g.globalAlpha=.64*rand()*(1-d/350);
    g.drawImage(canvas,0,715-d, w,1,(rand()-.5)*(6+d*.14),y,w,1);
  }
  g.globalAlpha=1;
  for(let i=0;i<6000;i++){
    g.fillStyle=rand()<.6?"#04061d50":"#788ed41c";
    g.fillRect(rand()*w,716+rand()*310,rand()*31,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function shells(aspect){
  const rand=seeded(),positions=[],params=[],colors=[],offsets=[];
  const spread=Math.min(aspect,1.55),scale=Math.min(1,aspect*1.47);
  function burst(time,x,y,size,tint,heart=false){
    const count=heart?290:124;
    for(let i=0;i<count;i++){
      const a=i/count*Math.PI*2;
      const r=size*scale*(heart?.98+rand()*.045:Math.sqrt(1-rand()**2));
      const dx=r*(heart?Math.sin(a)**3:Math.cos(a));
      const dy=r*(heart?(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16:Math.sin(a));
      const color=new T.Color(tint).lerp(new T.Color(pearl),rand()*.31);
      const delay=time+rand()*.055,life=heart?3.65:1.7+rand()*.85;
      for(let j=0;j<8;j++){
        positions.push(x*spread,y,rand()*.02);
        params.push(delay,life,j,heart?1:0);
        offsets.push(dx,dy);
        colors.push(color.r,color.g,color.b);
      }
    }
  }
  burst(2.35,-.21,.11,.16,gold);
  burst(3.1,.22,.19,.17,rose);
  burst(4.3,.04,.25,.19,pearl);
  burst(5.6,.31,.04,.14,ice);
  burst(6,-.32,.16,.14,rose);
  burst(7.35,0,.115,.22,rose,true);
  burst(8.5,-.34,.18,.1,pearl);
  burst(8.75,.34,.18,.1,pearl);
  for(const side of [-1,1]){
    burst(10.6,side*.23,.09,.16,gold);
    burst(11.55,side*.32,.24,.13,ice);
    burst(13.45,side*.35,.09,.114,gold);
    burst(14.4,side*.26,.27,.095,rose);
  }
  burst(12.73,0,.13,.242,rose,true);
  burst(13.12,0,.13,.202,pearl,true);
  return {position:[new Float32Array(positions),3],timing:[new Float32Array(params),4],
    tint:[new Float32Array(colors),3],velocity:[new Float32Array(offsets),2]};
}

const vertexShader=`
attribute vec4 timing;
attribute vec2 velocity;
attribute vec3 tint;
uniform float seconds, pixels, mirror, reduced;
varying vec4 glow;
void main(){
  float trail=timing.z;
  float age=seconds-timing.x-trail*.026;
  float p=age/timing.y;
  gl_Position=vec4(2.,2.,2.,1.);
  gl_PointSize=1.;
  glow=vec4(0.);
  if(age<-.82 || p>1.)return;
  vec3 v=position;
  float alpha=(1.-trail/8.)*(1.-smoothstep(.44,1.,p));
  if(reduced>.5){
    if(age<0. || trail>0.)return;
    v.xy+=velocity;
    alpha*=smoothstep(0.,.55,age);
  }else if(age<0.){
    if(abs(velocity.x)>.02 || velocity.y<0.)return;
    v.y=mix(-.195,v.y,1.-pow(-age/.82,1.55));
    v.x+=age*.045;
  }else{
    v.xy+=velocity*(1.-exp(-age*4.1));
    v.y-=mix(.139,.039,timing.w)*p*p;
    alpha*=.79+.21*sin(age*13.+velocity.x*250.);
  }
  if(v.y<-.2)return;
  if(mirror>.5){
    v.y=-.20-(v.y+.20)*.46;
    v.x+=.009*sin(540.*v.y+seconds*3.)+.004*sin(v.y*710.);
    alpha*=.32;
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
  gl_PointSize=clamp(pixels*(trail==0.? .013:.007),3.,22.)*(1.+mirror*.4);
  glow=vec4(tint,alpha);
}`;
const fragmentShader=`
varying vec4 glow;
uniform float mirror;
void main(){
  vec2 p=gl_PointCoord-.5;
  p.y*=1.+mirror*2.;
  float d=dot(p,p);
  float core=exp(-d*82.);
  gl_FragColor=vec4(glow.rgb+vec3(.56*core),glow.a*(core+.38*exp(-d*14.)));
  #include <colorspace_fragment>
}`;

function Sparks({data,start,still,mirror}){
  const uniforms=useMemo(()=>({seconds:{value:0},pixels:{value:1},mirror:{value:mirror},reduced:{value:Number(still)}}),[mirror,still]);
  const material=useRef();
  useFrame(({gl})=>{
    const current=material.current.uniforms;
    current.seconds.value=(performance.now()-start)/1000;
    current.pixels.value=gl.domElement.height;
  });
  return <points frustumCulled={false}>
    <bufferGeometry>{Object.entries(data).map(([key,args])=><bufferAttribute key={key} attach={"attributes-"+key} args={args}/>)}</bufferGeometry>
    <shaderMaterial ref={material} {...{uniforms,vertexShader,fragmentShader}} transparent depthWrite={false} blending={T.AdditiveBlending}/>
  </points>;
}

export function SquareFireworks({start,still}){
  const aspect=useThree(s=>s.size.width/s.size.height);
  const data=useMemo(()=>shells(aspect),[aspect]);
  const group=useRef();
  useFrame(({camera})=>{
    const sky=group.current;
    sky.position.copy(camera.position);
    sky.quaternion.copy(camera.quaternion);
    sky.translateZ(-235);
    sky.scale.setScalar(470*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
  });
  return <group ref={group}><Sparks {...{data,start,still}} mirror={0}/></group>;
}

export default function NewYearSky({start,still}){
  const aspect=useThree(s=>s.size.width/s.size.height);
  const map=useMemo(lakeside,[]);
  useEffect(()=>()=>map.dispose(),[map]);
  const data=useMemo(()=>shells(aspect),[aspect]);
  return <group position={[1.285,1.92,-5.04]}>
    <mesh position-z={-22}><planeGeometry args={[61.55,20.52]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh>
    <group position-z={-15} scale={14}>
      <Sparks {...{data,start,still}} mirror={0}/>
      <Sparks {...{data,start,still}} mirror={1}/>
    </group>
  </group>;
}
