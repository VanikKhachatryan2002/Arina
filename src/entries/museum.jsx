import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";

import MuseumAccessGate from "../pages/MuseumAccessGate.jsx";
import { notifyMuseumOpen } from "../pages/museum-notification.mjs";
import "../styles/museum.css";

notifyMuseumOpen().catch(error => console.warn("Museum visit notification could not be sent", error));

const Birthday=lazy(()=>import("./BirthdayApp.jsx"));

createRoot(document.getElementById("root")).render(
  <MuseumAccessGate>
    <Suspense fallback={<main className="museum-access">Открываем музей…</main>}>
      <Birthday museum/>
    </Suspense>
  </MuseumAccessGate>
);
