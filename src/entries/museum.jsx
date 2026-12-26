import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {useVisit} from "../pages/SharedVisit.jsx";
import MuseumAccessGate from "../pages/MuseumAccessGate.jsx";
import { notifyMuseumOpen } from "../pages/museum-notification.mjs";
import "../styles/museum.css";

notifyMuseumOpen().catch(error => console.warn("Museum visit notification could not be sent", error));

const City=lazy(()=>import("../pages/Yerevan.jsx"));
const MuseumPage = lazy(() => import("../pages/MuseumPage.jsx"));

function MuseumVisit(){
  const visit=useVisit(true);
  const [city,drive]=React.useState(false);
  const boarded=visit.ride?.type==="aboard"&&visit.ride.driver!==visit.role;
  React.useEffect(()=>{if(boarded)drive(true)},[boarded]);
  if(city||boarded)return <main className="winter journey">
    <Suspense fallback={<div role="status">Открываем Ереван…</div>}>
      <City key={visit.role||"solo"} visit={visit} returning still={matchMedia("(prefers-reduced-motion: reduce)").matches}
        exit={()=>drive(false)} openMuseum={()=>drive(false)}/>
    </Suspense>
  </main>;
  return <>
    <Suspense fallback={<main className="museum-access"><p role="status">Открываем лунный дворец…</p></main>}>
      <MuseumPage visit={visit} back={()=>drive(true)}/>
    </Suspense>
  </>;
}

createRoot(document.getElementById("root")).render(
  <MuseumAccessGate><MuseumVisit/></MuseumAccessGate>
);
