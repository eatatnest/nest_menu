# Smart Digital Menu

HTML, CSS, and JavaScript (built with Vite) backed by an in-browser `localStorage` store.

## Run locally
```
npm install
npm run dev           # http://localhost:5173/login
```
- **Manager:** `manager@demo.test` / `demo1234`
- **Super Admin:** `admin@demo.test` / `demo1234`
- **Customer menu:** `/m/spice-garden`

All data (restaurants, categories, menu items, users, activity logs, and uploaded images) is stored in your browser's `localStorage` and synced across open tabs.

## Scripts
```
npm run dev           # start Vite dev server
npm run build         # build static bundle to dist/
npm run preview       # preview production build
npm test              # run unit tests
```

## Architecture
- `src/js/home.js` — Qahwa Space home showcase (`/`)
- `src/js/menu.js` — Customer menu (`/m/:restaurant`)
- `src/js/login.js` — Staff sign-in (`/login`)
- `src/js/dashboard/` — Manager (`/manager`) and Super Admin (`/admin`) screens
- `src/js/data/` — Data operations (`api.js`), seed data (`demoSeed.js`), and `localStorage` store (`demoStore.js`)
- `server/adminActions.js` — Admin actions (manager creation, updates, password resets, restaurant deletion)
- `vercel.json` — Clean URL rewrites for static hosting

## Navigation Structure

### 1. Five pages, three kinds of people

| Page | Who uses it | Purpose |
| :--- | :--- | :--- |
| `/` (Home) | Anyone | Qahwa Space showcase: browse drinks, open the bag, jump to menus |
| `/m/:restaurant` | Customers (scan QR) | The restaurant's live menu. No login. |
| `/login` | Staff | One sign-in page for everyone |
| `/manager` | Restaurant manager | Runs one restaurant |
| `/admin` | Super Admin | Runs the whole platform |

After sign-in, the app checks your role and sends you to the right place: manager to `/manager`, Super Admin to `/admin`. If you aren't signed in, both dashboards send you back to `/login`.

### 2. Inside each page
- **Home (`/`):** The category buttons switch the carousel. Tapping a drink opens a detail sheet (`Add to bag`, or `Full Digital Menu`). Tapping the bag icon or brand lockup opens a sheet with your items and quick links (`/m/spice-garden`, `/m/chai-corner`, `/login`).
- **Customer menu (`/m/:restaurant`):** Search, category chips, and diet filters at the top. Tapping a dish opens its details. When WhatsApp ordering is enabled, the cart bar sends the order to the restaurant on WhatsApp.
- **Manager (`/manager`, 6 tabs):** `Overview`, `Menu items`, `Categories`, `Stock`, `Settings`, `QR code`. A manager only ever sees their own assigned restaurant.
- **Super Admin (`/admin`):** `Overview`, `Restaurants`, `Managers`, `Plans`, `Activity logs`, `Platform settings`. Clicking a restaurant (`#/r/:rid`) opens the same 6 manager tabs for that restaurant, so the Super Admin can manage any restaurant.
