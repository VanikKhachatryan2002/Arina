import React,{lazy,Suspense,useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import NewYearLetter from "./NewYearLetter.jsx";
import "../styles/new-year-2027.css";

const Home=lazy(()=>import("./BirthdayApp.jsx"));
const gifts=[
  ["🧸","Медвежонок","Пусть тебе всегда будет кого обнять."],
  ["🌹","Роза","Пусть в твоей жизни расцветает прекрасное."],
  ["☕","Чашка","Пусть каждое утро начинается с тепла."],
  ["⭐","Звёздочка","Пусть у тебя всегда остаётся надежда."],
  ["🐱","Котёнок","Пусть маленькие радости находят тебя сами."],
  ["🕊️","Голубь","Пусть в твоём сердце будет покой."],
  ["🤍","Для тебя","Ты заслуживаешь заботы, счастья и любви. Просто потому, что ты есть."]
];

function useKeepsake(key){
  const id="winter2027-"+key;
  const [value,set]=useState(()=>{try{return Number(localStorage.getItem(id))||0}catch{return 0}});
  return [value,n=>{set(n);try{localStorage.setItem(id,String(n))}catch{/* Private browsing */}}];
}

function Rose({open}){
  return <svg aria-hidden="true" viewBox="0 0 200 210" width="165" className={open?"bloomed":""}>
    <path stroke="#759e74" strokeWidth="5" fill="none" d="M100 172Q117 116 98 67"/>
    <path fill="#417660" d="M106 144Q62 150 42 100Q94 98 106 144M106 118Q109 82 159 85Q144 120 106 118"/>
    <g className="petals">{Array.from({length:14},(_,i)=><path key={i} transform={`translate(98 61) rotate(${i*137}) scale(${1-i*.055})`}
      d="M0 17C-75 0 -37 -63 4 -41Q43 -32 0 17" fill={["#8d183d","#be3150","#691430","#a12242"][i%4]} stroke="#ef8a87" strokeWidth="1.4"/>)}</g>
    <path fill="#ad604a" d="M62 157H138L129 201H71Z"/><rect x="55" y="151" width="90" height="13" rx="4" fill="#e9a672"/>
    {!open&&<path fill="#eff7ff" d="M55 155Q61 133 86 143Q117 116 145 155Z"/>}
  </svg>;
}

function Gift(){
  const [home,enter]=useState(false),[page,show]=useState(null);
  const [rose,bloom]=useKeepsake("rose"),[opened,save]=useKeepsake("boxes");
  const [lit,light]=useState(false),[gift,pick]=useState(null),[music,play]=useState(false);
  const [error,warn]=useState(false),audio=useRef(),dialog=useRef();
  useEffect(()=>{
    if(page){
      const el=dialog.current;
      el.showModal();
      return ()=>el.close();
    }
  },[page]);
  function toggle(){
    const song=audio.current;
    song.volume=.32;
    warn(false);
    if(song.paused)song.play().catch(()=>warn(true));
    else song.pause();
  }
  const musicButton=<button aria-pressed={music} onClick={toggle}>{error?"Повторить":music?"Ⅱ  Пауза":"♫  Музыка"}</button>;
  const open=card=>show(card===3?"letter":"gifts");
  return <>
    <audio ref={audio} src="./audio/quiet-snow.wav" preload="none" loop onPlay={()=>play(true)} onPause={()=>play(false)}/>
    {home?<Suspense fallback={<div className="ny loading">Зажигаем огонь в камине…</div>}>
      <Home holiday={{rose,lit,show,open,page,exit:()=>enter(false),musicButton}}/>
    </Suspense>:<main className="ny" style={{"--snow-house":"url('"+new URL("assets/cottage/new-year.png",document.baseURI).href+"')"}}>
      <div className="ny-art"/>
      <div className="ny-snow" aria-hidden="true">{Array.from({length:50},(_,i)=><i key={i} style={{left:(i*37%100)+"%",animationDelay:-i*.83+"s",animationDuration:9+i%11+"s"}}/>)}</div>
      <div className="ny-top"><a href="./index.html">← На главную</a>{musicButton}</div>
      <div className="ny-copy">
        <small>✧　31 декабря · 2026　✧</small>
        <h1>С Новым годом,<br/><em>Арина…</em></h1>
        <p>Я знаю, что в этом году Новый год может ощущаться совсем иначе.</p>
        <p>Поэтому я просто приготовил для тебя маленький уголок тепла. Здесь можно никуда не спешить.</p>
        <button className="ny-primary" onClick={()=>show("letter")}>Заглянуть в маленькое чудо　→</button>
        <div className="ny-links"><button onClick={()=>show("rose")}>Роза</button><button onClick={()=>show("gifts")}>Подарки</button><button onClick={()=>show("candle")}>Свеча</button><button onClick={()=>enter(true)}>В домик ↗</button></div>
      </div>
    </main>}
    {page&&<dialog key={page} className="ny-modal" ref={dialog} aria-label="Новогодний подарок" onCancel={()=>show(null)}>
      <div className="ny-tools">{musicButton}<button onClick={()=>show(null)}>Закрыть ×</button></div>
      {page==="letter"&&<><NewYearLetter/><button className="ny-primary" onClick={()=>show("rose")}>Зимняя роза →</button></>}
      {page==="rose"&&<>
        <h2>Помнишь свои розы?</h2>
        <button className="ny-rose" aria-label="Прикоснуться к розе" onClick={()=>bloom(1)}><Rose open={rose}/></button>
        {rose?<><p>Я помню. В этот раз мне захотелось подарить одну из них тебе.</p><p>Пусть даже среди самой холодной зимы в твоей жизни находится место для чего-то прекрасного.</p>
          <button className="ny-primary" onClick={()=>show("gifts")}>К подаркам →</button></>:<button className="ny-primary" onClick={()=>bloom(1)}>Коснись бутона</button>}
      </>}
      {page==="gifts"&&<>
        <h2>Семь маленьких пожеланий</h2>
        <p>Открывай их, когда захочется.</p>
        <div className="ny-boxes">{gifts.map(([icon,title],i)=><button key={title} aria-label={opened&1<<i?title:"Подарок "+(i+1)} aria-pressed={gift===i} onClick={()=>{save(opened|1<<i);pick(i)}}>{opened&1<<i?icon:<span>{i+1}</span>}</button>)}</div>
        <div className="ny-wish" aria-live="polite">{gift!==null&&<><strong>{gifts[gift][1]}</strong><p>{gifts[gift][2]}</p></>}</div>
        <button onClick={()=>show("candle")}>Свеча памяти</button>
      </>}
      {page==="candle"&&<>
        <h2>Тихий огонёк</h2>
        <div className={"ny-candle"+(lit?" burning":"")}/>
        <p aria-live="polite">{lit?"Есть люди, любовь которых остаётся с нами навсегда. 🤍":"Если захочется, здесь можно зажечь свечу в память о дорогом человеке."}</p>
        <button onClick={()=>light(!lit)}>{lit?"Погасить свечу":"Зажечь свечу"}</button>
      </>}
      <div><button className="ny-home" onClick={()=>{show(null);enter(true)}}>{home?"Вернуться в домик":rose?"В домик с розой →":"Войти в домик →"}</button></div>
    </dialog>}
  </>;
}
createRoot(document.getElementById("root")).render(<Gift/>);
