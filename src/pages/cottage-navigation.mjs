// Walkable space includes clearance for the avatar's shoulders.
const obstacles=[
  [-2.04,-.15,-5.55,-3.52],
  [-5.12,-1.84,-2.05,-.51],[-5.28,-1.68,-5.6,-3.49],
  [-6.5,-5.09,-.45,4.76],[1.53,2.93,-3.6,-2.2],
  [3.72,5.8,-4.53,-2.43],[3.15,6.5,-5.6,-4.53],
  [2.4,5.91,1.71,5.6],[1.8,2.68,4,5.6],[-5.86,-4.91,-2.13,-1.12],
];
export const stops={
  sofa:["Отдохнуть у камина",-3.4,-2.39],
  kitchen:["Приготовить какао или чай",-4.69,2.15],
  bed:["Прилечь",4.13,1.35],
  book:["Прочитать письмо",4.33,-1.96],
  window:["Рисовать на окне",.42,-4.48],
  gift:["Открыть подарок",2.18,-1.85],
  garden:["Выйти в сад",5.58,-.28]
};
export function free(x,z){
  return Math.abs(x)<=5.95 && Math.abs(z)<=4.9 &&
    !obstacles.some(([l,r,b,t])=>x>=l&&x<=r&&z>=b&&z<=t);
}
export function nearby(x,z){
  let best=1.35,id=null;
  for(const [key,[,a,b]] of Object.entries(stops)){
    const d=Math.hypot(x-a,z-b);
    if(d<best){best=d;id=key;}
  }
  return id;
}

function clear(a,b){
  // Clip the segment to each obstacle so even a short corner crossing is detected.
  for(const [left,right,back,front] of obstacles){
    let enter=0,exit=1;
    for(const [start,end,min,max] of [[a.x,b.x,left,right],[a.z,b.z,back,front]]){
      if(start===end){
        if(start<min||start>max){exit=-1;break;}
        continue;
      }
      const t1=(min-start)/(end-start),t2=(max-start)/(end-start);
      enter=Math.max(enter,Math.min(t1,t2));
      exit=Math.min(exit,Math.max(t1,t2));
    }
    if(enter<=exit)return false;
  }
  return true;
}

// Search a small grid only on a destination tap, then remove redundant turns.
export function route(x,z,key){
  const [,tx,tz]=stops[key];
  return routeTo(x,z,{x:tx,z:tz});
}
export function routeTo(x,z,goal){
  const start={x,z},queue=[start],seen=new Set();
  for(let i=0;i<queue.length;i++){
    const node=queue[i];
    if(clear(node,goal)){
      const path=[goal];
      for(let n=node;n;n=n.parent)path.unshift(n);
      const result=[];
      for(let a=0;a<path.length-1;){
        let b=path.length-1;
        while(b>a+1&&!clear(path[a],path[b]))b--;
        result.push(path[b]);a=b;
      }
      return result;
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const ix=Math.round(node.x*5)+dx,iz=Math.round(node.z*5)+dz;
      const id=ix+","+iz;
      if(seen.has(id))continue;
      const next={x:ix/5,z:iz/5,parent:node};
      if(!free(next.x,next.z)||!clear(node,next))continue;
      seen.add(id);queue.push(next);
    }
  }
  return [];
}
