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
  v.send({...roadFrame,pose:roadFrame.pose.with(4,999)});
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

test("either visitor can invite the other to their current location with consent",t=>{
  for(const [first,place] of [[true,"home"],[false,"garden"],[true,"museum"],[false,"city"]]){
    const {a,v}=visitors(t);
    const [host,guest]=first?[a,v]:[v,a];
    const frame=place==="museum"?{type:"museum",pose:[2,1,-64,0]}:
      place==="city"?{type:"drive",pose:[1,2,0,0,0,2,3,0,1,0,0]}:
      {type:"pose",place,pose:Array(14).fill(0)};
    guest.send({type:"museum",pose:[0,0,2,0]});
    host.send(frame);
    host.send({type:"call",place:"fake"});
    const call=guest.messages.at(-1);
    assert.equal(call.type,"call");
    assert.equal(call.place,place);
    assert.equal(call.roses,place==="museum");
    host.send({type:"come",id:call.id});
    assert.equal(guest.messages.at(-1).type,"call");
    guest.send({type:"come",id:call.id});
    assert.deepEqual(guest.messages.at(-2),{type:"arrive",id:call.id,place,pose:frame.pose});
    guest.send({type:"come",id:call.id});
    assert.equal(guest.messages.at(-1).type,"callEnd");
  }
});

test("a call cannot move a guest after a hall change or cancellation",t=>{
  for(const cancel of [true,false]){
    const {a,v}=visitors(t);
    a.send({type:"museum",pose:[0,1,-55,0]});
    v.send({type:"museum",pose:[0,0,1,0]});
    v.send({type:"call"});
    const {id}=a.messages.at(-1);
    if(cancel)a.send({type:"callCancel",id});
    else v.send({type:"museum",pose:[1,0,1,0]});
    a.send({type:"come",id});
    assert.equal(a.messages.at(-1).type,"callEnd");
    assert.equal(a.messages.some(m=>m.type==="arrive"),false);
  }
});

test("both museum visitors can accept gestures in one hall or its rose garden",t=>{
  for(const z of [-12,-63]){
    const {a,v}=visitors(t);
    a.send({type:"museum",pose:[1,.8,z,0]});
    v.send({type:"museum",pose:[1,-.8,z,0]});
    v.send({type:"react",name:"kiss"});
    const request=a.messages.at(-1);
    assert.equal(request.type,"invite");
    a.send({type:"reply",accept:true,id:request.id});
    a.send({type:"museum",pose:[1,.76,z,.22]});
    assert.equal(a.messages.at(-1).type,"together");
    assert.equal(a.messages.at(-1).stage.z,z);
    v.send({type:"museum",pose:[2,0,3,0]});
    assert.equal(a.messages.at(-2).type,"end");
  }
});

test("different halls, separated paths and seated drivers cannot start a couple gesture",t=>{
  for(const [room,z] of [[2,2],[1,-65],[1,-32]]){
    const {a,v}=visitors(t);
    a.send({type:"museum",pose:[1,0,2,0]});
    v.send({type:"museum",pose:[room,1,z,0]});
    v.send({type:"react",name:"hug"});
    assert.equal(a.messages.some(m=>m.type==="invite"),false);
  }
  const {a,v}=visitors(t);
  a.send(roadFrame);v.send(roadFrame);
  v.send({type:"react",name:"waltz"});
  assert.equal(a.messages.some(m=>m.type==="invite"),false);
});

test("Yerevan gestures track the walkers, end on entering the car",t=>{
  const {a,v}=visitors(t);
  const walk=x=>({...roadFrame,pose:[35,8,.4,0,0,x,12,0,1,0,1]});
  a.send(walk(21));v.send(walk(23));
  a.send({type:"react",name:"rose"});
  const request=v.messages.at(-1);
  assert.equal(request.type,"invite");
  v.send({type:"reply",id:request.id,accept:true});
  a.send(walk(21.1));
  assert.equal(a.messages.at(-1).stage.x,22);
  assert.equal(a.messages.at(-1).stage.z,12);
  v.send(roadFrame);
  assert.equal(a.messages.at(-2).type,"end");
});

