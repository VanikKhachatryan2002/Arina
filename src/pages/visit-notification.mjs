export const VISIT_ENDPOINT = "https://arina.sendemail.workers.dev";

export function createVisitNotifier(event, page, source) {
  let pending;
  return function notify(fetchImpl = globalThis.fetch) {
    if (!pending) {
      pending = Promise.resolve().then(async () => {
        const response = await fetchImpl(VISIT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({ event, page, source, timestamp: new Date().toISOString() }),
        });
        if (!response.ok) throw new Error(page + " notification failed: HTTP " + response.status);
      });
    }
    return pending;
  };
}

export const notifyBirthdayOpen = createVisitNotifier(
  "birthday-open", "birthday-2026", "Немного тепла для Арины"
);
