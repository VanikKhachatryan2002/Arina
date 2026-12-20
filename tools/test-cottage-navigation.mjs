import assert from "node:assert/strict";
import test from "node:test";
import {free,nearby,route,stops} from "../src/pages/cottage-navigation.mjs";

test("walls, bed and sofa block movement",()=>{
  for(const [x,z] of [[6.5,0],[-6.5,0],[0,5.6],[0,-5.6],[4,3.5],[-3.5,-1.3]]){
    assert.equal(free(x,z),false);
  }
});

for(const [key,[,x,z]] of Object.entries(stops)){
  test("walk to "+key+" from the entrance and every activity",()=>{
    assert.equal(nearby(x,z),key);
    for(const [,sx,sz] of [["entry",0,2],...Object.values(stops)]){
      let prev={x:sx,z:sz};
      const path=route(sx,sz,key);
      assert.deepEqual(path.at(-1),{x,z});
      for(const next of path){
        const steps=Math.ceil(Math.hypot(next.x-prev.x,next.z-prev.z)*100);
        for(let i=0;i<=steps;i++){
          const t=i/Math.max(1,steps);
          assert.ok(free(prev.x+(next.x-prev.x)*t,prev.z+(next.z-prev.z)*t));
        }
        prev=next;
      }
    }
  });
}
