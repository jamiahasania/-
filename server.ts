import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateCloudUser,
  getPublicPortalSnapshot,
  getWorkspaceState,
  insertPublicAdmission,
  listCloudAuditLogs,
  listCloudUsers,
  listPublicAdmissions,
  saveWorkspaceState,
  updateCloudUserRole,
  type CloudRole,
  type FullCloudStatePayload,
} from './src/db/repository.ts';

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
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      cloudConfigured: Boolean(process.env['SQL_HOST'] && process.env['SQL_DB_NAME']),
      supabaseUrlConfigured: Boolean(SUPABASE_URL),
      adminApiConfigured: Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY),
    });
  });

  // Public non-sensitive portal data (never returns accounting ledgers, passwords, students, or staff salaries)
  app.get('/api/public/portal', async (_req: Request, res: Response) => {
    try {
      const snapshot = await getPublicPortalSnapshot();
      res.json({ data: snapshot });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'পাবলিক তথ্য লোড করা যায়নি।';
      res.status(500).json({ error: message });
    }
  });

  // Public insert-only online admission application intake
  app.post('/api/public/admissions', async (req: Request, res: Response) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        res.status(400).json({ error: 'সঠিক আবেদনের তথ্য দিন।' });
        return;
      }
      const studentName = String((payload as Record<string, unknown>).studentName || '').trim();
      const guardianPhone = String((payload as Record<string, unknown>).guardianPhone || '').trim();
      if (!studentName || !guardianPhone) {
        res.status(400).json({ error: 'শিক্ষার্থীর নাম ও অভিভাবকের মোবাইল নম্বর আবশ্যক।' });
        return;
      }
      const id = String((payload as Record<string, unknown>).id || `adm-${Date.now()}`).slice(0, 120);
      const saved = await insertPublicAdmission(id, {
        ...(payload as Record<string, unknown>),
        id,
        status: 'অপেক্ষমান',
      });
      res.status(201).json({ ok: true, id: saved?.id || id });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'আবেদন জমা দেওয়া যায়নি।';
      res.status(500).json({ error: message });
    }
  });

  // Authenticated Cloud SQL workspace read (loads full backup + pending public admissions)
  app.get('/api/cloud/state', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const displayName = String(req.user!.name || '');
      const { user } = await getOrCreateCloudUser(uid, email, displayName);
      const workspace = await getWorkspaceState();

      // If no workspace exists yet, let the first authenticated user initialize it
      if (!workspace) {
        const pendingAdmissions = await listPublicAdmissions();
        res.json({
          user,
          workspace: null,
          pendingAdmissions: pendingAdmissions.map((a) => a.payload),
          canWrite: user.role === 'super_admin' || user.role === 'admin' || user.role === 'accountant',
        });
        return;
      }

      const isOwner = workspace.ownerUid === uid;
      const effectiveRole = isOwner ? 'super_admin' : user.role;
      const canRead =
        isOwner ||
        effectiveRole === 'super_admin' ||
        effectiveRole === 'admin' ||
        effectiveRole === 'accountant';

      if (!canRead) {
        res.status(403).json({
          error: 'আপনার অ্যাকাউন্টটি এখনো মূল অ্যাডমিন কর্তৃক অনুমোদিত হয়নি।',
          role: effectiveRole,
          user: { ...user, role: effectiveRole },
        });
        return;
      }

      const pendingAdmissions = await listPublicAdmissions();
      res.json({
        user: { ...user, role: effectiveRole },
        canWrite: true,
        workspace: {
          incomeData: workspace.incomeData,
          expenseData: workspace.expenseData,
          monthlyData: workspace.monthlyData,
          constructionData: workspace.constructionData,
          incomeSectors: workspace.incomeSectors,
          expenseSectors: workspace.expenseSectors,
          constructionSectors: workspace.constructionSectors,
          settings: workspace.settings,
          printOptions: workspace.printOptions,
          portalState: workspace.portalState,
          revision: workspace.revision,
          updatedAt: workspace.updatedAt,
          updatedByEmail: workspace.updatedByEmail,
        },
        pendingAdmissions: pendingAdmissions.map((a) => a.payload),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ক্লাউড তথ্য লোড করা যায়নি।';
      res.status(500).json({ error: message });
    }
  });

  // Authenticated Cloud SQL workspace full upsert (saves 100% of records + photos)
  app.put('/api/cloud/state', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || '';
      const displayName = String(req.user!.name || '');
      const { user } = await getOrCreateCloudUser(uid, email, displayName);
      const existing = await getWorkspaceState();

      const isOwner = !existing || existing.ownerUid === uid;
      const effectiveRole = isOwner ? 'super_admin' : user.role;
      const canWrite =
        isOwner ||
        effectiveRole === 'super_admin' ||
        effectiveRole === 'admin' ||
        effectiveRole === 'accountant';

      if (!canWrite) {
        res.status(403).json({
          error: 'এই অ্যাকাউন্টটির তথ্য সংরক্ষণের অনুমতি নেই।',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const payload: FullCloudStatePayload = {
        incomeData: Array.isArray(body.incomeData) ? body.incomeData : [],
        expenseData: Array.isArray(body.expenseData) ? body.expenseData : [],
        monthlyData: Array.isArray(body.monthlyData) ? body.monthlyData : [],
        constructionData: Array.isArray(body.constructionData) ? body.constructionData : [],
        incomeSectors: Array.isArray(body.incomeSectors) ? body.incomeSectors.map(String) : [],
        expenseSectors: Array.isArray(body.expenseSectors) ? body.expenseSectors.map(String) : [],
        constructionSectors: Array.isArray(body.constructionSectors)
          ? body.constructionSectors.map(String)
          : [],
        settings:
          body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings)
            ? (body.settings as Record<string, unknown>)
            : {},
        printOptions:
          body.printOptions &&
          typeof body.printOptions === 'object' &&
          !Array.isArray(body.printOptions)
            ? (body.printOptions as Record<string, unknown>)
            : {},
        portalState:
          body.portalState &&
          typeof body.portalState === 'object' &&
          !Array.isArray(body.portalState)
            ? (body.portalState as Record<string, unknown>)
            : {},
      };

      const saved = await saveWorkspaceState(
        { uid, email },
        payload,
        typeof body.summary === 'string' && body.summary.trim()
          ? body.summary.trim().slice(0, 200)
          : 'স্বয়ংক্রিয় ক্লাউড সংরক্ষণ',
      );
      res.json({ ok: true, revision: saved.revision, updatedAt: saved.updatedAt });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ক্লাউডে সংরক্ষণ করা যায়নি।';
      res.status(500).json({ error: message });
    }
  });

  // Owner-only list of cloud users & sync audit logs
  app.get('/api/cloud/team', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const existing = await getWorkspaceState();
      const { user } = await getOrCreateCloudUser(
        uid,
        req.user!.email || '',
        String(req.user!.name || ''),
      );
      const isSuper = user.role === 'super_admin' || (existing && existing.ownerUid === uid);
      if (!isSuper) {
        res.status(403).json({ error: 'শুধুমাত্র Super Admin এটি দেখতে পারবেন।' });
        return;
      }
      const [team, logs] = await Promise.all([listCloudUsers(), listCloudAuditLogs()]);
      res.json({ users: team, auditLogs: logs });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'তথ্য লোড করা যায়নি।';
      res.status(500).json({ error: message });
    }
  });

  // Owner-only role update for cloud users
  app.patch('/api/cloud/team/:uid/role', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const existing = await getWorkspaceState();
      const { user } = await getOrCreateCloudUser(
        uid,
        req.user!.email || '',
        String(req.user!.name || ''),
      );
      const isSuper = user.role === 'super_admin' || (existing && existing.ownerUid === uid);
      if (!isSuper) {
        res.status(403).json({ error: 'শুধুমাত্র Super Admin ভূমিকা পরিবর্তন করতে পারবেন।' });
        return;
      }
      const roleRaw = String(req.body?.role || 'viewer');
      const validRoles: CloudRole[] = ['super_admin', 'admin', 'accountant', 'viewer'];
      const role: CloudRole = validRoles.includes(roleRaw as CloudRole)
        ? (roleRaw as CloudRole)
        : 'viewer';
      const updated = await updateCloudUserRole(String(req.params.uid || ''), role);
      if (!updated) {
        res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
        return;
      }
      res.json({ ok: true, user: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ভূমিকা আপডেট করা যায়নি।';
      res.status(500).json({ error: message });
    }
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
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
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
