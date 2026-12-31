import React, {lazy, Suspense, useEffect, useRef, useState} from "react";
import {useVisit,RideInvite,ShowInvite} from "../pages/SharedVisit.jsx";
import "../styles/birthday-2026.css";


const WinterGift = lazy(()=>import("../pages/WinterGift.jsx"));
const CottageWalk = lazy(()=>import("../pages/CottageWalk.jsx"));
const MuseumTrip=lazy(()=>import("../pages/MuseumTrip.jsx"));
const Yerevan = lazy(()=>import("../pages/Yerevan.jsx"));
const GardenWalk = lazy(()=>import("../pages/GardenWalk.jsx"));
const letter = `В этот день мне хочется пожелать тебе немного больше тепла, немного больше спокойствия и как можно больше добрых мгновений в жизни.

Я понимаю, что сейчас тебе может быть особенно тяжело. И тебе совсем не обязательно сегодня улыбаться или делать вид, что всё хорошо.

Я просто захотел сделать для тебя что-то маленькое и доброе.

Ты однажды рассказывала мне, как сделала маленьких котят, чтобы подарить радость ребёнку. Мне запомнилось, с какой нежностью и заботой ты это делала.

И сегодня один маленький котёнок пришёл к тебе. Он немножко неуклюжий, очень любит объятия и совершенно не умеет писать поздравления, поэтому попросил меня помочь.

Пусть в твоей жизни всегда остаётся место для маленьких чудес. Пусть рядом будут люди, которые умеют слышать тебя даже в тишине.

Желаю тебе здоровья, душевного покоя и бережного отношения к себе.

Спасибо тебе за то, что ты есть в этом мире.

Береги себя, Арина.`;

const wishes = [
  "Пусть у тебя всегда будет место, где тебе спокойно.",
  "Пусть рядом будут люди, с которыми можно быть собой.",
  "Пусть жизнь бережно относится к твоему доброму сердцу.",
  "Пусть однажды твои самые заветные мечты станут реальностью.",
];
const places = ["Домик", "У камина", "Зимний сад"];
const gifts = ["🧸 Объятия", "☕ Какао", "🌷 Цветы", "✉ Письмо"];

function Backup({place}) {
  return <div className="backup" aria-hidden="true">{["🌲 🏡 🌲","🪵 🔥 🎁","🌷 🌼 🌻"][place]}<br/>🐈</div>;
}
class SafeScene extends React.Component {
  state = { failed:false };
  static getDerivedStateFromError() {return {failed:true};}
  render() {return this.state.failed ? this.props.backup : this.props.children;}
}

function Surprise({card,setCard,go}) {
  const ref = useRef(null);
  const [sweets,add] = useState(0);
  useEffect(()=>{
    const dialog = ref.current;
    dialog.showModal();
    return ()=> dialog.close();
  },[]);
  useEffect(()=>{ref.current.scrollTop=0;ref.current.focus();},[card]);
  return <dialog ref={ref} aria-labelledby="caption" onCancel={()=>setCard(null)}
    onClick={e=>{if(e.target===ref.current)setCard(null);}}>
    <article>
      <button className="close" aria-label="Закрыть" onClick={()=>setCard(null)}>×</button>
      {card==="box" && <>
        <div className="big">🎁</div>
        <h2 id="caption">Маленькие радости</h2>
        <div className="choices">{gifts.map((name,i)=><button key={name} onClick={()=>i===2?go(2):setCard(i)}>{name}</button>)}</div>
      </>}
      {card===0 && <>
        <div className="big hug">🧸</div>
        <h2 id="caption">От мишки</h2>
        <p>Если сегодня тебе хочется объятий, я здесь. У меня даже лапки для этого есть.</p>
      </>}
      {card===1 && <>
        <div className="big">☕</div>
        <h2 id="caption">Чашечка тепла</h2>
        <p aria-live="polite">{["Горячее какао для Арины.","Одна зефирка…","Ещё одна…","Теперь в самый раз!"][sweets]}</p>
        <div className="mallows" aria-hidden="true">{"🤍".repeat(sweets)}</div>
        <button onClick={()=>add((sweets+1)%4)}>{sweets===3?"Ещё чашечку":"Добавить зефирку"}</button>
      </>}
      {card===3 && <div className="letter">
        <small>22 декабря 2026 года</small>
        <h2 id="caption">Арина, с днём рождения. 🤍</h2>
        {letter.split("\n\n").map(p=><p key={p}>{p}</p>)}
        <p><i>С теплом,<br/>Ваник 🤍</i></p>
      </div>}
      {card!=="box" && <button className="return" onClick={()=>setCard("box")}>К подаркам</button>}
    </article>
  </dialog>;
}

