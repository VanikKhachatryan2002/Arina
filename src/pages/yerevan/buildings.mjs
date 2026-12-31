import * as T from "three";
import {galleryFront} from "../yerevan-places.mjs";
import {District,seeded,canvasMap} from "./district.mjs";
import {government,museum,masonry} from "./landmarks.mjs";
import {facade} from "./facade.mjs";
import {cinemaBay} from "./aznavour.mjs";
import north from "../abovyan-north.json" with {type:"json"};
import center from "../yerevan-center.json" with {type:"json"};

// OSM way IDs. Art direction and estimated dimensions stay outside the database.
const landmarks=new Map([
  // Abovyan: estimated winter palette from the street-level references.
  [226353686,{color:"#ac5739"}],
  [532580281,{color:"#bc6547"}],
  [1059080988,{color:"#a05237"}],
  [475880213,{color:"#623e39"}],
  [475896784,{color:"#e0ab7b"}],
  [532583284,{color:"#bcb4a1"}],
  [31623414,{height:17.8,color:"#b49464"}],
  [167997257,{height:28,color:"#e2b484"}],
  [31664493,{style:"government",height:21.6}],
  [31623413,{style:"gallery",height:22,color:"#e5c5a3"}],
  [31854855,{style:"hotel",height:23,color:"#da997d"}],
  [31624091,{style:"ministry",height:23}],
  [482593803,{style:"government",height:20,color:"#d39a73"}],
]);
const tuff=["#d49a86","#b86a58","#dca996","#be806c","#705957","#e2be99"];
const trim="#f6cda5",basalt="#504342";
const replacements=import.meta.glob("../../assets/yerevan/*.{glb,gltf}",{query:"?url",import:"default"});
export const key=([x,z])=>Math.round(x)+","+Math.round(z);
function modelId(path){return Number(path.split("/").pop().split(".")[0])}
const outlines=[...center.buildings,...north.buildings];
export const detailed=new Set(outlines.map(b=>key(b.points[0])));
// Tufenkian, OSM way 224539908 in the original map cache.
detailed.add(key([-308,-116]));

function bayFrame(city,x,z,yaw){
  const dx=Math.cos(yaw),dz=-Math.sin(yaw);
  function point(u,y,v){
    return [x+dx*u-dz*v,y,z+dz*u+dx*v];
  }
  function box(u,y,v,w,h,d,color,range=0,tilt=0){
    city.box(city.stone,...point(u,y,v),w,h,d,yaw+tilt,color,range);
  }
  function face(mat,left,right,base,top,depth,color,tile){
    const uv=tile===undefined?[1,1]:[.249,.498,(tile%4)*.25+.0005,tile<4?.501:.001];
    city.quad(mat,point(left,base,depth),point(right,base,depth),point(right,top,depth),point(left,top,depth),color,...uv);
  }
  function arch(u,y,r,thickness,v){
    for(let i=0;i<16;i++){
      const at=(k,t)=>point(u+Math.cos(k*Math.PI/16)*t,y+Math.sin(k*Math.PI/16)*t,v);
      city.quad(city.detail,at(i,r),at(i,r+thickness),at(i+1,r+thickness),at(i+1,r),i%2?"#ecc09a":"#ffd7aa");
    }
  }
  return {box,point,face,arch,yaw};
}

