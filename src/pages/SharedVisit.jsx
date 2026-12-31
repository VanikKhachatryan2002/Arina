import {reactions} from "./reactions.mjs";
import React,{useCallback,useEffect,useRef,useState} from "react";
import "../styles/shared-visit.css";

const endpoint=import.meta.env.DEV
  ? (location.protocol==="https:"?"wss://":"ws://")+location.host+"/visit"
  : "wss://arina.sendemail.workers.dev/visit";
const errors={
  4001:"Неверный код. Попробуй ещё раз.",
  4002:"Этот персонаж уже в игре.",
  4004:"Коды для встречи ещё не настроены."
};

export function useVisit(active){
  const socket=useRef(null),peer=useRef(null);
  const [role,select]=useState(null),[place,locate]=useState(null);
  const [status,report]=useState(""),[lights,setLights]=useState({night:true,lamps:true});
  const [emotes,enable]=useState(false),[pair,setPair]=useState(null);
  const [solo,setSolo]=useState({}),[notice,tell]=useState("");
  const [avatarSync,setAvatarSync]=useState(false);
  const [outfits,setOutfits]=useState({arina:0,vanik:0});
  const [cityMoves,setCityMoves]=useState({});
  const [museumPreview,previewActor]=useState(false);
  function previewMuseum(seconds){
    clearTimeout(timers.current.avatar);
    previewActor(true);
    if(seconds)timers.current.avatar=setTimeout(()=>previewActor(false),seconds*1000);
  }
  function animateCity({from,name,sync,startAt,place="city"},self=role||"arina"){
    // Convert the room's start time to a monotonic clock with a bound for device skew.
    const delay=startAt?Math.max(-250,Math.min(250,startAt-Date.now())):0;
    const cue={name,sync,place,start:performance.now()+delay};
    if(place==="museum"&&(sync||from===self)){
      const seconds={Dance1:10,Dance2:22.57,Dance3:5.94,AcrobaticFlip:3.87,BackFlip:2.17,HandstandFlip:3.54,Flex:sync||from==="vanik"?6.94:16.2,PushUp:1.54};
      previewMuseum((seconds[name]||3)+.35);
    }
    setCityMoves(previous=>sync?{arina:cue,vanik:cue}:{...previous,[from]:cue});
  }
  const [vehicleCount,setVehicleCount]=useState(3);
  const [driving,setDriving]=useState(false),[ride,setRide]=useState(null);
  const [crossScene,allowTravel]=useState(false),[peerHall,setPeerHall]=useState(null);
  const [peerGarden,setPeerGarden]=useState(false);
  const [calls,allowCalls]=useState(false),[call,setCall]=useState(null);
  const [arrival,arrive]=useState(null);
  const [sharedHome,shareHome]=useState(false),[activity,setActivity]=useState(null);
  const [festive,decorate]=useState({ornaments:0});
  const [seasonal,syncSeason]=useState(false);
  const [present,receive]=useState(false),[water,pour]=useState(0);
  const [shows,enableShows]=useState(false),[show,setShow]=useState(null);
  const [legacyInvite,setLegacyInvite]=useState(null);
  function startShow(place,start=performance.now()){
    setShow({place,start});
  }
  function inviteShow(place){
    if(role&&shows){send({type:"inviteShow",place});return}
    startShow(place);
    if(seasonal)send({type:"festive",key:place==="city"?"square":"fireworks"});
  }
  function legacyShow(place){
    setLegacyInvite({place,start:performance.now()});
    clearTimeout(timers.current.salute);
    timers.current.salute=setTimeout(()=>setLegacyInvite(null),11500);
  }

  const [drink,setDrink]=useState(null);
  const frost=useRef({points:[],listeners:new Set()}).current;
  function paint(points){
    if(!points.length)frost.points=[];
    frost.points.push(...points);
    const overflow=frost.points.length-16384;
    if(overflow>0)frost.points.splice(0,overflow);
    for(const draw of frost.listeners)draw(overflow>0?null:points);
  }
  const timers=useRef({});
  function reset(){
    for(const timer of Object.values(timers.current))clearTimeout(timer);
    timers.current={};
    enableShows(false);setShow(null);setLegacyInvite(null);receive(false);pour(0);syncSeason(false);decorate({ornaments:0});shareHome(false);setActivity(null);setDrink(null);paint([]);
    allowCalls(false);setCall(null);arrive(null);
    previewActor(false);setAvatarSync(false);setCityMoves({});setOutfits({arina:0,vanik:0});
    setDriving(false);setRide(null);allowTravel(false);setPeerHall(null);
    setPair(null);setSolo({});tell("");enable(false);
  }
  function message(text){
    tell(text);
    clearTimeout(timers.current.notice);
    timers.current.notice=setTimeout(()=>tell(""),3200);
  }
  function play(msg){
    const key=msg.from;
    const cue={...msg,start:performance.now()};
    setSolo(s=>({...s,[key]:cue}));
    clearTimeout(timers.current[key]);
    timers.current[key]=setTimeout(()=>setSolo(s=>({...s,[key]:null})),reactions[msg.name].duration*1000);
  }
  function perform(name,place){
    if(role&&emotes)send({type:"react",name});
    else if(!reactions[name].invite)play({from:role||"arina",name,place});
  }
  function leave(){
    reset();
    const ws=socket.current;
    socket.current=null;
    ws?.close();
    peer.current=null;
    select(null);locate(null);report("");
  }
  useEffect(()=>{
    if(!active)leave();
    const pulse=setInterval(()=>{
      const ws=socket.current;
      if(ws?.readyState===1&&role)ws.send('{"type":"ping"}');
    },12000);
    window.addEventListener("pagehide",leave);
    return ()=>{clearInterval(pulse);window.removeEventListener("pagehide",leave)};
  },[active,role]);
  useEffect(()=>()=>{socket.current?.close();for(const t of Object.values(timers.current))clearTimeout(t)},[]);
  function join(name,code){
    leave();
    report("Соединяем…");
    const ws=socket.current=new WebSocket(endpoint);
    const timeout=setTimeout(()=>ws.close(),12000);
    ws.onopen=()=>{ws.send(JSON.stringify({role:name,code}));ws.onopen=null;};
    ws.onmessage=e=>{
      if(socket.current!==ws)return;
      const msg=JSON.parse(e.data);
      if(msg.type==="joined"){
        clearTimeout(timeout);
        syncSeason(!!msg.festive);decorate(msg.festive||{ornaments:0});shareHome(!!msg.sharedHome);setActivity(msg.activity||null);setDrink(msg.drink||null);paint([]);
        setAvatarSync(!!msg.avatarSync);enableShows(!!msg.fireworkInvites);
        setVehicleCount(msg.vehicleCount||3);
        enable(!!msg.reactions);setDriving(!!msg.driving);allowTravel(!!msg.crossScene);allowCalls(!!msg.calls);
        select(msg.role);report("");
      }
      if(msg.type==="joined"||msg.type==="light")setLights({night:msg.night,lamps:msg.lamps});
      if(msg.type==="outfit")setOutfits(previous=>({...previous,[msg.from]:msg.index}));
      if(msg.type==="cityMove")animateCity(msg,name);
      if(msg.type==="startShow"){
        const delay=msg.startAt?Math.max(0,Math.min(900,msg.startAt-Date.now())):0;
        startShow(msg.place,performance.now()+delay);
      }
      if(msg.type==="squareSalute")legacyShow("city");
      if(msg.type==="festive"){
        decorate(msg.festive);
        if(msg.key==="fireworks"&&msg.from!==name)legacyShow("home");
        if(msg.key==="present"&&msg.from!==name)receive(true);
        if(msg.key==="water")pour(performance.now());
        if(msg.key==="present")message(msg.from===name?"Подарок отправлен 🎁":"Для тебя подарок под ёлкой 🎁");
        if(msg.key==="water")message("Роза полита 🌹");
      }
      if(msg.type==="call"){tell("");setCall(msg)}
      if(msg.type==="callEnd"){
        setCall(null);
        if(msg.reason==="timeout")message("Время приглашения истекло.");
        if(msg.reason==="cancel")message("Приглашение закрыто.");
        if(msg.reason==="moved")message("Место встречи изменилось. Позови ещё раз.");
      }
      if(msg.type==="arrive")arrive(msg);
      if(msg.type==="frost")paint(msg.points);
      if(msg.type==="drink")setDrink(msg.value);
      if(msg.type==="activity")setActivity(msg.value);
      if(msg.type==="solo")play(msg);
      if(msg.type==="unavailable")message("Сейчас не получится. Попробуйте, когда оба будете на прогулке.");
      if(msg.type==="invite"||msg.type==="together"){
        const duration=msg.type==="invite"?18:msg.stage.approach+reactions[msg.name].duration+.25;
        const remaining=msg.expiry-Date.now();
        // Use the monotonic clock for animation, even on phones with skewed clocks.
        const lag=Math.max(0,Math.min(210,duration*1000-remaining));
        setPair({...msg,start:performance.now()+250-lag});
        setSolo({});tell("");
      }
      if(msg.type==="end"){
        setPair(p=>p?.id===msg.id?null:p);
        if(msg.reason==="distance")message("Подойдите ближе друг к другу — до пяти метров.");
        if(msg.reason==="decline")message("Может быть, в другой раз 🤍");
        if(msg.reason==="expired")message("Время приглашения истекло.");
      }
      if(msg.type==="offer"||msg.type==="aboard")setRide(msg);
      if(msg.type==="aboard"&&msg.driver===name){
        peer.current=null;locate("city");setPeerHall(null);
      }
      if(msg.type==="parkFirst")message("Для приглашения остановите обе машины.");
      if(msg.type==="rideEnd"||msg.type==="left")setRide(null);
      if(msg.type==="drive"||msg.type==="pose"||msg.type==="museum"){
        const previous=peer.current;
        peer.current=msg;locate(msg.place);
        if(msg.place==="museum"){
          if(previous?.place!=="museum"||msg.pose[0]!==previous.pose[0])setPeerHall(msg.pose[0]);
          if(previous?.place!=="museum"||(previous.pose[2]<-49.5)!==(msg.pose[2]<-49.5))setPeerGarden(msg.pose[2]<-49.5);
        }
      }
      if(msg.type==="left"){setActivity(null);peer.current=null;setPeerHall(null);setPeerGarden(false);locate(null);}
    };
    ws.onclose=e=>{
      clearTimeout(timeout);
      if(socket.current!==ws)return;
      leave();report(errors[e.code]||"Нет связи. Сейчас прогулка в одиночку.");
    };
  }
  const send=useCallback(msg=>{
    const ws=socket.current;
    if(role&&ws?.readyState===1&&ws.bufferedAmount<8192)ws.send(JSON.stringify(msg));
  },[role]);
  function light(key){
    if(role)send({type:"light",key,value:!lights[key]});
    else setLights({...lights,[key]:!lights[key]});
  }
  function celebrate(key){
    if(seasonal)return send({type:"festive",key});

    if(key==="water"){pour(performance.now());message("Роза полита 🌹")}
    if(key==="ornaments")decorate(v=>({...v,ornaments:(v.ornaments+1)%5}));
    if(key==="blanket")decorate(v=>({...v,blanket:!v.blanket}));
  }
  return {outfits,cityMoves,avatarSync,museumPreview,
    closePreview(){clearTimeout(timers.current.avatar);previewActor(false)},
    dress(index,place){
      if(place==="museum")previewMuseum();
      setOutfits(previous=>({...previous,[role||"arina"]:index}));
      if(avatarSync)send({type:"outfit",index});
    },
    move(name,sync,place){
      if(avatarSync)send({type:"cityMove",name,sync,place});
      else animateCity({from:role||"arina",name,place,sync:false});
    },
    vehicleCount,show,setShow,inviteShow,legacyInvite,setLegacyInvite,startShow,present,receive,water,festive,seasonal,celebrate,sharedHome,activity,drink,frost,
    make:value=>sharedHome?send({type:"drink",value}):setDrink(value),
    draw:points=>sharedHome?send({type:"frost",points}):paint(points),
    calls,call,arrival,peerGarden,peerHall,crossScene,driving,ride,emotes,pair,solo,notice,perform,role,vanik:role==="vanik",join,leave,status,peer,place,send,light,...lights};
}

