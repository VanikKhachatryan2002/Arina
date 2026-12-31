import {cars} from "./src/pages/vehicles.mjs";
import {canRest,meeting,reactions} from "./src/pages/reactions.mjs";

// One ephemeral room. Access codes never enter URLs, saved state or broadcasts.
export class VisitRoom {
  constructor(state,env){
    this.env=env;
    this.players=new Map();
    this.serial=0;
    this.failures=new Map();
    this.frost=[];
    this.festive={ornaments:0,blanket:false,rose:false};
    this.drink=null;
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
    const ready=p=>{
      if(!p?.frame||p.frame.place!==place)return false;
      if(place==="city")return p.frame.pose[8]===1;
      if(place==="museum"){
        const [hall,,z]=p.frame.pose;
        return hall===me.frame.pose[0]&&(z<-49.5)===(me.frame.pose[2]<-49.5);
      }
      return ["home","garden"].includes(place)&&p.stage===place;
    };
    function actor(player){
      const pose=player.frame.pose;
      if(place==="city")return [pose[5],0,pose[6],-pose[7]];
      if(place==="museum")return [pose[1],0,pose[2],pose[3]];
      return pose.slice(0,4);
    }
    const rest=place==="home"?me.rest:null;
    const compatible=name=>place!=="home"||(!rest&&!peer?.rest)||(rest&&rest===peer?.rest&&canRest(name));
    const pair=this.pair;
    if(msg.type==="cancel"){
      if(pair&&msg.id===pair.id)this.end("cancel");
      return;
    }
    if(msg.type==="reply"){
      if(pair?.type!=="invite"||msg.id!==pair.id||role===pair.from)return;
      if(msg.accept!==true)return this.end("decline");
      if(!ready(me)||!ready(peer)||!compatible(pair.name))return this.end("away");
      const a=actor(this.players.get("arina"));
      const v=actor(this.players.get("vanik"));
      const stage=rest?{rest,approach:0}:meeting(a,v,place);
      if(!stage)return this.end("distance");
      this.schedule({...pair,type:"together",stage,a,v},stage.approach+reactions[pair.name].duration+.25);
      return;
    }
    const name=msg.name;
    if(typeof name!=="string"||!Object.hasOwn(reactions,name)||pair||this.call||Date.now()<me.next)return;
    if(this.ride){
      // Seated riders share a short note. Walking animations need two free actors.
      if(this.ride.type==="aboard"&&name==="air"){
        me.next=Date.now()+reactions.air.duration*1000;
        this.broadcast({type:"solo",place:"ride",name,from:role,id:++this.serial});
      }
      return;
    }
    if(!ready(me)||(rest&&!canRest(name)))return;
    const def=reactions[name];
    me.next=Date.now()+900;
    const event={id:++this.serial,name,from:role,place};
    if(!def.invite){
      me.next=Date.now()+def.duration*1000-150;
      me.send({...event,type:"solo"});
      if(ready(peer)&&(!peer.rest||canRest(name)))peer.send({...event,type:"solo"});
    }else if(ready(peer)&&compatible(name)){
      if(!meeting(actor(me),actor(peer),place))return me.send({type:"end",id:event.id,reason:"distance"});
      this.schedule({...event,type:"invite"},18);
    }else me.send({type:"unavailable"});
  }
  // Invitations bind the driver to the authenticated socket. The passenger
  // observes its snapshots and can return to their own car at any time.
  drive(role,msg){
    const me=this.players.get(role),peer=this.players.get(role==="vanik"?"arina":"vanik");
    if(msg.type==="drive"){
      const p=msg.pose;
      if(!Array.isArray(p)||p.length!==11||!p.every(Number.isFinite)||
        [0,1,5,6].some(i=>Math.abs(p[i])>5000)||Math.abs(p[3])>40||
        !Number.isInteger(p[4])||!cars[p[4]]||![0,1].includes(p[8])||![0,1].includes(p[9])||
        ![0,1,2,3].includes(p[10]))return;
      if(this.ride?.type==="aboard"&&role!==this.ride.driver)return;
      if(this.pair||p[8]||(this.ride?.type==="offer"&&Math.abs(p[3])>1))this.stopRide();
      if(this.pair&&(!p[8]||this.pair.place!=="city"))this.end("away");
      me.stage="city";
      me.frame={type:"drive",place:"city",pose:p};
      peer?.send(me.frame);
    }else if(msg.type==="roadExit"){
      if(me.stage==="city"){
        if(this.pair?.place==="city")this.end("away");
        this.stopRide();me.stage=null;me.frame=null;peer?.send({type:"left"});
      }
    }else if(msg.type==="offer"){
      if(this.ride||this.call||Date.now()<me.next)return;
      const parked=p=>p?.frame?.place==="city"&&!p.frame.pose[8]&&Math.abs(p.frame.pose[3])<=1;
      const away=["home","garden","museum"].includes(peer?.frame?.place);
      if(!parked(me)||(!parked(peer)&&!away)){
        me.send({type:"parkFirst"});return;
      }
      if(this.pair)this.end("away");
      me.next=Date.now()+2000;
      this.ride={type:"offer",driver:role,id:++this.serial};
      this.broadcast(this.ride);
      this.rideTimer=setTimeout(()=>this.stopRide(),20000);
    }else if(this.ride&&this.ride.id===msg.id){
      if(msg.type==="rideEnd")this.stopRide();
      if(msg.type==="board"&&this.ride?.type==="offer"&&role!==this.ride.driver){
        if(peer?.frame?.place!=="city"||peer.frame.pose[8]||Math.abs(peer.frame.pose[3])>1)return this.stopRide();
        clearTimeout(this.rideTimer);
        // A remote passenger has no car to publish until the ride ends.
        // Replay the stationary driver even when the driver has not moved.
        me.send(peer.frame);
        me.stage="city";
        me.frame=null;
        this.ride.type="aboard";
        this.broadcast(this.ride);
      }
    }
  }
  finishCall(reason){
    if(!this.call)return;
    clearTimeout(this.callTimer);
    this.call=null;
    this.broadcast({type:"callEnd",reason});
  }
  rendezvous(role,msg){
    const host=this.players.get(role),other=this.players.get(role==="arina"?"vanik":"arina");
    if(msg.type==="inviteShow"){
      const place=msg.place;
      const present=p=>p?.frame?.place===place||(place==="city"&&p?.stage==="city"&&this.ride?.type==="aboard");
      if(!["home","city"].includes(place)||!present(host)||this.pair||this.call||
        this.ride?.type==="offer"||Date.now()<(host.nextShow||0))return;
      host.nextShow=Date.now()+2000;
      if(!other)return host.send({type:"startShow",place});
      this.call={type:"call",fireworks:true,place,from:role,id:++this.serial};
      this.broadcast(this.call);
      this.callTimer=setTimeout(()=>this.finishCall("timeout"),25000);
      return;
    }
    if(msg.type==="call"){
      if(this.call||this.ride||this.pair||Date.now()<host.next)return;
      const here=host.frame;
      if(!other?.frame||!here)return host.send({type:"unavailable"});
      // Use the existing passenger flow for a driver. Pedestrians meet on foot.
      if(here.place==="city"&&!here.pose[8])return this.drive(role,{type:"offer"});
      host.next=Date.now()+2000;
      const hall=here.place==="museum"?here.pose[0]:null;
      const roses=hall!==null&&here.pose[2]<-49.5;
      this.call={type:"call",from:role,id:++this.serial,place:here.place,hall,roses};
      this.broadcast(this.call);
      this.callTimer=setTimeout(()=>this.finishCall("timeout"),30000);
      return;
    }
    const call=this.call;
    if(!call||call.id!==msg.id)return;
    if(msg.type==="callCancel")return this.finishCall("cancel");
    if(role===call.from||msg.type!=="come")return;
    if(call.fireworks){
      if(other?.frame?.place!==call.place&&!(call.place==="city"&&other?.stage==="city"&&this.ride?.type==="aboard"))
        return this.finishCall("moved");
      const startAt=Date.now()+900;
      this.finishCall("accepted");
      this.broadcast({type:"startShow",place:call.place,startAt});
      return;
    }
    const frame=other?.frame;
    if(frame?.place!==call.place||
      (call.place==="museum"&&(frame.pose[0]!==call.hall||(frame.pose[2]<-49.5)!==call.roses))||
      (call.place==="city"&&!frame.pose[8]))return this.finishCall("moved");
    host.send({type:"arrive",id:call.id,place:frame.place,pose:frame.pose});
    this.finishCall("accepted");
  }
  stopRide(){
    if(!this.ride)return;
    if(this.ride.type==="aboard"){
      const passenger=this.players.get(this.ride.driver==="arina"?"vanik":"arina");
      if(passenger)passenger.stage=null;
    }
    clearTimeout(this.rideTimer);
    this.ride=null;
    this.broadcast({type:"rideEnd"});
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
        this.finishCall("left");
        this.players.delete(role);
        this.stopRide();
        this.end('away');
        other()?.send({type:"left"});
        if(!this.players.size){
          this.lights={night:true,lamps:true};
          this.frost=[];
          this.festive={ornaments:0,blanket:false,rose:false};
          this.drink=null;
        }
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
        this.players.set(role,{socket,send,get frame(){return last;},set frame(value){last=value}});
        send({type:"joined",role,fireworkInvites:true,avatarSync:true,reactions:true,vehicleCount:cars.length,driving:true,crossScene:true,calls:true,sharedHome:true,festive:this.festive,drink:this.drink,activity:other()?.activity||null,...this.lights});
        for(let i=0;i<this.frost.length;i+=256)send({type:"frost",points:this.frost.slice(i,i+256)});
        if(other()?.frame)send(other().frame);
        if(other()?.outfit)send(other().outfit);
      }else if(msg.type==="outfit"){
        if(!Number.isInteger(msg.index)||msg.index<0||msg.index>=10)return;
        const event={type:"outfit",from:role,index:msg.index};
        this.players.get(role).outfit=event;
        other()?.send(event);
      }else if(msg.type==="cityMove"){
        const me=this.players.get(role),peer=other();
        const place=me.frame?.place;
        if(!place||(msg.place&&msg.place!==place))return;
        const walking=p=>{
          if(p?.frame?.place!==place)return false;
          if(place==="city")return p.frame.pose[8]===1;
          if(place==="museum")return p.frame.pose[0]===me.frame.pose[0]&&
            (p.frame.pose[2]<-49.5)===(me.frame.pose[2]<-49.5);
          return (place==="garden"||place==="home")&&p.stage===place&&!p.rest;
        };
        if(!walking(me)||this.pair||this.ride||time<(me.moveAfter||0))return;
        if(!["Dance1","Dance2","Dance3","AcrobaticFlip","BackFlip","HandstandFlip","Flex","PushUp"].includes(msg.name))return;
        if(msg.name==="PushUp"&&role!=="vanik")return;
        const sync=msg.sync===true&&msg.name!=="PushUp"&&walking(peer);
        me.moveAfter=time+500;
        const event={type:"cityMove",place,name:msg.name,from:role,sync,startAt:time+250};
        send(event);
        if(walking(peer))peer.send(event);
      }else if(["call","come","callCancel","inviteShow"].includes(msg.type)){
        this.rendezvous(role,msg);
      }else if(["drive","roadExit","offer","rideEnd","board"].includes(msg.type)){
        this.drive(role,msg);
      }else if(msg.type==="festive"){
        const player=this.players.get(role);
        if(msg.key==="square"){
          const peer=other();
          if(player.stage==="city"&&peer?.stage==="city"&&Date.now()>=(player.nextSalute||0)){
            player.nextSalute=Date.now()+3000;
            peer.send({type:"squareSalute"});
          }
          return;
        }
        if(player.frame?.place!=="home")return;
        const {key}=msg;
        if(key==="ornaments")this.festive.ornaments=(this.festive.ornaments+1)%5;
        else if(key==="blanket")this.festive.blanket=!this.festive.blanket;
        else if(key==="rose"||key==="water")this.festive.rose=true;
        else if(key==="present"&&other()?.frame?.place!=="home")return;
        else if(!["present","fireworks"].includes(key))return;
        this.broadcast({type:"festive",key,from:role,festive:this.festive});
      }else if(msg.type==="activity"){
        const player=this.players.get(role);
        player.activity=["window","sofa","bed","book","kitchen","gift"].includes(msg.value)?msg.value:null;
        other()?.send({type:"activity",value:player.activity});
      }else if(msg.type==="drink"||msg.type==="frost"){
        const player=this.players.get(role);
        if(player.frame?.place!=="home")return;
        if(msg.type==="drink"){
          if(player.activity!=="kitchen"||!["tea","cocoa"].includes(msg.value))return;
          this.drink=msg.value;
          this.broadcast({type:"drink",value:this.drink});
        }else if(player.activity==="window"){
          const p=msg.points;
          if(!Array.isArray(p)||p.length%4||p.length>96||
            !p.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i%2?600:960)))return;
          if(!p.length)this.frost=[];
          this.frost.push(...p);
          // Bound history and keep both views in sync when old segments expire.
          if(this.frost.length>16384)this.frost.splice(0,this.frost.length-16384);
          this.broadcast({type:"frost",points:p});
        }
      }else if(msg.type==="museum"){
        // Only room number and camera transform are shared. No album content.
        const p=msg.pose;
        if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||
          !Number.isInteger(p[0])||p[0]<0||p[0]>500||Math.abs(p[1])>5||
          p[2]<-73||p[2]>5||Math.abs(p[3])>Math.PI+.001)return;
        if(this.ride?.type==="aboard"&&this.ride.driver!==role)return;
        if(last?.place==="city")this.stopRide();
        if(this.pair&&(this.pair.place!=="museum"||!last||p[0]!==last.pose[0]||
          (p[2]<-49.5)!==(last.pose[2]<-49.5)))this.end("away");
        this.players.get(role).stage="museum";
        last={type:"museum",place:"museum",pose:p};
        other()?.send(last);
      }else if(msg.type==="museumExit"){
        if(last?.place==="museum"){
          if(this.pair?.place==="museum")this.end("away");
          last=null;
          this.players.get(role).stage=null;
          other()?.send({type:"left"});
        }
      }else if(msg.type==="pose"){
        if(this.ride?.type==="aboard"&&this.ride.driver!==role)return;
        if(last?.place==="city")this.stopRide();
        // Two transforms, walk speed, seat, curl, pet reaction and pet speed.
        if(!["home","garden"].includes(msg.place)||!Array.isArray(msg.pose)||
          msg.pose.length!==14||!msg.pose.every(n=>Number.isFinite(n)&&Math.abs(n)<=32))return close(4000);
        if(last&&last.place!==msg.place)this.end("away");
        last={type:"pose",place:msg.place,pose:msg.pose};
        other()?.send(last);
      }else if(msg.type==="stage"){
        const player=this.players.get(role);
        if(player.stage==='city'&&this.ride?.type==="aboard"&&this.ride.driver!==role)return;
        if(player.stage==='city')this.stopRide();
        player.stage=["home","garden"].includes(msg.place)?msg.place:null;
        const rest=player.stage==="home"&&["sofa","bed"].includes(msg.rest)?msg.rest:null;
        if(this.pair&&(player.rest??null)!==rest)this.end("away");
        player.rest=rest;
        if(this.pair&&player.stage!==this.pair.place)this.end("away");
      }else if(["react","cancel","reply"].includes(msg.type)){
        if(!this.call)this.react(role,msg);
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
