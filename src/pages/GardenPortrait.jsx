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

// The chin, jaw, cheekbones and temples follow the second portrait's outline.
// The crown is 0.924 m above the hip, with the hip 0.956 m above the ground.
const vanikSections=[
  [.594,.068,.049,-.093],[.628,.065,.042,-.09],
  [.65,.061,.036,-.09],[.664,.06,.046,-.092],
  [.677,.047,.082,-.094],[.689,.059,.097,-.1],
  [.71,.072,.096,-.111],[.739,.078,.094,-.119],
  [.771,.081,.096,-.123],[.795,.081,.092,-.125],
  [.822,.082,.099,-.123],[.853,.083,.095,-.114],
  [.878,.081,.088,-.107],[.898,.072,.073,-.094],
  [.916,.046,.045,-.068],[.924,.001,-.01,-.012]
];

function headGeometry(vanik){
  const outline=vanik?vanikSections:sections;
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
      let depth=bridge+nose+cheeks+eyes+lips;
      if(vanik){
        const brow=.006*relief(.032,.811,.026,.011)-.005*relief(.032,.792,.021,.009);
        const ridge=.013*relief(0,.775,.012,.029)+.014*relief(0,.755,.013,.011);
        const nostril=.008*relief(.013,.752,.007,.006);
        const jaw=.004*relief(0,.691,.026,.01)+.004*relief(.048,.769,.023,.018);
        depth=brow+ridge+nostril+jaw+.006*relief(0,.72,.027,.011);
      }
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
function portraitMaterial(map,vanik){
  const material=new THREE.MeshStandardMaterial({map,roughness:.81});
  material.customProgramCacheKey=()=>vanik?"vanik":"arina";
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
      ${vanik?`
      // Align the pupils, nose and mouth using the roll of the original photograph.
      vec2 local=vec2(rest.x,.792-rest.y);
      local.y-=.005*smoothstep(.042,.072,local.y);
      vec2 atEye=vec2(abs(local.x)-.0315,local.y);
      float lid=1.-smoothstep(.011,.018,abs(atEye.x));
      local.y=mix(local.y,local.y<0.?-.008:.008,blink*lid*(1.-smoothstep(.005,.011,abs(local.y))));
      vec2 samplePoint=vec2(565.,495.)+mat2(.98,.2,-.2,.98)*local*1910.;
      vec3 portrait=texture2D(map,vec2(samplePoint.x/960.,1.-samplePoint.y/1280.),-.45).rgb;
      float temple=smoothstep(.049,.08,abs(rest.x));
      float grain=fract(sin(dot(floor(rest.xy*1430.)+floor(rest.z*955.),vec2(13.37,76.19)))*43758.);
      float hairlineY=.861-.044*temple-.026*smoothstep(.057,.08,abs(rest.x));
      hairlineY+=.003*sin(rest.x*57.)+.0015*sin(rest.x*180.);
      float hairMask=max(smoothstep(hairlineY-.004,hairlineY+.003,rest.y+.003*grain),
        1.-smoothstep(-.018,.027,rest.z));
      hairMask*=smoothstep(.702,.759,rest.y);
      hairMask=max(hairMask,smoothstep(.705,.762,rest.y)*(1.-smoothstep(-.093,-.034,rest.z)));
      float jawEdge=.067-.03*smoothstep(.047,.115,local.y);
      float forehead=.013*smoothstep(.027,.074,-local.y);
      float fade=smoothstep(.02,.06,rest.z)
        *(1.-smoothstep(jawEdge-.014-forehead,jawEdge-forehead,abs(local.x)))
        *smoothstep(.676,.692,rest.y)*(1.-smoothstep(.852,.863,rest.y));
      // Follow the photograph into the temples without projecting the wall behind him.
      vec3 skinTone=vec3(.43,.215,.14);
      vec3 tone=mix(skinTone,portrait*vec3(.89,.82,.75),fade);
      float beardLine=.728+.037*temple-.018*exp(-pow(abs(rest.x)/.031,2.));
      float stubble=(1.-smoothstep(beardLine-.014,beardLine+.009,rest.y))*smoothstep(.65,.684,rest.y);
      tone*=1.-stubble*(.09+.21*grain);
      tone*=.76+.24*smoothstep(.658,.694,rest.y);
      float brush=sin(780.*(rest.y+.3*rest.x+.55*rest.z)+2.*sin(rest.x*74.));
      vec3 black=vec3(.012,.011,.014)*(.64+.72*grain+.135*brush);
      diffuseColor.rgb=mix(tone,black,hairMask);
      `:`diffuseColor.rgb=mix(base,photo*vec3(.96,.926,.906),face);`}
      `).replace("#include <opaque_fragment>",`
        float fill=smoothstep(.637,.693,rest.y)*smoothstep(-.025,.051,rest.z);
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,${vanik?'.27':'.49'}*fill);
        #include <opaque_fragment>
      `);
  };
  return material;
}

export default function GardenPortrait({neck,still,vanik=false}){
  const photo=useLoader(THREE.TextureLoader,import.meta.env.BASE_URL+(vanik?"photos/album/07/vanik-smile.webp":"photos/arina2.webp"));
  photo.colorSpace=THREE.SRGBColorSpace;
  const geometry=useMemo(()=>headGeometry(vanik),[vanik]);
  const material=useMemo(()=>portraitMaterial(photo,vanik),[photo,vanik]);
  const pivot=useRef(),head=useRef();
  useFrame(({clock})=>{
    pivot.current.quaternion.copy(neck.quaternion);
    const t=still?0:clock.elapsedTime;
    const beat=(t+.36*Math.sin(.67*t))%4.7;
    material.userData.blink.value=still?0:1-THREE.MathUtils.smoothstep(Math.abs(beat-2.8),.026,.126);
    head.current.morphTargetInfluences[0]=vanik?0:.18+.15*Math.sin(.83*t);
  });
  return <group ref={pivot} position={[0,.62,0]}>
    {vanik&&[-1,1].map(side=><group key={side} position={[side*.08,.157,-.008]} rotation={[.12,side*.43,0]}>
      <mesh scale={[.011,.029,.015]}>
        <sphereGeometry args={[1,16,16]}/><meshStandardMaterial color="#b6785d"/>
      </mesh>
      <mesh position={[side*.008,.003,0]} rotation={[0,Math.PI/2,0]} scale={[.009,.02,.008]}>
        <torusGeometry args={[1,.29,8,18]}/><meshStandardMaterial color="#bc8066"/>
      </mesh>
    </group>)}
    <mesh ref={head} position={[0,-.62,0]} args={[geometry,material]} castShadow/>
  </group>;
}