function frontage(city,w){
  const {id,points,levels,color}=w,spec=landmarks.get(id);
  const style=spec?.style,rand=seeded(id),floors=levels||4;
  const h=spec?.height||floors*3.55+.5;
  const stone=spec?.color||color||tuff[Math.floor(rand()*tuff.length)];
  const area=points.slice(1).reduce((sum,[x,z],i)=>sum+points[i][0]*z-x*points[i][1],0);
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i];
    const size=Math.hypot(a-x,b-z);
    if(size<.1)continue;
    // The clock block supplies both sides of this corner.
    if(id===31664493&&i>=30&&i<=33)continue;
    // Orient the outward normal consistently for both OSM winding orders.
    const yaw=Math.atan2(z-b,a-x)+(area>0?Math.PI:0);
    const {box,face,arch,point}=bayFrame(city,(x+a)/2,(z+b)/2,yaw);
    if(id===31623414&&i>=11&&i<=15){
      cinemaBay(city,bayFrame(city,(x+a)/2,(z+b)/2,yaw),i,size);
      continue;
    }
    const half=size/2,grand=style&&size>3.4;
    const bays=Math.max(1,Math.round(size/(grand?5.3:3.8))),width=size/bays;
    const ground=grand?9.4:floors===1?h:Math.min(4.65,h*.59);
    const count=grand?3:Math.max(0,floors-1);
    const shop=!style&&size>5.8&&h>=3.25;
    const hotel=style==="hotel";
    const arcade=grand&&(!hotel||i<15||i>22);
    if(!style&&size>6&&h<9){
      // Recessed shop plinth and cornice. Keep it inside the frontage.
      box(0,.35,.12,size,.45,.4,basalt,124);
      box(0,ground-.1,.21,size,.24,.65,trim,125);
      for(let j=0;j<bays;j++)box(j*width-half,.5*ground,.16,.14,ground,.4,basalt,105);
    }
    if(!style&&size>6&&floors===1){
      for(let j=0;j<bays;j++){
        const u=(j+.5)*width-half;
        box(u,ground-.45,.72,width*.9,.16,1.5,id%2?"#373239":"#50232e",92);
        box(u,ground-.6,1.42,width*.9,.26,.1,id%2?"#57363a":"#733120",92);
      }
    }
    if(grand&&size>6){
      for(let k=0;k<Math.round(size/5);k++){
        const u=-half+(k+.5)*size/Math.round(size/5);
        const [x,,z]=point(u,.5,.48);
        city.box(city.lit,x,.36,z,.43,.36,.51,yaw,"#ffd893",150);
      }
    }
    if(size<1.8||h<3.25){
      face(city.detail,-half,half,0,h,0,stone);
      continue;
    }
    box(0,h,0,size+.16,.52,.78,style?trim:stone);
    box(0,h-.44,.07,size,.33,.44,"#79504b");
    box(0,.29,0,size,.58,.55,basalt,145);
    box(0,ground,0,size,.34,.79,trim,150);
    for(let j=0;j<bays;j++){
      const l=j*width-half,r=l+width,u=l+width/2;
      const display=shop&&(j+id)%3!==0;
      if(grand&&arcade){
        const py=ground*.555,r=width*.304;
        if(id===31664493||id===482593803){
          city.box(city.flood,...point(u,h-.57,.77),width,.155,.09,yaw,"white",195);
          for(let k=0;k<10;k++){
            const drop=.14+.29*(.5+.5*Math.sin((u+k)*43));
            city.box(city.flood,...point(l+width*(k+.5)/10,h-.6-drop*.5,.77),.053,drop,.055,yaw,"white",195);
          }
        }
        // Narrow continuous reveal lighting is drawn in a single batch.
        for(let t=0;t<16;t++){
          const q=(k,v)=>point(u+Math.cos(k*Math.PI/16)*v,py+Math.sin(k*Math.PI/16)*v,.34);
          city.quad(city.glass,q(t,r+.02),q(t,r+.12),q(t+1,r+.12),q(t+1,r+.02),"#ffda8e");
        }
      }
      const lower=arcade?0:display?4+Math.floor(j/3+id)%2:6;
      face(city.facade,l,r,0,ground,0,stone,lower);
      if(grand&&width>2.8){
        for(let level=0;level<2;level++){
          const y=ground+(h-ground)*level*.5,span=(h-ground)*.5;
          face(city.facade,l,r,y,y+span,.09,stone,level?6:1);
        }
      }
      const dh=count?(h-ground)/count:0;
      for(let k=0;k<count&&!(grand&&width>2.8);k++){
        const tile=k===count-1&&grand?6:rand()<.39?2:rand()<.55?3:7;
        face(city.facade,l,r,ground+dh*k,ground+dh*(k+1),0,stone,tile);
      }
      if((id===226353686||id===532580281||id===475880213)&&size>7){
        box(u,ground-.26,.21,width,.34,.55,"#51352d",135);
        box(u,h-.24,.41,width,.24,.41,"#9f704f",135);
        // Dark tuff shop surrounds and narrow wrought iron balcony rails.
        box(l,ground*.48,.19,.38,ground,.4,"#553b37",135);
        if(j%2===0){
          box(u,ground+.09,.4,width*.89,.15,.95,"#594445",128);
          box(u,ground+.94,.85,width*.9,.061,.08,"#352a29",110);
          for(let k=-4;k<=4;k++)box(u+k*width*.105,ground+.5,.85,.037,.83,.044,"#32262a",86);
        }
        if(j%3===1)box(u,ground-.79,.52,width*.83,.15,1.12,"#813234",118);
      }else if(arcade){
        const radius=width*.304;
        arch(u,ground*.555,radius,.25,.09);
        box(u,.36,.3,width*.66,.52,.78,basalt,144);
        // Deep paired stone piers with light fittings in the reveals.
        box(l,ground*.28,.34,.58,ground*.56,.81,"#ab6d54",150);
        box(l,ground*.3,.77,.13,ground*.53,.13,"#ffdfa9",142);
        box(l,ground-.67,.33,.79,.74,.73,trim,144);
        box(l,ground-.67,.72,.35,.35,.07,"#955342",144,Math.PI/4);
        city.cylinder(city.stone,...point(l,.55*ground*.5,.23),.325,ground*.55,trim,165);
        for(const y of [.57,ground*.55])box(l,y,.26,1,.48,.98,trim,165);
        box(l,h/2+ground/2,.13,.42,h-ground,.38,stone,145);
        box(u,ground+1,.12,width*.89,.12,.26,"#7a453d",125);
      }else if(shop&&j%3===1){
        box(u,ground-.9,.45,width*.96,.18,1.08,id%2?"#62373c":"#214243",100);
        if(floors>1){
          box(u,ground+.25,.49,width*.9,.2,1.28,"#caaa92",110);
          for(let k=-5;k<=5;k++)box(u+width*k*.08,ground+.77,1.06,.035,.91,.045,"#232331",85);
          box(u,ground+1.22,1.06,width*.87,.07,.06,"#272330",100);
        }
      }
    }
    if(grand){
      box(0,h+.52,0,size+.18,.55,1.22,trim);
      for(let t=-half+.25;t<half;t+=.82)box(t,h-.26,.4,.32,.56,.44,trim,128);
      if(style==="hotel"&&i===26)box(0,ground+.66,.31,size,.18,.8,trim);
    }
  }
  const outline=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
  const roof=city.own(new T.ShapeGeometry(outline));
  roof.rotateX(-Math.PI/2);
  const mesh=new T.Mesh(roof,city.roof);
  mesh.position.y=h-.04;
  city.cell(...points[0]).group.add(mesh);
  if(id===31664493)government(city,bayFrame(city,-105.82,-16.15,.91));
  if(id===31623413)museum(city,bayFrame(city,galleryFront.x,galleryFront.z,galleryFront.yaw));
}

