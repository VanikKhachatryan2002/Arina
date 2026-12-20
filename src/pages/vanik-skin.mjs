// The original texture supplies cloth grain, shadows, hair and boot detail.
// Coordinates are taken before skinning so Vanik's features follow the rig.
export function vanikMaterial(source,home,portrait,blink){
  const material=source.clone();
  material.metalness=0;
  material.roughness=.94;
  material.normalScale.setScalar(.55);
  material.customProgramCacheKey=()=>home?"vanik-shirt":"vanik-coat";
  material.onBeforeCompile=shader=>{
    shader.uniforms.portraitMap={value:portrait};
    shader.uniforms.blink=blink;
    shader.vertexShader="attribute vec3 restPosition; varying vec3 rest;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>","#include <begin_vertex>\nrest=restPosition;");
    shader.fragmentShader="varying vec3 rest; uniform sampler2D portraitMap; uniform float blink;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`#include <map_fragment>
      vec3 p=vec3(abs(rest.x),rest.yz);
      vec3 base=diffuseColor.rgb;
      float luma=dot(base,vec3(.299,.587,.114));
      vec3 skin=vec3(.52,.282,.194);
      float fill=0.;
      if(p.y>.692){
      // Align the pupils, nose and mouth using the roll of the original photograph.
      vec2 local=vec2(rest.x,.817-p.y);
      local.y-=.004*smoothstep(.042,.072,local.y);
      local.x+=.003*smoothstep(.018,.065,local.y);
      vec2 atEye=vec2(abs(local.x)-.0315,local.y);
      float lid=1.-smoothstep(.011,.018,abs(atEye.x));
      local.y=mix(local.y,local.y<0.?-.008:.008,blink*lid*(1.-smoothstep(.005,.011,abs(local.y))));
      // Leave a small opening at the centre and lift the corners slightly,
      // preserving the asymmetry of the album portrait.
      float lipX=abs(local.x-.002);
      float lipArea=(1.-smoothstep(.018,.033,lipX))*(1.-smoothstep(.007,.022,abs(local.y-.068)));
      float seam=.069+.0006*sin(local.x*148.)-.0016*smoothstep(.008,.028,lipX);
      float separation=local.y-seam;
      float mouthWidth=1.-smoothstep(.012,.024,lipX);
      float original=.072-.005*smoothstep(.008,.027,lipX);
      float opening=.00135*(1.-smoothstep(.003,.013,lipX));
      float lipEdge=original+mix(-.0043,.0052,smoothstep(-opening-.0002,opening+.0002,separation))*mouthWidth;
      local.y=mix(local.y,lipEdge+.85*separation,lipArea);
      vec2 samplePoint=vec2(565.,495.)+mat2(.98,.2,-.2,.98)*local*1910.;
      vec3 portrait=texture2D(portraitMap,vec2(samplePoint.x/960.,1.-samplePoint.y/1280.),-.45-2.*lipArea).rgb;
      float cupid=.0048+.0015*exp(-pow(abs(lipX-.006)/.004,2.));
      float upper=(1.-smoothstep(cupid-.002,cupid+.001,-separation))
        *(1.-smoothstep(.0,.001,separation))*(1.-smoothstep(.012,.027,lipX));
      portrait*=mix(vec3(1.),vec3(.81,.66,.62),upper);
      float lipShadow=(1.-smoothstep(.00045,.00155,abs(separation)))*lipArea;
      portrait=mix(portrait,vec3(.085,.027,.02),.74*lipShadow*(1.-opening*650.));
      float brows=(1.-smoothstep(.003,.011,abs(local.y+.012+.004*cos(90.*(abs(local.x)-.033)))))
        *smoothstep(.006,.018,abs(local.x))*(1.-smoothstep(.043,.057,abs(local.x)));
      portrait*=1.-.23*brows;
      float exposure=mix(1.15,.84,smoothstep(-.049,.051,local.x));
      float edge=.068-.023*smoothstep(.834,.872,p.y)-.033*(1.-smoothstep(.699,.752,p.y));
      float face=smoothstep(.042,.084,p.z)*(1.-smoothstep(edge-.018,edge,p.x))
        *smoothstep(.692,.725,p.y)*(1.-smoothstep(.872,.885,p.y));
      vec3 tone=mix(skin*mix(1.,clamp(.6+luma,.64,1.11),smoothstep(.692,.723,p.y)),portrait*vec3(.92,.86,.81)*exposure,face);
      float grain=fract(sin(dot(floor(rest.xy*1240.),vec2(21.71,73.53)))*34758.);
      float stubble=(1.-smoothstep(.733,.762,p.y-.026*smoothstep(.023,.07,p.x)))*smoothstep(.697,.72,p.y)*smoothstep(.015,.06,p.z);
      tone*=1.-stubble*(.04+.17*grain);
      float crown=smoothstep(.847,.884,p.y);
      float sides=(1.-smoothstep(.038,.084,p.z))*smoothstep(.778,.832,p.y);
      float nape=(1.-smoothstep(-.059,-.018,p.z))*smoothstep(.718,.76,p.y+.008*grain);
      float scalp=max(crown,max(sides,nape));
      float hair=scalp*(1.-smoothstep(.15,.48,base.g));
      hair=max(hair,smoothstep(.884,.899,p.y));
      vec3 black=vec3(.011,.01,.012)*(.42+7.4*luma+.16*grain);
      diffuseColor.rgb=mix(tone,black,hair);
      fill=.31*(1.-hair);
      }else{
        bool hand=p.x>.268&&p.y<.065&&p.y>-.194&&base.r>base.b*1.12;
        float neckLine=.69-.154*(1.-smoothstep(.0,.071,p.x))*smoothstep(-.008,.018,p.z);
        bool neck=p.y>neckLine;
        if(hand||neck){
          diffuseColor.rgb=skin*(hand?clamp(.6+luma,.65,1.1):mix(.81,1.,smoothstep(.546,.692,p.y)));
          fill=.3;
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
          bool shirt=${home?"true":"p.z>.001&&p.x<(p.y-.302)*.275"};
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
