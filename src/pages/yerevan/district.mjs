import * as T from "three";

export function seeded(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}

export function canvasMap(width,height,draw){
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  draw(canvas.getContext("2d"),width,height);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

// All static objects live in metre-based cells. Geometry and materials are
// owned here, including textures referenced by multiple shader uniforms.
export class District {
  constructor(){
    this.cells=new Map();
    this.resources=new Set();
    this.color=new T.Color();
    this.boxShape=this.own(new T.BoxGeometry());
    this.roundShape=this.own(new T.CylinderGeometry(1,1,1,10));
  }
  own(resource){
    this.resources.add(resource);
    return resource;
  }
  cell(x,z){
    const i=Math.floor(x/96),j=Math.floor(z/96),key=i+":"+j;
    if(!this.cells.has(key)){
      this.cells.set(key,{x:i*96+48,z:j*96+48,group:new T.Group(),batches:new Map(),instances:new Map()});
    }
    return this.cells.get(key);
  }
  // The front of a bay is local +Z. Rotation is around world Y.
  instance(shape,material,x,y,z,w,h,d,yaw,color,range=0){
    const cell=this.cell(x,z),key=shape.uuid+material.uuid+":"+range;
    if(!cell.instances.has(key))cell.instances.set(key,{shape,material,range,rows:[]});
    cell.instances.get(key).rows.push([x,y,z,w,h,d,yaw,color]);
  }
  box(...args){this.instance(this.boxShape,...args)}
  cylinder(material,x,y,z,r,h,color,range){
    this.instance(this.roundShape,material,x,y,z,r,h,r,0,color,range);
  }
  quad(material,a,b,c,d,tint,u=1,v=1,left=0,bottom=0,range=0){
    const cell=this.cell(a[0],a[2]),key=material.uuid+":"+range;
    if(!cell.batches.has(key))cell.batches.set(key,{material,range,pos:[],uv:[],rgb:[],idx:[]});
    const q=cell.batches.get(key),i=q.pos.length/3;
    q.pos.push(...a,...b,...c,...d);
    q.uv.push(left,bottom,left+u,bottom,left+u,bottom+v,left,bottom+v);
    this.color.set(tint);
    for(let k=0;k<4;k++)q.rgb.push(this.color.r,this.color.g,this.color.b);
    q.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  finish(){
    const transform=new T.Object3D();
    for(const cell of this.cells.values()){
      for(const {shape,material,rows,range} of cell.instances.values()){
        const m=new T.InstancedMesh(shape,material,rows.length);
        rows.forEach(([x,y,z,w,h,d,yaw,color],i)=>{
          transform.position.set(x,y,z);
          transform.rotation.y=yaw;
          transform.scale.set(w,h,d);
          transform.updateMatrix();
          m.setMatrixAt(i,transform.matrix);
          m.setColorAt(i,this.color.set(color));
        });
        m.computeBoundingSphere();
        m.userData.range=range;
        cell.group.add(this.own(m));
      }
      for(const {pos,uv,rgb,idx,material,range} of cell.batches.values()){
        const g=this.own(new T.BufferGeometry());
        g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
        g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
        g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        g.setIndex(idx);
        g.computeVertexNormals();
        g.computeBoundingSphere();
        const mesh=new T.Mesh(g,material);
        mesh.userData.range=range;
        cell.group.add(mesh);
      }
      cell.instances.clear();
      cell.batches.clear();
    }
    this.root=new T.Group();
    return this;
  }
  update(camera,range){
    for(const cell of this.cells.values()){
      const distance=Math.hypot(camera.position.x-cell.x,camera.position.z-cell.z);
      const wanted=distance<range+70;
      if(wanted&&!cell.group.parent)this.root.add(cell.group);
      if(!wanted&&cell.group.parent)this.root.remove(cell.group);
      if(wanted)for(const mesh of cell.group.children){
        mesh.visible=!mesh.userData.range||distance<mesh.userData.range+70;
      }
    }
  }
  dispose(){
    for(const resource of this.resources)resource.dispose();
  }
}