test("a passenger and driver can send air kisses only during their shared ride",t=>{
  const {a,v}=visitors(t);
  a.send(roadFrame);v.send(roadFrame);
  a.send({type:"offer"});
  const id=v.messages.at(-1).id;
  v.send({type:"board",id});
  v.send({type:"react",name:"kiss"});
  assert.equal(a.messages.at(-1).type,"aboard");
  v.send({type:"react",name:"air",from:"arina",text:"untrusted"});
  const note=a.messages.at(-1);
  assert.deepEqual(note,{type:"solo",place:"ride",name:"air",from:"vanik",id:note.id});
  assert.deepEqual(v.messages.at(-1),note);
  a.send({type:"rideEnd",id});
  a.send({type:"react",name:"air"});
  assert.equal(v.messages.at(-1).type,"rideEnd");
});

for(const rest of ["sofa","bed"]){
  test(rest+" gestures stay in place, require agreement and end on standing",t=>{
    const {a,v}=visitors(t);
    const sit={type:"stage",place:"home",rest};
    a.send(sit);
    v.send({type:"react",name:"hug"});
    assert.equal(v.messages.at(-1).type,"unavailable");
    v.send(sit);
    a.send({type:"react",name:"waltz"});
    assert.ok(!v.messages.some(m=>m.type==="invite"));
    a.send({type:"react",name:"tender"});
    const invite=v.messages.at(-1);
    assert.equal(invite.type,"invite");
    v.send({type:"reply",accept:true,id:invite.id});
    assert.deepEqual(a.messages.at(-1).stage,{rest,approach:0});
    a.send({type:"stage",place:"home"});
    assert.equal(v.messages.at(-1).reason,"away");
  });
}

test("window and drinks use validated room state and disappear when both leave",t=>{
  const join=setup(t),a=join("arina","alpha");
  a.send({type:"pose",pose:Array(14).fill(0),place:"home"});
  a.send({type:"activity",value:"kitchen"});
  a.send({type:"drink",value:"tea"});
  a.send({type:"activity",value:"window"});
  const line={type:"frost",points:[22,30,55,42]};
  a.send(line);
  a.send({type:"frost",points:[0,0,987,644]});
  const v=join("vanik","beta");
  assert.equal(v.messages[0].drink,"tea");
  assert.equal(v.messages[0].activity,"window");
  assert.deepEqual(v.messages.filter(m=>m.type==="frost"),[line]);
  a.send({type:"frost",points:[]});
  assert.deepEqual(v.messages.at(-1),{type:"frost",points:[]});
  a.send(line);
  a.end();v.end();
  const again=join("arina","alpha");
  assert.equal(again.messages[0].drink,null);
  assert.equal(again.messages.length,1);
});

test("holiday decorations require being home, synchronize and reset when empty",t=>{
  const join=setup(t),a=join("arina","alpha");
  const decorate={type:"festive",key:"ornaments"};
  a.send(decorate);
  assert.equal(a.messages.at(-1).type,"joined");
  a.send({type:"pose",pose:Array(14).fill(0),place:"home"});
  a.send(decorate);
  const v=join("vanik","beta");
  assert.equal(v.messages[0].festive.ornaments,1);
  a.send({type:"festive",key:"blanket"});
  assert.equal(v.messages.at(-1).festive.blanket,true);
  a.send({type:"festive",key:"present"});
  assert.equal(v.messages.at(-1).key,"blanket");
  a.send({type:"festive",key:"candle"});
  assert.equal(v.messages.at(-1).key,"blanket");
  v.send({type:"pose",pose:Array(14).fill(0),place:"home"});
  a.send({type:"festive",key:"present"});
  assert.equal(v.messages.at(-1).from,"arina");
  assert.equal(v.messages.at(-1).key,"present");
  v.send({type:"festive",key:"water"});
  assert.equal(a.messages.at(-1).festive.rose,true);
  a.end();v.end();
  assert.equal(join("arina","alpha").messages[0].festive.ornaments,0);
});

test("Republic Square offers the other city visitor an optional fireworks view",t=>{
  const {a,v}=visitors(t);
  const launch={type:"festive",key:"square"};
  v.send(roadFrame);
  v.send(launch);
  assert.notEqual(a.messages.at(-1).type,"squareSalute");
  a.send(roadFrame);
  v.send(launch);
  assert.deepEqual(a.messages.at(-1),{type:"squareSalute"});
  assert.notEqual(v.messages.at(-1).type,"squareSalute");
});

