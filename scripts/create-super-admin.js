// Run once:  FIREBASE_SERVICE_ACCOUNT="$(cat serviceAccount.json)" \
//   npm run create-super-admin -- you@example.com "StrongPassword" "Your Name"
import { admin } from '../server/firebaseAdmin.js';
import { FieldValue } from 'firebase-admin/firestore';

const [email, password, name = 'Super Admin'] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.error('Usage: npm run create-super-admin -- <email> <password (8+ chars)> [name]');
  process.exit(1);
}
const { auth, db } = admin();
let user;
try {
  user = await auth.getUserByEmail(email);
  console.log('Account exists; promoting it (password unchanged).');
} catch (e) {
  if (e.code !== 'auth/user-not-found') throw e;
  user = await auth.createUser({ email, password, displayName: name });
}
await db.doc(`users/${user.uid}`).set({
  uid: user.uid, name, email: email.toLowerCase(), role: 'super_admin', restaurantId: '', status: 'active',
  createdAt: FieldValue.serverTimestamp(),
});
console.log(`Super Admin ready: ${email}`);
