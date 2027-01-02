# AfroAllure for businesses

The companion app: today's appointments, the calendar, clients, booking requests, getting paid, availability and blocked time, services, earnings and sharing openings. Today and the calendar can be seen without a connection. Login only, and it shows only what the account can use. Never add prices or upgrade links (App Store rules).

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

A new screen also has to be listed in `src/app/_layout.tsx`, which keeps it behind the sign-in.

The app signs in with Supabase, then uses the website's `/api/mobile/v1` for everything. Booking, payment and refund rules stay on the website. Times are shown in the business's time zone. 

Saved on the phone: the sign-in (in the Keychain, `storage.ts`), and the account with three weeks of appointments for when there's no connection (`saved.ts`: name, service, time and what's owed, never an email or phone number). Both are deleted on sign-out. Don't save anything else about clients.

## Alerts and Face ID

The website sends alerts (`src/lib/notifications/`) to each phone listed in `push_devices`. `alerts.tsx` asks for permission and registers the phone; `push.ts` is the only file that touches `expo-notifications`. `Lock.tsx` is the app lock.

**Expo Go can't receive alerts or use Face ID**, so the app hides alerts there and the lock uses the passcode. Both need our own build:

1. Join the Apple Developer Program.
2. Create a free Expo account, then in this folder run `npx eas-cli init`. It adds `extra.eas.projectId` to `app.json`, which alerts need.
3. Build with `npx eas-cli build --platform ios` and let it create the Apple push key.

Everything in `EXPO_PUBLIC_*` ships inside the app, so no secrets go there.

Check types with `npm run typecheck`.
