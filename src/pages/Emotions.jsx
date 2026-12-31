import {Wardrobe} from "../components/AvatarRig";
import React,{useEffect,useRef} from "react";
import {canRest,reactions} from "./reactions.mjs";

export default function Emotions({visit,place,stop,rest=null}){
  const {role,emotes,send,pair,solo,notice,perform}=visit;
  const menu=useRef();
  const same=role&&visit.place===place&&emotes&&!visit.call&&!visit.ride&&
    (place!=="city"||visit.peer.current?.pose[8]===1)&&
    (place!=="museum"||(visit.peerHall===visit.room&&visit.peerGarden===visit.roses));
  const matched=place!=="home"||(!rest&&!visit.activity)||(rest&&visit.activity===rest);
  const pending=pair?.type==="invite",incoming=pending&&role!==pair.from;
  const self=role||"arina";
  useEffect(()=>{
    if(!emotes||!role||place==="city"||place==="museum")return;
    send({type:"stage",place,rest});
    return ()=>send({type:"stage",place:null});
  },[role,place,emotes,send,rest]);
  useEffect(()=>{
    if(!pair)return;
    menu.current?.close();
    stop();
  },[pair]);
  useEffect(()=>{
    if(visit.call||visit.ride)menu.current?.close();
  },[visit.call,visit.ride]);
  function choose(name){
    menu.current.close();
    perform(name,place);
  }
  const hint=!role?"Войдите в «Прогулку вдвоём», чтобы пригласить друг друга.":
    !emotes?"На сервере пока доступны только одиночные эмоции.":
    !matched?"Сядьте рядом на диване или прилягте вместе на кровать.":
    !same?"Подойдите друг к другу в одном месте. В Ереване оба должны выйти из машины.":"Для действий вдвоём нужно согласие обоих.";
  return <>
    {!pair&&<div className="avatar-actions">
      {place!=="city"&&<Wardrobe visit={visit} place={place} foot={!rest} reset={stop}/>}
      <button className="emote-open" onClick={()=>{
        stop();
        if(!menu.current.open)menu.current.showModal();
      }}>♡ Эмоции</button>
    </div>}
    <dialog className="visit-dialog emote-menu" aria-label="Эмоции" ref={menu}>
      <h2>Эмоции</h2>
      {[false,true].map(shared=><React.Fragment key={String(shared)}>
        {shared&&<h3>Вдвоём</h3>}
        <div className="emote-grid">
          {Object.entries(reactions).filter(([name,r])=>!!r.invite===shared&&(!rest||canRest(name))&&
            (!role||visit.sharedHome||!["heart","hands","tender"].includes(name))).map(([name,r])=>
            <button key={name} disabled={!!solo[self]||(shared&&(!same||!matched))} onClick={()=>choose(name)}>
              <span aria-hidden="true">{r.icon}</span>{r.label}
            </button>)}
        </div>
      </React.Fragment>)}
      <p>{hint}</p>
      <button onClick={()=>menu.current.close()}>Закрыть</button>
    </dialog>
    {pair&&<div className="emote-invite" role="status">
      <div>{reactions[pair.name].icon} {incoming?(pair.from==="vanik"?"Ваник":"Арина")+" "+reactions[pair.name].invite:
        pending?"Ждём ответа…":reactions[pair.name].label}</div>
      {incoming&&<button className="primary" onClick={()=>send({type:"reply",id:pair.id,accept:true})}>Принять</button>}
      <button onClick={()=>send({type:incoming?"reply":"cancel",id:pair.id,accept:false})}>
        {incoming?"Позже":pending?"Отменить":"Остановить"}
      </button>
    </div>}
    {!pair&&notice&&<div className="emote-notice" role="status">{notice}</div>}
  </>;
}
