import * as THREE from "three";
import {vanikMaterial} from "./vanik-skin.mjs";

const smooth=THREE.MathUtils.smoothstep;

// Shape the cloth and its separate seams in the same rest space (metres).
// The shoulders carry the sleeves outward, without scaling the hands.
export function athleticFit(x,y,z){
  const ax=Math.abs(x),side=Math.sign(x);
  const chest=smooth(y,.21,.43)*(1-smooth(y,.52,.645));
  const waist=smooth(y,.02,.166)*(1-smooth(y,.166,.36));
  const shoulder=smooth(y,.33,.51)*(1-smooth(y,.59,.67));
  const sleeve=smooth(ax,.15+.19*Math.max(0,.4-y),.218+.19*Math.max(0,.4-y))*smooth(y,-.19,-.04);
  const biceps=smooth(y,.224,.346)*(1-smooth(y,.458,.558));
  const armCentre=.217+.33*Math.max(0,.47-y);
  const deltoid=shoulder*smooth(ax,.062,.22);
  const lateral=ax*(.065*chest-.074*waist)+.01*deltoid;
  const arm=.013*shoulder+.003*biceps+.003*smooth(y,-.14,.18)
    +(ax-armCentre)*(.06*biceps+.04*shoulder);
  const front=smooth(z,-.07,.07);
  const pec=.019+.007*smooth(ax,0,.092);
  const torso=(front*pec-.009*(1-front))*chest-(front-.5)*.025*waist;
  const armDepth=(z+.078)*(.117*biceps+.055*shoulder);
  const thigh=smooth(-y,.05,.17)*(1-smooth(-y,.25,.43))*(1-smooth(ax,.215,.27));
  return [x+side*(lateral*(1-sleeve)+arm*sleeve+.08*(ax-.13)*thigh),
    y+.008*deltoid,
    z+torso*(1-sleeve)+armDepth*sleeve+.075*(z+.04)*thigh];
}

// The GLB is a static clothed model. Keep its UVs and normal maps, but bind
// the body and the outfit to the same skeleton in the model's rest space.
export function vanikBody(source,home){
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
    const upper=leg?bone(root,s*.103,.007,-.038):bone(root,s*.22,.518,-.076);
    const lower=leg?bone(upper,s*.039,-.465,-.008):bone(upper,s*.082,-.292,.008);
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

    // Fold the original chin and jaw into a tapered neck. Keep the
    // cross-section below the ear, inside the new skull, as the head turns.
    const throat=smooth(y,.656,.692);
    const taper=smooth(y,.69,.73);
    const jacket=home?0:smooth(y,.002,.052)*(1-smooth(y,.545,.63));
    const drop=arm?0:(1-smooth(y,.044,.152))*smooth(y,.012,.032);
    const [px,py,pz]=athleticFit(x+Math.sign(x)*jacket*(arm ? .005:.009),
      y,z+jacket*.011*Math.sign(z));
    const a=Math.atan2(x,z+.031);
    const nx=Math.sin(a)*(.059-.016*taper);
    const nz=Math.cos(a)*(.062-.012*taper)-.041+.014*taper;
    p.setXYZ(i,THREE.MathUtils.lerp(px,nx,throat),
      Math.min(.755,py+.026*taper)-drop*(home ? .016:.08),
      THREE.MathUtils.lerp(pz,nz,throat));
    if(throat>0){
      const n=new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal,i);
      n.lerp(new THREE.Vector3(Math.sin(a),.12,Math.cos(a)),throat).normalize();
      geometry.attributes.normal.setXYZ(i,...n);
    }
  }
  geometry.setAttribute("restPosition",new THREE.BufferAttribute(rest,3));
  geometry.setAttribute("skinIndex",new THREE.BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new THREE.BufferAttribute(weights,4));
  // Partition the original triangles at the collar and hem without duplicating vertex buffers.
  const parts=[[],[]];
  const faces=geometry.index.array;
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2];
    if(Math.min(rest[a*3+1],rest[b*3+1],rest[c*3+1])>.72)continue;
    const y=(rest[a*3+1]+rest[b*3+1]+rest[c*3+1])/3;
    parts[y>.022&&y<.655?1:0].push(a,b,c);
  }
  const mesh=new THREE.Group();
  mesh.add(root);
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones);
  const blink={value:0};
  const material=vanikMaterial(source.material,home);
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
