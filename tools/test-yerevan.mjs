import test from "node:test";
import assert from "node:assert/strict";
import {cars,spawn,step,nearest,destination,stops,traffic,trafficCount,roads} from "../src/pages/yerevan-road.mjs";

test("street network contains the Kanaker approach, square loop and connected side roads",()=>{
  assert.equal(stops.length,7);
  assert.ok(roads.some(r=>!r.main));
  assert.ok(destination>5700&&destination<6100);
  assert.ok(roads.every(s=>Number.isFinite(s.yaw)&&s.len>0));
});

for(const [model,spec] of cars.entries()){
  test(spec.title+" can reach Republic Square using turn assist",()=>{
    const car={...spawn(),model};
    const input={gas:true,left:false,right:false,assist:true};
    let at=0;
    for(let i=0;i<60*400&&at<destination;i++){
      step(car,input,1/60);
      if(i%30===0){
        const n=nearest(car.x,car.z,true);
        at=n.d;
        assert.ok(n.dist<n.s.width);
      }
    }
    assert.ok(at>=destination);
  });
}
test("braking, reverse, collision and traffic position",()=>{
  const car={...spawn(),model:0};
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
    assert.ok(nearest(p.x,p.z).dist<=(i>=48?6.71:5.16));
  }
});
