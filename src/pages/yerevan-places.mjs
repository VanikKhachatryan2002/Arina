export const galleryFront={x:-106,z:95,yaw:2.405};
export const corner=[-327,-95];
export function plaza(x,z){
  const {x:a,z:b,yaw}=galleryFront;
  return {u:(x-a)*Math.cos(yaw)-(z-b)*Math.sin(yaw),
    v:(x-a)*Math.sin(yaw)+(z-b)*Math.cos(yaw)};
}
export function byMuseum(x,z){
  const {u,v}=plaza(x,z);
  return Math.abs(u)<38&&v>14&&v<106;
}
export function nearDoor(x,z){
  const {u,v}=plaza(x,z);
  return Math.abs(u)<3.5&&v>=16&&v<25;
}
export function outsideGallery(vanik){
  const {x,z,yaw}=galleryFront;
  const side=vanik?-1.6:1.6;
  return {x:x+20*Math.sin(yaw)+side*Math.cos(yaw),z:z+20*Math.cos(yaw)-side*Math.sin(yaw),yaw:-yaw};
}
export function parking(vanik){
  const t=vanik?8:0;
  // Two staggered stops along Nalbandyan, facing the colonnade.
  return {x:-72.1-t*.781,z:6.1+t*.625,yaw:Math.atan2(-.781,-.625)};
}
export function buzandStart(vanik){
  const d=vanik?24:32;
  return {x:corner[0]+.874*d-1.32,z:corner[1]-.486*d-2.36,yaw:Math.atan2(-.874,-.486)};
}

export function galleryPath(x,z){
  const {u,v}=plaza(x,z);
  if(v<23)return {x:galleryFront.x+18*Math.sin(galleryFront.yaw),z:galleryFront.z+18*Math.cos(galleryFront.yaw)};
  const side=u<0?-34:34;
  const next=v>58&&Math.abs(u)<33?[side,63]:[side,20];
  return {x:galleryFront.x+next[0]*Math.cos(galleryFront.yaw)+next[1]*Math.sin(galleryFront.yaw),
    z:galleryFront.z-next[0]*Math.sin(galleryFront.yaw)+next[1]*Math.cos(galleryFront.yaw)};
}
