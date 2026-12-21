import React, {useMemo, useRef} from "react";
import {useFrame,useLoader} from "@react-three/fiber";
import * as THREE from "three";

// Horizontal sections of the head: height, half width, front and back depths.
// The neck pivot and coordinates share the walker rig's rest space.
const sections=[
  [.642,.034,.013,-.058],[.669,.037,.032,-.072],
  [.687,.035,.076,-.084],[.7,.043,.089,-.095],
  [.725,.061,.094,-.116],[.765,.078,.092,-.125],
  [.798,.081,.092,-.132],[.831,.084,.097,-.135],
  [.871,.083,.091,-.128],[.905,.071,.069,-.105],
  [.93,.044,.036,-.071],[.944,.001,-.014,-.016]
];

function headGeometry(){
  const outline=sections;
  const cols=112,rows=100;
  const geometry=new THREE.PlaneGeometry(1,1,cols,rows);
  const position=geometry.attributes.position;
  const smile=[];
  // Keep the cheeks and lips rounded even when the camera orbits to a profile.
  const profile=new THREE.CatmullRomCurve3(outline.map(([y,w,f])=>new THREE.Vector3(w,y,f)));
  const back=new THREE.CatmullRomCurve3(outline.map(([y,,,b])=>new THREE.Vector3(0,y,b)));
  for(let j=0;j<=rows;j++){
    const t=1-j/rows;
    const {x:width,y,z:front}=profile.getPoint(t);
    const rear=back.getPoint(t).z;
    for(let i=0;i<=cols;i++){
      const angle=(i/cols-.5)*2*Math.PI;
      const c=Math.cos(angle),x=width*Math.sin(angle),ax=Math.abs(x);
      const relief=(u,v,w,h)=>Math.exp(-(((ax-u)/w)**2+((y-v)/h)**2));
      const face=Math.max(0,c);
      const bridge=.009*relief(0,.784,.010,.031);
      const nose=.014*relief(0,.763,.013,.012)+.008*relief(.011,.758,.007,.006);
      const cheeks=.009*relief(.044,.77,.025,.019);
      const eyes=-.003*relief(.032,.799,.02,.011)+.004*relief(.034,.819,.025,.008);
      const lips=.006*relief(0,.729,.023,.009)+.003*relief(0,.719,.02,.006);
      const depth=bridge+nose+cheeks+eyes+lips;
      const z=rear+(front-rear)*(1+c)*.5+face*depth;
      position.setXYZ(j*(cols+1)+i,x,y,z);
      const corner=relief(.023,.729,.014,.011)*face;
      smile.push(Math.sign(x)*.0014*corner,.0031*corner,-.0015*corner);
    }
  }
  geometry.morphAttributes.position=[new THREE.Float32BufferAttribute(smile,3)];
  geometry.morphTargetsRelative=true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// Project the existing portrait using the eye line as the horizontal axis.
// Blend out before the photographed hair and background reach the temples.
function portraitMaterial(map){
  const material=new THREE.MeshStandardMaterial({map,roughness:.81});
  material.customProgramCacheKey=()=>"arina";
  const blink={value:0};
  material.userData.blink=blink;
  material.onBeforeCompile=shader=>{
    shader.uniforms.blink=blink;
    shader.vertexShader="varying vec3 rest;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nrest=position;");
    shader.fragmentShader="varying vec3 rest; uniform float blink;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`
      vec2 q=vec2(rest.x,.798-rest.y);
      vec2 eye=vec2(abs(q.x)-.032,q.y);
      float openEye=1.-blink;
      float mask=1.-smoothstep(.014,.019,abs(eye.x));
      float edge=.004-.004*(eye.x/.016)*(eye.x/.016);
      float y=q.y;
      float crease=mix(-.007,edge,blink);
      float closing=blink*mask*(1.-smoothstep(.009,.014,abs(y)));
      q.y=mix(q.y,y<crease?min(-.008,y):max(.008,y),closing);
      // Use the original asymmetry, brows and hair part. Ease the mapping
      // around the temples to follow the curve of the head.
      q.x*=1.+.11*smoothstep(.036,.076,abs(q.x));
      q.y*=1.+.14*smoothstep(.024,.085,-y);
      vec2 pixel=vec2(472.,425.)+mat2(.928,.373,-.373,.928)*q*2590.;
      vec2 uv=vec2(pixel.x/740.,1.-pixel.y/1280.);
      vec3 photo=texture2D(map,uv,-.65).rgb;
      vec3 soft=texture2D(map,uv,1.25).rgb;
      photo=clamp(photo+.22*(photo-soft),.0,1.);

      // Tint the photographed irises, retaining their pupil and catchlights.
      float iris=(1.-smoothstep(.005,.007,length(eye)))*openEye;
      float light=dot(photo,vec3(.299,.587,.114));
      vec3 hazel=light*vec3(.73,1.26,.66);
      photo=mix(photo,hazel,.87*iris*(1.-smoothstep(.38,.75,light)));
      float lash=mask*(1.-smoothstep(.0003,.0011,abs(y-crease)));
      photo=mix(photo,vec3(.051,.016,.009),lash*(1.-openEye));
      vec3 skin=vec3(.82,.49,.37);
      float hairline=rest.y+.038*smoothstep(.035,.077,abs(rest.x));
      float hair=max(smoothstep(.864,.884,hairline),1.-smoothstep(-.001,.044,rest.z));
      hair=max(hair,smoothstep(.05,.064,abs(rest.x))*smoothstep(.745,.80,rest.y));
      hair*=smoothstep(.676,.73,rest.y);
      vec3 base=mix(skin,vec3(.063,.022,.012),hair);
      float face=smoothstep(.014,.059,rest.z)*smoothstep(.689,.707,rest.y)
        *(1.-smoothstep(.876,.9,rest.y));
      // Exclude the photo background outside the crown and under the jaw.
      float width=.075-.034*smoothstep(.047,.1,y)-.018*smoothstep(.024,.077,-y);
      face*=1.-smoothstep(width-.011,width,abs(rest.x));
      // Feather the photographed hair out along the cheek, following the jaw.
      float cheekEdge=.055-.021*smoothstep(.022,.082,y);
      float cheek=smoothstep(cheekEdge-.009,cheekEdge+.004,abs(rest.x))
        *smoothstep(-.007,.017,y-.55*max(0.,abs(rest.x)-.047));
      face*=1.-cheek;
      base=mix(base,skin,cheek*smoothstep(.006,.044,rest.z));
      diffuseColor.rgb=mix(base,photo*vec3(.96,.926,.906),face);
      `);
    shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        float fill=smoothstep(.637,.693,rest.y)*smoothstep(-.025,.051,rest.z);
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,.49*fill);
        #include <opaque_fragment>
      `);
  };
  return material;
}

export default function GardenPortrait({neck,still}){
  const photo=useLoader(THREE.TextureLoader,import.meta.env.BASE_URL+"photos/arina2.webp");
  photo.colorSpace=THREE.SRGBColorSpace;
  const geometry=useMemo(headGeometry,[]);
  const material=useMemo(()=>portraitMaterial(photo),[photo]);
  const pivot=useRef(),head=useRef();
  useFrame(({clock})=>{
    pivot.current.quaternion.copy(neck.quaternion);
    const t=still?0:clock.elapsedTime;
    const beat=(t+.36*Math.sin(.67*t))%4.7;
    material.userData.blink.value=still?0:1-THREE.MathUtils.smoothstep(Math.abs(beat-2.8),.026,.126);
    material.userData.blink.value=Math.max(material.userData.blink.value,neck.userData.eyesClosed||0);
    head.current.morphTargetInfluences[0]=.18+.15*Math.sin(.83*t);
  });
  return <group ref={pivot} position={[0,.62,0]}>
    <mesh ref={head} position={[0,-.62,0]} args={[geometry,material]} castShadow/>
  </group>;
}