function HomeLink(){
  return <a className="gift-home" href="./index.html" aria-label="Домой, на главную страницу" title="Домой">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/>
    </svg>
    <span>Домой</span>
  </a>;
}

function Visit({visit,exit,still,home=false,garden,drive,card,openCard}){
  const [ready,setReady]=useState(false);
  return <>
    <Suspense fallback={null}>
      {home?<CottageWalk visit={visit} {...{exit,still,garden,drive,card,openCard,ready}} onReady={setReady}/>:
        <GardenWalk visit={visit} exit={exit} still={still} wishes={wishes} onReady={setReady} ready={ready}/>}
    </Suspense>
    {!ready && <div className="garden-loading" role="status">
      <div className="garden-bloom" aria-hidden="true">
        {Array.from({length:8},(_,i)=><i key={i} style={{"--petal":i}}/>)}
      </div>
      <strong>{home?"Твой уютный дом":"Сад тихих чудес"}</strong>
      <span>{home?"Зажигаем огонь в камине…":"Загружаем сад…"}</span>
    </div>}
    {(!home||!ready)&&<button className="leave" onClick={exit}>← Назад</button>}
  </>;
}

export default function Birthday({museum=false,holiday=null}){
  const [inside,enter]=useState(!!holiday);
  const [walking,walk] = useState(false);
  const [city,drive]=useState(false);
  const [gallery,showGallery]=useState(museum),[backAtMuseum,returnToPlaza]=useState(false);
  const visit=useVisit(museum||walking||inside||city||gallery);
  const boarding=visit.ride?.type==="aboard"&&visit.role!==visit.ride.driver;
  useEffect(()=>{
    if(boarding){
      setCard(null);showGallery(false);returnToPlaza(false);drive(true);
    }
  },[boarding]);
  const [meeting,meet]=useState(null);
  useEffect(()=>{
    if(!visit.arrival)return;
    const {place}=visit.arrival;
    meet(visit.arrival);
    setCard(null);
    enter(place==="home");
    walk(place==="garden");
    drive(place==="city"||place==="museum");
    showGallery(place==="museum");
    returnToPlaza(false);
  },[visit.arrival]);
  useEffect(()=>{
    if(!visit.show)return;
    const cityShow=visit.show.place==="city";
    setCard(null);holiday?.show(null);
    walk(false);showGallery(false);drive(cityShow);enter(!cityShow);
  },[visit.show]);
  const scene=gallery?"museum":city?"city":walking?"garden":inside?"home":null;
  useEffect(()=>{
    if(meeting&&(meeting.place!==scene||boarding||!visit.role))meet(null);
  },[scene,meeting,boarding,visit.role]);
  const shared={...visit,meeting,holiday};
  const leave = React.useCallback(()=>walk(false),[]);
  const [place,setPlace] = useState(0);
  const [pet,setPet] = useState(false);
  const [card,setCard] = useState(null);
  const [flower,pick] = useState(-1);
  const [still,pause] = useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const timer = useRef();
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  function onPet(){
    clearTimeout(timer.current);
    setPet(true);
    timer.current=setTimeout(()=>setPet(false),3000);
  }
  function go(i){
    setPlace(i);
    setCard(null);
    setPet(false);
  }
  function cottage(){go(1);enter(true);}
  const show = ()=>setCard("box");
  const backup = <Backup place={place}/>;
  if(gallery&&!boarding)return <><ShowInvite visit={visit}/><Suspense fallback={<main className="winter journey"><div className="garden-loading">Открываем музей…</div></main>}>
    <MuseumTrip key={meeting?.id} visit={shared} standalone={museum} back={()=>{showGallery(false);returnToPlaza(true)}}/>
  </Suspense></>;
  if(city||boarding)return <main className="winter journey">
    <ShowInvite visit={visit}/>
    <SafeScene key={(visit.role||"solo")+(meeting?.id||"")} backup={<div className="garden-loading" role="alert">
      Не удалось загрузить город.<button onClick={()=>drive(false)}>← Назад</button>
    </div>}>
      <Suspense fallback={<div className="garden-loading" role="status">Загружаем Ереван…</div>}>
        <Yerevan visit={shared} still={still} returning={backAtMuseum} openMuseum={()=>showGallery(true)}
          exit={()=>{drive(false);showGallery(museum);returnToPlaza(false)}}/>
      </Suspense>
    </SafeScene>
  </main>;
  if(holiday&&!walking&&!inside)return <ReturnToGift exit={holiday.exit}/>;
  if(walking||inside) {
    const back = <>
      <div className="garden-loading" role="alert">Не удалось загрузить прогулку. Попробуй ещё раз позже.</div>
      <button className="leave" onClick={()=>{leave();enter(false);}}>← Назад</button>
    </>;
    return <main className="winter journey">
      <SafeScene key={(walking?"garden":"cottage")+(visit.role||"solo")+(meeting?.id||"")} backup={back}>
        <Visit visit={shared} drive={()=>drive(true)} home={!walking} exit={museum?()=>{walk(false);enter(false);showGallery(true)}:walking?leave:()=>enter(false)} still={still} garden={()=>walk(true)}
          card={holiday?holiday.page:card} openCard={holiday?holiday.open:setCard}/>
      </SafeScene>
      <ShowInvite visit={visit}/>
      <RideInvite visit={visit}/>
      {card!==null&&<Surprise card={card} setCard={setCard} go={()=>{setCard(null);walk(true);}}/>}
    </main>;
  }
  return <main className={"winter place-"+place+(still?" still":"")}>
    <div className="world" aria-hidden="true">
      <SafeScene backup={backup}>
        <Suspense fallback={backup}>
          <WinterGift {...{place,pet,onPet,still,show,flower,pick:i=>{setPet(false);pick(i);},backup}} open={card==="box"} enter={cottage}/>
        </Suspense>
      </SafeScene>
    </div>
    <header>
      <small>✧　22 декабря 2026　✧</small>
      <h1>{["Немного тепла для Арины","У тёплого камина","Сад тихих чудес"][place]}</h1>
    </header>
    <HomeLink/>
    <button className="pause" aria-label={still?"Включить движение":"Остановить движение"} onClick={()=>pause(!still)}>{still?"▷":"Ⅱ"}</button>
    <footer>
      <div role="status">{pet?"Мур-р-р… Спасибо за ласку, Арина!":place===2?(wishes[flower]||"Коснись цветка, чтобы он распустился."):place===1?"Котёнок кое-что для тебя приготовил.":"Котёнок приглашает тебя в гости."}</div>
      {place===1 && <button className="primary stroll" onClick={cottage}>Прогуляться по дому　→</button>}
      {place===2 && <button className="primary stroll" onClick={()=>walk(true)}>Прогуляться по саду　→</button>}
      <div className="actions">
        {place===2 ? wishes.map((w,i)=><button key={i} aria-label={["Розовый цветок","Белый цветок","Сиреневый цветок","Золотой цветок"][i]} aria-pressed={flower===i} onClick={()=>{setPet(false);pick(i);}}>{<span aria-hidden="true" style={{color:["#ff98bb","#fffadc","#cca8ff","#ffd078"][i],fontSize:25}}>✿</span>}</button>):
        <button className="primary" onClick={place===0?cottage:show}>{place===0?"Войти в домик":"Открыть подарок"}　→</button>}
        {place===0&&<button className="city-link" onClick={()=>drive(true)}>Ереван ↗</button>}
        <button onClick={onPet} aria-label="Погладить котёнка" title="Погладить котёнка">🐾</button>
      </div>
      <nav aria-label="Прогулка">
        {places.map((name,i)=><button key={name} aria-current={place===i?"location":undefined} onClick={()=>go(i)}>{name}</button>)}
        <button onClick={()=>setCard(3)}>Письмо</button>
      </nav>
    </footer>
    {card!==null && <Surprise {...{card,setCard,go}}/>}
  </main>;
}

function ReturnToGift({exit}){
  useEffect(()=>{exit()},[exit]);
  return null;
}
