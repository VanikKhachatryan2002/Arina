# Shared birthday visits

The birthday page opens as Arina with the cat in solo mode. In either 3D scene, choose **Сменить персонажа** and select **Арина и кот** or **Ваник и пёс**. Both players enter their own codes to share a visit. Select the status button and **Выйти из встречи** to return to solo mode. Leaving both scenes or refreshing also ends the session.

## Run locally

1. Use the ignored file `.dev.vars` at the project root. If missing, create it with two distinct random values named `ARINA_CODE` and `VANIK_CODE`, one NAME=value per line. Never put them in VITE variables.
2. Run `npm run dev:room` in one terminal and `npm run dev` in another. The Vite server proxies /visit to the local Wrangler server on port 8787.
3. Open /birthday-2026.html in two browser windows. Use separate codes. Local tests should use localhost. The existing birthday visit email still runs when opening the page normally.
4. Run `node --test tools/test-visit-room.mjs` for offline protocol tests.

## Publish when ready

The existing arina Worker serves both email and the new /visit WebSocket path. Deploy the Worker with `npx wrangler deploy` from this folder to apply the VisitRoom migration. Configure distinct production secrets using `npx wrangler secret put ARINA_CODE` and `npx wrangler secret put VANIK_CODE`. Keep existing email settings. Share each code privately. Publish the website separately through the existing Pages workflow. Production connects to wss://arina.sendemail.workers.dev/visit.

Only one active connection per character is allowed. The room keeps positions, companion poses and lighting in memory. Lighting resets when both leave. Audio, gifts, window drawings and letters stay local. After a connection loss, rejoin with the code.
