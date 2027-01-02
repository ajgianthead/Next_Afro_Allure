# AfroAllure for businesses

The companion app: today's appointments, the calendar, clients, booking requests and getting paid. Login only, and it shows only what the account can use. Never add prices or upgrade links (App Store rules).

## Open it on an iPhone

1. Once: copy `.env.example` to `.env.local` and fill in the two development values. Install **Expo Go** from the App Store.
2. In the main folder, start the website: `npm run dev`
3. In this folder: `npm install` (first time), then `npm start`
4. With the phone on the same Wi-Fi as the computer, scan the code with the camera.

If Windows asks whether Node may use the network, allow it on private networks.

## How it's put together

- `src/app/`: one file per screen (Expo Router).
- `src/components/`: shared pieces. `ui.tsx` holds the look.
- `src/lib/`: `session.tsx` is the signed-in account, `api.ts` talks to the website, `data.ts` loads screens (`useLoad`) and sends changes (`useSend`).

The app signs in with Supabase, then uses the website's `/api/mobile/v1` for everything. Booking, payment and refund rules stay on the website. Times are shown in the business's time zone. Nothing about clients is saved on the phone.

Everything in `EXPO_PUBLIC_*` ships inside the app, so no secrets go there.

Check types with `npm run typecheck`.
