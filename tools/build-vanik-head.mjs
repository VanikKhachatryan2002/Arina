// Offline mesh fitting. Input is local MediaPipe FaceLandmarker output for
// vanik-smile.webp, Vanik-.webp and Vanik-first-image.webp, in that order.
// No detection code or raw landmark files are shipped to the browser.
import {readFileSync,writeFileSync} from "node:fs";
import * as T from "three";
import {GLTFExporter} from "three/addons/exporters/GLTFExporter.js";

import {detect} from "./detect-vanik.mjs";

const {output,tris,oval}=process.argv[2]?JSON.parse(readFileSync(process.argv[2],"utf8")):await detect();
const {sin,cos,PI,abs,exp}=Math;
const {smoothstep:s}=T.MathUtils;
const v=(...args)=>new T.Vector3(...args);
const scene=new T.Scene();

// Work in millimetres, removing the phone roll and camera tilt before fusion.
const views=output.map(({mat,data})=>{
  const inv=new T.Matrix4().fromArray(mat).setPosition(0,0,0).invert();
  const p=data.map(([x,y,z])=>v(x,-y,-z).applyMatrix4(inv));
  const origin=p[468].clone().lerp(p[473],.5);
  const scale=64/p[468].distanceTo(p[473]);
  return p.map(a=>a.sub(origin).multiplyScalar(scale));
});
const positions=[],uv=[],weights=[],blink=[],faces=tris.map(t=>t.start);
function vertex(point,u=0,w=0,delta=v()){
  positions.push(point);uv.push(u||[.5,.5]);weights.push(w||[0,1,0]);blink.push(delta);
  return positions.length-1;
}
for(let i=0;i<468;i++){
  const p=v();
  views.forEach((view,k)=>p.addScaledVector(view[i],[.53,.31,.16][k]));
  const outer=s(abs(p.x),39,70);
  const lower=1-s(p.y,-103,-60);
  // Match temple breadth, nose projection and chin recession to the profiles.
  const x=p.x*(1+.045*outer+.055*lower)+1.1*lower;
  const y=p.y*.947;
  // Keep the chin level with the lower lip and ease the phone's
  // perspective magnification around the tip of the nose.
  const chin=lower*(1-s(abs(x),16,55));
  const nose=(1-s(abs(x),6,22))*s(y,-54,-35)*(1-s(y,-25,6));
  const z=88+.84*p.z-10*outer+4*chin-5*nose+3*s(y,24,62);
  const [px,py]=output[0].data[i];
  const amount=(1-s(abs(x),40,66))*(1-s(y,31,57))*s(y,-113,-93);
  vertex(v(x,809+y,z),[px/output[0].size[0],py/output[0].size[1]],[amount,1,0]);
}
const left=[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7];
const right=[263,466,388,387,386,385,384,398,362,382,381,380,374,373,390,249];
for(const ring of [left,right]){
  for(let i=1;i<8;i++){
    const a=ring[i],b=ring[16-i];
    const seam=positions[a].clone().lerp(positions[b],.8);
    seam.z+=.45;
    for(const j of [a,b]){
      blink[j]=seam.clone().sub(positions[j]);
      weights[j][2]=1;
    }
  }
}

// Continue the measured face boundary into the temples, scalp and underside
// of the chin. The nape meets the body behind the collar.
const border=oval.map(e=>e.start);
// Reject background, photographed ears and the far edge of the jaw.
for(const j of border)weights[j][0]=0;
let previous=border;
for(let r=1;r<=18;r++){
  const ring=border.map((j,i)=>{
    const angle=i*2*PI/36;
    const side=sin(angle),up=cos(angle);
    const p=positions[j];
    const mid=v(79*side*(1-.17*Math.max(0,-up)),825+95*up,-24+7*up);
    const q=v();
    if(r<=7){
      const t=r/7;
      q.lerpVectors(p,mid,t);
      const round=Math.sin(PI*t);
      q.x+=side*round*(abs(side)>.84?3:7);
      q.y+=round*(up>0?18*up:-4*up*up);
      q.z+=round*up*up*(up>0?14:4);
    }else{
      const a=(r-7)*PI/22;
      q.set(mid.x*cos(a),833+(mid.y-833)*cos(a),-24+7*up*cos(a)-92*sin(a));
    }
    return vertex(q,uv[j]);
  });
  for(let i=0;i<36;i++){
    const n=(i+1)%36;
    faces.push(previous[i],previous[n],ring[n],previous[i],ring[n],ring[i]);
  }
  previous=ring;
}