function meetingName({place,hall,roses}){
  if(place==="museum")return (roses?"Розовый сад · ":"Музей · ")+"зал "+(hall+1);
  return {home:"Дом у камина",garden:"Зимний сад",city:"Прогулка по Еревану"}[place];
}

export function VisitButton({visit,onOpen}){
  const {role,vanik,place,join,leave,status}=visit;
  const dialog=useRef();
  const [choice,choose]=useState("arina");
  const other=vanik?"Арина":"Ваник";
  const {send}=visit;
  const call=visit.call?.fireworks?null:visit.call;
  const incoming=call&&call.from!==role;
  const title=place?other+(place==="home"?" дома":place==="city"?" в Ереване":place==="museum"?" в музее":" в саду"):role?"Ждём "+(vanik?"Арину":"Ваника"):"Сменить персонажа";
  useEffect(()=>{if(role)dialog.current?.close()},[role]);
  useEffect(()=>{
    if(!call)return;
    const el=dialog.current;
    document.exitPointerLock?.();
    onOpen?.();
    if(!el.open)el.showModal();
    return ()=>el.close();
  },[call,onOpen]);
  useEffect(()=>{if(visit.ride)dialog.current?.close()},[visit.ride]);
  const cancelCall=()=>send({type:"callCancel",id:call.id});
  return <>
    <button className="visit-button" onClick={()=>{onOpen?.();dialog.current.showModal()}}>
      {!role&&status.startsWith("Нет связи")?"Нет связи · Войти":role?(vanik?"Ваник · ":"Арина · "):"♧ "}{title}
    </button>
    <dialog ref={dialog} className="visit-dialog" aria-label="Прогулка вдвоём"
      onCancel={e=>{if(call){e.preventDefault();cancelCall()}else if(!role)leave()}}
      onClose={e=>e.target.querySelector("form")?.reset()}>
      {call?<div className="meet-request">
        <h2>{incoming?other+" зовёт тебя":"Приглашение отправлено"}</h2>
        <p>{meetingName(call)}</p>
        {incoming&&<button className="primary" onClick={()=>send({type:"come",id:call.id})}>Я иду</button>}
        <button onClick={cancelCall}>{incoming?"Остаться здесь":"Отменить приглашение"}</button>
      </div>:<>
      <h2>Прогулка вдвоём</h2>
      {role?<><p>{title}</p>
        {visit.calls&&place&&!visit.ride&&!visit.pair&&<button className="primary" onClick={()=>send({type:"call"})}>
          {vanik?"Позвать Арину к себе":"Позвать Ваника к себе"}</button>}
        {visit.notice&&<p role="status">{visit.notice}</p>}
        <button onClick={()=>{leave();dialog.current.close()}}>Выйти из встречи</button></>:
        <form onSubmit={e=>{
          e.preventDefault();
          join(choice,e.target.elements.code.value);
          e.target.reset();
        }}>
          <p>Кем ты хочешь войти?</p>
          <div>{["arina","vanik"].map(name=><button key={name} type="button"
            aria-pressed={choice===name} onClick={()=>choose(name)}>
            {name==="arina"?"Арина и кот":"Ваник и пёс"}</button>)}</div>
          <label>Личный код<input name="code" type="password" autoComplete="off" required maxLength={128}/></label>
          <p>Вы увидите друг друга и ваших питомцев дома, в саду, в музее и на улицах Еревана.</p>
          <div role="status">{status}</div>
          <button className="primary" disabled={status==="Соединяем…"}>Войти во встречу</button>
        </form>}
      <button onClick={()=>{if(!role)leave();dialog.current.close()}}>Закрыть</button>
      </>}
    </dialog>
  </>;
}

