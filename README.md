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
- `src/js/menu.js` — Customer menu (`/m/:id`)
- `src/js/dashboard/` — Manager (`/manager`) and Super Admin (`/admin`) screens
- `src/js/data/` — Data operations (`api.js`), seed data (`demoSeed.js`), and `localStorage` store (`demoStore.js`)
- `server/adminActions.js` — Admin actions (manager creation, updates, password resets, restaurant deletion)
- `vercel.json` — Clean URL rewrites for static hosting
