# Munchies

Find late-night food near you, compare prices and macros, and vote with your friends on where to eat.

## What it does

**Find food**
- Uses your location (or a city/ZIP) to list places to eat, using free OpenStreetMap data. Switch between a list and a map. Places that don't list their hours are shown in their own section instead of being hidden, and places with no food type are guessed from their name.
- Filters: distance, max price per meal ($0–$100+; cheaper places always stay in), fast vs. sit-down, chain vs. local, drive-thru, open now, open late, favorites, has macros, 30g+ protein and food type. "Healthy options" includes places where you can eat healthy (bowls, salads, grilled protein, sushi), with the healthiest pick shown. A 🏋️ Post-workout preset shows high-protein places that are open now.
- Sort by closest, cheapest, most protein, protein per dollar, or ⭐ Best for me (based on your macro goals).
- Late-night mode turns on by itself between 10 PM and 5 AM: it shows places open late, with 24-hour places first.
- Cards warn you when a place closes soon (or before you could get there) and when people have reported it closed.

**Menus and macros**
- Calories, protein, carbs, fat and price for 45 chains and late-night gas stations (Wawa, Sheetz, 7-Eleven, Casey's). The numbers are approximate; each menu links to the chain's official nutrition page.
- Anyone logged in can add menu items for local places and report wrong info (closed, wrong hours, prices or menu).
- Build a meal from a menu to see its totals against your goals, then log it to your tracker.
- Save favorites, along with "my usual order".

**You**
- Accounts stay logged in for 60 days. At signup you get a recovery code that lets you reset your password. Logins are rate-limited.
- Set macro goals per meal (protein, calories, price) and per day.
- The Tracker shows what you ate today against your daily goals, plus the last 7 days.
- Install it to your home screen (it's a PWA). While it's open, it alerts you when a friend starts a session.

**Groups**
- Create a group and share the invite link. The group's creator can remove members and make a new invite code.
- Sessions let you set a budget and an optional timer. Everyone picks any places they'd go to, and Munchies ranks them by votes and the group's history.
- Each person gets one veto. If there's a tie, spin the wheel. People can say who's driving and how many seats they have.
- After you decide, rate the place 👍/👎. Ratings and past picks shape future suggestions and group stats.

## How it's built

- `public/`: the website (plain HTML, CSS and JavaScript modules; no build step). `public/js/views/` has one file per page.
- `src/worker.js`: the API, running on Cloudflare Workers.
- `migrations/`: the tables in the Cloudflare D1 database `munchies-db`. Run them in order.
- `wrangler.jsonc`: Cloudflare settings.

## Run it locally

```bash
npm install
npm run db:init:local
npm run dev
```

Then open http://localhost:8787.

## Database changes

New migrations must be applied to the live database before the code that uses them is deployed:

```bash
npx wrangler d1 execute munchies-db --remote --file migrations/0002_features.sql
```

## Deploy

Pushing to `main` deploys automatically through Cloudflare. To deploy by hand: `npm run deploy`.
