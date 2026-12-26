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

function visitors(t){
  const join=setup(t);
  const a=join("arina","alpha"),v=join("vanik","beta");
  for(const p of [a,v]){
    p.send({type:"stage",place:"home"});
    p.send({type:"pose",pose:Array(14).fill(0),place:"home"});
  }
  return {a,v};
}

test("only the recipient can accept a specific invitation",t=>{
  const {a,v}=visitors(t);
  v.send({type:"react",name:"kiss",from:"arina",accept:true});
  const invite=a.messages.at(-1);
  assert.equal(invite.type,"invite");
  assert.equal(invite.from,"vanik");
  v.send({type:"reply",id:invite.id,accept:true});
  a.send({type:"reply",id:invite.id+1,accept:true});
  a.send({type:"react",name:"hug"});
  assert.equal(a.messages.at(-1),invite);
  a.send({type:"reply",id:invite.id,accept:true});
  assert.equal(a.messages.at(-1).type,"together");
  assert.deepEqual(a.messages.at(-1),v.messages.at(-1));
  a.send({type:"cancel",id:invite.id});
  assert.equal(v.messages.at(-1).reason,"cancel");
  a.send({type:"reply",id:invite.id,accept:true});
  assert.equal(a.messages.at(-1).type,"end");
});
test("decline, disconnect and scene change clear the invitation",t=>{
  const {a,v}=visitors(t);
  a.send({type:"react",name:"rose"});
  v.send({type:"reply",id:v.messages.at(-1).id,accept:false});
  assert.equal(a.messages.at(-1).reason,"decline");
  v.send({type:"react",name:"waltz"});
  a.send({type:"stage",place:null});
  assert.equal(v.messages.at(-1).reason,"away");
  const other=visitors(t);
  other.v.send({type:"react",name:"hug"});
  other.a.end();
  assert.equal(other.v.messages.at(-2).reason,"away");
});
test("only allow known reactions and require a shared active scene",t=>{
  const {a,v}=visitors(t);
  const count=a.messages.length;
  for(const name of ["__proto__","constructor","unknown",["wave"]])v.send({type:"react",name});
  assert.equal(a.messages.length,count);
  a.send({type:"react",name:"wave",extra:"secret"});
  assert.deepEqual(v.messages.at(-1),{type:"solo",from:"arina",id:1,place:"home",name:"wave"});
  a.send({type:"stage",place:"garden"});
  v.send({type:"react",name:"kiss"});
  assert.equal(v.messages.at(-1).type,"unavailable");
});

test("invitations expire and an old reply cannot accept the next one",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {a,v}=visitors(t);
  a.send({type:"react",name:"kiss"});
  const id=v.messages.at(-1).id;
  t.mock.timers.tick(18001);
  assert.equal(a.messages.at(-1).reason,"expired");
  v.send({type:"react",name:"waltz"});
  const next=a.messages.at(-1);
  assert.equal(next.type,"invite");
  a.send({type:"reply",id,accept:true});
  assert.equal(a.messages.at(-1),next);
  a.send({type:"reply",id:next.id,accept:true});
  t.mock.timers.tick(14000);
  assert.equal(a.messages.at(-1).reason,"done");
});

const roadFrame={type:"drive",pose:[-1650,3800,.65,0,1,0,0,0,0,0,1]};
test("passenger invite requires both cars to stop and the other user to accept",t=>{
  const {a,v}=visitors(t);
  v.send(roadFrame);
  a.send({...roadFrame,extra:"private"});
  assert.deepEqual(v.messages.at(-1),{...roadFrame,place:"city"});
  v.send({type:"offer"});
  const invite=a.messages.at(-1);
  assert.equal(invite.driver,"vanik");
  v.send({type:"board",id:invite.id});
  assert.equal(a.messages.at(-1).type,"offer");
  a.send({type:"board",id:invite.id});
  assert.equal(v.messages.at(-1).type,"aboard");
  a.send({type:"roadExit"});
  assert.equal(v.messages.at(-2).type,"rideEnd");
  assert.equal(v.messages.at(-1).type,"left");
});
test("invalid vehicle snapshots are ignored and walking invites cannot run in cars",t=>{
  const {a,v}=visitors(t);
  v.send(roadFrame);a.send(roadFrame);
  const before=a.messages.length;
  v.send({...roadFrame,pose:[]});
  v.send({...roadFrame,pose:roadFrame.pose.with(4,12)});
  v.send({type:"react",name:"kiss"});
  assert.equal(a.messages.length,before);
  a.send({type:"offer"});
  const {id}=v.messages.at(-1);
  v.send({...roadFrame,pose:roadFrame.pose.with(3,7)});
  v.send({type:"board",id});
  assert.equal(v.messages.at(-1).type,"rideEnd");
});

test("home, garden and museum guests board only by accepting an active invitation",t=>{
  for(const where of ["home","garden","museum"]){
    const {a,v}=visitors(t);
    const frame=where==="museum"?{type:"museum",pose:[1,2,-44,.2]}:{type:"pose",place:where,pose:Array(14).fill(0)};
    a.send(frame);
    v.send(roadFrame);
    v.send({type:"offer"});
    const offer=a.messages.at(-1);
    assert.equal(offer.type,"offer");
    v.send({type:"board",id:offer.id});
    assert.equal(a.messages.at(-1),offer);
    a.send({type:"board",id:offer.id});
    assert.equal(a.messages.at(-1).type,"aboard");
    assert.equal(a.messages.at(-2).place,"city");
    a.send(frame);
    assert.equal(v.messages.at(-1).type,"aboard");
    a.send({type:"rideEnd",id:offer.id});
    assert.equal(v.messages.at(-1).type,"rideEnd");
  }
});
test("museum presence forwards only bounded room poses, clearing on exit",t=>{
  const {a,v}=visitors(t);
  const count=v.messages.length;
  for(const pose of [[-1,0,0,0],[.5,1,0,0],[1,0,-99,0],[1,0,0,7],[1,0,0]]){
    a.send({type:"museum",pose});
  }
  assert.equal(v.messages.length,count);
  const pose=[0,1,-24,1.5];
  a.send({type:"museum",pose,story:"hidden"});
  assert.deepEqual(v.messages.at(-1),{type:"museum",place:"museum",pose});
  a.send({type:"museumExit"});
  assert.equal(v.messages.at(-1).type,"left");
});
