import {GALLERY_BENCHES} from "./museum-navigation.mjs";

// Durations in seconds, shared by the room and the two renderers.
export const reactions={
  heart: {icon:"🫶",label:"Сердце для тебя",duration:4.6},
  hands: {icon:"🤝",label:"Взяться за руки",invite:"хочет взять тебя за руку",duration:8},
  tender:{icon:"💕",label:"Прижаться нежно",invite:"хочет нежно прижаться к тебе",duration:10},
  wave:  {icon:"👋",label:"Помахать",duration:3},
  laugh: {icon:"😄",label:"Рассмеяться",duration:3.2},
  air:   {icon:"💌",label:"Воздушный поцелуй",duration:3.6},
  groove:{icon:"🕺",label:"Весёлый танец",duration:6},
  kiss:  {icon:"💋",label:"Поцелуй",invite:"хочет тебя поцеловать",duration:5},
  hug:   {icon:"🤗",label:"Объятия",invite:"хочет тебя обнять",duration:5.5},
  waltz: {icon:"💞",label:"Медленный танец",invite:"приглашает тебя на медленный танец",duration:11},
  rose:  {icon:"🌹",label:"Подарить розу",invite:"хочет подарить тебе розу",duration:5.5}
};

export function meeting(a,v,place){
  if(place==="city"||place==="museum"){
    if(Math.hypot(a[0]-v[0],a[2]-v[2])>5)return null;
    let x=(a[0]+v[0])/2,z=(a[2]+v[2])/2;
    if(place==="museum"){
      const limit=z<-49.5 ? .87 : 3.95;
      x=Math.max(-limit,Math.min(limit,x));
      z=Math.min(3.3,Math.max(-71.7,z));
      for(const bench of GALLERY_BENCHES){
        if(Math.abs(z-bench)<1.15&&Math.abs(x)<2.42)z=bench+(z<bench?-1.32:1.32);
      }
    }
    const sign=v[0]<=a[0]?-1:1;
    const distance=Math.max(Math.hypot(v[0]-x-sign*.59,v[2]-z),Math.hypot(a[0]-x+sign*.59,a[2]-z));
    return {x,z,sign,approach:.72+distance/2.1};
  }
  // The open aisle in the cottage and the middle of the garden path.
  const garden=place==="garden";
  const x=garden?0:Math.max(-1,Math.min(1,(a[0]+v[0])/2));
  const z=Math.max(garden?-12:-1.8,Math.min(garden?8:2.3,(a[2]+v[2])/2));
  const sign=v[0]<=a[0]?-1:1;
  const distance=Math.max(Math.hypot(v[0]-x-sign*.59,v[2]-z),Math.hypot(a[0]-x+sign*.59,a[2]-z));
  return {x,z,sign,approach:Math.min(9,.85+distance/(garden?1.9:1.42))};
}

export function canRest(name){
  return ["air","wave","heart","hands","hug","kiss","tender"].includes(name);
}
