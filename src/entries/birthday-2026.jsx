import React from "react";
import {createRoot} from "react-dom/client";
import {notifyBirthdayOpen} from "../pages/visit-notification.mjs";
import Birthday from "./BirthdayApp.jsx";

notifyBirthdayOpen().catch(error=>console.warn("Не удалось отправить уведомление о посещении",error));
createRoot(document.getElementById("root")).render(<Birthday/>);
