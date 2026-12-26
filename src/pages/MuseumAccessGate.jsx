import React, { useRef, useState } from "react";
import { MUSEUM_ACCESS_KEY, verifyMuseumPassword } from "./museum-access.mjs";

export default function MuseumAccessGate({ children, back, prompt }) {
  const [unlocked, setUnlocked] = useState(() => {
    try { return sessionStorage.getItem(MUSEUM_ACCESS_KEY) === "1"; } catch { return false; }
  });
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const input = useRef(null);

  async function submit(event) {
    event.preventDefault();
    if (checking || !code.trim()) return;
    setChecking(true);
    setError("");
    try {
      if (!await verifyMuseumPassword(code)) {
        setError("Пароль не подошёл. Попробуй ещё раз.");
        setCode("");
        input.current?.focus();
        return;
      }
      try { sessionStorage.setItem(MUSEUM_ACCESS_KEY, "1"); } catch {}
      setUnlocked(true);
    } catch {
      setError("Не удалось проверить пароль. Попробуй обновить страницу.");
    } finally {
      setChecking(false);
    }
  }

  if (unlocked) return children;
  return <main className="museum-access">
    {prompt}
    <form className="museum-access-card" onSubmit={submit} aria-labelledby="museum-access-title" aria-busy={checking}>
      <span className="museum-access-seal" aria-hidden="true">☾</span>
      <p className="museum-eyebrow">ТОЛЬКО ДЛЯ НАС ДВОИХ</p>
      <h1 id="museum-access-title">Наш дворец<br /><em>ждёт тебя.</em></h1>
      <p className="museum-access-description">Введи наш код, чтобы войти в лунный дворец воспоминаний.</p>
      <label htmlFor="museum-password">Пароль</label>
      <input ref={input} id="museum-password" name="password" type="password" autoFocus autoComplete="current-password" autoCapitalize="none" spellCheck={false} required value={code} aria-invalid={Boolean(error)} aria-describedby={error ? "museum-password-error" : undefined} onChange={event => { setCode(event.target.value); setError(""); }} />
      {error && <p className="museum-access-error" id="museum-password-error" role="alert">{error}</p>}
      <button className="museum-access-submit" disabled={!code.trim() || checking}>{checking ? "Проверяем…" : "Открыть дворец"}<span aria-hidden="true">→</span></button>
      {back?<button type="button" onClick={back}>← Вернуться на площадь</button>:<a href="index.html">← Вернуться на главную</a>}
    </form>
  </main>;
}
