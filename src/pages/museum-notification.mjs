export const MUSEUM_NOTIFICATION_ENDPOINT = "https://arina.sendemail.workers.dev";

let pendingNotification;
export function notifyMuseumOpen(fetchImpl = globalThis.fetch) {
  if (!pendingNotification) {
    pendingNotification = Promise.resolve().then(async () => {
      const response = await fetchImpl(MUSEUM_NOTIFICATION_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          event: "museum-open",
          page: "museum",
          source: "Посетитель открыл страницу музея — Лунный дворец",
          timestamp: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error("Museum notification failed: HTTP " + response.status);
    });
  }
  return pendingNotification;
}
