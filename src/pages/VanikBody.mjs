import * as THREE from "three";
import {vanikMaterial} from "./vanik-skin.mjs";

const smooth=THREE.MathUtils.smoothstep;

// The GLB is a static clothed model. Keep its UVs and normal maps, but bind
// the body and the outfit to the same skeleton in the model's rest space.
export function vanikBody(source,home,portrait){
  const geometry=source.geometry.clone();
  const bones=[];
  function bone(parent,x,y,z){
    const b=new THREE.Bone();
    b.position.set(x,y,z);
    parent?.add(b);
    bones.push(b);
    return b;
  }
  const root=bone(null,0,0,0);
  const neck=bone(root,0,.673,-.018);
  const limbs=[-1,1,-1,1].map((s,i)=>{
    const leg=i<2;
    const upper=leg?bone(root,s*.103,.007,-.038):bone(root,s*.205,.51,-.076);
    const lower=leg?bone(upper,s*.039,-.465,-.008):bone(upper,s*.097,-.284,.008);
    return {upper,lower};
  });
  const p=geometry.attributes.position;
  const indices=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
  const rest=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x);
    const arm=y>-.19&&ax>.184+.145*Math.max(0,.415-y);
    const {upper,lower}=limbs[(x>0?1:0)+(arm?2:0)];
    const head=smooth(y,.611,.704);
    const bend=arm?1-smooth(y,.162,.287):1-smooth(y,-.54,-.378);
    const reach=arm?1-smooth(y,.389,.573):1-smooth(y,-.146,.032);
    indices.set([0,1,bones.indexOf(upper),bones.indexOf(lower)],4*i);
    weights.set([(1-head)*(1-reach),head,reach*(1-bend),reach*bend],4*i);
    rest.set([x,y,z],3*i);
    // Smooth out the old Henley placket beneath the new open neckline.
    if(y>.54&&y<.692&&ax<.092&&z>.01){
      const normal=new THREE.Vector3(x*8,.25+.48*smooth(y,.54,.625)-.53*smooth(y,.625,.68),1).normalize();
      geometry.attributes.normal.setXYZ(i,...normal);
    }

    // Broader temples, tapered jaw, slightly recessed chin and a straighter
    // nasal bridge. Blend into the neck without a separate head attachment.
    const front=smooth(z,.03,.096);
    const chin=Math.exp(-(((y-.712)/.031)**2))*front;
    const bridge=Math.exp(-(((y-.798)/.018)**2+(x/.013)**2))*front;
    const jacket=home?0:smooth(y,.002,.052)*(1-smooth(y,.545,.63));
    const width=1+.064*head-.06*chin-.05*smooth(y,.19,.48)*(1-head);
    const drop=arm?0:(1-smooth(y,.044,.152))*smooth(y,.012,.032);
    p.setXYZ(i,x*width+Math.sign(x)*jacket*(arm ? .005:.009),
      y-.013*head-drop*(home ? .016:.08),z-.012*chin+.004*bridge+jacket*.011*Math.sign(z));
  }
  geometry.setAttribute("restPosition",new THREE.BufferAttribute(rest,3));
  geometry.setAttribute("skinIndex",new THREE.BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
  // Partition the original triangles at the collar and hem without duplicating vertex buffers.
  const parts=[[],[]];
  const faces=geometry.index.array;
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2];
    const y=(rest[a*3+1]+rest[b*3+1]+rest[c*3+1])/3;
    parts[y>.022&&y<.655?1:0].push(a,b,c);
  }
  const mesh=new THREE.Group();
  mesh.add(root);
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones);
  const blink={value:0};
  const material=vanikMaterial(source.material,home,portrait,blink);
  parts.forEach((faces,i)=>{
    const part=new THREE.BufferGeometry();
    for(const [key,value] of Object.entries(geometry.attributes))part.setAttribute(key,value);
    part.setIndex(faces);
    const skin=new THREE.SkinnedMesh(part,material);
    skin.name=i?"Vanik outfit":"Vanik";
    skin.bind(skeleton,new THREE.Matrix4());
    skin.castShadow=true;skin.frustumCulled=false;
    mesh.add(skin);
  });
  function dispose(){
    mesh.children.forEach(child=>child.geometry?.dispose());
    skeleton.dispose();material.dispose();
  }
  return {mesh,limbs,neck,blink,dispose};
}
