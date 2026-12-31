import React,{useEffect,useMemo,useRef} from "react";
import {useFrame} from "@react-three/fiber";
import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {cars,classics} from "./vehicles.mjs";

const pi=Math.PI,sides=[-1,1];
const smooth=T.MathUtils.smoothstep;
function skin(rows){
  const vertices=rows.flat(2),indices=[],cols=rows[0].length;
  for(let r=1;r<rows.length;r++)for(let j=1;j<cols;j++){
    const i=r*cols+j;
    indices.push(i-cols-1,i-cols,i,i,i-1,i-cols-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
const series=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));

// Bake fixed details by finish rather than submitting every slat, seam and LED.
function batch(){
  const groups=new Map();
  function add(mat,g,p=[0,0,0],rot=[0,0,0]){
    g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p);
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(g);
  }
  const box=(m,p,d,r=0,rot)=>add(m,r?new RoundedBoxGeometry(...d,2,r):new T.BoxGeometry(...d),p,rot);
  function pipe(m,points,r,loop=false){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),loop);
    add(m,new T.TubeGeometry(curve,Math.max(6,points.length*2),r,6,loop));
  }
  function bake(){
    const root=new T.Group();
    for(const [mat,parts] of groups){
      const pieces=parts.map(g=>{
        g.deleteAttribute("uv");
        if(!g.index)return g;
        const p=g.toNonIndexed();g.dispose();return p;
      });
      const merged=mergeGeometries(pieces);
      pieces.forEach(g=>g.dispose());
      root.add(new T.Mesh(merged,mat));
    }
    return root;
  }
  return {add,box,pipe,bake};
}

