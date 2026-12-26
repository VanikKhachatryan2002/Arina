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
  const [driving,setDriving]=useState(false),[ride,setRide]=useState(null);
  const [crossScene,allowTravel]=useState(false),[peerHall,setPeerHall]=useState(null);
  const timers=useRef({});
  function reset(){
    for(const timer of Object.values(timers.current))clearTimeout(timer);
    timers.current={};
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
        enable(!!msg.reactions);setDriving(!!msg.driving);allowTravel(!!msg.crossScene);
        select(msg.role);report("");
      }
      if(msg.type==="joined"||msg.type==="light")setLights({night:msg.night,lamps:msg.lamps});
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
        if(msg.place==="museum"&&(previous?.place!=="museum"||msg.pose[0]!==previous.pose[0]))setPeerHall(msg.pose[0]);
      }
      if(msg.type==="left"){peer.current=null;setPeerHall(null);locate(null);}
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
  return {peerHall,crossScene,driving,ride,emotes,pair,solo,notice,perform,role,vanik:role==="vanik",join,leave,status,peer,place,send,light,...lights};
}

export function VisitButton({visit,onOpen}){
  const {role,vanik,place,join,leave,status}=visit;
  const dialog=useRef();
  const [choice,choose]=useState("arina");
  const other=vanik?"Арина":"Ваник";
  const title=place?other+(place==="home"?" дома":place==="city"?" в Ереване":place==="museum"?" в музее":" в саду"):role?"Ждём "+(vanik?"Арину":"Ваника"):"Сменить персонажа";
  useEffect(()=>{if(role)dialog.current?.close()},[role]);
  return <>
    <button className="visit-button" onClick={()=>{onOpen?.();dialog.current.showModal()}}>
      {!role&&status.startsWith("Нет связи")?"Нет связи · Войти":role?(vanik?"Ваник · ":"Арина · "):"♧ "}{title}
    </button>
    <dialog ref={dialog} className="visit-dialog" aria-label="Прогулка вдвоём"
      onCancel={()=>{if(!role)leave()}}
      onClose={e=>e.target.querySelector("form")?.reset()}>
      <h2>Прогулка вдвоём</h2>
      {role?<><p>{title}</p>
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