export function buildings(city){
  city.tuff=masonry(city);
  city.flood=city.own(new T.MeshLambertMaterial({color:"#ffd4a2",emissive:"#ffb14b"}));
  city.glass=city.own(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  city.facade=facade(city);
  city.stone=city.own(new T.MeshLambertMaterial());
  city.detail=city.own(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
  city.facade.onBeforeCompile=shader=>{
    shader.uniforms.dusk=city.night;
    shader.vertexShader="varying vec3 stonePos;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      stonePos=position;`);
    shader.fragmentShader="uniform float dusk; varying vec3 stonePos;\n"+shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec2 bay=fract(vMapUv*vec2(4.,2.));
      float inset=1.-smoothstep(.1,.48,abs(bay.x-.5));
      float wash=pow(1.-bay.y,2.)*(1.-.85*inset);
      float arc=1.-smoothstep(0.,.54,abs(bay.y-.52));
      float base=smoothstep(0.,2.2,stonePos.y);
      outgoingLight*=.57+.43*base;
      outgoingLight+=dusk*diffuseColor.rgb*vec3(1.,.54,.18)*(.13+1.3*wash+.38*arc);
      #include <opaque_fragment>`);
  };
  city.roof=city.own(new T.MeshLambertMaterial({color:"#67555a",side:T.DoubleSide}));
  city.models=new Map();
  const ids=new Set(Object.keys(replacements).map(modelId));
  for(const building of outlines){
    if(!ids.has(building.id)){frontage(city,building);continue}
    const local=new District();
    Object.assign(local,{flood:city.flood,tuff:city.tuff,glass:city.glass,lit:city.lit,stone:city.stone,facade:city.facade,detail:city.detail,roof:city.roof});
    frontage(local,building);
    if(local.curtain)city.curtain=local.curtain;
    local.finish();
    const group=new T.Group();
    for(const cell of local.cells.values())group.add(cell.group);
    city.cell(...building.points[0]).group.add(group);
    city.models.set(building.id,group);
    city.own(local);
  }
}

// Optional surveyed replacements use local metre coordinates, with the
// model origin at the first OSM vertex and north along +Z.
// Existing generated buildings cover the time spent loading a cell, or an
// invalid custom file. The rest of the district can be explored immediately.
export function loadModels(city,renderer){
  const entries=Object.entries(replacements);
  if(!entries.length)return;
  let active=true,ktx,loader;
  const detach=[];
  async function init(){
    const [{GLTFLoader},{KTX2Loader},{MeshoptDecoder},{default:js},{default:wasm}]=await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      import("three/examples/jsm/loaders/KTX2Loader.js"),
      import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      import("three/examples/jsm/libs/basis/basis_transcoder.js?url"),
      import("three/examples/jsm/libs/basis/basis_transcoder.wasm?url")
    ]);
    if(!active)return;
    const manager=new T.LoadingManager();
    manager.setURLModifier(url=>{
      if(url==="basis/basis_transcoder.js")return js;
      if(url==="basis/basis_transcoder.wasm")return wasm;
      return url;
    });
    ktx=new KTX2Loader(manager).setTranscoderPath("basis/").detectSupport(renderer);
    return new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  }
  for(const [path,resolve] of entries){
    const id=modelId(path);
    const building=outlines.find(w=>w.id===id);
    if(!building)continue;
    const fallback=city.models.get(id);
    const [x,z]=building.points[0];
    const group=city.cell(x,z).group;
    async function attach(){
      group.removeEventListener("added",attach);
      try{
        loader??=init();
        const reader=await loader;
        if(!active)return;
        const {scene}=await reader.loadAsync(await resolve());
        const resources=new Set();
        scene.traverse(o=>{
          if(o.geometry)resources.add(o.geometry);
          for(const m of [o.material].flat().filter(Boolean)){
            resources.add(m);
            for(const tex of Object.values(m))if(tex?.isTexture)resources.add(tex);
          }
        });
        for(const item of resources){
          if(active)city.own(item);
          else item.dispose();
        }
        if(!active)return;
        scene.position.set(x,0,z);
        group.remove(fallback);
        group.add(scene);
      }catch(error){
        if(active)console.warn("Yerevan model",id,error);
      }
    }
    if(group.parent)attach();
    else group.addEventListener("added",attach);
    detach.push(()=>group.removeEventListener("added",attach));
  }
  return ()=>{
    active=false;
    for(const off of detach)off();
    ktx?.dispose();
  };
}