export function RideInvite({visit,pause}){
  const dialog=useRef(null);
  const {ride,role,send}=visit;
  const id=ride?.type==="offer"&&role&&role!==ride.driver?ride.id:null;
  useEffect(()=>{
    if(id==null)return;
    if(document.pointerLockElement)document.exitPointerLock?.();
    pause?.();
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[id,pause]);
  if(id==null)return null;
  const decline=()=>send({type:"rideEnd",id});
  return <dialog className="trip-invite" ref={dialog} aria-labelledby="trip-title"
    onCancel={e=>{e.preventDefault();decline()}}>
    <h2 id="trip-title">{visit.vanik?"Арина":"Ваник"} зовёт тебя в Ереван</h2>
    <p>Сесть в машину и поехать вместе?</p>
    <button className="yes" onClick={()=>send({type:"board",id})}>Поехали вместе</button>
    <button onClick={decline}>Остаться здесь</button>
  </dialog>;
}

export function ShowInvite({visit}){
  const ref=useRef(null);
  const call=visit.call?.fireworks?visit.call:null;
  const legacy=visit.legacyInvite;
  const offer=call||legacy;
  useEffect(()=>{
    if(!offer)return;
    if(document.pointerLockElement)document.exitPointerLock?.();
    const el=ref.current;
    el.showModal();
    return ()=>el.close();
  },[offer]);
  if(!offer)return null;
  const incoming=legacy||call.from!==visit.role;
  const cancel=()=>call?visit.send({type:"callCancel",id:call.id}):visit.setLegacyInvite(null);
  function watch(){
    if(legacy){visit.startShow(legacy.place,legacy.start);visit.setLegacyInvite(null)}
    else if(incoming)visit.send({type:"come",id:call.id});
    else {cancel();visit.startShow(call.place)}
  }
  return <dialog className="trip-invite" ref={ref} aria-labelledby="show-title"
    onCancel={e=>{e.preventDefault();cancel()}}>
    <h2 id="show-title">{incoming?(visit.vanik?"Арина":"Ваник")+" приглашает тебя посмотреть салют":"Приглашение отправлено"}</h2>
    <p>{offer.place==="city"?"Салют над площадью Республики":"Новогодний салют у домика"}</p>
    <button className="yes" onClick={watch}>{incoming?"Смотреть вместе":"Смотреть самостоятельно"}</button>
    <button onClick={cancel}>{incoming?"Не сейчас":"Отменить приглашение"}</button>
  </dialog>;
}
