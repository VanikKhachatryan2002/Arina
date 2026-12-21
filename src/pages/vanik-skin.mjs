// The original texture supplies cloth grain, shadows and boot detail.
// Coordinates are taken before skinning so Vanik's features follow the rig.
export function vanikMaterial(source,home){
  const material=source.clone();
  material.metalness=0;
  material.roughness=.94;
  material.normalScale.setScalar(.55);
  material.customProgramCacheKey=()=>home?"vanik-shirt":"vanik-coat";
  material.onBeforeCompile=shader=>{
    shader.vertexShader="attribute vec3 restPosition; varying vec3 rest;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nrest=restPosition;");
    shader.fragmentShader="varying vec3 rest;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`#include <map_fragment>
      vec3 p=vec3(abs(rest.x),rest.yz);
      vec3 base=diffuseColor.rgb;
      float luma=dot(base,vec3(.299,.587,.114));
      vec3 skin=vec3(.52,.282,.194);
      float fill=0.;
      {
        bool hand=p.x>.268&&p.y<.065&&p.y>-.194&&base.r>base.b*1.12;
        float neckLine=.677-.097*(1.-smoothstep(.0,.059,p.x))*smoothstep(-.008,.018,p.z);
        bool neck=p.y>neckLine;
        if(hand||neck){
          diffuseColor.rgb=skin*(hand?clamp(.6+luma,.65,1.1):mix(.89,.72,smoothstep(.625,.705,p.y)));
          if(neck){
            float shadow=smoothstep(.63,.737,p.y);
            float muscle=abs(p.x-.045+.45*(.706-p.y));
            diffuseColor.rgb*=1.-.21*shadow-.115*exp(-muscle*muscle/.00009);
          }
          fill=hand ? .3:mix(.3,.47,smoothstep(.655,.703,p.y));
        }else if(p.y>.026||(p.x>.27&&p.y>.012)){
          vec2 uv=vec2(rest.x+rest.z*.47,rest.y)*83.;
          float visible=1.-smoothstep(.28,.95,fwidth(uv.x)+fwidth(uv.y));
          vec2 cell=fract(uv+vec2(.5*mod(floor(uv.y),2.),0.))-.5;
          float pattern=visible*(1.-smoothstep(.055,.15,length(cell)));
          float weave=clamp(.66+4.7*luma,.54,1.08);
          // A curved back yoke and edge stitching follow the animated garment.
          float yoke=abs(p.y-.518+.25*p.x*p.x);
          if(p.z<-.1&&p.x<.229)weave*=.78+.22*smoothstep(.001,.004,yoke);
          if(p.x>.27&&p.y<.12)weave*=.78+.22*smoothstep(.001,.004,abs(p.y-.097));
          vec3 cotton=vec3(.89,.835,.743)*weave*(1.-.46*pattern);
          if(p.z>.04&&p.x<.015)cotton=vec3(.79,.74,.65)*(.9+.1*weave);
          if(p.z>.04&&abs(p.x-.015)<.0014)cotton*=.69;
          bool shirt=${home?"true":"(p.z>.001&&p.x<(p.y-.302)*.26)||(p.y>.641&&p.x<.073)"};
          diffuseColor.rgb=shirt?cotton:vec3(.05,.055,.068)*weave;
        }else{
          vec3 denim=vec3(.14,.139,.143)*clamp(.28+12.*luma,.33,1.57);
          diffuseColor.rgb=p.y<-.787&&base.r>base.b?vec3(.052,.033,.026)*(.29+6.*luma):denim;
        }
      }
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        if(p.y>.549&&p.y<.69&&p.z>.008&&p.x<.1){
          normal=nonPerturbedNormal;
        }
      `).replace("#include <opaque_fragment>",`
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,fill);
        #include <opaque_fragment>
      `);
  };
  return material;
}
