// Vercel Node.js function: POST /api/admin  { action, payload }
import { admin, adminDeps } from '../server/firebaseAdmin.js';
import { runAdminAction, ApiError } from '../server/adminActions.js';

const AUTH_MESSAGES = {
  'auth/email-already-exists': 'An account with this email already exists.',
  'auth/invalid-password': 'That password is not strong enough.',
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  try {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    if (!token) throw new ApiError(401, 'Sign in to continue.');
    const { auth } = admin();
    let decoded;
    try {
      decoded = await auth.verifyIdToken(token, true);
    } catch {
      throw new ApiError(401, 'Your session expired. Sign in again.');
    }
    const { action, payload } = req.body || {};
    return res.status(200).json(await runAdminAction(adminDeps(), decoded.uid, action, payload));
  } catch (e) {
    const known = AUTH_MESSAGES[e.code];
    const status = e instanceof ApiError ? e.status : known ? 400 : 500;
    if (status === 500) console.error(e);
    return res.status(status).json({ error: known || (status === 500 ? 'Something went wrong on the server.' : e.message) });
  }
}
