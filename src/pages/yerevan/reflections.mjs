import * as T from "three";
import {Reflector} from "three/examples/jsm/objects/Reflector.js";

// One half-rate planar capture for all asphalt cells. Only the first visible
// patch requests a pass and the reflected camera never sees the road itself.
export function reflections(city){
  const surface=new Reflector(new T.PlaneGeometry(1,1),{
    textureWidth:512,textureHeight:320,multisample:0,clipBias:.0002
  });
  surface.rotation.x=-Math.PI/2;
  surface.position.y=.012;
  surface.updateMatrixWorld(true);
  const meshes=[];
  for(const cell of city.cells.values()){
    for(const m of cell.group.children)if(m.material===city.road)meshes.push(m);
  }
  let last=-Infinity;
  function render(renderer,scene,camera){
    const now=performance.now();
    if(now-last<32||camera.position.y<.1)return;
    last=now;
    const visible=meshes.filter(mesh=>mesh.visible);
    try{
      for(const mesh of visible)mesh.visible=false;
      surface.onBeforeRender(renderer,scene,camera);
    }finally{
      for(const mesh of visible)mesh.visible=true;
    }
  }
  for(const m of meshes)m.onBeforeRender=render;
  city.reflection=surface.material.uniforms;
  return ()=>{
    for(const m of meshes)m.onBeforeRender=T.Mesh.prototype.onBeforeRender;
    city.reflection=null;
    surface.dispose();
    surface.geometry.dispose();
  };
}
