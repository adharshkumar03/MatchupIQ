import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  aiRecommendations,
  analysisSessions,
  bowlingAnalysis,
  deliveryRecords,
  finalReports,
  uploadedVideos,
  users,
} from './src/db/schema.ts';
import {
  getAllBatsmen,
  getAllBowlers,
  getAllPitches,
  getBatsmanStats,
  getBowlerStats,
  getComparisonData,
  getOrCreateUser,
  getSessionDetail,
  listAccessibleSessions,
} from './src/db/analytics.ts';
import { ensureDatabaseSeeded, syncFinalReportForSession } from './src/db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { enhanceRecommendationsWithGemini, runSessionAnalysisPipeline } from './src/server/analysisEngine.ts';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const allowedExt = new Set(['.mp4', '.mov', '.avi']);
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 120 * 1024 * 1024 }, // 120MB per video
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExt.has(ext)) {
      cb(new Error('Unsupported video format. Allowed formats: MP4, MOV, AVI.'));
      return;
    }
    cb(null, true);
  },
});

function parsePitchIds(raw: unknown): number[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const nums = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  return nums.length > 0 ? nums : undefined;
}

async function resolveSessionOwnerOrReference(sessionId: number, userUid?: string) {
  const [session] = await db
    .select()
    .from(analysisSessions)
    .where(eq(analysisSessions.id, sessionId));
  if (!session) return { allowed: false, reason: 'not_found' as const, session: null };
  if (session.isReference) return { allowed: true, isOwner: false, session };
  if (!userUid) return { allowed: false, reason: 'unauthorized' as const, session: null };
  const [u] = await db.select().from(users).where(eq(users.uid, userUid));
  if (!u || session.userId !== u.id) return { allowed: false, reason: 'forbidden' as const, session: null };
  return { allowed: true, isOwner: true, session };
}

