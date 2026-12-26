import * as T from "three";
import {canvasMap} from "./district.mjs";
import center from "../yerevan-center.json" with {type:"json"};

// Bake roof silhouettes, contact shade and trees once in local coordinates.
export function shadows(city){
  const map=city.own(canvasMap(1024,1024,g=>{
    g.translate(512,512);
    function stamp(points,dx,dz){
      g.beginPath();
      for(const [x,z] of points)g.lineTo(x+dx,z+dz);
      g.closePath();g.fill();
    }
    g.fillStyle="#0000008a";
    for(const b of center.buildings){
      const h=(b.levels||4)*3.5;
      g.shadowColor="#000000a8";g.shadowBlur=6;
      stamp(b.points,0,0);
      g.shadowBlur=2;
      for(let k=1;k<5;k++)stamp(b.points,-h*.13*k,h*.21*k);
    }
    g.shadowBlur=3;g.fillStyle="#0000008c";
    for(const {p:[x,z],kind} of center.fixtures){
      if(kind!=="tree")continue;
      g.beginPath();g.ellipse(x-1.9,z+3,2.2,4.6,.53,0,Math.PI*2);g.fill();
    }
  }));
  map.flipY=false;
  map.colorSpace=T.NoColorSpace;
  return map;
}
