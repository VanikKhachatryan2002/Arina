import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workerSource = readFileSync(new URL("../_worker.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(workerSource).toString("base64"));
const env = { BREVO_API_KEY: "test-key", FROM_EMAIL: "sender@example.com", TO_EMAIL: "owner@example.com" };
const post = payload => new Request("https://example.com", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });

test("museum opening sends one clearly identified visit email", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, body: JSON.parse(options.body) }); return new Response("{}", { status: 201 }); };
  try {
    const result = await worker.fetch(post({ event: "museum-open", page: "museum", source: "Museum visit", timestamp: "2026-11-05T12:00:00Z" }), env);
    assert.equal(result.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(calls[0].body.subject, "Посетитель открыл музей");
    assert.match(calls[0].body.textContent, /museum-open/);
    assert.match(calls[0].body.textContent, /\n\n\{/);
    assert.match(calls[0].body.textContent, /Лунный дворец/);
    assert.equal(calls[0].body.to[0].email, env.TO_EMAIL);
  } finally { globalThis.fetch = originalFetch; }
});
test("homepage coordinate notifications still work", async () => {
  const originalFetch = globalThis.fetch;
  let body;
  globalThis.fetch = async (_, options) => { body = JSON.parse(options.body); return new Response("{}", { status: 201 }); };
  try {
    const result = await worker.fetch(post({ lat: 40, lng: 44, source: "geolocation Home" }), env);
    assert.equal(result.status, 200);
    assert.equal(body.subject, "New visitor location captured");
    assert.equal(JSON.parse(body.textContent).lat, 40);
  } finally { globalThis.fetch = originalFetch; }
});
test("unknown events remain invalid and mail service failures are reported", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("unavailable", { status: 503 });
  try {
    assert.equal((await worker.fetch(post({ event: "other", page: "museum" }), env)).status, 400);
    assert.equal((await worker.fetch(post({ event: "museum-open", page: "museum" }), env)).status, 502);
  } finally { globalThis.fetch = originalFetch; }
});
test("the page sends only one museum event even if initialization repeats", async () => {
  const { notifyMuseumOpen } = await import("../src/pages/museum-notification.mjs");
  const requests = [];
  const fetchImpl = async (url, options) => { requests.push({ url, payload: JSON.parse(options.body) }); return new Response("ok"); };
  await Promise.all([notifyMuseumOpen(fetchImpl), notifyMuseumOpen(fetchImpl)]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "https://arina.sendemail.workers.dev");
  assert.equal(requests[0].payload.event, "museum-open");
  assert.equal(requests[0].payload.page, "museum");
  assert.ok(requests[0].payload.timestamp);
});

test("birthday visits send one gift email without location or device data", async t => {
  const { notifyBirthdayOpen } = await import("../src/pages/visit-notification.mjs");
  const emails = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    emails.push(JSON.parse(options.body));
    return new Response("{}", { status: 201 });
  });
  const send = async (url, options) => {
    assert.equal(url, "https://arina.sendemail.workers.dev");
    const body = JSON.parse(options.body);
    assert.deepEqual(Object.keys(body).sort(), ["event", "page", "source", "timestamp"]);
    assert.equal(body.event, "birthday-open");
    assert.equal(body.page, "birthday-2026");
    return worker.fetch(new Request(url, options), env);
  };
  await Promise.all([notifyBirthdayOpen(send), notifyBirthdayOpen(send)]);
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /день рождения Арины/);
  assert.match(emails[0].textContent, /Немного тепла для Арины/);
  assert.equal(emails[0].to[0].email, env.TO_EMAIL);
  const wrongPage = await worker.fetch(post({event:"birthday-open", page:"museum"}), env);
  assert.equal(wrongPage.status, 400);
});