test("the full garage is shared and invalid vehicle indices are rejected",async t=>{
  const {cars,collection}=await import("../src/pages/vehicles.mjs");
  assert.equal(collection.length,6);
  assert.equal(cars[3],collection[0]);
  const {a,v}=visitors(t);
  for(const model of cars.keys()){
    const pose=roadFrame.pose.slice();
    pose[4]=model;
    v.send({type:"drive",pose});
    assert.equal(a.messages.at(-1).pose[4],model);
  }
  const count=a.messages.length;
  for(const model of [-1,.5,cars.length]){
    const pose=roadFrame.pose.slice();
    pose[4]=model;
    v.send({type:"drive",pose});
  }
  assert.equal(a.messages.length,count);
});

test("outfits and synchronized street moves are role-bound and require pedestrians",t=>{
  const {a,v}=visitors(t);
  v.send({type:"outfit",index:7,from:"arina"});
  assert.deepEqual(a.messages.at(-1),{type:"outfit",index:7,from:"vanik"});
  const n=a.messages.length;
  v.send({type:"outfit",index:10});
  v.send({type:"cityMove",place:"city",name:"Dance1",sync:true});
  assert.equal(a.messages.length,n);
  const pose=roadFrame.pose.slice();
  pose[8]=1;
  for(const p of [a,v])p.send({type:"drive",pose});
  v.send({type:"cityMove",name:"Dance2",sync:true,from:"arina"});
  const {startAt,...cue}=a.messages.at(-1);
  assert.ok(Number.isFinite(startAt));
  assert.deepEqual(cue,{type:"cityMove",place:"city",from:"vanik",name:"Dance2",sync:true});
  assert.deepEqual(a.messages.at(-1),v.messages.at(-1));
  a.send({type:"cityMove",name:"PushUp",sync:true});
  assert.equal(v.messages.at(-1).name,"Dance2");
});

test("wardrobe moves sync at home, in the park and in the same museum area",t=>{
  const {a,v}=visitors(t);
  a.send({type:"cityMove",place:"home",name:"Dance1",sync:true});
  assert.equal(v.messages.at(-1).sync,true);
  for(const p of [a,v]){
    p.send({type:"stage",place:"garden"});
    p.send({type:"pose",place:"garden",pose:Array(14).fill(0)});
  }
  v.send({type:"cityMove",place:"garden",name:"Dance2",sync:true});
  assert.equal(a.messages.at(-1).place,"garden");
  assert.equal(a.messages.at(-1).sync,true);
  const other=visitors(t);
  other.a.send({type:"museum",pose:[0,0,-55,0]});
  other.v.send({type:"museum",pose:[0,0,-2,0]});
  other.a.send({type:"cityMove",place:"museum",name:"Flex",sync:true});
  assert.equal(other.a.messages.at(-1).sync,false);
  other.v.send({type:"museum",pose:[0,0,-54,0]});
  other.v.send({type:"cityMove",place:"museum",name:"Flex",sync:true});
  assert.equal(other.a.messages.at(-1).sync,true);
});

test("city fireworks wait for the invited person and start together across scenes",t=>{
  const {a,v}=visitors(t);
  v.send(roadFrame);
  v.send({type:"inviteShow",place:"city"});
  const invite=a.messages.at(-1);
  assert.equal(invite.fireworks,true);
  assert.equal(invite.from,"vanik");
  assert.deepEqual(v.messages.at(-1),invite);
  v.send({type:"come",id:invite.id});
  a.send({type:"come",id:invite.id+1});
  assert.equal(a.messages.at(-1),invite);
  a.send({type:"come",id:invite.id});
  const start=a.messages.at(-1);
  assert.equal(start.type,"startShow");
  assert.equal(start.place,"city");
  assert.ok(start.startAt>Date.now());
  assert.deepEqual(start,v.messages.at(-1));
});
test("declining home fireworks leaves both visitors where they were",t=>{
  const {a,v}=visitors(t);
  a.send({type:"inviteShow",place:"home"});
  const {id}=v.messages.at(-1);
  v.send({type:"callCancel",id});
  v.send({type:"come",id});
  for(const p of [a,v])assert.equal(p.messages.at(-1).type,"callEnd");
});
test("fireworks still work alone and for a passenger",t=>{
  const {a,v}=visitors(t);
  v.send(roadFrame);a.send(roadFrame);
  v.send({type:"offer"});
  a.send({type:"board",id:a.messages.at(-1).id});
  a.send({type:"inviteShow",place:"city"});
  v.send({type:"come",id:v.messages.at(-1).id});
  assert.equal(a.messages.at(-1).type,"startShow");
  a.end();
  v.send({type:"inviteShow",place:"city"});
  assert.deepEqual(v.messages.at(-1),{type:"startShow",place:"city"});
});
