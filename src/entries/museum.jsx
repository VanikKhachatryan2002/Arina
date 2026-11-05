import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import MuseumAccessGate from "../pages/MuseumAccessGate.jsx";
import { notifyMuseumOpen } from "../pages/museum-notification.mjs";
import "../styles/museum.css";

notifyMuseumOpen().catch(error => console.warn("Museum visit notification could not be sent", error));

const MuseumPage = lazy(() => import("../pages/MuseumPage.jsx"));

createRoot(document.getElementById("root")).render(
  <MuseumAccessGate>
    <Suspense fallback={<main className="museum-access"><p role="status">Открываем лунный дворец…</p></main>}>
      <MuseumPage />
    </Suspense>
  </MuseumAccessGate>
);
