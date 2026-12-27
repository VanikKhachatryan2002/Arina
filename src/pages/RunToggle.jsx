import React,{useState} from "react";

export default function RunToggle({control}){
  const [fast,setFast]=useState(!!control.run);
  return <button type="button" className="pace-switch" aria-label="Бег" aria-pressed={fast}
    title="Бег · Shift" onClick={event=>{
      event.currentTarget.blur();
      control.run=!fast;
      setFast(!fast);
    }}>{fast?"Шаг":"Бежать"}</button>;
}