async function bootstrapServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use('/uploads', express.static(UPLOAD_DIR));

  // Lazy DB seed trigger (runs once on first API request to respect no-startup-probe guideline)
  let seedPromise: Promise<void> | null = null;
  const withSeed = async () => {
    if (!seedPromise) {
      seedPromise = ensureDatabaseSeeded().catch((err) => {
        seedPromise = null;
        throw err;
      });
    }
    await seedPromise;
  };

  // --- Auth User Sync ---
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = (req.user!.name as string | undefined) ?? '';
      const photoUrl = (req.user!.picture as string | undefined) ?? '';
      const user = await getOrCreateUser(uid, email, displayName, photoUrl);
      res.json({ user: { id: user.id, uid: user.uid, email: user.email, displayName: user.displayName } });
    } catch (error) {
      console.error('Auth sync error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to sync user.' });
    }
  });

  // --- Catalog & Analytics Endpoints (PostgreSQL) ---
  app.get('/api/catalog', async (_req, res) => {
    try {
      await withSeed();
      const [batsmenList, bowlersList, pitchesList] = await Promise.all([
        getAllBatsmen(),
        getAllBowlers(),
        getAllPitches(),
      ]);
      res.json({ batsmen: batsmenList, bowlers: bowlersList, pitches: pitchesList });
    } catch (error) {
      console.error('Catalog error:', error);
      const rawMsg = error instanceof Error ? error.message : String(error ?? '');
      let friendly = 'Failed to load cricket catalog.';
      if (!process.env['SQL_HOST'] || !process.env['SQL_DB_NAME']) {
        friendly =
          'PostgreSQL is not configured. Create a .env file with SQL_HOST, SQL_PORT, SQL_DB_NAME, SQL_USER, SQL_PASSWORD, SQL_ADMIN_USER, and SQL_ADMIN_PASSWORD, then run drizzle-kit push.';
      } else if (/relation ".*" does not exist/i.test(rawMsg)) {
        friendly =
          'Database tables are missing. Run: npx drizzle-kit push --config src/db/drizzle.config.ts and refresh to auto-seed all players.';
      }
      res.status(500).json({ error: friendly });
    }
  });

  app.get('/api/batsmen/:id/stats', async (req, res) => {
    try {
      await withSeed();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid batsman ID.' });
        return;
      }
      const pitchIds = parsePitchIds(req.query.pitchIds);
      const data = await getBatsmanStats(id, pitchIds);
      if (!data) {
        res.status(404).json({ error: 'Batsman not found.' });
        return;
      }
      res.json(data);
    } catch (error) {
      console.error('Batsman stats error:', error);
      res.status(500).json({ error: 'Failed to compute batsman statistics.' });
    }
  });

  app.get('/api/bowlers/:id/stats', async (req, res) => {
    try {
      await withSeed();
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid bowler ID.' });
        return;
      }
      const pitchIds = parsePitchIds(req.query.pitchIds);
      const data = await getBowlerStats(id, pitchIds);
      if (!data) {
        res.status(404).json({ error: 'Bowler not found.' });
        return;
      }
      res.json(data);
    } catch (error) {
      console.error('Bowler stats error:', error);
      res.status(500).json({ error: 'Failed to compute bowler statistics.' });
    }
  });

  app.get('/api/compare', async (req, res) => {
    try {
      await withSeed();
      const batsmanAId = Number(req.query.batsmanAId);
      const batsmanCId = Number(req.query.batsmanCId);
      const bowlerId = Number(req.query.bowlerId);
      const sessionId = req.query.sessionId ? Number(req.query.sessionId) : undefined;
      if (![batsmanAId, batsmanCId, bowlerId].every((n) => Number.isInteger(n) && n > 0)) {
        res.status(400).json({ error: 'Valid batsmanAId, batsmanCId, and bowlerId are required.' });
        return;
      }
      const pitchIds = parsePitchIds(req.query.pitchIds);
      const data = await getComparisonData(batsmanAId, batsmanCId, bowlerId, pitchIds, sessionId);
      if (!data) {
        res.status(404).json({ error: 'Could not locate selected players for comparison.' });
        return;
      }
      res.json(data);
    } catch (error) {
      console.error('Comparison error:', error);
      res.status(500).json({ error: 'Failed to build comparison.' });
    }
  });

  // --- Sessions ---
  app.get('/api/sessions', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await withSeed();
      const sessions = await listAccessibleSessions(req.user?.uid);
      res.json({ sessions });
    } catch (error) {
      console.error('List sessions error:', error);
      res.status(500).json({ error: 'Failed to load sessions.' });
    }
  });

  app.get('/api/sessions/:id', optionalAuth, async (req: AuthRequest, res) => {
    try {
      await withSeed();
      const sessionId = Number(req.params.id);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
      }
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed) {
        const status = access.reason === 'not_found' ? 404 : access.reason === 'unauthorized' ? 401 : 403;
        res.status(status).json({ error: 'Session unavailable or access denied.' });
        return;
      }
      const detail = await getSessionDetail(sessionId);
      res.json(detail);
    } catch (error) {
      console.error('Get session error:', error);
      res.status(500).json({ error: 'Failed to load session details.' });
    }
  });

  const createSessionSchema = z.object({
    title: z.string().min(2).max(160).optional(),
    batsmanId: z.number().int().positive(),
    bowlerId: z.number().int().positive(),
    comparisonBatsmanId: z.number().int().positive().nullable().optional(),
    selectedPitchIds: z.array(z.number().int().positive()).default([]),
  });

  app.post('/api/sessions', requireAuth, async (req: AuthRequest, res) => {
    try {
      await withSeed();
      const parsed = createSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid session parameters.', issues: parsed.error.issues });
        return;
      }
      const user = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        (req.user!.name as string | undefined) ?? '',
        (req.user!.picture as string | undefined) ?? '',
      );
      const { batsmanId, bowlerId, comparisonBatsmanId, selectedPitchIds, title } = parsed.data;
      const [created] = await db
        .insert(analysisSessions)
        .values({
          userId: user.id,
          isReference: false,
          title: title ?? `Session: Batter #${batsmanId} vs Bowler #${bowlerId}`,
          batsmanId,
          bowlerId,
          comparisonBatsmanId: comparisonBatsmanId ?? null,
          selectedPitchIds,
          status: 'draft',
          currentStage: 'Video uploaded',
          progressPercent: 0,
          stageStates: [
            { key: 'uploaded', label: 'Video uploaded', status: 'pending', detail: 'Upload up to 4 clips (MP4, MOV, AVI)' },
            { key: 'extract', label: 'Frame extraction', status: 'pending', detail: 'Waiting to start' },
            { key: 'important', label: 'Important frame identification', status: 'pending', detail: 'Waiting to start' },
            { key: 'detection', label: 'Player detection', status: 'pending', detail: 'Waiting to start' },
            { key: 'pose', label: 'Pose estimation', status: 'pending', detail: 'Waiting to start' },
            { key: 'batting', label: 'Batting action analysis', status: 'pending', detail: 'Waiting to start' },
            { key: 'complete', label: 'Processing completed', status: 'pending', detail: 'Waiting to start' },
          ],
          dataSourceNote: 'Custom user analysis session stored in PostgreSQL.',
        })
        .returning();

      res.status(201).json({ session: created });
    } catch (error) {
      console.error('Create session error:', error);
      res.status(500).json({ error: 'Failed to create analysis session.' });
    }
  });

  // Upload Video (max 4 per session)
  app.post('/api/sessions/:id/videos', requireAuth, (req: AuthRequest, res) => {
    upload.single('video')(req, res, async (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || 'Video upload rejected.' });
        return;
      }
      try {
        await withSeed();
        const sessionId = Number(req.params.id);
        const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
        if (!access.allowed || !access.isOwner || !access.session) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(access.reason === 'not_found' ? 404 : 403).json({ error: 'Cannot modify this session.' });
          return;
        }
        const existingVideos = await db
          .select()
          .from(uploadedVideos)
          .where(eq(uploadedVideos.sessionId, sessionId));
        if (existingVideos.length >= 4) {
          if (req.file) fs.unlink(req.file.path, () => {});
          res.status(400).json({ error: 'Maximum of 4 videos allowed per analysis session.' });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'No video file received.' });
          return;
        }
        const durationSeconds = Number(req.body.durationSeconds) || 0;
        const contextType = String(req.body.contextType || 'Match Footage');
        const notes = String(req.body.notes || '');
        const batsmanId = Number(req.body.batsmanId) || access.session.batsmanId;
        const bowlerId = Number(req.body.bowlerId) || access.session.bowlerId;

        const [video] = await db
          .insert(uploadedVideos)
          .values({
            sessionId,
            batsmanId,
            bowlerId,
            originalFilename: req.file.originalname,
            storedPath: `/uploads/${req.file.filename}`,
            mimeType: req.file.mimetype || 'video/mp4',
            fileSizeBytes: req.file.size,
            durationSeconds,
            contextType,
            uploadStatus: 'uploaded',
            notes,
          })
          .returning();

        res.status(201).json({ video });
      } catch (error) {
        console.error('Upload video DB error:', error);
        res.status(500).json({ error: 'Failed to record uploaded video.' });
      }
    });
  });

  app.delete('/api/sessions/:id/videos/:videoId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const videoId = Number(req.params.videoId);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner) {
        res.status(403).json({ error: 'Cannot modify this session.' });
        return;
      }
      const [removed] = await db
        .delete(uploadedVideos)
        .where(and(eq(uploadedVideos.id, videoId), eq(uploadedVideos.sessionId, sessionId)))
        .returning();
      if (removed && removed.storedPath.startsWith('/uploads/')) {
        const filePath = path.join(UPLOAD_DIR, path.basename(removed.storedPath));
        fs.unlink(filePath, () => {});
      }
      res.json({ deleted: Boolean(removed) });
    } catch (error) {
      console.error('Delete video error:', error);
      res.status(500).json({ error: 'Failed to remove video.' });
    }
  });

  // Trigger Processing Pipeline (Pages 4 -> 9)
  app.post('/api/sessions/:id/process', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner) {
        res.status(403).json({ error: 'Cannot process this session.' });
        return;
      }
      const frames = Array.isArray(req.body.frames) ? req.body.frames : [];
      await runSessionAnalysisPipeline(sessionId, frames);
      const updated = await getSessionDetail(sessionId);
      res.json(updated);
    } catch (error) {
      console.error('Process session error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Processing failed.' });
    }
  });

  // Manual Delivery Annotation Fallback (Page 6)
  const deliverySchema = z.object({
    bowlingType: z.string().min(2),
    bowlingLength: z.string().min(2),
    bowlingLine: z.string().min(2),
    trajectory: z.string().default('Manual video annotation'),
    approxSpeedKph: z.number().nullable().optional(),
    batsmanResponse: z.string().min(2),
    shotSelection: z.string().min(2),
    outcome: z.string().min(2),
    runs: z.number().int().min(0).max(6),
    isWicket: z.boolean().default(false),
    isDifficult: z.boolean().default(false),
  });

  app.post('/api/sessions/:id/deliveries', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner || !access.session) {
        res.status(403).json({ error: 'Sign in and open your own session to annotate deliveries.' });
        return;
      }
      const parsed = deliverySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid delivery details.', issues: parsed.error.issues });
        return;
      }
      const existing = await db
        .select()
        .from(deliveryRecords)
        .where(eq(deliveryRecords.sessionId, sessionId));

      const nextNum = existing.length + 1;
      const d = parsed.data;
      const [created] = await db
        .insert(deliveryRecords)
        .values({
          sessionId,
          batsmanId: access.session.batsmanId,
          bowlerId: access.session.bowlerId,
          deliveryNumber: nextNum,
          bowlingType: d.bowlingType,
          bowlingLength: d.bowlingLength,
          bowlingLine: d.bowlingLine,
          trajectory: d.trajectory,
          approxSpeedKph: d.approxSpeedKph ?? null,
          batsmanResponse: d.batsmanResponse,
          shotSelection: d.shotSelection,
          outcome: d.outcome,
          runs: d.runs,
          isWicket: d.isWicket,
          isDifficult: d.isDifficult,
          isManualAnnotation: true,
          trajectoryPoints: [
            { x: 10, y: 20 },
            { x: d.bowlingLength.toLowerCase().includes('short') || d.bowlingLength.toLowerCase().includes('bouncer') ? 45 : d.bowlingLength.toLowerCase().includes('full') || d.bowlingLength.toLowerCase().includes('yorker') ? 72 : 56, y: 70 },
            { x: 88, y: d.bowlingLength.toLowerCase().includes('bouncer') ? 20 : d.bowlingLength.toLowerCase().includes('short') ? 30 : 54 },
          ],
        })
        .returning();

      // Keep bowling_analysis total synchronized
      await db
        .update(bowlingAnalysis)
        .set({ totalDeliveries: nextNum })
        .where(eq(bowlingAnalysis.sessionId, sessionId));

      res.status(201).json({ delivery: created });
    } catch (error) {
      console.error('Add delivery error:', error);
      res.status(500).json({ error: 'Failed to save manual delivery.' });
    }
  });

  // Update AI recommendation drill completion toggle (Page 8)
  app.patch('/api/sessions/:id/recommendations/:recId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const recId = Number(req.params.recId);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner) {
        res.status(403).json({ error: 'Sign in and open your own session to track drill progress.' });
        return;
      }
      const completed = Boolean(req.body.completed);
      const [updated] = await db
        .update(aiRecommendations)
        .set({ completed })
        .where(and(eq(aiRecommendations.id, recId), eq(aiRecommendations.sessionId, sessionId)))
        .returning();
      res.json({ recommendation: updated });
    } catch (error) {
      console.error('Toggle recommendation error:', error);
      res.status(500).json({ error: 'Failed to update drill completion.' });
    }
  });

  // Optional LLM Explanation Upgrade on Page 8
  app.post('/api/sessions/:id/recommendations/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner) {
        res.status(403).json({ error: 'Sign in and open your own session to regenerate AI coaching advice.' });
        return;
      }
      await enhanceRecommendationsWithGemini(sessionId);
      const detail = await getSessionDetail(sessionId);
      res.json({ recommendations: detail?.recommendations ?? [] });
    } catch (error) {
      console.error('AI recommendations error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to generate AI recommendations.' });
    }
  });

  // Regenerate Final Report (Page 9)
  app.post('/api/sessions/:id/report', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params.id);
      const access = await resolveSessionOwnerOrReference(sessionId, req.user?.uid);
      if (!access.allowed || !access.isOwner) {
        res.status(403).json({ error: 'Cannot regenerate report for this session.' });
        return;
      }
      await syncFinalReportForSession(sessionId);
      const [report] = await db.select().from(finalReports).where(eq(finalReports.sessionId, sessionId));
      res.json({ report });
    } catch (error) {
      console.error('Regenerate report error:', error);
      res.status(500).json({ error: 'Failed to generate final report.' });
    }
  });

  // Vite dev / static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`MatchupIQ server listening on http://0.0.0.0:${port}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Fatal server bootstrap error:', err);
  process.exit(1);
});
