# Smart Digital Menu

HTML, CSS and JavaScript (built with Vite), a Node.js API on Vercel, and Firebase
(Authentication, Firestore, Storage).

## Try it without Firebase
```
npm install
npm run demo          # http://localhost:5173/login
```
Manager `manager@demo.test`, Super Admin `admin@demo.test`, password `demo1234`.
Customer menu: `/m/spice-garden`. Demo data lives in your browser only and has no security.
To show a demo on Vercel, set the single variable `VITE_DEMO=true`. Never set it on the real site.

## Go live

### 1. Firebase (console.firebase.google.com)
1. Create a project and add a **Web app**; keep its config values.
2. Authentication: enable **Email/Password**. Under Settings > User actions, turn off "Enable create (sign-up)".
3. Create a **Firestore** database (region `asia-south1` suits India).
4. Enable **Storage**. This requires the pay-as-you-go Blaze plan; set a budget alert.
5. Project settings > Service accounts > **Generate new private key**. Keep this file secret.

### 2. Publish security rules and indexes
```
npm install -g firebase-tools
firebase login
firebase deploy --only firestore,storage --project YOUR_PROJECT_ID
```
Accept the prompt that lets Storage rules read Firestore. Do this before using the app.

### 3. Create the first Super Admin
Copy `.env.example` to `.env` and fill in `VITE_FIREBASE_STORAGE_BUCKET`, then:
```
FIREBASE_SERVICE_ACCOUNT="$(cat serviceAccount.json)" npm run create-super-admin -- you@example.com "a-strong-password" "Your Name"
```
(PowerShell: `$env:FIREBASE_SERVICE_ACCOUNT = Get-Content serviceAccount.json -Raw` and then run the npm command.)

### 4. Deploy on Vercel
1. Push this folder to GitHub and import it in Vercel (or run `npx vercel`).
2. Add the environment variables from `.env.example`. `FIREBASE_SERVICE_ACCOUNT` is the whole
   key file as one line. It must **not** start with `VITE_`.
3. Deploy. Then add your Vercel domain under Firebase Authentication > Settings > Authorized domains.

`npm run dev` serves the pages but not `/api`. Use `npx vercel dev` to run both locally.

## Tests
```
npm test              # logic and admin actions
npm run test:rules    # security rules; needs Java 21+ and firebase-tools
```

## Architecture
```
Customer (/m/:id) ─┐
Manager (/manager) ├─ Firebase SDK ──> Firestore + Storage   (guarded by rules)
Admin   (/admin)  ─┘        │
                            └─ /api/admin (Vercel, Node) ──> Admin SDK
                               accounts, password reset, restaurant deletion
```
| Path | Contents |
|---|---|
| `src/js/menu.js` | Customer menu |
| `src/js/dashboard/` | Manager and Super Admin screens |
| `src/js/data/` | Data operations, Firebase store, demo store |
| `api/`, `server/` | Node.js admin API |
| `firestore.rules`, `storage.rules` | Permissions |

### Sign-in and roles
Email/password sign-in, then the app reads `users/{uid}` for `role`, `restaurantId` and `status`.
Rules read the same document on every request, so deactivating or reassigning a manager takes
effect at once. Only the server writes `users`. Page redirects are convenience; rules are the protection.

### Database
| Collection | Fields |
|---|---|
| `users/{uid}` | uid, name, email, role, restaurantId, status, createdAt |
| `restaurants/{id}` | restaurantId (also the menu address), name, logoUrl, description, address, phone, whatsapp, email, openingHours, theme, orderingEnabled, status, createdAt, updatedAt |
| `categories/{id}` | restaurantId, name, imageUrl, displayOrder, status |
| `menuItems/{id}` | restaurantId, categoryId, name, imageUrl, description, price, foodType, stockStatus, isFeatured, isBestseller, isNewArrival, createdAt, updatedAt, updatedBy, lastLogId |
| `activityLogs/{id}` | restaurantId, userId, userName, action, itemId, itemName, oldValue, newValue, timestamp |
| `plans/{id}`, `subscriptions/{restaurantId}`, `platform/settings` | platform data |

The document id serves as categoryId, itemId and logId. Every item write must include its log
entry in the same batch, or the rules reject it. Logs cannot be edited or deleted from the app.

## Limits
- Ordering sends a WhatsApp message. There are no payments or kitchen order screen.
- Subscription plans are records only: no billing and no item-limit enforcement.
- Categories and items marked hidden are hidden in the interface, not secret.
- If a restaurant is deactivated while a customer has the menu open, it shows as unavailable.