function build(model,studio,finish){
  const id=model-classics.length;
  const {paint:color,height:h,width,length,radius:r,nose,belt:b,cabin}=cars[model];
  const hyper=id===0,boxy=id===3,wide=id===6,suv=boxy||id===4||id===5;
  const l=length/2,w=width/2,base=boxy?.32:suv?.225:hyper?.1:.15;
  const [a,f,k,d]=cabin.map(n=>n*l);
  const axle=l*(boxy?.646:hyper?.63:.595);
  const materials=[];
  function material(col,metalness,roughness,clearcoat=0){
    const m=new T.MeshPhysicalMaterial({color:col,metalness,roughness,clearcoat,clearcoatRoughness:.1,side:T.DoubleSide});
    if(!studio&&metalness>.25)m.onBeforeCompile=finish;
    materials.push(m);return m;
  }
  function glow(col){
    const m=new T.MeshBasicMaterial({color:col,toneMapped:false,side:T.DoubleSide});
    materials.push(m);return m;
  }
  const paint=material(color,hyper?.52:.62,hyper?.44:.21,hyper?.13:1);
  const chrome=material("#d6dfeb",.94,.16),rim=material("#697887",.87,.23);
  if(hyper){
    // Woven carbon pattern in local body coordinates, no external texture.
    paint.onBeforeCompile=shader=>{
      if(!studio)finish(shader);
      shader.vertexShader="varying vec3 weave;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n weave=position;");
      shader.fragmentShader="varying vec3 weave;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 uvCarbon=vec2(weave.x+weave.y,weave.z)*96.;
        float detail=1.-smoothstep(.3,1.,length(fwidth(uvCarbon)));
        diffuseColor.rgb*=.57+.21*detail*cos(uvCarbon.x*3.14)*cos(uvCarbon.y*3.14);`);
    };
  }
  const glass=material("#132335",.52,.087,1),black=material("#090d13",.32,.32);
  const tyre=material("#16171b",.04,.79),orange=glow("#ff711e"),led=glow("#e1f7ff"),red=glow("#ff1535");
  const brake=glow("#ff2521");
  for(const [name,m] of Object.entries({paint,chrome,rim,glass,tyre,wheelAccent:orange,led,tailLight:red,brakeLight:brake}))m.name=name;
  const {add,box,pipe,bake}=batch();
  const breadth=z=>w*(1-(boxy?.018:.136)*smooth(Math.abs(z/l),.74,1)
    -(boxy?0:wide?.072:.033)*Math.exp(-((z/.91)**2)));
  const belt=z=>b+(nose-b)*(1-smooth(z,-l,-l*.42))-(boxy?0:.062)*smooth(z/l,.72,1);
  const haunch=z=>Math.exp(-(((Math.abs(z)-axle)/.49)**2));
  const top=z=>belt(z)+(hyper?.105:wide?.069:.025)*haunch(z);
  const arch=z=>{
    const q=Math.abs(Math.abs(z)-axle),radius=r+.047;
    return q<radius?r+Math.sqrt(radius*radius-q*q):base;
  };
  const stations=series(112,t=>l*(2*t-1));
  for(const s of sides)for(const sign of sides)for(const delta of [-.003,.003])stations.push(s*axle+sign*(r+.047+delta));
  stations.sort((x,y)=>x-y);
  function section(z){
    const v=breadth(z),y=top(z),low=arch(z);
    const half=[
      [v*.94,low],[v*.998,low+.015],[v*.987,low+(y-low)*.41],
      [v,low+(y-low)*.78],[v*.985,y-.042],[v*.934,y],[v*.812,y+.014],
      [v*.752,belt(z)+.015],[v*.63,belt(z)+.035],[v*.53,belt(z)+.022]
    ];
    return [...half.map(([x,y])=>[-x,y,z]),[0,belt(z)+.044,z],...half.reverse().map(([x,y])=>[x,y,z])];
  }
  const panels=stations.map(section);
  for(const end of sides){
    for(const [inset,depth] of [[.015,.043],[.055,.072],[.104,.084]]){
      const row=section(end*l).map(([x,y,z])=>[x*(1-inset*.47),y+(belt(z)*.58-y)*inset*1.94,z+end*depth]);
      if(end===1)panels.push(row);else panels.unshift(row);
    }
  }
  add(paint,skin(panels));
  for(const z of [-l,l]){
    const edge=z<0?panels[0]:panels.at(-1);
    const row=[...edge,edge[0]];
    add(paint,skin([row,row.map(()=>[0,(belt(z)+base)/2,z])]));
  }
  box(black,[0,base+.05,0],[w*1.64,.09,l*1.89],.045);
  // Glazing and roof share their perimeter with the pillars.
  const roofWidth=w*(boxy?.935:hyper?.63:.746);
  const sill=w*(boxy?.956:.855);
  const cabinSteps=[a,a+.04,f-.14,f,f+.15,k-.1,k,k+.11,d-.03,d].sort((x,y)=>x-y);
  function cap(z){
    const t=Math.min(1,(z-a)/(f-a),(d-z)/(d-k));
    const rise=Math.max(0,t)*(2-Math.max(0,t))**(boxy?.05:.65);
    const width=T.MathUtils.lerp(sill,roofWidth,rise);
    const y=T.MathUtils.lerp(belt(z)+.043,h-.04,rise);
    return [[-sill,belt(z),z],[-width,y-.04,z],[-width*.93,y,z],[0,y+.039,z],[width*.93,y,z],[width,y-.04,z],[sill,belt(z),z]];
  }
  add(glass,skin(cabinSteps.map(cap)));
  add(paint,skin([f-.03,f+.09,k-.06,k+.03].map(z=>cap(z).slice(1,-1).map(([x,y])=>[x,y+.017,z]))));
  for(const s of sides){
    const edge=z=>cap(z)[s===1?5:1];
    pipe(paint,cabinSteps.map(edge),boxy?.047:.035);
    pipe(hyper?orange:chrome,cabinSteps.map(z=>[s*sill,belt(z)+.021,z]),hyper?.006:.011);
    for(const z of [wide||hyper?.41:.06,...(boxy?[1.17]:[])]){
      const high=edge(z);
      add(black,skin([-.047,.047].map(u=>[[s*(sill+.008),belt(z),z+u],[high[0]+s*.008,high[1],z+u]])));
    }
    add(paint,skin(cabinSteps.filter(z=>z>=k).map(z=>[edge(z),[s*(sill+.01),belt(z),Math.max(k-.08,z-.32)]])));
    box(paint,[s*(w+.038),b+.09,a+.33],[.237,.112,.186],.048);
    box(glass,[s*(w+.047),b+.086,a+.424],[.195,.084,.013],.005);
    box(black,[s*.937*w,b+.041,a+.34],[.19,.052,.076]);
    box(black,[s*w*.967,base+.042,0],[.087,.089,2*(axle-r)],.023);
    if(hyper){
      add(black,skin([[[s*w,.2,.83],[s*w,.71,.92]],[[s*w,.19,-.54],[s*w,.26,-.57]]]));
      pipe(orange,[[s*w,.18,-.8],[s*w,.18,.36],[s*w,.32,.85]],.008);
    }else{
      for(const z of wide?[.33]:[-.12,.81]){
        box(chrome,[s*breadth(z),b-.136,z],[.035,.032,.192],.015);
        pipe(black,[.2,.55,.8,.97].map(t=>[s*breadth(z+.18)*.997,base+(b-base)*t,z+.18]),.004);
      }
    }
    if(boxy||id===4)pipe(rim,[[s*.69,h-.053,f],[s*.69,h+.053,f+.18],[s*.69,h+.053,k-.18],[s*.69,h-.053,k]],.024);
    for(const e of sides){
      const z=e*axle;
      pipe(boxy||id===4?tyre:paint,series(28,t=>[s*w,r+(r+.049)*Math.sin(pi*t),z+(r+.049)*Math.cos(pi*t)]),boxy?.066:.022);
      if(boxy)box(paint,[s*w,r*2+.058,z],[.153,.109,.8],.044);
    }
    pipe(red,[[s*.14,b-.17,l+.096],[s*.62,b-.17,l+.096],[s*.84,b-.14,l+.057],[s*.92,b-.117,l-.18]],.027);
    box(black,[s*.55,base+.1,l+.09],[.42,.128,.06],.025);
    box(chrome,[s*.55,base+.095,l+.126],[.265,.074,.037],.025);
    box(black,[s*.55,base+.095,l+.143],[.23,.052,.019],.008);
  }
  box(brake,[0,b-.063,l+.092],[1.34,.024,.024]);
  box(black,[0,b-.38,l+.092],[.61,.176,.026],.012);
  if(boxy){
    add(tyre,new T.CylinderGeometry(.39,.39,.23,48),[0,1.04,l+.116],[pi/2,0,0]);
    add(paint,new T.CylinderGeometry(.34,.34,.04,48),[0,1.04,l+.23],[pi/2,0,0]);
  }
  // Front fascia: rounded grille surrounds, individual blades and running lights.
  const front=-l-.098,split=id===5||wide;
  const gy=boxy?.88:hyper?.28:nose*.665,gh=boxy?.49:hyper?.21:wide?.252:.355;
  const gw=split?.464:hyper?1.14:boxy?.995:1.06;
  for(const side of split?sides:[0]){
    const x=side*.247;
    box(black,[x,gy,front],[gw,gh,.065],Math.min(gh*.34,.102));
    const pow=t=>Math.sign(t)*Math.abs(t)**.52;
    const contour=series(39,t=>{
      const angle=t*2*pi*.975;
      return [x+pow(Math.sin(angle))*gw*.504,gy+pow(Math.cos(angle))*gh*.5,front-.027];
    });
    pipe(hyper||wide?rim:chrome,contour,.013,true);
    if(id===1||split){
      const count=split?7:16;
      for(let i=0;i<count;i++){
        const u=i/(count-1)-.5;
        box(wide?rim:chrome,[x+u*gw*.88,gy,front-.037],[.015,gh*(.93-u*u*.75),.013]);
      }
    }else if(boxy){
      for(let j=-2;j<=2;j++)box(rim,[0,gy+j*.083,front-.034],[.93,.021,.018]);
    }else if(!hyper){
      for(let i=-8;i<=8;i++)for(let j=-2;j<=2;j++){
        if(Math.abs(i)+Math.abs(j)>9)continue;
        const px=i*.056+(j%2)*.019;
        for(const angle of [0,pi/3,2*pi/3])box(chrome,[px,gy+j*.055,front-.037],[.007,.034,.009],0,[0,0,angle]);
      }
    }
  }
  box(paint,[0,base+.075,front+.022],[w*1.67,.128,.123],.04);
  box(black,[0,base,front+.014],[w*1.78,.059,.126],.02);
  for(const s of sides){
    const x=s*(boxy?.718:.689),y=nose-(boxy?.286:.095);
    box(black,[x,y,front],[boxy?.353:.397,boxy?.364:.135,.066],boxy?.06:.037,[0,0,s*.078]);
    if(boxy||wide){
      for(const shift of boxy?[0]:[-.083,.083]){
        add(led,new T.TorusGeometry(boxy?.129:.05,boxy?.015:.009,7,36),[x+shift,y,front-.041]);
      }
    }else{
      pipe(led,[[s*.517,y-.022,front-.041],[s*.622,y-.031,front-.044],[s*.837,y+.027,front-.042],[s*.867,y+.043,front-.014]],.012);
      for(let j=0;j<3;j++)box(led,[s*(.665+j*.065),y+.023,front-.039],[.036,.018,.01]);
    }
    box(black,[s*.705,base+.143,front-.016],[.305,.163,.077],.04);
    for(let j=0;j<3;j++)box(rim,[s*.705,base+.103+.04*j,front-.058],[.245,.009,.012]);
    if(hyper)pipe(orange,[[s*.47,.118,front-.04],[s*.82,.123,front-.044],[s*.907,.31,front+.09]],.009);
  }
  if(!boxy)for(const s of sides){
    // Creases along the hood and swept corner trim.
    pipe(paint,series(14,t=>{
      const z=-l+.04+(a+l-.1)*t;
      return [s*(.48+.19*t),belt(z)+.027,z];
    }),.012);
    pipe(black,[[s*.815,nose-.07,front],[s*.856,nose-.045,-l],[s*.908,nose,-l+.14]],.025);
  }
  const coach=bake();
  const wheel=batch();
  const disc=(m,radius,depth,x)=>wheel.add(m,new T.CylinderGeometry(radius,radius,depth,48),[x,0,0],[0,0,pi/2]);
  const ring=(m,radius,t,x)=>wheel.add(m,new T.TorusGeometry(radius,t,8,56),[x,0,0],[0,pi/2,0]);
  disc(tyre,r,.268,0);
  ring(tyre,r-.026,.026,.123);
  disc(black,r*.803,.017,.137);
  disc(rim,r*.648,.012,.15);
  ring(hyper?orange:chrome,r*.782,.009,.155);
  ring(black,r*.69,.011,.154);
  const count=hyper?5:boxy?6:wide?7:10;
  for(let i=0;i<count;i++){
    const a=i*2*pi/count;
    for(const sign of sides){
      const z=a+sign*.099;
      wheel.box(hyper&&sign===1?orange:chrome,[.166,r*.445*Math.cos(z),r*.445*Math.sin(z)],
        [.018,r*.673,hyper?.025:.015],0,[z+sign*.12,0,0]);
    }
    ring(tyre,r*.961,.004,-.1+i*.019);
  }
  disc(black,.078,.021,.18);disc(chrome,.04,.023,.189);
  const hub=wheel.bake();
  const wheels=new T.Group();
  for(const s of sides)for(const end of sides){
    const clone=hub.clone();
    clone.position.set(s*(w-.136),r,end*axle);
    clone.scale.x=s;
    wheels.add(clone);
  }
  return {coach,wheels,brake,dispose(){
    for(const root of [coach,hub])root.children.forEach(m=>m.geometry.dispose());
    materials.forEach(m=>m.dispose());
  }};
}

export function SignatureCar({model,driver,studio,finish,children}){
  const spec=cars[model];
  const unit=useMemo(()=>build(model,studio,finish),[model,studio,finish]);
  useEffect(()=>()=>unit.dispose(),[unit]);
  const tilt=useRef();
  useFrame((_,dt)=>{
    if(!driver||studio)return;
    const load=Math.min(Math.abs(driver.speed)/12,1);
    unit.brake.color.set(driver.brake?"#ff1e12":"#520c15");
    tilt.current.rotation.z=T.MathUtils.damp(tilt.current.rotation.z,(driver.steer||0)*load*.028,8,dt);
    tilt.current.rotation.x=T.MathUtils.damp(tilt.current.rotation.x,driver.brake?-.022*load:0,8,dt);
    for(const wheel of unit.wheels.children){
      wheel.rotation.order="YXZ";
      wheel.rotation.x-=driver.speed*dt/spec.radius;
      if(wheel.position.z<0)wheel.rotation.y=-(driver.steer||0)*.47+(driver.slip||0)*.9;
    }
  });
  return <>
    <group ref={tilt}>
      <primitive object={unit.coach}/>
      <group position={[0,spec.belt-.38,spec.length/2+.11]}>{children}</group>
    </group>
    <primitive object={unit.wheels}/>
    {!studio&&<mesh rotation-x={-pi/2} position-y={.044} scale={[1.15,2.5,1]}>
      <circleGeometry args={[1,36]}/><meshBasicMaterial color="#09080d" transparent opacity={.55} depthWrite={false}/>
    </mesh>}
  </>;
}
