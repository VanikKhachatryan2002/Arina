import React,{lazy,Suspense,useEffect} from "react";
import MuseumAccessGate from "./MuseumAccessGate.jsx";
import {notifyMuseumOpen} from "./museum-notification.mjs";
import {RideInvite} from "./SharedVisit.jsx";
import "../styles/museum.css";

const MuseumPage=lazy(()=>import("./MuseumPage.jsx"));

export default function MuseumTrip({visit,back,standalone}){
  useEffect(()=>{if(!standalone)notifyMuseumOpen().catch(()=>{})},[standalone]);
  return <div className="museum-trip">
    <MuseumAccessGate back={back} prompt={<RideInvite visit={visit}/>}>
      <Suspense fallback={<div className="museum-access">Открываем музей…</div>}>
        <MuseumPage visit={visit} back={back}/>
      </Suspense>
    </MuseumAccessGate>
  </div>;
}
