# Munchies

Find late-night food near you, compare prices and macros, and vote with your friends on where to eat.

## What it does

- **Find food nearby**: uses your location (or a city/ZIP) to list places to eat, using free OpenStreetMap data.
- **Filters**: distance, price, fast vs. sit-down, chain vs. local, open now, open late, has macros, 30g+ protein, food type, and sorting by closest, cheapest or most protein per dollar.
- **Menus with macros**: calories, protein, carbs, fat and price for popular chains (McDonald's, Chick-fil-A, Taco Bell, Chipotle, Wendy's, Subway, Panda Express, Five Guys, Domino's, Jack in the Box). The numbers are approximate; each menu links to the chain's official nutrition page.
- **Accounts and groups**: sign up once and stay logged in. Create a group and share the invite link.
- **Group sessions**: start a session, everyone picks any places they'd go to, and Munchies ranks them by votes and the group's history, then you lock in the winner.

## How it's built

- `public/`: the website (plain HTML, CSS and JavaScript; no build step).
- `src/worker.js`: the API for accounts, groups and sessions, running on Cloudflare Workers.
- `schema.sql`: the tables in the Cloudflare D1 database `munchies-db`.
- `wrangler.jsonc`: Cloudflare settings.

## Run it locally

```bash
npm install
npm run db:init:local
npm run dev
```

Then open http://localhost:8787.

## Deploy

Pushing to the branch Cloudflare builds from deploys automatically. To deploy by hand: `npm run deploy`.
