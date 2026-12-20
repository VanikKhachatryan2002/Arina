import test from "node:test";
import assert from "node:assert/strict";
import {VisitRoom} from "../visit-room.mjs";

// Model the Workers WebSocketPair boundary. Keep actual room logic and message handlers.
function setup(t,env={ARINA_CODE:"alpha",VANIK_CODE:"beta"}){
  const previous={WebSocketPair:globalThis.WebSocketPair,Response:globalThis.Response};
  t.after(()=>Object.assign(globalThis,previous));
  globalThis.Response=class {constructor(body,init){Object.assign(this,init)}};
  globalThis.WebSocketPair=class {
    constructor(){
      const handlers={};
      const client=this[0]={messages:[],send:data=>handlers.message({data:JSON.stringify(data)}),
        end:()=>handlers.close()};
      this[1]={accept(){},addEventListener:(type,fn)=>handlers[type]=fn,
        close:code=>client.code=code,send:data=>client.messages.push(JSON.parse(data))};
      t.after(()=>client.end());
    }
  };
  const room=new VisitRoom({},env);
  return (role,code)=>{
    const result=room.fetch({headers:new Headers()});
    if(!result.webSocket)return result;
    result.webSocket.send({role,code});
    return result.webSocket;
  };
}

test("reject missing configuration, incorrect codes and duplicate roles",t=>{
  const join=setup(t);
  assert.equal(join("vanik","alpha").code,4001);
  assert.equal(join("guest","alpha").code,4001);
  assert.equal(join("arina","alpha").messages[0].type,"joined");
  assert.equal(join("arina","alpha").code,4002);
  assert.equal(setup(t,{})("vanik","").code,4004);
});

test("synchronise positions, scenery and departures without forwarding credentials",t=>{
  const join=setup(t);
  const a=join("arina","alpha");
  const frame={type:"pose",pose:Array(14).fill(0),place:"garden"};
  a.send({...frame,code:"private"});
  const v=join("vanik","beta");
  assert.deepEqual(v.messages.at(-1),frame);
  v.send({type:"light",key:"night",value:false});
  assert.equal(a.messages.at(-1).night,false);
  assert.deepEqual(a.messages.at(-1),v.messages.at(-1));
  v.send({...frame,place:"home"});
  assert.equal(a.messages.at(-1).place,"home");
  v.end();
  assert.deepEqual(a.messages.at(-1),{type:"left"});
  const next=join("vanik","beta");
  next.send({...frame,pose:[999]});
  assert.equal(next.code,4000);
});

test("limit repeated failures",t=>{
  const join=setup(t);
  for(let i=0;i<8;i++)join("vanik","wrong");
  assert.equal(join("vanik","wrong").status,429);
});
