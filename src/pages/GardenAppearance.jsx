import React, {useMemo, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

// Work in the original mesh's rest coordinates so the markings follow the skin.
const catColor = `
  float coat = 0.143 + 0.063*sqrt(luma);
  float fuzz = fract(sin(dot(vMapUv,vec2(12839.1,78233.3)))*43758.54);
  vec3 grey = vec3(.78,.87,1.) * coat * (.86+.28*fuzz);
  float eye = length((p.xy-vec2(.117,.441))/vec2(.055,.056));
  float nose = length((p.xy-vec2(.0,.349))/vec2(.046,.034));
  if(p.z>.74 && eye<1.0){
    vec3 amber = vec3(.87,.39,.045)*(.54+min(luma,.21));
    vec3 iris = mix(vec3(.006,.004,.003),amber,smoothstep(.5,.63,eye));
    iris = mix(iris,vec3(.012,.007,.006),smoothstep(.82,.95,eye));
    iris += vec3(.79)*(1.-smoothstep(.002,.009,length(p.xy-vec2(.102,.454))));
    grey = mix(iris,grey,smoothstep(.92,1.,eye));
  }
  if(p.z>.91) grey = mix(vec3(.051,.036,.042),grey,smoothstep(.58,1.,nose));
  diffuseColor.rgb=grey;
`;

const portraitColor = `
  bool hair = p.y>.623 && luma<.034 && (p.z<.05 || p.x>.06 || p.y>.815);
  if(hair) diffuseColor.rgb=vec3(.043,.012,.006)+luma*vec3(2.1,.64,.22);
  if(p.y<.649 && p.y>-.12){
    float skin=smoothstep(.025,.092,base.r-base.b)*(1.-smoothstep(.33,.55,base.b));
    float jacket = 1.-skin;
    vec3 velvet=vec3(.019,.015,.026)*(.33+luma*1.7);
    diffuseColor.rgb=mix(base,velvet,jacket);
  }
  if(p.y>.65 && p.z>.055 && p.x<.076){
    diffuseColor.rgb=mix(base,vec3(.78,.36,.25),.065);
    float cheek=length((p.xy-vec2(.052,.766))/vec2(.031,.017));
    diffuseColor.rgb+=vec3(.053,.004,.006)*(1.-smoothstep(.0,1.,cheek));
    vec2 q=p.xy-vec2(.033,.809);
    q.y-=.095*q.x;
    float lid=length(q/vec2(.0146,.0062));
    if(lid<1.22){
      float r=length(q);
      vec3 brown=mix(vec3(.014,.005,.002),vec3(.19,.076,.014),smoothstep(.002,.0035,r));
      vec3 eye=mix(brown,vec3(.41,.29,.23),smoothstep(.0052,.0062,r));
      eye=mix(eye,vec3(.036,.009,.006),smoothstep(.72,1.,lid)*smoothstep(-.004,.003,q.y));
      eye+=vec3(.84)*(1.-smoothstep(.0003,.00125,length(q-vec2(.001,.002))));
      diffuseColor.rgb=mix(eye,diffuseColor.rgb,smoothstep(.82,1.22,lid));
    }
  }
`;

export function gardenMaterial(source,cat){
  const material=source.clone();
  material.customProgramCacheKey=()=>cat?"plush-grey":"chestnut";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 rest;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nrest=position;"
    );
    shader.fragmentShader="varying vec3 rest;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`#include <map_fragment>
      {
        vec3 p=vec3(abs(rest.x),rest.yz);
        vec3 base=diffuseColor.rgb;
        float luma=dot(base,vec3(.2126,.7152,.0722));
        ${cat?catColor:portraitColor}
      }`
    );
  };
  return material;
}

// Tapered locks with highlights along their ridges, batched as one mesh.
function waves(){
  const parts=[];
  function lock(path,radius,index){
    const curve=new THREE.CatmullRomCurve3(path.map(v=>new THREE.Vector3(...v)));
    const segments=32, rings=8;
    const tube=new THREE.TubeGeometry(curve,segments,radius,rings,false);
    const attr=tube.attributes.position;
    const tint=new THREE.Color(["#613929","#4c291d","#714532","#563022"][index%4]);
    const colors=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,center=curve.getPointAt(t);
      const width=(.42+.58*THREE.MathUtils.smoothstep(t,0,.25))*(1-.99*THREE.MathUtils.smoothstep(t,.68,1));
      for(let j=0;j<=rings;j++){
        const n=i*(rings+1)+j;
        const point=new THREE.Vector3().fromBufferAttribute(attr,n).lerp(center,1-width);
        attr.setXYZ(n,point.x,point.y,point.z);
        const shade=(.7+.48*t)*(.94+.15*Math.cos(j*Math.PI));
        colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
      }
    }
    tube.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    tube.computeVertexNormals();
    parts.push(tube);
  }
  for(let i=0;i<23;i++){
    const a=(i-11)/11, drift=.019*Math.sin(2.4*i), depth=.046*a*a;
    lock([[a*.021,.933,-.047],[a*.078,.883,-.13+depth],
      [a*.111,.763,-.155+depth],[a*.114+drift,.63,-.17+depth*.5],
      [a*.138-drift,.507,-.192],[a*.128+drift,.392,-.184],
      [a*.146-drift,.317,-.211],[a*.112+drift,.21+.054*Math.sin(i*4),-.159]],.024,i);
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const d=i*.012;
      lock([[s*.005,.946,.022-d],[s*.065,.927,.056-d],
        [s*.099,.858,.068-d],[s*(.102+d*.18),.761,.051-d],
        [s*(.089+d*.57),.658,.076-d*.47],[s*(.12+d*.35),.574,.105-d*.34],
        [s*(.09+d*.48),.49,.17-d*.35],[s*(.132+d*.15),.424,.147],
        [s*(.089+d*.5),.32+d,.16]],.019,i);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const t=i/9;
      lock([[-.012,.946-.071*t,.033+.086*t],
        [s*.047-.011,.937-.04*t,.055+.052*t],
        [s*.084,.902-.037*t,.052+.045*t],
        [s*.107,.844-.05*t,.041+.041*t],
        [s*.119,.736-.024*t,.035+.032*t],
        [s*.105,.648,.066+.025*t],
        [s*.158,.548,.079+.032*t],
        [s*.133,.47,.128+.022*t]],.0135,i);
    }
  }
  const merged=mergeGeometries(parts);
  parts.forEach(part=>part.dispose());
  return merged;
}

function skirt(){
  const grid=new THREE.CylinderGeometry(1,1,1,72,12,true);
  const a=grid.attributes.position;
  for(let i=0;i<a.count;i++){
    const t=.5-a.getY(i), theta=Math.atan2(a.getX(i),a.getZ(i));
    const folds=1+.048*t*Math.cos(14*theta)+.021*Math.sin(8*theta);
    a.setXYZ(i,a.getX(i)*(.195+.155*t)*folds,.219-.647*t,
      a.getZ(i)*(.157+.152*t)*folds-.019);
  }
  grid.computeVertexNormals();
  return grid;
}

export function WinterOutfit({control,still}){
  const hair=useRef(),hem=useRef();
  const locks=useMemo(waves,[]),dress=useMemo(skirt,[]);
  useFrame(({clock})=>{
    if(still)return;
    const swing=Math.min(control.speed,1)*Math.sin(control.phase);
    hair.current.rotation.z=.045*swing+.011*Math.sin(clock.elapsedTime*1.4);
    hair.current.rotation.x=.027*Math.abs(swing);
    hem.current.rotation.y=swing*.052;
    hem.current.scale.z=1+.23*Math.abs(swing);
  });
  return <>
    <group ref={hair} position={[0,.873,0]}>
      <mesh geometry={locks} position={[0,-.873,0]} castShadow>
        <meshStandardMaterial vertexColors roughness={.52}/>
      </mesh>
    </group>
    <mesh ref={hem} geometry={dress} castShadow>
      <meshStandardMaterial color="#221c2b" roughness={.77} side={THREE.DoubleSide}/>
    </mesh>
    <mesh position={[0,.213,-.017]} scale={[.201,.045,.16]}>
      <cylinderGeometry args={[1,1,1,48]}/><meshStandardMaterial color="#1c1218"/>
    </mesh>
    <mesh position={[0,.212,.146]} scale={[1,.68,1]}>
      <torusGeometry args={[.025,.004,6,24]}/><meshStandardMaterial color="#e6b570" metalness={.36}/>
    </mesh>
  </>;
}
