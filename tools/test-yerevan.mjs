import test from "node:test";
import assert from "node:assert/strict";
import {cars,spawn,step,nearest,destination,stops,length,sample,canWalk,traffic,trafficCount,roads} from "../src/pages/yerevan-road.mjs";

import {parking,byMuseum,outsideGallery,nearDoor,galleryPath,buzandStart} from "../src/pages/yerevan-places.mjs";

test("both routes to the museum avoid the pool and finish on walkable ground",()=>{
  for(const vanik of [false,true]){
    for(const spot of [parking,buzandStart]){
      const {x,z}=spot(vanik),road=nearest(x,z);
      assert.ok(road.dist<road.s.width);
    }
    const stop=parking(vanik);
    let x=stop.x-1.72*Math.cos(stop.yaw),z=stop.z-1.72*Math.sin(stop.yaw);
    for(let steps=0;steps<1200&&!nearDoor(x,z);steps++){
      assert.ok(byMuseum(x,z)&&canWalk(x,z));
      const goal=galleryPath(x,z);
      const scale=.12/Math.hypot(goal.x-x,goal.z-z);
      x+=(goal.x-x)*scale;
      z+=(goal.z-z)*scale;
    }
    assert.ok(nearDoor(x,z)&&canWalk(x,z));
    const start=outsideGallery(vanik);
    assert.ok(nearDoor(start.x,start.z)&&canWalk(start.x,start.z));
  }
});

test("central map includes Abovyan Street, Republic Square and nearby side streets",()=>{
  assert.deepEqual(stops.map(s=>s.name),["Улица Абовяна","Площадь Республики"]);
  assert.ok(roads.some(r=>!r.main));
  assert.ok(roads.every(s=>Number.isFinite(s.yaw)&&s.len>0&&Math.hypot(s.x,s.z)<710));
  assert.ok(destination>390&&destination<420);
  assert.deepEqual(sample(length),sample(destination));
  const a=spawn(false),b=spawn(true);
  assert.ok(a.d>destination&&b.d<length&&Math.hypot(a.x-b.x,a.z-b.z)>6);
  for(const {x,z} of [a,b]){
    for(let i=0;i<=80;i++)assert.ok(canWalk(x*(1-i/100),z*(1-i/100)));
  }
  assert.equal(canWalk(0,0),false);
  assert.equal(canWalk(8,0),false);
  assert.equal(canWalk(1000,1000),false);
});

for(const [model,spec] of cars.entries()){
  test(spec.title+" drives from Abovyan around the square twice with traffic",()=>{
    const car={...spawn(false,9),model};
    const input={gas:true,left:false,right:false,assist:true};
    let at=0,laps=0;
    for(let i=0;i<60*125&&laps<2;i++){
      const obstacles=Array.from({length:trafficCount},(_,j)=>traffic(j,i/60));
      step(car,input,1/60,obstacles);
      if(i%15!==0)continue;
      const n=nearest(car.x,car.z,true);
      assert.ok(n.dist<n.s.width);
      if(n.d<at-200)laps++;
      at=n.d;
    }
    assert.equal(laps,2);
  });
}
test("braking, reverse, collision and traffic position",()=>{
  const car={...spawn(false,9),model:0};
  const input={gas:true,left:false,right:false};
  const obstacle=spawn(false,15);
  for(let i=0;i<120;i++)step(car,input,1/60,[obstacle]);
  assert.ok(Math.hypot(car.x-obstacle.x,car.z-obstacle.z)>=4.47);
  input.gas=false;input.brake=true;
  step(car,input,.05);
  assert.ok(car.speed<0);
  input.stop=true;
  step(car,input,.05);
  assert.equal(car.speed,0);
  for(let i=0;i<trafficCount;i++){
    const p=traffic(i,1828364);
    assert.ok(nearest(p.x,p.z).dist<=(i<5?7.41:4.71));
  }
});

test("a curb limits travel without forcing the nose back down the street",()=>{
  const car={...sample(100,6.59),model:0,speed:8,steer:0};
  car.yaw+=.72;
  const heading=car.yaw;
  step(car,{gas:true},1/60);
  assert.equal(car.yaw,heading);
  assert.ok(nearest(car.x,car.z,true).dist<=6.61);
});

test("drift changes travel direction on both turns and grip returns on release",()=>{
  for(const model of cars.keys())for(const sign of [-1,1]){
    const c={...spawn(false,65),model,speed:14};
    const turn=sign===1?{right:true}:{left:true};
    for(let i=0;i<15;i++)step(c,{...turn,drift:true,gas:true},1/60);
    const {x,z}=c;
    step(c,{...turn,drift:true,gas:true},1/60);
    assert.ok(c.slip*sign>.23);
    assert.ok(Math.abs(Math.sin(c.yaw-Math.atan2(c.x-x,z-c.z)-c.slip))<.001);
    for(let i=0;i<60;i++)step(c,{},1/60);
    assert.equal(c.slip,0);
  }
});
test("reverse, parking speeds and emergency stop do not trigger drift",()=>{
  for(const speed of [-6,3,15]){
    const c={...spawn(false,65),model:0,speed};
    step(c,{drift:true,left:true,stop:speed===15},1/60);
    assert.equal(c.slip,0);
  }
});

test("Abovyan lanterns, trees and parked cars stay outside driving clearance",async()=>{
  const {avenueSites,parkingBays}=await import("../src/pages/yerevan/abovyan.mjs");
  const sites=avenueSites();
  assert.ok(sites.filter(s=>s.kind==="tree").length>20);
  for(const {x,z} of sites){
    const hit=nearest(x,z,false,true);
    assert.ok(hit.dist>hit.s.width+.3);
  }
  for(const d of parkingBays){
    for(const end of [-2.2,0,2.2]){
      const {x,z}=sample(d+end,8.96);
      const hit=nearest(x,z,false,true);
      assert.ok(hit.dist>hit.s.width+1);
    }
  }
});

test("Tumanyan connects to the original drive and the two pedestrian areas",async()=>{
  const {routeStart,northPlace}=await import("../src/pages/yerevan-road.mjs");
  assert.ok(routeStart < -240);
  assert.deepEqual([sample(0).x,sample(0).z],[-251,349]);
  const c={...spawn(false,routeStart+12),model:0};
  for(let i=0;i<1500&&nearest(c.x,c.z,true).d<35;i++)step(c,{gas:true,assist:true},1/60);
  assert.ok(nearest(c.x,c.z,true).d>30);
  for(const [d,side,x,z] of [[-153,-4.1,-380,453],[104,4.5,-165,307]]){
    const p=sample(d,side);
    assert.ok(northPlace(x,z));
    for(let i=0;i<=100;i++){
      const a=p.x+(x-p.x)*i/100,b=p.z+(z-p.z)*i/100;
      assert.ok(canWalk(a,b),`blocked at ${a},${b}`);
    }
  }
  assert.equal(canWalk(-365.6,438.3),false);
});
