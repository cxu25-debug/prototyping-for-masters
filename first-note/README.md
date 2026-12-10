# FIRST NOTE — Before the first note

A mobile-first concert app by Caoyun Xu for SVA Prototyping for Masters 2026. Find real US shows, choose how you’re attending, join event chats, and make a pre-show meetup plan.

Live app: https://first-note-live.vercel.app/

## Features
- Real concert discovery with nationwide and city search through SerpApi Google Events; Ticketmaster is an optional fallback.
- Saved shows and My Nights, Solo / Looking for company attendance statuses.
- Event-group chat, drafts, photo attachments and reactions.
- Meetup Pass with meeting time/place, editing, cancellation, sharing as text, and arrival confirmation.
- Responsive layout, rotating 3D wristband intro, reduced-motion support, installable PWA.

## Prototype boundaries
Chat messages, profiles, saved shows and meetup RSVP/arrival states are stored in this browser’s localStorage. They do not synchronize between people or devices. There are no simulated attendees. Live concert search requires a server-side API key. Verify event times and entry rules with the venue.

## Run and deploy
Node.js 24. No third-party packages are required.

```sh
npm run build
npx vercel dev
```

Import `cxu25-debug/prototyping-for-masters` into Vercel with Root Directory `first-note`, Framework Other, Build Command `npm run build`, Output Directory `public`. Set `SERPAPI_API_KEY` in Vercel environment variables, then deploy. Never put the key in browser JavaScript or commit an actual .env file.

## Source map
`web/`: HTML, CSS and vanilla JavaScript app. `api/`: Vercel Functions. `worker/api.mjs`: server-side concert queries. `scripts/build-vercel.mjs`: static build.
