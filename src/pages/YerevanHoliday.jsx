import PlazaHoliday from "./yerevan/PlazaHoliday.jsx";
import React,{useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {destination,nearest,roads,sample,length} from "./yerevan-road.mjs";

const tau=Math.PI*2;
const gold="#ffa245",ivory="#fff0be",ice="#a9dfff";
const polar=(a,h,r)=>[Math.cos(a)*r,h,Math.sin(a)*r];
const skirt=h=>.11+8.45*Math.pow(Math.max(0,1-(h-1.6)/27.6),.87);

function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

// One mesh of layered, overlapping sprays. The darker undersides stay
// visible between the tips, even in the daytime lighting mode.
function spruce(){
  const rand=randomStream(181),positions=[],colors=[];
  const shade=new T.Color();
  function vertex(p,tint,k){
    positions.push(...p);
    shade.set(tint).multiplyScalar(k);
    colors.push(shade.r,shade.g,shade.b);
  }
  for(let row=0;row<45;row++){
    const y=1.6+row*.61,r=skirt(y),count=Math.round(17+r*12);
    const phase=rand()*tau,da=tau/count;
    for(let i=0;i<count;i++){
      const a=phase+i*da;
      const top=polar(a,y+1.55,skirt(y+1.55)*.82);
      const left=polar(a-da*.72,y+.37,r*.93);
      const right=polar(a+da*.72,y+.37,r*.93);
      const tint=rand()>.55?"#20624b":"#194936";
      vertex(top,tint,.4);vertex(left,tint,1);vertex(right,tint,1);
      for(let j=-2;j<=2;j++){
        const tip=polar(a+da*j*.22,y-rand()*.56,r*(.95+rand()*.085));
        vertex(top,tint,.3);vertex(j<0?left:right,tint,.87);
        vertex(tip,rand()<.08?"#acc6cd":tint,1+rand());
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

function ornaments(){
  const rand=randomStream(850),balls=[],lights=[];
  // Red and gold baubles among fine, warm, scattered strands.
  for(let i=0;i<890;i++){
    const y=1.7+26.2*(1-Math.sqrt(rand())),r=skirt(y);
    const size=.07+.114*rand();
    balls.push([...polar(i*2.39996,y,r+.12),size,rand()<.66?"#bb1f20":"#ffc04b"]);
  }
  for(let row=0;row<15;row++){
    const y=2.45+row*1.78,r=skirt(y),waves=Math.ceil(2+r*.89);
    const n=Math.ceil(r*43);
    for(let j=0;j<n;j++){
      const a=j/n*tau,h=y+.16*Math.cos(a*waves+row*.63)+rand()*.6;
      for(const dh of [0,.18])lights.push([...polar(a,h+dh,skirt(h+dh)+.16),dh?gold:ivory,.225+rand()*.19]);
    }
    for(let j=0;j<waves*3;j++){
      const a=(j*tau/3-row*.63)/waves,h=y+.41*Math.cos(a*waves+row*.63)-.36;
      const size=j%3===0?.27:.18;
      balls.push([...polar(a,h,skirt(h)+.09),size,["#ce1736","#ef942c","#ffedce"][(row+j)%3]]);
    }
  }
  for(let i=0;i<7700;i++){
    const h=1.4+27*(1-Math.sqrt(rand()));
    lights.push([...polar(rand()*tau,h,skirt(h)+rand()*.28),rand()<.87?gold:ivory,.25+rand()*.35]);
  }
  for(let i=0;i<30;i++){
    const a=i*tau/30;
    for(let j=0;j<46;j++){
      const y=1.65+j*.58;
      lights.push([...polar(a+y*.029,y,skirt(y)+.2),gold,.38]);
    }
  }
  lights.push([0,30.42,0,ivory,6.6]);
  return {balls,lights};
}

function streetDecor(){
  const posts=[],lights=[],wires=[],sites=[];
  function span(x,z,yaw,w,high){
    const dx=Math.cos(yaw),dz=Math.sin(yaw);
    const point=(u,y)=>[x+dx*u,y,z+dz*u];
    const sag=u=>high-1.45*(1-(u/w)**2);
    const steps=Math.ceil(w*10);
    for(const side of [-w,w]){
      const [px,,pz]=point(side,0);
      posts.push([px,pz,high]);
      for(let j=0;j<28;j++)lights.push([px+.13*Math.cos(j),1+j*.16,pz+.13*Math.sin(j),gold,.5]);
    }
    let prev=point(-w,high);
    for(let i=0;i<=steps;i++){
      const u=(i/steps*2-1)*w,y=sag(u),p=point(u,y);
      if(i)wires.push(...prev,...p);
      prev=p;
      lights.push([...p,ivory,.94]);
      if(i%3===0)for(let k=1;k<=2+(i%5);k++)lights.push([...point(u,y-k*.165),k%3===0?ice:gold,.67]);
    }
    // A five-point pendant silhouetted against the sky above each street.
    for(let i=0;i<10;i++){
      const tip=j=>[Math.sin(j*Math.PI/5)*(j%2 ? .45:1),Math.cos(j*Math.PI/5)*(j%2 ? .45:1)];
      const [a,b]=tip(i),[c,d]=tip(i+1);
      for(let k=0;k<7;k++){
        const f=k/7;
        lights.push([...point(a+(c-a)*f,high-.67+b+(d-b)*f),gold,1.06]);
      }
    }
  }
  function clear(x,z,yaw,width){
    return [-width,width].every(u=>{
      const n=nearest(x+Math.cos(yaw)*u,z+Math.sin(yaw)*u);
      return n.dist>n.s.width+.15;
    });
  }
  for(let d=12;d<length-11;d+=d<destination?29:24){
    const {x,z,yaw}=sample(d),w=d<destination?8.5:12.6;
    if(!clear(x,z,yaw,w))continue;
    sites.push([x,z]);span(x,z,yaw,w,8.6);
  }
  for(const s of roads){
    if(s.main||s.len<13)continue;
    for(let t=7;t<s.len-5;t+=39){
      const x=s.x+s.dx*t,z=s.z+s.dz*t;
      if(Math.hypot(x+327,z+95)<25)continue;
      if(Math.hypot(x,z)>450||sites.some(([a,b])=>Math.hypot(x-a,z-b)<33))continue;
      if(!clear(x,z,s.yaw,6.4))continue;
      sites.push([x,z]);span(x,z,s.yaw,6.4,8);
    }
  }
  // Match the museum portico's local axes and bay spacing.
  const angle=2.405;
  function bulb(u,y,v,c){
    lights.push([-106+u*Math.cos(angle)+v*Math.sin(angle),y,95+v*Math.cos(angle)-u*Math.sin(angle),c,.83]);
  }
  for(let i=-90;i<=90;i++){
    bulb(i*.4,18.6,14.45,ivory);
    if(!(i%2))bulb(i*.4,17.4,14.42,gold);
  }
  for(let i=-4;i<=4;i++)for(let j=0;j<=30;j++){
    const a=Math.PI*j/30;
    bulb(i*7.8+2.57*Math.cos(a),8.05+2.57*Math.sin(a),14.05,gold);
  }
  // Warm-white outline of the clock loggia, following the tower rotation.
  const yaw=.91;
  for(let side=0;side<4;side++){
    const a=yaw+side*Math.PI*.5;
    for(let i=-25;i<=25;i++)for(const [y,v] of [[31.13,9.2],[40.24,9.21]]){
      lights.push([-105.82+i*.342*Math.cos(a)+v*Math.sin(a),y,-16.15+v*Math.cos(a)-i*.342*Math.sin(a),gold,.42]);
    }
  }
  return {posts,lights,wires:new Float32Array(wires)};
}

// A single point draw per light set. A warm halo and a hot pinpoint share
// the same fragment, avoiding full-screen bloom passes on phones.
const lightVertex=`
attribute float size;
attribute vec3 tint;
varying vec3 shade;
uniform float time;
uniform float scale;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  float dist=max(1.,-p.z);
  shade=tint*(.87+.13*sin(time*2.2+position.x*14.+position.y*46.));
  shade*=1.-smoothstep(92.,225.,dist);
  gl_PointSize=clamp(size*scale/dist,1.65,68.);
  gl_Position=projectionMatrix*p;
}`;
const lightFragment=`
varying vec3 shade;
uniform float brightness;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  if(d>1.)discard;
  float v=1.-smoothstep(.03,.24,d);
  gl_FragColor=vec4((shade*(v+exp(-5.2*d))+.29*v*v)*brightness,1.);
}`;

function Lights({rows,phase,still}){
  const material=useRef();
  const uniforms=useMemo(()=>({time:{value:0},scale:{value:600},brightness:{value:1}}),[]);
  useFrame(({clock,gl})=>{
    const u=material.current.uniforms;
    u.time.value=still?0:clock.elapsedTime;
    u.scale.value=Math.min(gl.domElement.height,900);
    u.brightness.value=.85-.39*(phase.current+1);
  });
  const attributes=useMemo(()=>{
    const p=[],rgb=[],size=[],color=new T.Color();
    for(const [x,y,z,tint,r] of rows){
      p.push(x,y,z);size.push(r);
      color.set(tint).convertLinearToSRGB();
      rgb.push(color.r,color.g,color.b);
    }
    return [p,rgb,size].map(a=>new Float32Array(a));
  },[rows]);
  return <points>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[attributes[0],3]}/>
      <bufferAttribute attach="attributes-tint" args={[attributes[1],3]}/>
      <bufferAttribute attach="attributes-size" args={[attributes[2],1]}/>
    </bufferGeometry>
    <shaderMaterial ref={material} uniforms={uniforms} transparent depthWrite={false} blending={T.AdditiveBlending}
      vertexShader={lightVertex} fragmentShader={lightFragment}/>
  </points>;
}

function Decorations({balls,posts}){
  const ornamentsRef=useRef(),postsRef=useRef();
  React.useLayoutEffect(()=>{
    const obj=new T.Object3D(),color=new T.Color();
    balls.forEach(([x,y,z,r,tint],i)=>{
      obj.position.set(x,y,z);obj.scale.setScalar(r);obj.updateMatrix();
      ornamentsRef.current.setMatrixAt(i,obj.matrix);ornamentsRef.current.setColorAt(i,color.set(tint));
    });
    posts.forEach(([x,z,h],i)=>{
      obj.position.set(x,h/2,z);obj.scale.set(.088,h,.088);obj.updateMatrix();
      postsRef.current.setMatrixAt(i,obj.matrix);
    });
    for(const mesh of [ornamentsRef.current,postsRef.current]){
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  },[balls,posts]);
  return <>
    <instancedMesh ref={ornamentsRef} args={[null,null,balls.length]}>
      <sphereGeometry args={[1,7,5]}/>
      <meshPhongMaterial specular="#ffda91" shininess={38} emissive="#341307"/>
    </instancedMesh>
    <instancedMesh ref={postsRef} args={[null,null,posts.length]}>
      <cylinderGeometry args={[.78,1,1,6]}/><meshLambertMaterial color="#363849"/>
    </instancedMesh>
  </>;
}

function Star(){
  const shape=useMemo(()=>{
    const s=new T.Shape();
    for(let i=0;i<10;i++){
      const r=i%2 ? .64:1.59,a=i*Math.PI/5;
      s[i?"lineTo":"moveTo"](Math.sin(a)*r,Math.cos(a)*r);
    }
    s.closePath();return s;
  },[]);
  const star=useRef();
  useFrame(({camera})=>{star.current.rotation.y=Math.atan2(camera.position.x,camera.position.z)});
  return <mesh ref={star} position={[0,30.42,0]}>
    <extrudeGeometry args={[shape,{depth:.18,bevelSize:.08,bevelThickness:.1,bevelSegments:1}]}/>
    <meshBasicMaterial color="#ffdf83" toneMapped={false}/>
  </mesh>;
}

function Snow(){
  const material=useRef();
  const positions=useMemo(()=>{
    const rand=randomStream(87);
    return Float32Array.from({length:2400*3},rand);
  },[]);
  const uniforms=useMemo(()=>({time:{value:0},ratio:{value:1}}),[]);
  useFrame(({clock,gl})=>{
    material.current.uniforms.time.value=clock.elapsedTime;
    material.current.uniforms.ratio.value=gl.getPixelRatio();
  });
  return <points frustumCulled={false}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry>
    <shaderMaterial ref={material} uniforms={uniforms} depthWrite={false} transparent
      vertexShader={`
        uniform float time;
        uniform float ratio;
        varying float fade;
        void main(){
          vec3 p=position*vec3(50.,22.,50.);
          p.y=mod(p.y-time*(.82+position.z),22.);
          p.x+=sin(p.y*.53+position.x*40.)+.23*time;
          p.xz=mod(p.xz-cameraPosition.xz+25.,50.)-25.;
          fade=.66*(1.-smoothstep(13.,24.,length(p.xz)));
          p.xz+=cameraPosition.xz;
          vec4 v=viewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*v;
          gl_PointSize=ratio*clamp(23./max(1.,-v.z),1.,4.5);
        }`}
      fragmentShader={`
        varying float fade;
        void main(){gl_FragColor=vec4(.94,.97,1.,fade*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5))));}
      `}/>
  </points>;
}

export function NewYear({phase,still}){
  const fir=useMemo(spruce,[]);
  const tree=useMemo(ornaments,[]),streets=useMemo(streetDecor,[]);
  return <>
    <mesh geometry={fir}><meshLambertMaterial vertexColors side={T.DoubleSide}/></mesh>
    <mesh position={[0,.64,0]}><cylinderGeometry args={[8.35,8.9,1.14,64]}/><meshLambertMaterial color="#941833"/></mesh>
    {[.24,1.12].map(y=><mesh key={y} position={[0,y,0]}>
      <cylinderGeometry args={[9-y*.49,9-y*.49,.13,64]}/><meshBasicMaterial color={gold}/>
    </mesh>)}
    <Star/>
    <PlazaHoliday {...{phase,still,Lights}}/>
    <Decorations balls={tree.balls} posts={streets.posts}/>
    <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[streets.wires,3]}/></bufferGeometry>
      <lineBasicMaterial color="#9e7662"/>
    </lineSegments>
    <Lights rows={tree.lights} phase={phase} still={still}/>
    <Lights rows={streets.lights} phase={phase} still={still}/>
    {!still&&<Snow/>}
  </>;
}