// Flatten the submental plane, lift the occiput above the neck, and
// leave room for a straight transition into the trapezius.
for(const p of positions){
  const underside=1-s(p.y,715,762);
  p.y+=underside*(4+16*(1-s(p.z,-94,-45))+3*s(p.z,32,73));
}

// Subdivide the face and skull together. Keep the open mouth and lid rims.
function subdivide(){
  const old=positions.length,edges=new Map(),adj=Array.from({length:old},()=>new Set());
  const next=[];
  function split(a,b,c){
    const key=Math.min(a,b)*old+Math.max(a,b);
    adj[a].add(b);adj[b].add(a);
    let edge=edges.get(key);
    if(!edge){
      edge={a,b,id:vertex(v()),other:[]};edges.set(key,edge);
    }
    edge.other.push(c);
    return edge.id;
  }
  for(let i=0;i<faces.length;i+=3){
    const [a,b,c]=faces.slice(i,i+3);
    const x=split(a,b,c),y=split(b,c,a),z=split(c,a,b);
    next.push(a,x,z,b,y,x,c,z,y,x,y,z);
  }
  const boundary=new Set();
  for(const {a,b,id,other} of edges.values()){
    positions[id].lerpVectors(positions[a],positions[b],.5);
    if(other.length===2){
      positions[id].multiplyScalar(.75).addScaledVector(positions[other[0]],.125).addScaledVector(positions[other[1]],.125);
    }else {boundary.add(a);boundary.add(b)}
    uv[id]=uv[a].map((n,k)=>(n+uv[b][k])/2);
    weights[id]=weights[a].map((n,k)=>(n+weights[b][k])/2);
    blink[id].lerpVectors(blink[a],blink[b],.5);
  }
  const relaxed=adj.map((neighbors,i)=>{
    const p=positions[i];
    if(boundary.has(i)||!neighbors.size)return p;
    const avg=v();neighbors.forEach(j=>avg.add(positions[j]));
    return p.clone().lerp(avg.divideScalar(neighbors.size),.26);
  });
  relaxed.forEach((p,i)=>positions[i]=p);
  faces.length=0;faces.push(...next);
}
subdivide();subdivide();

// Sculpt both pinnae with a rolled helix, a recessed concha and a lobe.
for(const side of [-1,1]){
  let last;
  for(let k=0;k<=24;k++){
    const a=k*PI/24,rad=sin(a);
    const ring=Array.from({length:40},(_,j)=>{
      const t=j*PI/20,u=rad*cos(t),w=rad*sin(t);
      const outside=s(cos(a),0,.45);
      const rim=3.7*exp(-(((rad-.82)/.125)**2));
      const fold=exp(-(((rad-.58)/.12)**2))*(1-s(u,.05,.55));
      const bowl=exp(-(((u-.13)/.38)**2+((w+.1)/.43)**2));
      const tragus=exp(-(((u-.49)/.22)**2+((w+.17)/.24)**2));
      const ridge=exp(-(((u+.09+w*.57)/.16)**2+((w-.17)/.42)**2));
      const relief=outside*(rim-5*bowl+2*fold+3*ridge+4*tragus);
      const shade=.58+.098*rim+.32*fold+.38*ridge+.46*tragus-.46*bowl+.08*w;
      return vertex(v(side*(75+8*cos(a)+relief+2*w-4*u-2*w*w),796+30*w,
        -13+19*u*(1+.24*w)-6*w),null,[0,Math.min(1,shade),-1]);
    });
    if(last)for(let i=0;i<40;i++){
      const j=(i+1)%40;
      const group=[last[i],last[j],ring[j],last[i],ring[j],ring[i]];
      faces.push(...(side===1?group:group.reverse()));
    }
    last=ring;
  }
}

function add(name,points,tex,colors,index,deltas){
  const g=new T.BufferGeometry();
  const attr=(a,n)=>new T.Float32BufferAttribute(a,n);
  // Compact the sagittal profile around the ear. Translation only
  // applies to positions, never to blink displacement vectors.
  const convert=p=>[p.x*.001025,p.y*.001,p.z*.00092];
  const position=p=>[p.x*.001025,p.y*.001,p.z*.00092-.016];
  g.setAttribute("position",attr(points.flatMap(position),3));
  g.setAttribute("uv",attr(tex.flat(),2));
  g.setAttribute("color",attr(colors.flat(),3));
  g.setIndex(index);
  g.computeVertexNormals();
  const normals=g.getAttribute("normal");
  for(let i=0;i<normals.count;i++){
    // Collapsed triangles at eye corners and at the scalp pole.
    if(v().fromBufferAttribute(normals,i).lengthSq()<.5)normals.setXYZ(i,0,0,points[i].z<0?-1:1);
  }
  if(deltas){
    g.morphAttributes.position=[attr(deltas.flatMap(convert),3)];
    g.morphAttributes.position[0].name="Blink";
    g.morphTargetsRelative=true;
  }
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true}));
  mesh.name=name;
  scene.add(mesh);
}
add("Head",positions,uv,weights,faces,blink);

