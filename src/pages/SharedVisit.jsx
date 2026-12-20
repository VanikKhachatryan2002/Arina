import React,{useEffect,useRef,useState} from "react";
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
  function leave(){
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
  useEffect(()=>()=>socket.current?.close(),[]);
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
        select(msg.role);report("");
      }
      if(msg.type==="joined"||msg.type==="light")setLights({night:msg.night,lamps:msg.lamps});
      if(msg.type==="pose"){peer.current=msg;locate(msg.place);}
      if(msg.type==="left"){peer.current=null;locate(null);}
    };
    ws.onclose=e=>{
      clearTimeout(timeout);
      if(socket.current!==ws)return;
      leave();report(errors[e.code]||"Нет связи. Сейчас прогулка в одиночку.");
    };
  }
  function send(msg){
    const ws=socket.current;
    if(role&&ws?.readyState===1&&ws.bufferedAmount<8192)ws.send(JSON.stringify(msg));
  }
  function light(key){
    if(role)send({type:"light",key,value:!lights[key]});
    else setLights({...lights,[key]:!lights[key]});
  }
  return {role,vanik:role==="vanik",join,leave,status,peer,place,send,light,...lights};
}

export function VisitButton({visit}){
  const {role,vanik,place,join,leave,status}=visit;
  const dialog=useRef();
  const [choice,choose]=useState("arina");
  const other=vanik?"Арина":"Ваник";
  const title=place?other+(place==="home"?" дома":" в саду"):role?"Ждём "+(vanik?"Арину":"Ваника"):"Сменить персонажа";
  useEffect(()=>{if(role)dialog.current?.close()},[role]);
  return <>
    <button className="visit-button" onClick={()=>dialog.current.showModal()}>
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
          <p>Вы увидите друг друга и ваших питомцев в доме и в саду.</p>
          <div role="status">{status}</div>
          <button className="primary" disabled={status==="Соединяем…"}>Войти во встречу</button>
        </form>}
      <button onClick={()=>{if(!role)leave();dialog.current.close()}}>Закрыть</button>
    </dialog>
  </>;
}
