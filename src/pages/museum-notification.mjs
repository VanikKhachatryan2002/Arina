import { createVisitNotifier, VISIT_ENDPOINT } from "./visit-notification.mjs";

export const MUSEUM_NOTIFICATION_ENDPOINT = VISIT_ENDPOINT;
export const notifyMuseumOpen = createVisitNotifier(
  "museum-open", "museum", "Посетитель открыл страницу музея — Лунный дворец"
);