// Convex ocular surfaces follow the measured apertures exactly. Independent
// UV coordinates place each iris at its measured pupil centre.
for(const [side,ring] of [left,right].entries()){
  const verts=[],tex=[],color=[],index=[],deltas=[];
  const pupil=views[0][side?473:468];
  for(let i=0;i<=8;i++){
    const a=ring[i],b=ring[(16-i)%16];
    for(let j=0;j<=6;j++){
      const f=j/6;
      const p=v().lerpVectors(positions[a],positions[b],f);
      p.z+=1.3*sin(f*PI)*sin(i*PI/8);
      verts.push(p);tex.push([(p.x-pupil.x)/12+.5,(p.y-809-pupil.y)/12+.5]);
      color.push([1,1,1]);deltas.push(v().lerpVectors(blink[a],blink[b],f));
      if(i&&j){
        const k=i*7+j;
        const group=[k-8,k-7,k,k-8,k,k-1];
        index.push(...(side?group.reverse():group));
      }
    }
  }
  add(side?"RightEye":"LeftEye",verts,tex,color,index,deltas);
}

// The inner lips form a separate boundary. Seal the opening with the
// original smile, leaving the surrounding lip shape undisturbed.
const top=[78,191,80,81,82,13,312,311,310,415,308];
const bottom=[78,95,88,178,87,14,317,402,318,324,308];
const lips=[...top,...bottom],lipFaces=[];
for(let i=0;i<10;i++)lipFaces.push(i,i+11,i+12,i,i+12,i+1);
add("Smile",lips.map(i=>positions[i]),lips.map(i=>uv[i]),lips.map(()=>[1,1,0]),lipFaces);

// Layer tapered tufts over the shorter scalp. A deterministic seed keeps
// the hair silhouette and highlights consistent across both scenes.
const hair=[],strands=[],shades=[],coords=[];
const random=i=>T.MathUtils.euclideanModulo(sin(i*37.137)*44117.85,1);
for(let i=0;i<132;i++){
  const u=(i%66-32.5)/32.5;
  const a=u*u,t=1-a,layer=Math.floor(i/66);
  const lift=8*random(i)-layer*3-4+2.3*sin(21*u);
  const x=65*u,swirl=6*(random(i+90)-.5)+3*sin(13*u);
  const curve=new T.CatmullRomCurve3([
    v(x*.95,863-a*15+3*u,74-48*a),
    v(x,877-19*a+lift+3*u,90-52*a),
    v(x+(8+swirl)*t,895-26*a+lift,91-57*a+swirl),
    v(x+(19+swirl)*t,915-34*a+lift,64-41*a+swirl),
    v(x*.98+15*t,926-41*a+lift-8*u,24-22*a),
    v(x*.96+11*t,924-37*a+lift,-23),
    v(x*.91+5*t,907-27*a,-67+13*a),
    v(x*.74,866-15*a,-81+18*a)
  ]);
  const start=hair.length,radius=2.3+1.9*random(i+50);
  const shade=.006+.013*random(i+9);
  for(let j=0;j<=14;j++){
    const d=j/14,p=curve.getPoint(d),axis=curve.getTangent(d);
    const normal=v(1,0,0).cross(axis).normalize(),lateral=axis.clone().cross(normal);
    const r=radius*(.045+.955*sin(PI*d))*(1+.19*sin(18*d+21*u));
    for(let k=0;k<5;k++){
      const b=k*2*PI/5;
      hair.push(p.clone().addScaledVector(normal,r*cos(b)).addScaledVector(lateral,1.35*r*sin(b)));
      shades.push([shade,shade*.89,shade*.86]);coords.push([d,k/5]);
      const n=start+j*5+k,m=start+j*5+(k+1)%5;
      if(j<14)strands.push(n,m,n+5,m,m+5,n+5);
    }
  }
}
add("Hair",hair,coords,shades,strands);

globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const glb=await new GLTFExporter().parseAsync(scene,{binary:true});
writeFileSync("assets/garden/vanik-head.glb",new Uint8Array(glb));
console.log(positions.length,"vertices",glb.byteLength,"bytes");
