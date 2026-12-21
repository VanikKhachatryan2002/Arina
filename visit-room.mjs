import {meeting,reactions} from "./src/pages/reactions.mjs";

// One ephemeral room. Access codes never enter URLs, saved state or broadcasts.
export class VisitRoom {
  constructor(state,env){
    this.env=env;
    this.players=new Map();
    this.serial=0;
    this.failures=new Map();
    this.lights={night:true,lamps:true};
  }
  broadcast(event){
    for(const player of this.players.values())player.send(event);
  }
  end(reason){
    if(!this.pair)return;
    const {id}=this.pair;
    this.pair=null;
    clearTimeout(this.timer);
    this.broadcast({type:"end",id,reason});
  }
  schedule(event,seconds){
    clearTimeout(this.timer);
    this.pair=event;
    const expiry=Date.now()+seconds*1000;
    this.timer=setTimeout(()=>this.end(event.type==="invite"?"expired":"done"),seconds*1000);
    this.broadcast({...event,expiry});
  }
  react(role,msg){
    const me=this.players.get(role);
    const peer=this.players.get(role==="vanik"?"arina":"vanik");
    const place=me.frame?.place;
    const ready=p=>place&&p?.stage===place&&p.frame?.place===place;
    const pair=this.pair;
    if(msg.type==="cancel"){
      if(pair&&msg.id===pair.id)this.end("cancel");
      return;
    }
    if(msg.type==="reply"){
      if(pair?.type!=="invite"||msg.id!==pair.id||role===pair.from)return;
      if(msg.accept!==true)return this.end("decline");
      if(!ready(me)||!ready(peer))return this.end("away");
      const a=this.players.get("arina").frame.pose.slice(0,4);
      const v=this.players.get("vanik").frame.pose.slice(0,4);
      const stage=meeting(a,v,place);
      this.schedule({...pair,type:"together",stage,a,v},stage.approach+reactions[pair.name].duration+.25);
      return;
    }
    const name=msg.name;
    if(typeof name!=="string"||!Object.hasOwn(reactions,name)||pair||!ready(me)||Date.now()<me.next)return;
    const def=reactions[name];
    me.next=Date.now()+900;
    const event={id:++this.serial,name,from:role,place};
    if(!def.invite){
      me.next=Date.now()+def.duration*1000-150;
      me.send({...event,type:"solo"});
      if(ready(peer))peer.send({...event,type:"solo"});
    }else if(ready(peer)){
      this.schedule({...event,type:"invite"},18);
    }else me.send({type:"unavailable"});
  }
  fetch(request){
    const ip=request.headers.get("CF-Connecting-IP")||"local";
    const now=Date.now();
    for(const [key,value] of this.failures)if(now>=value.until)this.failures.delete(key);
    if(this.failures.get(ip)?.count>=8)return new Response("Retry later",{status:429});
    const [client,socket]=Object.values(new WebSocketPair());
    socket.accept();
    let role,last,packets=0,start=now,done=false;
    const send=data=>socket.send(JSON.stringify(data));
    const other=()=>this.players.get(role==="arina"?"vanik":"arina");
    const finish=()=>{
      clearTimeout(timeout);
      done=true;
      if(this.players.get(role)?.socket===socket){
        this.players.delete(role);
        this.end('away');
        other()?.send({type:"left"});
        if(!this.players.size)this.lights={night:true,lamps:true};
      }
    };
    const close=code=>{finish();socket.close(code)};
    let timeout=setTimeout(()=>close(4000),10000);
    socket.addEventListener("close",finish);
    socket.addEventListener("error",finish);
    socket.addEventListener("message",({data})=>{
      if(done)return;
      if(typeof data!=="string"||data.length>1024)return close(4000);
      const time=Date.now();
      if(time-start>=1000){packets=0;start=time;}
      if(++packets>60)return close(4000);
      let msg;
      try{msg=JSON.parse(data);}catch{return close(4000);}
      if(!msg)return close(4000);
      if(!role){
        const {ARINA_CODE,VANIK_CODE}=this.env;
        if(!ARINA_CODE||!VANIK_CODE||ARINA_CODE===VANIK_CODE)return close(4004);
        const code=msg.role==="arina"?ARINA_CODE:msg.role==="vanik"?VANIK_CODE:null;
        if(!code||code!==msg.code||this.failures.get(ip)?.count>=8){
          const f=this.failures.get(ip)||{count:0,until:time+60000};
          f.count++;this.failures.set(ip,f);
          return close(4001);
        }
        if(this.players.has(msg.role))return close(4002);
        role=msg.role;
        this.players.set(role,{socket,send,get frame(){return last;}});
        send({type:"joined",role,reactions:true,...this.lights});
        if(other()?.frame)send(other().frame);
      }else if(msg.type==="pose"){
        // Two transforms, walk speed, seat, curl, pet reaction and pet speed.
        if(!["home","garden"].includes(msg.place)||!Array.isArray(msg.pose)||
          msg.pose.length!==14||!msg.pose.every(n=>Number.isFinite(n)&&Math.abs(n)<=32))return close(4000);
        if(last&&last.place!==msg.place)this.end("away");
        last={type:"pose",place:msg.place,pose:msg.pose};
        other()?.send(last);
      }else if(msg.type==="stage"){
        const player=this.players.get(role);
        player.stage=["home","garden"].includes(msg.place)?msg.place:null;
        if(this.pair&&player.stage!==this.pair.place)this.end("away");
      }else if(["react","cancel","reply"].includes(msg.type)){
        this.react(role,msg);
      }else if(msg.type==="light"&&["night","lamps"].includes(msg.key)&&typeof msg.value==="boolean"){
        this.lights[msg.key]=msg.value;
        const update={type:"light",...this.lights};
        send(update);other()?.send(update);
      }else if(msg.type==="ping")send({type:"pong"});
      clearTimeout(timeout);
      timeout=setTimeout(()=>close(4000),35000);
    });
    return new Response(null,{status:101,webSocket:client});
  }
}
