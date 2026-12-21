import React,{useEffect,useMemo,useRef} from "react";
import * as THREE from "three";
import {useFrame,useLoader} from "@react-three/fiber";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";

const skin=`
  vec3 p=rest;
  vec3 photo=texture2D(portraitMap,vec2(atlas.x,1.-atlas.y),-.42).rgb;
  float exposure=mix(1.14,.84,smoothstep(-.048,.05,p.x));
  vec3 base=vec3(.52,.282,.194);
  vec3 surface=mix(base,photo*vec3(.94,.88,.82)*exposure,detail.r);
  float grain=fract(sin(dot(floor(p.xy*1800.)+floor(p.z*1650.),vec2(43.732,23.617)))*31641.);
  float jaw=smoothstep(.704,.728,p.y)*(1.-smoothstep(.733,.769,p.y-.023*smoothstep(.015,.07,abs(p.x))));
  surface*=1.-jaw*(.06+.157*grain)*smoothstep(-.016,.044,p.z);
  // Carry the same shadow down onto the neck below the jaw.
  surface*=mix(.55,1.,smoothstep(.704,.758,p.y+.26*max(p.z,0.)));
  surface*=1.-max(0.,detail.b)*.42;
  float temple=smoothstep(.042,.078,abs(p.x));
  float forehead=.871-.028*temple+.002*sin(p.x*94.)+.001*sin(p.x*165.);
  float side=.835-.047*exp(-pow(abs(p.z-.003)/.015,2.));
  float nape=.753+.026*smoothstep(.019,.079,abs(p.x));
  float border=mix(nape,mix(side,forehead,smoothstep(.01,.058,p.z)),smoothstep(-.063,.002,p.z));
  float taper=1.-smoothstep(.0,.066,p.z);
  float edge=.003+.013*taper;
  float hair=smoothstep(-edge,edge,p.y-border+(.002+.005*taper)*(grain-.5));
  if(detail.b<0.)hair=0.;
  vec3 black=vec3(.012,.01,.011)*(.57+.85*grain+.17*sin(1100.*(p.x+p.y*.4)));
  black+=taper*(1.-smoothstep(.007,.066,p.y-border))*vec3(.032,.017,.009)*grain;
  diffuseColor.rgb=mix(surface*detail.g,black,hair);
  float fill=mix(.47,.30,smoothstep(.715,.75,p.y))*(1.-hair);
`;

const eye=`
  float radius=length(atlas-.5);
  float iris=1.-smoothstep(.44,.49,radius);
  vec3 brown=mix(vec3(.015,.007,.004),vec3(.094,.036,.014),smoothstep(.18,.32,radius));
  brown*=1.-.73*smoothstep(.32,.45,radius);
  vec3 sclera=vec3(.33,.274,.245)*(.92-.45*smoothstep(.5,.87,atlas.y));
  diffuseColor.rgb=mix(sclera,brown,iris);
  diffuseColor.rgb*=1.-.36*smoothstep(.54,.9,atlas.y);
  diffuseColor.rgb+=vec3(.63)*(1.-smoothstep(.021,.065,length(atlas-vec2(.36,.66))));
  float fill=.24;
`;

function surfaceMaterial(eyeSurface,photo){
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true,side:THREE.DoubleSide,roughness:eyeSurface ? .36:.85
  });
  material.customProgramCacheKey=()=>eyeSurface?"vanik-eye":"vanik-head";
  material.onBeforeCompile=shader=>{
    const varying="varying vec3 rest,detail; varying vec2 atlas;\n";
    shader.uniforms.portraitMap={value:photo};
    shader.vertexShader=varying+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nrest=position;atlas=uv;detail=color;");
    shader.fragmentShader=varying+"uniform sampler2D portraitMap;\n"+shader.fragmentShader
      .replace("#include <color_fragment>",eyeSurface?eye:skin)
      .replace("#include <opaque_fragment>",`
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,fill);
        #include <opaque_fragment>`);
  };
  return material;
}

export default function VanikHead({neck,blink}){
  const model=useLoader(GLTFLoader,import.meta.env.BASE_URL+"assets/garden/vanik-head.glb");
  const photo=useLoader(THREE.TextureLoader,import.meta.env.BASE_URL+"photos/album/07/vanik-smile.webp");
  photo.colorSpace=THREE.SRGBColorSpace;
  const pivot=useRef();
  const {head,skin,eyes,hair}=useMemo(()=>{
    const head=model.scene.clone(true);
    const skin=surfaceMaterial(false,photo),eyes=surfaceMaterial(true,photo);
    const hair=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.69,side:THREE.DoubleSide});
    head.traverse(m=>{
      if(!m.isMesh)return;
      m.material=m.name==='Hair'?hair:m.name.endsWith("Eye")?eyes:skin;
      m.castShadow=m.name==="Head";
    });
    return {head,skin,eyes,hair};
  },[model,photo]);
  useEffect(()=>()=>{skin.dispose();eyes.dispose();hair.dispose()},[skin,eyes,hair]);
  useFrame(()=>{
    pivot.current.quaternion.copy(neck.quaternion);
    for(const m of head.children){
      if(m.morphTargetInfluences)m.morphTargetInfluences[0]=blink.value;
    }
  });
  return <group ref={pivot} position={neck.position}>
    <primitive object={head} position={[0,-neck.position.y,-neck.position.z]} dispose={null}/>
  </group>;
}
