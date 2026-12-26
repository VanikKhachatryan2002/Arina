import * as T from "three";
import {canvasMap,seeded} from "./district.mjs";

// All three maps tile in metres in world XZ, so adjoining polygons share
// cracks and patches, including where the side streets join the main road.
export function asphalt(city,pools){
  const rand=seeded(540);
  const size=512;
  const height=document.createElement("canvas");
  height.width=height.height=size;
  const relief=height.getContext("2d");
  const map=city.own(canvasMap(size,size,g=>{
    const noise=g.createImageData(size,size);
    const depth=relief.createImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4;
      const grain=(rand()-.5)*.71;
      const rock=Math.sin(6.283*x/size*7)*Math.sin(6.283*y/size*4)*4;
      const n=79+rock+grain*49;
      noise.data.set([n,n+1,n+7,255],i);
      depth.data.set([128+grain*117,128+grain*117,255,255],i);
    }
    g.putImageData(noise,0,0);relief.putImageData(depth,0,0);
    for(const ctx of [g,relief]){
      ctx.fillStyle=ctx===g?"#18182036":"#54545499";
      ctx.fillRect(size*.33,size*.25,size*.32,size*.13);
    }
    for(let i=0;i<6;i++){
      let x=rand()*size,y=rand()*size;
      g.beginPath();g.moveTo(x,y);
      for(let j=0;j<24;j++){x+=rand()*7-1;y+=rand()*9-5;g.lineTo(x,y)}
      g.lineWidth=.8;g.strokeStyle="#14141b87";g.stroke();
    }
  }));
  const normal=city.own(new T.CanvasTexture(height));
  const pixels=relief.getImageData(0,0,size,size),values=pixels.data.slice();
  for(let i=0;i<values.length;i+=4){
    pixels.data[i]=128+(values[i]-values[(i+4)%values.length])*.46;
    pixels.data[i+1]=128+(values[i]-values[(i+4*size)%values.length])*.46;
  }
  relief.putImageData(pixels,0,0);
  const rough=city.own(canvasMap(128,128,(g,w,h)=>{
    const image=g.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=i%w*Math.PI/64,y=Math.floor(i/w)*Math.PI/64;
      const puddle=Math.cos(3*x+Math.sin(y))+Math.sin(y*4+.3*Math.cos(x*5))+Math.cos(2*y+x);
      image.data.set([0,Math.min(245,Math.max(48,208-puddle*41+rand()*21)),0,255],4*i);
    }
    g.putImageData(image,0,0);
  }));
  rough.colorSpace=T.NoColorSpace;
  city.asphaltNormal=normal;
  for(const tex of [normal,rough])tex.wrapS=tex.wrapT=T.RepeatWrapping;
  const mat=city.own(new T.MeshStandardMaterial({
    map,roughnessMap:rough,normalMap:normal,normalScale:new T.Vector2(.28,.28),
    roughness:1,vertexColors:true,side:T.DoubleSide
  }));
  // Low-cost wet road reflections and ambient shadows baked from local lamps.
  mat.customProgramCacheKey=()=>city.reflection?"wet-mirror":"wet-lamps";
  mat.onBeforeCompile=shader=>{
    if(city.reflection){
      shader.defines.WET_MIRROR=1;
      shader.uniforms.mirrorMatrix=city.reflection.textureMatrix;
      shader.uniforms.mirrorRoad=city.reflection.tDiffuse;
    }
    shader.uniforms.occlusion={value:city.occlusion};
    shader.uniforms.pools={value:pools};
    shader.uniforms.night=city.night;
    shader.vertexShader="varying vec2 groundXZ;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      groundXZ=position.xz;`);
    shader.fragmentShader="uniform mat4 mirrorMatrix;uniform sampler2D mirrorRoad;uniform sampler2D pools;uniform sampler2D occlusion;uniform float night;varying vec2 groundXZ;\n"+
      shader.fragmentShader.replace("#include <opaque_fragment>",`
      float light=texture2D(pools,groundXZ/1024.+.5).a;
      float shade=texture2D(occlusion,groundXZ/1024.+.5).a;
      // Wet microfacets soften broad highlights while narrow pools remain visible.
      outgoingLight=outgoingLight/(1.+outgoingLight*1.75);
      outgoingLight*=1.-shade*(.52-.23*night);
      float gloss=1.-roughnessFactor;
      float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
      vec2 viewDir=normalize(groundXZ-cameraPosition.xz+vec2(.0001));
      float trail=texture2D(pools,(groundXZ+viewDir*9.)/1024.+.5).a;
      outgoingLight+=vec3(.05,.085,.17)*gloss*fresnel;
      #ifdef WET_MIRROR
        vec4 proj=mirrorMatrix*vec4(groundXZ.x,-groundXZ.y,0.,1.);
        vec2 reflected=proj.xy/proj.w;
        vec2 ripple=texture2D(roughnessMap,vRoughnessMapUv*6.).gg-.73;
        reflected+=ripple*vec2(.009,.063)+normal.xy*.013;
        vec3 reflection=texture2D(mirrorRoad,clamp(reflected,.002,.998)).rgb;
        outgoingLight=mix(outgoingLight,reflection,min(.38,gloss*(.15+.8*fresnel)));
      #endif
      outgoingLight+=night*vec3(.061,.036,.021)*(.12*light+gloss*(light+.33*trail)*(.22+fresnel));
      #include <opaque_fragment>`);
  };
  return mat;
}

export function paving(city){
  const rand=seeded(18);
  const map=city.own(canvasMap(512,512,g=>{
    g.fillStyle="#544f54";g.fillRect(0,0,512,512);
    for(let y=0;y<16;y++)for(let x=-1;x<8;x++){
      const k=149+Math.floor(rand()*39);
      g.fillStyle="rgb("+k+","+(k-6)+","+(k-9)+")";
      const u=x*64+y%2*32;
      g.fillRect(u,y*32,63,31);
      g.fillStyle="#ffead988";g.fillRect(u,y*32,63,1);
    }
  }));
  return city.own(new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true}));
}
