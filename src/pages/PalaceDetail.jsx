import React,{useEffect,useMemo} from "react";
import * as T from "three";

function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)-1)/2147483646;
}

// A woven border with repeating diamond medallions, or cut limestone with
// staggered joints. Only the small repeating section is uploaded to the GPU.
function textile(rug){
  const random=randomStream(424);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=768;
  const ctx=canvas.getContext("2d");
  if(rug){
    ctx.fillStyle="#7d2331";ctx.fillRect(0,0,768,768);
    const diamond=(x,y,r,color)=>{
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.fill();
    };
    for(const edge of [0,768]){
      ctx.save();ctx.translate(edge,0);if(edge)ctx.scale(-1,1);
      for(const [x,w,color] of [[0,105,"#b48c55"],[5,95,"#381e29"],[13,79,"#b69763"],[17,71,"#1e343a"],[28,49,"#772833"]]){
        ctx.fillStyle=color;ctx.fillRect(x,0,w,768);
      }
      for(let y=24;y<768;y+=48){
        diamond(52,y,24,"#d9ae6c");diamond(52,y,15,"#364440");diamond(52,y,7,"#e7b580");
      }
      ctx.restore();
    }
    for(let i=0;i<10;i++)for(let j=0;j<12;j++){
      const x=135+i*55,y=j*64+(i%2?44:12);
      diamond(x,y,13,"#963b37");diamond(x,y,6,"#b55c45");
    }
  }else{
    ctx.fillStyle="#655f5a";ctx.fillRect(0,0,768,768);
    for(let r=0;r<8;r++)for(let i=-1;i<4;i++){
      const x=192*i+r%2*96,y=96*r;
      const grey=156+random()*42;
      ctx.fillStyle="rgb("+grey+","+(grey-5)+","+(grey-14)+")";
      ctx.fillRect(x+1,y+1,190,94);
      ctx.fillStyle="#ffffff66";ctx.fillRect(x+1,y+1,190,1.3);
      ctx.fillStyle="#30251c55";ctx.fillRect(x+1,y+93,190,2);
    }
  }
  const pixels=ctx.getImageData(0,0,768,768);
  for(let i=0;i<pixels.data.length;i+=4){
    const x=i/4%768,y=Math.floor(i/4/768);
    const shade=rug?1-.28*Math.pow(Math.abs(x-384)/384,2):
      .6+.31*Math.cos((x-384)/384*1.55)+.07*Math.sin(y*.008)+.025*Math.cos(x*.07+y*.03);
    const grain=(random()-.5)*(rug?36:23);
    for(let c=0;c<3;c++)pixels.data[i+c]=pixels.data[i+c]*shade+grain;
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(1,rug?18:6);
  map.anisotropy=4;
  return map;
}

// Crossed sprays of small leaves, drawn once per scene for both beds and trees.
function leafMap(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d");
  const rng=randomStream(873);
  ctx.translate(64,126);
  for(let i=-2;i<=2;i++){
    ctx.save();
    ctx.rotate(i*.48);
    ctx.strokeStyle="#776948";ctx.lineWidth=1.6;
    const h=65+rng()*51;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-h);ctx.stroke();
    for(let n=0;n<13;n++){
      ctx.save();
      ctx.translate(0,-h*(.1+.07*n));
      ctx.rotate((n%2?1:-1)*(.55+.87*rng()));
      ctx.fillStyle=["#89b884","#bccf84","#6fa978","#ffe5a3"][n%4];
      ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-9,-7,-4,-16,0,-21);
      ctx.bezierCurveTo(6,-12,8,-4,0,0);ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

function Details({shapes}){
  return Object.entries(shapes).map(([shape,items])=>
    <Batch key={shape} shape={shape} items={items}/>);
}
function Batch({shape,items}){
  const ref=React.useRef();
  const foliage=useMemo(()=>shape==="leaf"?leafMap():null,[shape]);
  useEffect(()=>()=>foliage?.dispose(),[foliage]);
  React.useLayoutEffect(()=>{
    const tint=new T.Color();
    items.forEach(([transform,color],i)=>{
      ref.current.setMatrixAt(i,transform);
      ref.current.setColorAt(i,tint.set(color));
    });
    ref.current.instanceMatrix.needsUpdate=true;
    ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  },[items]);
  return <instancedMesh ref={ref} args={[null,null,items.length]}>
    {shape==="box"?<boxGeometry/>:shape==="rod"?<cylinderGeometry args={[1,1,1,8]}/>:
      shape==="leaf"?<planeGeometry args={[2.6,2.8]}/>:<icosahedronGeometry args={[1,1]}/>}
    {foliage?<meshLambertMaterial map={foliage} alphaTest={.44} side={T.DoubleSide}/>:
      shape==="lamp"?<meshBasicMaterial toneMapped={false}/>:
      <meshStandardMaterial roughness={shape==="box" ? .55 : .87} metalness={shape==="rod" ? .38 : 0}/>}
  </instancedMesh>;
}
function builder(){
  const shapes={},item=new T.Object3D();
  function add(kind,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    item.position.set(x,y,z);
    item.rotation.set(rx,ry,rz,kind==="rod"?"YXZ":"XYZ");
    item.scale.set(w,h,d);
    item.updateMatrix();
    (shapes[kind]??=[]).push([item.matrix.clone(),color]);
  }
  return {shapes,add};
}
function gallery(){
  const {shapes,add}=builder();
  const gold="#c59454",bronze="#523826";
  for(const side of [-1,1]){
    for(const [y,w,h,tone] of [[.64,.075,.04,gold],[1.05,.12,.07,bronze],[1.1,.14,.025,gold],[3.52,.11,.06,gold],[4.01,.43,.06,bronze],[4.09,.44,.035,gold]]){
      add("box",tone,side*5.92,y,-22,w,h,56);
    }
    for(let z=4;z>-50;z-=2){
      for(const edge of [z-.91,z+.91])add("box","#9b7345",side*5.92,.85,edge,.045,.36,.028);
      for(const y of [.67,1.02])add("box","#a88355",side*5.92,y,z,.045,.022,1.84);
    }
    for(const z of [-46,-38,-30,-22,-14,-6,5]){
      for(const [y,r] of [[.44,.287],[.5,.28],[3.29,.239],[3.36,.247],[3.47,.32],[3.79,.34]])
        add("rod",gold,side*5.5,y,z,r,.047,r);
      for(let n=0;n<12;n++){
        const a=n*Math.PI/6;
        add("rod","#e5d3b7",side*5.5+Math.cos(a)*.23,1.94,z+Math.sin(a)*.23,.015,2.95,.015);
      }
    }
    for(let z=-46;z<6;z+=8){
      for(let i=1;i<=8;i++){
        const a=i*Math.PI/18;
        add("box",i%2?bronze:gold,side*5.875*Math.cos(a),3.65+5.875*Math.sin(a),z,.14,.085,.32,0,0,side*a);
      }
    }
    for(let n=0;n<8;n++){
      const x=side*(3.32+.35*n);
      add("box",bronze,x,2.36,-49.91,.086,4.72,.12);
      add("box",gold,x,2.36,-49.83,.018,4.68,.04);
      add("box",gold,x,2.36,-50.34,.018,4.68,.04);
    }
    for(const z of [-14,-30]){
      for(const x of [-1.1,1.1])add("rod",gold,x,.08,z+side*.26,.063,.14,.063);
      for(let i=-6;i<=6;i++)add("stud",gold,i*.19,.501,z+side*.405,.016,.016,.016);
    }
  }
  return shapes;
}

function garden(high){
  const {shapes,add}=builder(),rand=randomStream(7982);
  const angle=()=>rand()*Math.PI*2;
  const greens=["#163129","#234335","#293e28","#172f2e","#495935","#143b2d"];
  const pick=()=>greens[Math.floor(rand()*greens.length)];
  const flower=["#f3aeac","#fbe3ce","#ae2543","#cc5471","#8e2346"];
  const gold="#c29556";
  for(const side of [-1,1]){
    // The inner hedge and irregular sprays break up the silhouette of the beds.
    for(let i=0;i<(high?280:150);i++){
      const z=-50.5-22.8*rand(),x=side*(2.32+3.35*rand());
      add("tuft",pick(),x,.39+rand()*.13,z,.32+rand()*.16,.25+rand()*.2,.54,rand(),angle());
      for(let j=0;j<(high?13:6);j++){
        const a=angle(),r=rand()*.49;
        add("leaf",pick(),x+r*Math.sin(a),.64+rand()*.48,z+r*Math.cos(a),.14,.18,.045,rand()*1.3,a,.2);
      }
    }
    for(let i=0;i<385;i++){
      const x=side*(2.09+rand()*2.82),z=-50.6-rand()*22.4;
      const sway=angle(),y=.46+rand()*.23;
      add("leaf",pick(),x,y,z,.22,.28,.1,.29,sway,.13);
      if(i%4===0){
        const h=.35+rand()*.5;
        add("rod","#284a34",x,y+h*.5,z,.007,h,.007);
        for(let k=0;k<7;k++){
          add("leaf",pick(),x,y+k*h/8,z,.117,.12,.035,.72,sway+k*2.4);
        }
        add("bud",flower[i%5],x,y+h,z,.046,.073,.047,rand(),sway);
      }
    }
    for(let i=0;i<11;i++){
      const z=-51.7-i*2.1,x=side*(4.52+rand()*.59);
      const h=2.4+rand()*2;
      add("rod","#47372f",x,h/2,z,.087,h,.087);
      for(let j=0;j<8;j++){
        const a=angle(),r=.4+rand()*.75;
        const rise=.8+rand()*.45;
        add("rod","#4c3a32",x+.5*r*Math.sin(a),h-.86+rise*.5,z+.5*r*Math.cos(a),
          .035,Math.hypot(r,rise),.035,Math.atan2(r,rise),a);
        const cx=x+r*Math.sin(a),cy=h+rand()*.78,cz=z+r*Math.cos(a);
        add("tuft",pick(),cx,cy,cz,.66,.45+rand()*.36,.67,0,a,.3);
        for(let k=0;k<(high?60:22);k++){
          const b=angle(),f=rand()*2-1,radius=Math.sqrt(1-f*f);
          add("leaf",pick(),cx+Math.cos(b)*radius,cy+f*.78,cz+Math.sin(b)*radius,.18,.21,.09,rand()*2,b);
        }
      }
    }
    for(let z=-51;z>=-73;z-=3){
      const x=side*2.12;
      add("rod","#432f23",x,.56,z,.046,.95,.046);
      add("rod",gold,x,.95,z,.15,.08,.15);
      add("lamp","#ffe1a1",x,1.13,z,.102,.32,.102);
      for(let j=0;j<4;j++)add("rod","#392c29",x+.103*Math.sin(j*1.57),1.13,z+.103*Math.cos(j*1.57),.012,.33,.012);
      add("rod","#503229",x,1.32,z,.16,.068,.16);
      add("stud",gold,x,1.41,z,.057,.093,.057);
    }
  }
  for(const z of [-52,-61,-70]){
    for(let i=0;i<260;i++){
      const t=i/259*(Math.PI*2+5.1);
      const a=Math.min(Math.PI,Math.max(0,(t-2.55)*.5));
      const x=2*Math.cos(a)+rand()*.32-.16;
      const y=2.55+Math.sin(a)*2+(t<2.55?t-2.55:t>2.55+2*Math.PI?2.55+2*Math.PI-t:0);
      const depth=z+rand()*.32-.16;
      add("leaf",pick(),x,y,depth,.095,.23,.055,angle(),angle(),angle());
      if(i%4===0)add("stud",flower[i%5],x,y,depth+.1,.09,.08,.09);
      if(i%7===0)add("lamp","#ffdda1",x,y,depth+.19,.032,.032,.032);
    }
  }
  // A hill town below the terrace, behind the garden boundary.
  for(let i=0;i<290;i++){
    const x=rand()*130-65,z=-83-rand()*18;
    const h=1.6+rand()*2.6+Math.abs(x)*.17+1.15*Math.sin(x*.4);
    add("box","#20243e",x,h/2-1,z,2.3,h,2.4);
    for(let j=0;j<4;j++)add("lamp",rand()>.45?"#deb177":"#a27858",x+rand()-.5,h-1.45-rand()*.9,z+1.21,.105,.16,.04);
  }
  return shapes;
}

export default function PalaceDetail({high}){
  const interior=useMemo(gallery,[]);
  const exterior=useMemo(()=>garden(high),[high]);
  const rug=useMemo(()=>textile(true),[]);
  const stone=useMemo(()=>textile(false),[]);
  useEffect(()=>()=>{rug.dispose();stone.dispose()},[rug,stone]);
  return <>
    <Details shapes={interior}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.006,-22]}>
      <planeGeometry args={[3.15,55.96]}/>
      <meshStandardMaterial map={rug} roughness={.97}/>
    </mesh>
    <Details shapes={exterior}/>
    {[-1,1].map(side=><mesh key={side} position={[side*3.89,.195,-62]}>
      <boxGeometry args={[3.77,.04,23.45]}/>
      <meshStandardMaterial color="#192620" roughness={.93}/>
    </mesh>)}
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.013,-62]} receiveShadow>
      <planeGeometry args={[3.6,24]}/>
      <meshStandardMaterial map={stone} bumpMap={stone} bumpScale={.038} roughness={.68}/>
    </mesh>
  </>;
}
