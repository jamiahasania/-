import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function getAdminClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

interface AuthedRequest extends Request {
  callerId?: string;
}

async function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const adminClient = getAdminClient();
  if (!adminClient) {
    res.status(503).json({
      error:
        'সার্ভারে SUPABASE_SERVICE_ROLE_KEY কনফিগার করা নেই। নতুন ইউজার তৈরি করতে সার্ভার সিক্রেট সেট করুন।',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'অনুমোদন টোকেন পাওয়া যায়নি।' });
    return;
  }

  const { data: userData, error: userErr } = await adminClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ বা অবৈধ। পুনরায় লগইন করুন।' });
    return;
  }

  const { data: profile, error: profErr } = await adminClient
    .from('user_profiles')
    .select('id, role, is_approved, is_active')
    .eq('id', userData.user.id)
    .single();

  if (
    profErr ||
    !profile ||
    profile.role !== 'super_admin' ||
    !profile.is_approved ||
    !profile.is_active
  ) {
    res.status(403).json({
      error: 'শুধুমাত্র অনুমোদিত Super Admin এই কাজটি করতে পারবেন।',
    });
    return;
  }

  req.callerId = userData.user.id;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      supabaseUrlConfigured: Boolean(SUPABASE_URL),
      adminApiConfigured: Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY),
    });
  });

  // Super Admin creates a new Auth User + Approved Profile (Public Signup remains disabled)
  app.post('/api/admin/users', requireSuperAdmin, async (req: AuthedRequest, res: Response) => {
    const adminClient = getAdminClient();
    if (!adminClient) return;

    const { email, password, full_name, phone, role, permissions } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    const cleanName = String(full_name || '').trim();
    const cleanPhone = String(phone || '').trim();
    const validRoles = ['super_admin', 'admin', 'accountant', 'viewer'];
    const normalizedRole = role === 'editor' ? 'accountant' : role;
    const cleanRole = validRoles.includes(normalizedRole) ? normalizedRole : 'viewer';

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা লিখুন।' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।' });
      return;
    }
    if (!cleanName) {
      res.status(400).json({ error: 'ব্যবহারকারীর পূর্ণ নাম লিখুন।' });
      return;
    }

    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: cleanEmail,
      password: cleanPassword,
      email_confirm: true,
      user_metadata: { full_name: cleanName },
    });

    if (createErr || !created.user) {
      res.status(400).json({ error: createErr?.message || 'নতুন ব্যবহারকারী তৈরি করা যায়নি।' });
      return;
    }

    const { data: profile, error: upsertErr } = await adminClient
      .from('user_profiles')
      .upsert(
        {
          id: created.user.id,
          email: cleanEmail,
          full_name: cleanName,
          phone: cleanPhone,
          role: cleanRole,
          is_approved: true,
          is_active: true,
          permissions: permissions || undefined,
          approved_by: req.callerId,
          approved_at: new Date().toISOString(),
          created_by: req.callerId,
          updated_by: req.callerId,
        },
        { onConflict: 'id' },
      )
      .select()
      .single();

    if (upsertErr) {
      res.status(500).json({ error: upsertErr.message });
      return;
    }

    res.status(201).json({ user: profile });
  });

  // Super Admin updates a user's password
  app.patch(
    '/api/admin/users/:id/password',
    requireSuperAdmin,
    async (req: AuthedRequest, res: Response) => {
      const adminClient = getAdminClient();
      if (!adminClient) return;

      const userId = String(req.params.id || '');
      const password = String(req.body?.password || '');
      if (password.length < 6) {
        res.status(400).json({ error: 'কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড দিন।' });
        return;
      }

      const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ ok: true });
    },
  );

  // Super Admin deletes a user completely from Auth + Profile
  app.delete(
    '/api/admin/users/:id',
    requireSuperAdmin,
    async (req: AuthedRequest, res: Response) => {
      const adminClient = getAdminClient();
      if (!adminClient) return;

      const userId = String(req.params.id || '');
      if (userId === req.callerId) {
        res.status(400).json({ error: 'নিজের Super Admin অ্যাকাউন্ট মুছে ফেলা যাবে না।' });
        return;
      }

      const { error } = await adminClient.auth.admin.deleteUser(userId);
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ ok: true });
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
