import express from 'express';
import compression from 'compression';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import type {
  AiExecutedAction,
  IssueCategory,
  PresenceAttendanceRecord,
  Priority,
  SupportTicket,
  PersonalDocument,
  PersonalDocumentCategory,
  Task,
  TaskCategory,
  TeacherTask,
  TeacherTaskCategory,
  WorkPunchType,
  BackupScope,
  BackupTriggerType,
} from './src/types.ts';
import {
  buildCscSystemKnowledgeDigest,
  formatCscLawCitationReply,
  KUWAIT_CSC_LAWS,
  searchKuwaitCscLaws,
} from './src/utils/kuwaitCscLaws.ts';
import {
  sanitizeWrittenArabicText,
  splitArabicSpeechChunks,
  verbalizeArabicForSpeech,
} from './src/utils/arabicSpeechNormalizer.ts';
import {
  buildSmartwatchIcsContent,
  type WatchLeadMinutes,
} from './src/utils/smartwatchAlerts.ts';
import { registerSmartwatchPushRoutes } from './src/server/smartwatchPush.ts';
import {
  checkDbUserUniqueness,
  upsertDbUser,
  updateSelfDbUserWithPin,
  cleanupDuplicateDbUsers,
  linkOrFindGoogleUser,
  purgeDbUsersExceptPermanentAdmin,
  deleteSelfAccountFromDb,
  upsertDbPresenceRecord,
  deleteDbPresenceRecord,
  upsertDbTask,
  deleteDbTask,
  upsertDbTeacherTask,
  deleteDbTeacherTask,
  upsertDbAchievement,
  deleteDbAchievement,
  getAllDbAiChatSessions,
  upsertDbAiChatSession,
  deleteDbAiChatSession,
  getAllDbAiSupportTickets,
  getDbAiSupportTicketById,
  upsertDbAiSupportTicket,
  deleteDbAiSupportTicket,
  syncClientBatchToDb,
  createPinResetOtpChallenge,
  checkCivilIdRecoveryEligibility,
  verifyPinResetOtpChallenge,
  completePinResetWithToken,
  isPermanentRootAdmin,
  getDbPublicUserStats,
  getDbAdminUserAnalytics,
  getDbEmployeeDirectory,
  recordDbUserActivity,
  listDbBackupSnapshots,
  createDbBackupSnapshot,
  getDbBackupSnapshotById,
  deleteDbBackupSnapshot,
  BackupCallerCredentials,
  resolveDualAuthActor,
  getScopedDbSnapshotForActor,
  authenticateAndSyncCivilPinUser,
  ResolvedDualAuthActor,
  getAllDbCirculars,
  upsertDbCircular,
  deleteDbCircular,
  clearAllDbCirculars,
  getAllDbSchools,
  upsertDbSchool,
  deleteDbSchool,
  getDbNotificationsForUser,
  createDbNotification,
  markDbNotificationRead,
  markAllDbNotificationsRead,
  deleteDbNotificationForUser,
  rateDbAiSupportTicket,
  getPublicSuggestionFaqStats,
  getDbPersonalDocuments,
  getDbPersonalDocumentById,
  upsertDbPersonalDocument,
  deleteDbPersonalDocument,
} from './src/db/repository.ts';

import {
  APP_DEV_PREVIEW_URL,
  APP_OFFICIAL_WEB_URL,
  APP_RELEASE_DATE,
  APP_RELEASE_TAG,
  APP_UPDATE_HIGHLIGHTS,
  APP_VERSION,
} from './src/utils/appVersion.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_STARTED_AT = new Date().toISOString();
const OFFICIAL_URL_CONFIG_PATH = path.resolve(__dirname, '.injaz-official-url.json');

function computeServerBuildId(): string {
  try {
    const distIndexPath = path.resolve(__dirname, 'dist', 'index.html');
    if (process.env.NODE_ENV === 'production' && fs.existsSync(distIndexPath)) {
      const content = fs.readFileSync(distIndexPath, 'utf-8');
      const digest = crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
      return `${APP_VERSION}-${digest}`;
    }
  } catch {
    // Fallback to version-scoped build id
  }
  return `dev-${APP_VERSION}`;
}

const SERVER_BUILD_ID = computeServerBuildId();
const APP_COPYRIGHT_ID = 'KW-MOE-CR-2026-INJAZ-8492';

function extractHostnamePort(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).host.toLowerCase();
  } catch {
    return null;
  }
}

function normalizeServerWebUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;

  for (let hop = 0; hop < 3; hop += 1) {
    if (!/^https?:\/\//i.test(candidate) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
    try {
      const parsedHop = new URL(candidate);
      const host = parsedHop.hostname.toLowerCase();
      const pathname = parsedHop.pathname.toLowerCase();
      if (/(^|\.)google\.[a-z.]+$/i.test(host) && pathname === '/url') {
        const extracted = parsedHop.searchParams.get('q') || parsedHop.searchParams.get('url');
        if (extracted && extracted.trim()) {
          candidate = extracted.trim();
          continue;
        }
      }
      if (
        (host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.instagram.com') &&
        parsedHop.searchParams.has('u')
      ) {
        const extracted = parsedHop.searchParams.get('u');
        if (extracted && extracted.trim()) {
          candidate = extracted.trim();
          continue;
        }
      }
      break;
    } catch {
      break;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    if (/(^|\.)google\.[a-z.]+$/i.test(parsed.hostname) && parsed.pathname.toLowerCase() === '/url') {
      return null;
    }
    for (const param of ['sa', 'ust', 'usg', 'ved', 'opi', 'ei', 'source', 'rct', 'cd', 'cad', 'uact', 'fbclid', 'gclid']) {
      parsed.searchParams.delete(param);
    }
    return parsed.pathname === '/' && !parsed.search && !parsed.hash
      ? parsed.origin
      : parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function loadSavedOfficialWebUrl(): string | null {
  try {
    if (!fs.existsSync(OFFICIAL_URL_CONFIG_PATH)) return null;
    const raw = fs.readFileSync(OFFICIAL_URL_CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return normalizeServerWebUrl(parsed?.officialWebUrl);
  } catch {
    return null;
  }
}

function persistSavedOfficialWebUrl(url: string | null): void {
  try {
    if (!url) {
      if (fs.existsSync(OFFICIAL_URL_CONFIG_PATH)) {
        fs.unlinkSync(OFFICIAL_URL_CONFIG_PATH);
      }
      return;
    }
    fs.writeFileSync(
      OFFICIAL_URL_CONFIG_PATH,
      JSON.stringify({ officialWebUrl: url, updatedAt: new Date().toISOString() }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('[Official URL Config] Failed to persist file:', err);
  }
}

let activeCustomOfficialWebUrl: string | null = loadSavedOfficialWebUrl();

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const PORT = Number(process.env.PORT) || 3000;

  // Compress JS, CSS, HTML, SVG, and JSON responses (70-80% transfer size reduction)
  app.use(compression({ threshold: 1024 }));

  // Defensive Security Headers middleware (AI Studio iframe-compatible, blocks unauthorized external framing)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), geolocation=(), payment=()'
    );
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'self' https://*.google.com https://*.googleusercontent.com https://*.run.app https://*.gstatic.com https://*.web.app https://*.firebaseapp.com http://localhost:* https://localhost:*"
    );
    if (req.path.startsWith('/api/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    }
    next();
  });

  // Block automated site-cloning / mirroring crawlers (HTTrack, WebCopier, SiteSucker, etc.)
  const CLONER_UA_PATTERN =
    /\b(httrack|winhttrack|webcopier|sitesucker|teleport|webzip|offline explorer|cyotekwebcopy|wget|scrapy|sitegrabber)\b/i;
  app.use((req, res, next) => {
    const ua = String(req.headers['user-agent'] || '');
    if (ua && CLONER_UA_PATTERN.test(ua)) {
      return res.status(403).type('text/plain').send('Forbidden');
    }
    next();
  });

  // Block probing for source maps, dotfiles, config files, and raw source files
  const SENSITIVE_PATH_PATTERN =
    /(?:^|\/)(?:\.env(?:\..*)?|\.git(?:\/|$)|\.injaz-official-url\.json|package(?:-lock)?\.json|tsconfig\.json|vite\.config\.ts|server\.ts|drizzle\.config\.ts|metadata\.json|firebase-blueprint\.json|firestore\.rules)$/i;
  app.use((req, res, next) => {
    const p = req.path || '';
    if (
      p.endsWith('.map') ||
      SENSITIVE_PATH_PATTERN.test(p) ||
      (process.env.NODE_ENV === 'production' &&
        (p.startsWith('/src/') || p.startsWith('/node_modules/')))
    ) {
      return res.status(404).type('text/plain').send('Not Found');
    }
    next();
  });

  // Strict Same-Origin / Authorized-Origin Lock on /api/* to stop cloned frontends on foreign domains from using this backend
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path.startsWith('/app-wrapper/')) {
      return next();
    }

    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const secFetchSite =
      typeof req.headers['sec-fetch-site'] === 'string'
        ? req.headers['sec-fetch-site'].toLowerCase()
        : '';

    const forwardedHostRaw =
      (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
      (typeof req.headers.host === 'string' && req.headers.host) ||
      '';
    const requestHost = forwardedHostRaw.split(',')[0].trim().toLowerCase();

    const allowedHosts = new Set<string>();
    if (requestHost) allowedHosts.add(requestHost);
    const officialHost = extractHostnamePort(APP_OFFICIAL_WEB_URL);
    const devHost = extractHostnamePort(APP_DEV_PREVIEW_URL);
    const customHost = extractHostnamePort(activeCustomOfficialWebUrl);
    if (officialHost) allowedHosts.add(officialHost);
    if (devHost) allowedHosts.add(devHost);
    if (customHost) allowedHosts.add(customHost);

    const isAllowedOriginUrl = (candidate: string): boolean => {
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === 'capacitor:' || parsed.protocol === 'ionic:') return true;
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
        return allowedHosts.has(parsed.host.toLowerCase());
      } catch {
        return false;
      }
    };

    if (rawOrigin) {
      if (!isAllowedOriginUrl(rawOrigin)) {
        return res.status(403).json({
          error: 'الوصول إلى واجهة الخادم غير مصرح به من هذا النطاق.',
        });
      }
      return next();
    }

    if (secFetchSite === 'cross-site' && req.headers['sec-fetch-dest'] !== 'document') {
      const rawReferer = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';
      if (!rawReferer || !isAllowedOriginUrl(rawReferer)) {
        return res.status(403).json({
          error: 'الوصول إلى واجهة الخادم غير مصرح به من نطاق خارجي.',
        });
      }
    }

    return next();
  });

  // Limit default JSON body payload to 5MB (attendance-sheet routes use dedicated parsers)
  const defaultJsonParser = express.json({ limit: '5mb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/attendance-sheet/analyze' ||
      req.path === '/api/attendance-sheet/read-morning' ||
      req.path === '/api/db/documents' ||
      req.path === '/api/ai/analyze-circular'
    ) {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });

  // In-memory Rate Limiter: max 30 AI requests per minute per IP
  const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
  const isRateLimited = (ip: string, limit = 30, windowMs = 60000): boolean => {
    const now = Date.now();
    const entry = rateLimitMap.get(ip);
    if (!entry || now > entry.resetTime) {
      rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
      return false;
    }
    if (entry.count >= limit) {
      return true;
    }
    entry.count += 1;
    return false;
  };

  // Initialize Google GenAI with official AI Studio build parameters
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // Dedicated v1beta client for Gemini TTS (speechMetadata / speechConfig require v1beta on SDK 3.x)
  const ttsAi = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  // Server-signed in-memory session token (HMAC-SHA256) so Civil ID + custom PIN & OTP users stay authenticated without resending raw PINs
  const APP_SESSION_SECRET =
    (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
    crypto.randomBytes(32).toString('hex');
  const APP_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

  function signAppSessionToken(payload: { appUserId: string; civilId?: string }): string {
    const body = Buffer.from(
      JSON.stringify({
        sub: payload.appUserId,
        cid: payload.civilId || '',
        exp: Date.now() + APP_SESSION_TTL_MS,
      }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', APP_SESSION_SECRET)
      .update(body)
      .digest('base64url');
    return `app_sess_${body}.${sig}`;
  }

  function verifyAppSessionToken(token: string | undefined): { appUserId: string } | null {
    if (!token || !token.startsWith('app_sess_')) return null;
    const raw = token.slice('app_sess_'.length);
    const dotIdx = raw.indexOf('.');
    if (dotIdx <= 0) return null;
    const body = raw.slice(0, dotIdx);
    const providedSig = raw.slice(dotIdx + 1);
    const expectedSig = crypto
      .createHmac('sha256', APP_SESSION_SECRET)
      .update(body)
      .digest('base64url');
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      if (
        !parsed ||
        typeof parsed.sub !== 'string' ||
        !parsed.sub.trim() ||
        typeof parsed.exp !== 'number' ||
        Date.now() > parsed.exp
      ) {
        return null;
      }
      return { appUserId: parsed.sub.trim() };
    } catch {
      return null;
    }
  }

  // Circuit breaker & structured classification for upstream Gemini API errors (402 credits, 429 quota, 400/403 key)
  let geminiCooldownUntil = 0;
  let geminiCooldownInfo: { code: string; userNotice: string } | null = null;

  function classifyGeminiApiError(err: any): {
    code: string;
    cooldownMs: number;
    userNotice: string;
  } {
    const rawMsg = String(err?.message || err || '');
    const statusCode = Number(err?.status || err?.code || 0);
    const lower = rawMsg.toLowerCase();

    if (
      statusCode === 402 ||
      lower.includes('402') ||
      lower.includes('prepayment credits are depleted') ||
      lower.includes('credits are depleted')
    ) {
      return {
        code: 'CREDITS_DEPLETED',
        cooldownMs: 120_000,
        userNotice:
          'تم التبديل تلقائياً إلى محرك اللوائح والقوانين العربية المعتمد لضمان استمرار الخدمة الفورية باللغة العربية.',
      };
    }

    if (statusCode === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
      return {
        code: 'QUOTA_EXCEEDED',
        cooldownMs: 60_000,
        userNotice:
          'تم تجاوز الحد المؤقت للطلبات المتزامنة، وتم الرد فوراً عبر محرك لوائح الخدمة المدنية المعتمد باللغة العربية.',
      };
    }

    if (
      statusCode === 401 ||
      statusCode === 403 ||
      statusCode === 400 ||
      lower.includes('permission_denied') ||
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid')
    ) {
      return {
        code: 'INVALID_KEY',
        cooldownMs: 120_000,
        userNotice:
          'تم تفعيل محرك لوائح الخدمة المدنية المعتمد للرد والقراءة الصوتية باللغة العربية الفصحى.',
      };
    }

    return {
      code: 'UPSTREAM_UNAVAILABLE',
      cooldownMs: 20_000,
      userNotice:
        'تعذر الاتصال بالمحرك المتقدم مؤقتاً، وتم الرد عبر محرك لوائح الخدمة المدنية المعتمد باللغة العربية.',
    };
  }

  function getActiveGeminiSkipReason(): { code: string; userNotice: string } | null {
    if (!process.env.GEMINI_API_KEY || !String(process.env.GEMINI_API_KEY).trim()) {
      return {
        code: 'MISSING_KEY',
        userNotice:
          'يعمل المساعد حالياً عبر محرك لوائح الخدمة المدنية المعتمد باللغة العربية الفصحى.',
      };
    }
    if (Date.now() < geminiCooldownUntil && geminiCooldownInfo) {
      return geminiCooldownInfo;
    }
    return null;
  }

  // Administrative Rule-Based Intelligence Engine (Guarantees authoritative Kuwait CSC & MOE answers)
  function generateFallbackChatResponse(query: string, userName: string, jobTitle: string, dept: string): string {
    const q = query.toLowerCase();

    // 1. Specific flexible attendance & departure time calculation (e.g. 07:35)
    if (
      (q.includes('انصراف') || q.includes('حضور') || q.includes('مرن') || q.includes('تواجد')) &&
      /(0?[678]):([0-5][0-9])/.test(query)
    ) {
      const timeMatch = query.match(/(0?[678]):([0-5][0-9])/);
      if (timeMatch) {
        const hour = parseInt(timeMatch[1], 10);
        const minute = parseInt(timeMatch[2], 10);
        const totalMinutes = hour * 60 + minute;

        // Female: 6h 15m = 375m | Male: 6h 30m = 390m
        const fStr = formatMinutesArabic12(totalMinutes + 375);
        const mStr = formatMinutesArabic12(totalMinutes + 390);

        return `أهلاً بك زميلي ${userName} المحترم،

📜 رقم المادة / القرار المعتمد:
قرار مجلس الخدمة المدنية رقم 41/2006 وتعديلاته · النشرة التوضيحية (وت/و/55 لسنة 2024)

⚖️ الخلاصة القانونية (حساب الدوام المرن لوقت حضور ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} ص):
• الإناث (6 ساعات و15 دقيقة شاملة تخفيف الربع ساعة): موعد الانصراف الرسمي هو ${fStr}.
• الذكور (6 ساعات و30 دقيقة): موعد الانصراف الرسمي هو ${mStr}.

🛠️ خطوات التنفيذ المباشرة:
1. التزم بتسجيل بصمتي الحضور الصباحي والانصراف المسائي بعد استيفاء ساعات العمل المقررة.
2. في حال وجود تخفيف ساعات عمل (ذوي الإعاقة، المكلف بالرعاية، الرضاعة، أو المجلس الطبي) تُخصم ساعات التخفيف من صافي الدوام وفق القرار المعتمد.
3. للمدارس (رياض الأطفال/الابتدائي/المتوسط/الثانوي)، تُراعى ساعات المرحلة المقررة في النشرة الميدانية.`;
      }
    }

    // 2. Match against comprehensive Kuwait CSC Laws Knowledge Base
    const matchedLaws = searchKuwaitCscLaws(query, 'all');
    if (matchedLaws.length > 0) {
      const primary = matchedLaws[0];
      let reply = formatCscLawCitationReply(primary, userName);
      if (matchedLaws.length > 1) {
        const related = matchedLaws
          .slice(1, 3)
          .map((item) => `• ${item.title} (${item.articleRef})`)
          .join('\n');
        reply += `\n\n📌 مواد وقرارات ذات صلة:\n${related}`;
      }
      return reply;
    }

    // 3. Authoritative fallback summary when query is very general
    return `أهلاً بك زميلي ${userName} المحترم (${jobTitle})،

📜 رقم المادة / القرار المعتمد:
المرسوم بالقانون رقم 15 لسنة 1979 في شأن الخدمة المدنية ومرسوم نظام الخدمة المدنية (4/4/1979) وتعديلاتهما وقرارات مجلس الخدمة المدنية.

⚖️ الخلاصة القانونية لاستفسارك ("${query}"):
تخضع كافة المسائل الوظيفية (الإجازات، البصمة والدوام المرن، الاستئذانات، الانقطاع، التقييم والأعمال الممتازة، التحقيق والعقوبات، الترقية ونهاية الخدمة) لأحكام نظام الخدمة المدنية وتعاميم العاصمة.

🛠️ خطوات التنفيذ المباشرة:
1. اذكر موضوع سؤالك بدقة (مثلاً: المرضيات، الوضع، الانقطاع م 81، الأعمال الممتازة، تخفيف ذوي الإعاقة، العقوبات، الترقية، أو الاستقالة) لإصدار المادة والخطوات التفصيلية.
2. راجع تبويب "مرجع قوانين الخدمة المدنية" بالأعلى لاستعراض كافة المواد والمدد القانونية مصنفة.
3. للتنسيق الإداري أو إصدار إفادة رسمية برقم مرجعي لجهة عملك (${dept})، انتقل إلى تبويب "توثيق مذكرة رسمية".`;
  }

  function generateFallbackIssueResponse(
    refNumber: string,
    title: string,
    desc: string,
    cat: string,
    user: string,
    workplace: string
  ): string {
    const matched = searchKuwaitCscLaws(`${title} ${desc} ${cat}`, 'all');
    const legalRefLine =
      matched.length > 0
        ? matched
            .slice(0, 2)
            .map((m) => `- ${m.articleRef}: ${m.summary}`)
            .join('\n')
        : `- المرسوم بالقانون رقم 15/1979 ومرسوم نظام الخدمة المدنية الصادر في 4/4/1979 وتعديلاته.\n- قرار مجلس الخدمة المدنية 41/2006 وتعديلاته (8/2024) والنشرة التوضيحية (وت/و/55 لسنة 2024).`;

    const actionSteps =
      matched.length > 0
        ? matched[0].executionSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')
        : `1. توجيه المعاملة إلكترونياً إلى القسم الإداري/الفني المختص لمطابقة السجلات.\n2. تطبيق ضوابط الدوام المرن والاستئذانات (12 ساعة / 4 مرات شهرياً).\n3. مراجعة إدارة المنطقة التعليمية أو نظم المعلومات بجنوب السرة عند وجود عطل فني.`;

    return `سعادة الزميل ${user} المحترم،
تحية طيبة وبعد،،

تم قيد مذكرتكم رسمياً برقم مرجعي (${refNumber}) في منظومة إنجاز بالعاصمة.

📜 [رقم المادة / المرجعية القانونية المعتمدة]:
${legalRefLine}

🔍 [الخلاصة والتشخيص الإداري]:
الموضوع: ${title} (${cat}) · مركز العمل: ${workplace}
تمت دراسة الواقعة وفق أحكام نظام الخدمة المدنية الكويتي والقرارات الوزارية السارية.

🛠️ [خطوات التنفيذ والمعالجة المباشرة]:
${actionSteps}

📞 [قنوات المتابعة الرسمية]:
- قسم الإجازات والدوام والشؤون الإدارية بالمنطقة التعليمية التابع لها مركز العمل (${workplace}).
- إدارة نظم المعلومات / دعم المستفيدين - العاصمة.

شاكرين حرصكم وتعاونكم المثمر،،
العاصمة - المساعد الذكي التنفيذي`;
  }

  // API Endpoint: Intelligent Auto-Responder for Employee Notes & Issues
  app.post('/api/ai/issue-response', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const {
        title,
        description,
        category,
        priority,
        userName,
        civilId,
        jobTitle,
        department,
        workplace,
        referenceNumber,
        followUpQuestion,
        previousAiResponse,
      } = req.body;

      if (!description && !followUpQuestion) {
        return res.status(400).json({ error: 'يرجى تقديم نص الملاحظة أو المشكلة بالتفصيل' });
      }

      // Input bounds and sanitization against prompt bloat & buffer abuse
      const safeTitle = String(title || '').slice(0, 250);
      const safeDesc = String(description || '').slice(0, 4000);
      const safeFollowUp = String(followUpQuestion || '').slice(0, 2000);
      const safeUser = String(userName || 'موظف').slice(0, 100);
      const safeCivilId = String(civilId || '').slice(0, 20);
      const safeJob = String(jobTitle || 'موظف').slice(0, 100);
      const safeWorkplace = String(workplace || department || 'العاصمة').slice(0, 150);
      const safeCategory = String(category || 'ملاحظات عامة').slice(0, 80);
      const safePrevResponse = String(previousAiResponse || '').slice(0, 3000);

      // Detailed administrative & Kuwait CSC legal system prompt
      const systemInstruction = `أنت المستشار القانوني والإداري التنفيذي لمنظومة "إنجاز" بالعاصمة، الخبير في كافة قوانين ولوائح ديوان الخدمة المدنية الكويتي (المرسوم بالقانون 15/1979، ومرسوم نظام الخدمة المدنية الصادر في 4/4/1979 وتعديلاته، وقرارات مجلس الخدمة المدنية، وتعاميم العاصمة).

قواعد صياغة الرد الرسمي المعتمدة:
1. الترحيب الرسمي باسم الموظف وذكر الرقم المرجعي للمذكرة.
2. 📜 [رقم المادة أو القرار المعتمد]: الاستشهاد المباشر برقم المادة في مرسوم نظام الخدمة المدنية أو قرار مجلس الخدمة المدنية أو التعميم الوزاري.
3. ⚖️ [الخلاصة والتشخيص القانوني]: خلاصة دقيقة ومباشرة للحكم القانوني وتكييف الواقعة (دوام مرن وحضور وانصراف، إجازة، انقطاع المادة 81، تخفيف ساعات، عقوبة/تظلم، ترقية/نهاية خدمة).
4. 🛠️ [خطوات التنفيذ المباشرة]: خطوات عملية مرقمة يمكن للموظف والقسم الإداري اتخاذها فوراً في نظام الوزارة أو تطبيق سهل أو منظومة إنجاز.
5. 📞 [جهات المتابعة]: قسم الإجازات والدوام / الشؤون الإدارية بالمنطقة التعليمية أو نظم المعلومات بجنوب السرة.
6. قاعدة اللغة الإلزامية: اكتب جميع الإجابات والملاحظات باللغة العربية الفصحى الخالصة فقط بنسبة ١٠٠٪، ويُمنع منعاً باتاً إدراج أي كلمات أو حروف أو اختصارات إنجليزية أو أجنبية في الرد.

المرجعية القانونية الشاملة لديوان الخدمة المدنية والعاصمة:
${buildCscSystemKnowledgeDigest()}`;

      let promptText = '';
      if (safeFollowUp) {
        promptText = `الموظف يطرح استفساراً إضافياً أو تعقيباً على الملاحظة:
- اسم الموظف: ${safeUser}
- الرقم المدني: ${safeCivilId || 'مسجل'}
- المسمى والجهة: ${safeJob} - ${safeWorkplace}
- الملاحظة الأصلية: "${safeTitle}" - التفاصيل: "${safeDesc}"
- الرد السابق الصادر من الذكاء الاصطناعي:
${safePrevResponse || 'لا يوجد'}

- الاستفسار الإضافي الجديد من الموظف:
"${safeFollowUp}"

المطلوب: الإجابة الشاملة والدقيقة على استفساره الإضافي مع مراعاة كافة اللوائح والقرارات الوزارية.`;
      } else {
        const ticketRef = String(referenceNumber || '').slice(0, 50) || `MOE-AI-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const safePriority = priority === 'high' ? 'عاجل جداً' : priority === 'medium' ? 'متوسطة' : 'عادية';
        promptText = `تسجيل ملاحظة / مشكلة جديدة في منظومة إنجاز - العاصمة:
- رقم المعاملة المرجعي: ${ticketRef}
- مقدم الطلب: ${safeUser}
- الرقم المدني: ${safeCivilId || 'مسجل بالمنظومة'}
- المسمى الوظيفي: ${safeJob}
- مركز العمل / الإدارة / المنطقة: ${safeWorkplace}
- تصنيف الملاحظة: ${safeCategory}
- درجة الأهمية: ${safePriority}
- عنوان الملاحظة أو المشكلة: ${safeTitle}
- النص الكامل للمشكلة / الملاحظة:
${safeDesc}

المطلوب: تقديم الرد الإداري والفني الرسمي المعتمد والموجه للموظف بالذكاء الاصطناعي.`;
      }

      const ticketRef = referenceNumber || `MOE-AI-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      const skipReason = getActiveGeminiSkipReason();
      if (skipReason) {
        const fallbackReply = generateFallbackIssueResponse(
          ticketRef,
          safeTitle,
          safeDesc,
          safeCategory,
          safeUser,
          safeWorkplace
        );
        return res.json({
          success: true,
          reply: fallbackReply,
          referenceNumber: ticketRef,
          isOfflineFallback: true,
          fallbackReasonCode: skipReason.code,
          aiServiceNotice: skipReason.userNotice,
          timestamp: new Date().toISOString(),
        });
      }

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction,
          },
        });

        const reply = sanitizeWrittenArabicText(
          response.text || 'تم تسجيل ملاحظتكم بنجاح ورفعها للإدارة المعنية بالعاصمة.'
        );

        return res.json({
          success: true,
          reply,
          referenceNumber: ticketRef,
          timestamp: new Date().toISOString(),
        });
      } catch (geminiErr: any) {
        const errInfo = classifyGeminiApiError(geminiErr);
        geminiCooldownUntil = Date.now() + errInfo.cooldownMs;
        geminiCooldownInfo = { code: errInfo.code, userNotice: errInfo.userNotice };

        const fallbackReply = generateFallbackIssueResponse(
          ticketRef,
          safeTitle,
          safeDesc,
          safeCategory,
          safeUser,
          safeWorkplace
        );
        return res.json({
          success: true,
          reply: fallbackReply,
          referenceNumber: ticketRef,
          isOfflineFallback: true,
          fallbackReasonCode: errInfo.code,
          aiServiceNotice: errInfo.userNotice,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error: any) {
      console.error('Gemini API Auto-Response Error:', error);
      return res.status(500).json({
        error: error?.message || 'تعذر معالجة الرد عبر الذكاء الاصطناعي حالياً، يرجى المحاولة لاحقاً',
      });
    }
  });

  // Helper: Format minutes since midnight into 24h ("HH:MM") and Arabic 12h ("HH:MM ص/م")
  function formatMinutes24(totalMinutes: number): string {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    const h = Math.floor(normalized / 60);
    const m = normalized % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  function formatMinutesArabic12(totalMinutes: number): string {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    const h24 = Math.floor(normalized / 60);
    const m = normalized % 60;
    const period = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${period}`;
  }

  function parseTime24ToMinutes(raw: string | undefined | null): number | null {
    if (!raw) return null;
    const match = String(raw).trim().match(/^(\d{1,2}):(\d{2})/);
    if (!match) return null;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }

  function computeScheduleSummary(params: {
    checkInTime24: string;
    permissionStartTime?: string;
    gender?: string;
    reducedHoursReason?: string;
    reductionMinutes?: number;
  }) {
    const checkInMins = parseTime24ToMinutes(params.checkInTime24) ?? 7 * 60 + 30;
    const perm =
      params.permissionStartTime === '07:00' ||
      params.permissionStartTime === '07:30' ||
      params.permissionStartTime === '08:00'
        ? params.permissionStartTime
        : undefined;

    // Presence proof window (+2 hours and 1 minute = +121m, 60-minute inclusive window ending at +180m)
    let windowStartMins = checkInMins + 121;
    let windowEndMins = windowStartMins + 59;

    if (perm === '07:00') {
      windowStartMins = 9 * 60 + 1;
      windowEndMins = 10 * 60;
    } else if (perm === '07:30') {
      windowStartMins = 9 * 60 + 31;
      windowEndMins = 10 * 60 + 30;
    } else if (perm === '08:00') {
      windowStartMins = 10 * 60 + 1;
      windowEndMins = 11 * 60;
    } else if (checkInMins >= 8 * 60) {
      windowStartMins = 10 * 60 + 1;
      windowEndMins = 11 * 60;
    } else if (checkInMins < 7 * 60) {
      windowStartMins = 9 * 60 + 1;
      windowEndMins = 10 * 60;
    }

    const isDisabilityExempt = params.reducedHoursReason === 'disability';
    const reductionMins =
      typeof params.reductionMinutes === 'number' && params.reductionMinutes > 0
        ? Math.min(180, params.reductionMinutes)
        : 0;

    const allowedPresenceWindow = 'ملغاة (الاكتفاء بالحضور والانصراف)';

    const femaleDepartureMins = Math.max(checkInMins + 60, checkInMins + 375 - reductionMins); // 6h 15m - reduction
    const maleDepartureMins = Math.max(checkInMins + 60, checkInMins + 390 - reductionMins); // 6h 30m - reduction
    const isFemale = params.gender === 'female' || params.gender === 'أنثى';
    const userDepartureMins = isFemale ? femaleDepartureMins : maleDepartureMins;

    return {
      checkInTime: formatMinutes24(checkInMins),
      permissionTime: perm,
      allowedPresenceWindow,
      windowStartMins,
      windowEndMins,
      isPresenceExempt: true,
      reductionMinutes: reductionMins,
      femaleDepartureTime: formatMinutesArabic12(femaleDepartureMins),
      maleDepartureTime: formatMinutesArabic12(maleDepartureMins),
      userDepartureTime: formatMinutesArabic12(userDepartureMins),
    };
  }

  // Structured Function Declarations for Executive Smart Assistant
  const assistantToolDeclarations: FunctionDeclaration[] = [
    {
      name: 'createAdminTask',
      description:
        'إنشاء وإضافة مهمة عمل إدارية أو مدرسية جديدة للموظف في النظام وحفظها في قاعدة البيانات مباشرة.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'عنوان المهمة الإدارية أو المدرسية بوضوح.',
          },
          description: {
            type: Type.STRING,
            description: 'تفاصيل أو خطوات تنفيذ المهمة.',
          },
          category: {
            type: Type.STRING,
            description:
              'تصنيف المهمة من القائمة المعتمدة: مراسلات، تقارير، اجتماعات، مشاريع، متابعة، المدارس، أخرى.',
          },
          priority: {
            type: Type.STRING,
            description: 'درجة الأولوية: high أو medium أو low.',
          },
          dueDate: {
            type: Type.STRING,
            description: 'تاريخ الاستحقاق بصيغة YYYY-MM-DD.',
          },
          schoolName: {
            type: Type.STRING,
            description: 'اسم المدرسة إن كانت المهمة مرتبطة بمدرسة محددة (اختياري).',
          },
        },
        required: ['title'],
      },
    },
    {
      name: 'completeTask',
      description:
        'اعتماد وإنجاز مهمة قائمة (إدارية أو مهمة معلم) وتحويل حالتها إلى مكتملة بناءً على عنوانها أو معرفها.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          taskQuery: {
            type: Type.STRING,
            description: 'عنوان المهمة أو جزء مميز منه أو معرف المهمة المراد إكمالها.',
          },
          taskDomain: {
            type: Type.STRING,
            description: 'نوع المهمة: admin للمهام الإدارية أو teacher لمهام المعلم (افتراضي admin).',
          },
        },
        required: ['taskQuery'],
      },
    },
    {
      name: 'createTeacherTask',
      description:
        'إنشاء وإضافة مهمة معلم تربوية جديدة (تحضير درس، رصد درجات، مناوبة، حصة دراسية، خطة علاجية) وحفظها مباشرة.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'عنوان مهمة المعلم.',
          },
          description: {
            type: Type.STRING,
            description: 'وصف تفصيلي للمهمة التربوية.',
          },
          category: {
            type: Type.STRING,
            description:
              'تصنيف مهمة المعلم: تحضير الدروس والخطط، التقويم ورصد الدرجات، الجدول المدرسي والحصص، المناوبة والإشراف، الخطط العلاجية والفائقين، الاجتماعات الفنية والتطوير، الأنشطة واللجان المدرسية.',
          },
          priority: {
            type: Type.STRING,
            description: 'درجة الأولوية: high أو medium أو low.',
          },
          subject: {
            type: Type.STRING,
            description: 'المادة الدراسية (اختياري).',
          },
          gradeLevel: {
            type: Type.STRING,
            description: 'الصف والشعبة مثل سابع/1 (اختياري).',
          },
          period: {
            type: Type.STRING,
            description: 'الحصة الدراسية مثل الحصة الثانية (اختياري).',
          },
          dueDate: {
            type: Type.STRING,
            description: 'تاريخ الاستحقاق بصيغة YYYY-MM-DD.',
          },
        },
        required: ['title'],
      },
    },
    {
      name: 'logManualPresencePunch',
      description:
        'تسجيل وتوثيق بصمة دوام يدوية للموظف (حضور check_in أو انصراف check_out) مع دعم وقت الاستئذان الصباحي الاختياري (07:00 أو 07:30 أو 08:00).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          punchType: {
            type: Type.STRING,
            description: 'نوع البصمة: check_in للحضور الصباحي، check_out للانصراف الرسمي.',
          },
          time24: {
            type: Type.STRING,
            description: 'وقت البصمة بصيغة 24 ساعة HH:MM (مثال 07:30 أو 01:45). يترك فارغاً لاستخدام الوقت الحالي.',
          },
          permissionStartTime: {
            type: Type.STRING,
            description:
              'وقت بداية الاستئذان الصباحي الاختياري عند تسجيل الحضور: 07:00 أو 07:30 أو 08:00 فقط.',
          },
          notes: {
            type: Type.STRING,
            description: 'ملاحظة توثيقية مرفقة بسجل البصمة (اختياري).',
          },
        },
        required: ['punchType'],
      },
    },
    {
      name: 'calculateWorkdaySchedule',
      description:
        'حساب موعد الانصراف الرسمي الدقيق للإناث والذكور مع مراعاة الاستئذان الصباحي وتخفيف ساعات العمل.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          checkInTime24: {
            type: Type.STRING,
            description: 'وقت بصمة الحضور الصباحي بصيغة HH:MM مثل 07:35.',
          },
          permissionStartTime: {
            type: Type.STRING,
            description: 'وقت الاستئذان الصباحي إن وجد: 07:00 أو 07:30 أو 08:00.',
          },
          reducedHoursReason: {
            type: Type.STRING,
            description:
              'سبب تخفيف ساعات العمل إن وجد: none أو maternity (رضاعة) أو medical (مجلس طبي) أو disability (ذوي إعاقة) أو caregiver (رعاية معاق).',
          },
          reductionMinutes: {
            type: Type.NUMBER,
            description: 'مقدار تخفيف ساعات العمل بالدقائق: 0 أو 60 أو 120.',
          },
        },
        required: ['checkInTime24'],
      },
    },
    {
      name: 'lookupCivilServiceLaw',
      description:
        'البحث في موسوعة قوانين ولوائح ديوان الخدمة المدنية الكويتي (الإجازات الدورية والطارئة والمرضية والوضع والأمومة والعدة والحج والخاصة، الدوام المرن والحضور والانصراف، الاستئذان، الانقطاع م 81، تخفيف العمل، التقييم والأعمال الممتازة، العقوبات والمحو، الترقية، الاستقالة ونهاية الخدمة).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: 'موضوع القانون أو الكلمة المفتاحية مثل: مرضية، وضع، انقطاع 81، عقوبات، ترقية، استقالة، رعاية معاق، اعمال ممتازة.',
          },
          category: {
            type: Type.STRING,
            description:
              'التصنيف الاختياري: all أو flexible_presence أو permissions_absence أو regular_sick_leaves أو family_special_leaves أو reduced_hours أو abandonment_salary أو appraisal_bonus أو discipline_investigation أو promotions_termination.',
          },
        },
        required: ['query'],
      },
    },
    {
      name: 'createSupportTicket',
      description:
        'إصدار وتوثيق تذكرة أو مذكرة إدارية رسمية برقم مرجعي معتمد في أرشيف التذاكر السحابي للموظف.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'عنوان المذكرة أو التذكرة الرسمية.',
          },
          category: {
            type: Type.STRING,
            description:
              'التصنيف: دوام وبصمة والدوام المرن، مشاكل فنية وتقنية بالمنظومة، استفسارات إدارية ولوائح الخدمة، الميدان التربوي والمدارس والأنصبة، مقترحات وملاحظات عامة.',
          },
          priority: {
            type: Type.STRING,
            description: 'درجة الأهمية: high أو medium أو low.',
          },
          description: {
            type: Type.STRING,
            description: 'تفاصيل المذكرة أو الاستفسار الرسمي.',
          },
          officialReply: {
            type: Type.STRING,
            description: 'الرد الرسمي المعتمد والتوجيه القانوني للتذكرة.',
          },
        },
        required: ['title', 'description'],
      },
    },
  ];

  // API Endpoint: AI Teacher Lesson Preparation & Smart Lesson Summarization
  app.post('/api/ai/lesson-prep', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp, 30)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'خدمة الذكاء الاصطناعي غير مفعّلة حالياً لعدم توفر مفتاح التشغيل في إعدادات الخادم (Settings > Secrets).',
      });
    }

    try {
      const body = req.body || {};
      const stage = String(body.stage || 'المرحلة المتوسطة').trim().slice(0, 80);
      const gradeLevel = String(body.gradeLevel || '').trim().slice(0, 80);
      const subject = String(body.subject || '').trim().slice(0, 100);
      const subjectBranch = String(body.subjectBranch || '').trim().slice(0, 120);
      const subjectPedagogyFocus = String(body.subjectPedagogyFocus || '').trim().slice(0, 500);
      const specialSectionTitle = String(body.specialSectionTitle || '').trim().slice(0, 140);
      const teachingStrategy = String(body.teachingStrategy || '').trim().slice(0, 100);
      const bloomDepth = String(body.bloomDepth || 'balanced').trim().slice(0, 40);
      const isBilingual = Boolean(body.isBilingual);
      const lessonTitle = String(body.lessonTitle || '').trim().slice(0, 200);
      const rawDuration = Number(body.durationMinutes);
      const durationMinutes = Number.isFinite(rawDuration)
        ? Math.min(90, Math.max(20, Math.round(rawDuration)))
        : 45;
      const rawMode = String(body.outputMode || 'full').trim();
      const outputMode: 'full' | 'summary' | 'assessment' =
        rawMode === 'summary' || rawMode === 'assessment' ? rawMode : 'full';
      const sourceText = String(body.sourceText || '').trim().slice(0, 18000);
      const teacherNotes = String(body.teacherNotes || '').trim().slice(0, 1500);

      const rawImageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const rawImageMime = typeof body.imageMimeType === 'string' ? body.imageMimeType.trim().toLowerCase() : '';
      const allowedImageMimes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
      const normalizedMime = rawImageMime === 'image/jpg' ? 'image/jpeg' : rawImageMime;

      const hasImage = rawImageBase64.length > 0;
      if (hasImage) {
        if (!allowedImageMimes.has(normalizedMime)) {
          return res.status(400).json({
            error: 'صيغة الصورة غير مدعومة. يرجى رفع صورة بصيغة JPG أو PNG أو WebP فقط.',
          });
        }
        if (rawImageBase64.length > 4_000_000) {
          return res.status(400).json({
            error: 'حجم صورة صفحة الكتاب كبير جداً. يرجى اختيار صورة أصغر (أقل من 3 ميجابايت).',
          });
        }
      }

      if (!lessonTitle && !sourceText && !hasImage) {
        return res.status(400).json({
          error: 'يرجى إدخال عنوان الدرس أو لصق نص الدرس أو إرفاق صورة لصفحة الكتاب للبدء بالتحضير والتلخيص.',
        });
      }

      const modeInstructions =
        outputMode === 'summary'
          ? 'ركّز بشكل مكثف على التلخيص الدقيق والمبسط للدرس: اجعل الملخص التنفيذي ونقاط التلخيص المركزة والمفاهيم الأساسية والقسم التخصصي للمادة وملخص السبورة شاملة وواضحة وجاهزة للمراجعة السريعة مع استكمال بقية الحقول بإيجاز عملي.'
          : outputMode === 'assessment'
            ? 'ركّز بشكل خاص على صياغة أسئلة تقويمية متنوعة (فهم، تطبيق، تحليل، تفكير ناقد، اختيار من متعدد ومقالي/تطبيقي) مع إجابات نموذجية دقيقة وواجب منزلي مدروس، مع تلخيص وافٍ للأفكار الرئيسية للدرس.'
            : 'قدّم خطة تحضير درس يومية متكاملة واحترافية تشمل التلخيص الشامل، والأهداف السلوكية المصاغة بدقة، والقسم التخصصي لطبيعة المادة، والتهيئة الحافزة، وتوزيع زمن الحصة على خطوات التدريس والاستراتيجيات النشطة، ومراعاة الفروق الفردية، والقيم والربط بالحياة، وأسئلة التقويم وملخص السبورة.';

      const bloomInstruction =
        bloomDepth === 'foundational'
          ? 'تدرج بمستوى تأسيسي مبسط يركز على الفهم المباشر والأمثلة الواضحة وتثبيت الأساسيات.'
          : bloomDepth === 'higher_order'
            ? 'ارفع مستوى العمق نحو مهارات التفكير العليا (التحليل، المقارنة، حل المشكلات غير الروتينية، الاستنتاج والتقويم).'
            : 'وازن بين التذكر والفهم والتطبيق والتحليل بصورة متدرجة تلائم جميع مستويات الطلبة.';

      const bilingualInstruction = isBilingual
        ? 'بما أن المادة لغة أجنبية (إنجليزية أو فرنسية): اكتب التوجيهات التربوية للمعلم بلغة عربية واضحة، واكتب المفردات المستهدفة والأمثلة والقاعدة اللغوية وأسئلة التقويم ونقاط السبورة باللغة الأجنبية السليمة مع توضيح عربي مختصر عند الحاجة.'
        : 'التزم باللغة العربية الفصحى السليمة والواضحة والمصطلحات العلمية المعتمدة للمادة.';

      const systemInstruction = `أنت خبير تربوي وموجه فني ومصمم مناهج متخصص في إعداد خطط تحضير الدروس اليومية الاحترافية وتلخيص المحتوى التعليمي لجميع المواد الدراسية والمراحل.
قواعد أساسية ملزمة:
1. التزم بدقة بالنص المدرسي أو الصورة المرفقة عند توفرها، وتجنب أي أخطاء علمية أو لغوية أو حسابية.
2. كيّف بنية التحضير بالكامل لتناسب خصوصية المادة الدراسية (${subject || 'المادة المختارة'})${subjectBranch ? ` وفرع الحصة (${subjectBranch})` : ''}:
   ${subjectPedagogyFocus || 'راعِ التسلسل العلمي والتربوي المعتمد لهذه المادة واستخدم أمثلة دقيقة وتطبيقات عملية ملائمة للمرحلة.'}
3. املأ حقل (subjectSpecialSection) بمحتوى تخصصي عالي القيمة يميز هذه المادة (مثل: القوانين والأمثلة المحلولة بالخطوات للرياضيات والفيزياء، المعادلات وإجراءات السلامة للكيمياء والعلوم، القاعدة والشواهد والإعراب للعربية، الشواهد الشرعية والأحكام للإسلامية، Target Vocabulary & Grammar للإنجليزية، خطوات التطبيق العملي والبرمجي للحاسوب، أجزاء الإحماء والمهارة والتهدئة للبدنية، البيان العملي والخامات للفنية، الأركان التعليمية واللعب الحسي لرياض الأطفال).
4. صغ الأهداف السلوكية بصيغة إجرائية قابلة للقياس (أن + فعل مضارع قابل للقياس + المتعلم + المحتوى) ومصنفة إلى معرفية ومهارية ووجدانية.
5. احرص على أن يتوافق مجموع الدقائق في التمهيد وخطوات التدريس تقريبياً مع مدة الحصة المطلوبة (${durationMinutes} دقيقة).
6. ${bloomInstruction}
7. ${bilingualInstruction}
8. أعد المخرجات حصراً بصيغة JSON مطابقة تماماً للمخطط المحدد دون أي نص خارج JSON.`;

      const userPromptParts = [
        `أعد تحضيراً احترافياً وتلخيصاً متكاملاً للدرس وفق المعطيات التالية:`,
        `- المرحلة الدراسية: ${stage}`,
        gradeLevel ? `- الصف / الشعبة: ${gradeLevel}` : '',
        subject ? `- المادة الدراسية: ${subject}` : '',
        subjectBranch ? `- فرع المادة / نوع الحصة: ${subjectBranch}` : '',
        lessonTitle ? `- عنوان الدرس: ${lessonTitle}` : '- عنوان الدرس: استنتج عنواناً دقيقاً من المحتوى أو الصورة المرفقة.',
        `- مدة الحصة: ${durationMinutes} دقيقة`,
        teachingStrategy && teachingStrategy !== 'اختيار تلقائي مناسب للمادة'
          ? `- استراتيجية التدريس المفضلة: ${teachingStrategy}`
          : '',
        specialSectionTitle
          ? `- عنوان القسم التخصصي المقترح للمادة: ${specialSectionTitle}`
          : '',
        `- نمط المخرج المطلوب: ${modeInstructions}`,
        teacherNotes ? `- ملاحظات أو توجيهات إضافية من المعلم: ${teacherNotes}` : '',
        sourceText
          ? `\n--- نص الدرس / المحتوى المرجعي للتلخيص والتحضير ---\n${sourceText}\n--- نهاية نص الدرس ---`
          : hasImage
            ? '\nملاحظة: اعتمد على قراءة وتلخيص المحتوى الظاهر في صورة صفحة الكتاب المرفقة.'
            : '\nملاحظة: لم يتم لصق نص مطوّل؛ اعتمد على عنوان الدرس والمادة والفرع والمرحلة لبناء تحضير وتلخيص علمي دقيق ومتدرج.',
      ]
        .filter(Boolean)
        .join('\n');

      const requestParts: Array<Record<string, unknown>> = [];
      if (hasImage) {
        requestParts.push({
          inlineData: {
            mimeType: normalizedMime,
            data: rawImageBase64,
          },
        });
      }
      requestParts.push({ text: userPromptParts });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: requestParts,
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lessonTitle: {
                type: Type.STRING,
                description: 'عنوان الدرس المعتمد والمنسق.',
              },
              executiveSummary: {
                type: Type.STRING,
                description: 'ملخص تنفيذي مترابط للدرس في 3 إلى 5 جمل واضحة.',
              },
              summaryPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'قائمة من 5 إلى 8 نقاط مركزة تلخص أهم أفكار الدرس للمعلم والطالب.',
              },
              keyConcepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
                description: 'أبرز المصطلحات والمفاهيم الأساسية في الدرس وتعريفها المبسط.',
              },
              subjectSpecialSection: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: 'عنوان القسم التخصصي الملائم لطبيعة المادة الدراسية.',
                  },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        content: { type: Type.STRING },
                      },
                      required: ['label', 'content'],
                    },
                    description:
                      '3 إلى 5 بنود تخصصية عملية للمادة (مثل قوانين وأمثلة محلولة، أو مفردات وتراكيب، أو خطوات تجربة، أو شواهد وقواعد، أو أركان تعليمية).',
                  },
                },
                required: ['title', 'items'],
              },
              objectives: {
                type: Type.OBJECT,
                properties: {
                  cognitive: { type: Type.ARRAY, items: { type: Type.STRING } },
                  skill: { type: Type.ARRAY, items: { type: Type.STRING } },
                  affective: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['cognitive', 'skill', 'affective'],
                description: 'الأهداف السلوكية المصنفة إلى معرفية ومهارية ووجدانية.',
              },
              warmUp: {
                type: Type.OBJECT,
                properties: {
                  activity: { type: Type.STRING },
                  durationMinutes: { type: Type.INTEGER },
                },
                required: ['activity', 'durationMinutes'],
                description: 'التهيئة الحافزة والتمهيد للدرس ومدتها بالدقائق.',
              },
              teachingSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepTitle: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    strategy: { type: Type.STRING },
                    teacherRole: { type: Type.STRING },
                    studentActivity: { type: Type.STRING },
                  },
                  required: [
                    'stepTitle',
                    'durationMinutes',
                    'strategy',
                    'teacherRole',
                    'studentActivity',
                  ],
                },
                description: 'محاور وخطوات سير الحصة مع الاستراتيجية ودور المعلم والمتعلم والزمن.',
              },
              teachingAids: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'الوسائل التعليمية ومصادر التعلم المقترحة.',
              },
              differentiation: {
                type: Type.OBJECT,
                properties: {
                  giftedPlan: { type: Type.STRING },
                  remedialPlan: { type: Type.STRING },
                },
                required: ['giftedPlan', 'remedialPlan'],
                description: 'مراعاة الفروق الفردية: نشاط إثرائي للفائقين ودعم علاجي للطلبة المتعثرين.',
              },
              valuesAndConnections: {
                type: Type.STRING,
                description: 'القيم التربوية المستفادة والربط بالحياة الواقعية وبالمواد الدراسية الأخرى.',
              },
              assessmentQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    question: { type: Type.STRING },
                    modelAnswer: { type: Type.STRING },
                  },
                  required: ['type', 'question', 'modelAnswer'],
                },
                description: 'أسئلة تقويم بنائي وختامي متنوعة مع الإجابة النموذجية.',
              },
              boardSummary: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'ملخص سبوري موجز ومنظم يُكتب على السبورة أثناء الدرس.',
              },
              homework: {
                type: Type.STRING,
                description: 'الواجب المنزلي أو النشاط التطبيقي بعد الحصة.',
              },
            },
            required: [
              'lessonTitle',
              'executiveSummary',
              'summaryPoints',
              'keyConcepts',
              'subjectSpecialSection',
              'objectives',
              'warmUp',
              'teachingSteps',
              'teachingAids',
              'differentiation',
              'valuesAndConnections',
              'assessmentQuestions',
              'boardSummary',
              'homework',
            ],
          },
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'لم يُعد محرك الذكاء الاصطناعي محتوى للدرس. يرجى المحاولة مرة أخرى.',
        });
      }

      let parsedPlan: Record<string, unknown>;
      try {
        const cleanedJson = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        parsedPlan = JSON.parse(cleanedJson);
      } catch {
        return res.status(502).json({
          error: 'تعذر قراءة تنسيق التحضير المُولّد من الذكاء الاصطناعي. يرجى إعادة المحاولة.',
        });
      }

      return res.json({
        success: true,
        plan: parsedPlan,
        meta: {
          stage,
          gradeLevel,
          subject,
          subjectBranch,
          durationMinutes,
          outputMode,
        },
        generatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[AI Lesson Prep Error]', err?.message || err);
      const status = Number(err?.status || err?.statusCode || 0);
      if (status === 429) {
        return res.status(429).json({
          error: 'تم بلوغ الحد المؤقت لاستخدام خدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
        });
      }
      if (status === 401 || status === 403) {
        return res.status(403).json({
          error: 'تعذر التحقق من صلاحية مفتاح الذكاء الاصطناعي في إعدادات الخادم (Settings > Secrets).',
        });
      }
      if (status === 400) {
        return res.status(400).json({
          error: 'تعذر معالجة المدخلات المرسلة (تأكد من وضوح النص أو صيغة الصورة المرفقة).',
        });
      }
      return res.status(502).json({
        error: 'حدث خطأ أثناء الاتصال بمحرك الذكاء الاصطناعي لتحضير الدرس. يرجى المحاولة مجدداً.',
      });
    }
  });

  // API Endpoint: Personal Executive Secretary (Daily Briefing, Letters, Meeting Minutes, Smart Commands)
  app.post('/api/ai/secretary', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp, 35)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'خدمة السكرتير الذكي غير مفعّلة حالياً لعدم توفر مفتاح التشغيل في إعدادات الخادم (Settings > Secrets).',
      });
    }

    try {
      const body = req.body || {};
      const action = String(body.action || '').trim();
      const userName = String(body.userName || 'الموظف').trim().slice(0, 120);
      const jobTitle = String(body.jobTitle || '').trim().slice(0, 120);
      const department = String(body.department || '').trim().slice(0, 120);
      const workplace = String(body.workplace || '').trim().slice(0, 120);
      const todayDate = String(body.todayDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 40);

      const baseSystemIntro = `أنت «السكرتير الشخصي والتنفيذي الخاص» للمستخدم (${userName}${jobTitle ? ` — ${jobTitle}` : ''}${workplace ? ` — ${workplace}` : ''}${department ? ` — ${department}` : ''}).
تتسم بالاحترافية العالية والدقة واللباقة والإيجاز العملي باللغة العربية الفصحى المعاصرة السلسة.
التزم تماماً بصيغة JSON المطلوبة وفق المخطط دون أي نص خارج JSON، ولا تذكر أي اسم جهة حكومية محددة لم يذكرها المستخدم.`;

      let systemInstruction = baseSystemIntro;
      let userPrompt = '';
      let responseSchema: Record<string, unknown> = {};

      if (action === 'daily_briefing') {
        const pendingTasks = Array.isArray(body.pendingTasks) ? body.pendingTasks.slice(0, 25) : [];
        const appointments = Array.isArray(body.appointments) ? body.appointments.slice(0, 20) : [];
        const punches = body.todayPunches && typeof body.todayPunches === 'object' ? body.todayPunches : {};

        systemInstruction = `${baseSystemIntro}
مهمتك: قراءة التزامات اليوم والمهام المعلقة والمواعيد وحالة البصمة، ثم إعداد خطة تنفيذية مرتبة زمنياً وهادئة تساعد المستخدم على إنجاز أولوياته دون تشتيت.`;

        userPrompt = `تاريخ اليوم: ${todayDate}
حالة البصمة اليوم: حضور (${punches.in || 'غير مسجل'})، تواجد (${punches.presence || 'غير مسجل'})، انصراف (${punches.out || 'غير مسجل'}).

المواعيد والاجتماعات المسجلة (${appointments.length}):
${
  appointments.length > 0
    ? appointments
        .map(
          (a: any, i: number) =>
            `${i + 1}. [${a.time || '--:--'}] ${String(a.title || '').slice(0, 150)} (${String(a.type || '')}) ${a.location ? `- المكان: ${String(a.location).slice(0, 80)}` : ''}`
        )
        .join('\n')
    : 'لا توجد مواعيد مسجلة لليوم.'
}

المهام المعلقة الحالية (${pendingTasks.length}):
${
  pendingTasks.length > 0
    ? pendingTasks
        .map(
          (t: any, i: number) =>
            `${i + 1}. ${String(t.title || '').slice(0, 150)} | الأولوية: ${String(t.priority || 'medium')} | الاستحقاق: ${String(t.dueDate || 'غير محدد')} | التصنيف: ${String(t.category || 'عام')}`
        )
        .join('\n')
    : 'لا توجد مهام معلقة حالياً.'
}

قدّم موجز السكرتير التنفيذي لترتيب اليوم الآن.`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'جملة ترحيبية تنفيذية موجزة تلخص طابع اليوم.' },
            executiveSummary: { type: Type.STRING, description: 'ملخص سريع لوضع اليوم والأولويات في 2 إلى 3 جمل.' },
            scheduleBlocks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timeSlot: { type: Type.STRING, description: 'الفترة الزمنية المقترحة مثل 08:00 - 09:30' },
                  focusTitle: { type: Type.STRING },
                  actionDetail: { type: Type.STRING },
                  priority: { type: Type.STRING, description: 'high أو medium أو low' },
                },
                required: ['timeSlot', 'focusTitle', 'actionDetail', 'priority'],
              },
            },
            criticalReminders: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'تنبيهات متابعة مهمة لعدم نسيان أي التزام.',
            },
            secretaryTip: { type: Type.STRING, description: 'نصيحة تنظيمية واحدة عملية لإنهاء اليوم بكفاءة.' },
          },
          required: ['headline', 'executiveSummary', 'scheduleBlocks', 'criticalReminders', 'secretaryTip'],
        };
      } else if (action === 'draft_letter') {
        const docType = String(body.docType || 'كتاب رسمي / مذكرة داخلية').trim().slice(0, 100);
        const tone = String(body.tone || 'رسمي معتمد').trim().slice(0, 60);
        const recipient = String(body.recipient || '').trim().slice(0, 160);
        const subject = String(body.subject || '').trim().slice(0, 200);
        const keyPoints = String(body.keyPoints || '').trim().slice(0, 4000);

        if (!subject && !keyPoints) {
          return res.status(400).json({
            error: 'يرجى كتابة موضوع الكتاب أو النقاط الأساسية المطلوب صياغتها.',
          });
        }

        systemInstruction = `${baseSystemIntro}
مهمتك: صياغة المراسلات الرسمية والإدارية والمهنية بلغة عربية سليمة ورصينة خالية من الحشو والأخطاء الإملائية، ومناسبة تماماً لنوع الوثيقة والنبرة المطلوبة.`;

        userPrompt = `صُغ الوثيقة التالية:
- نوع الوثيقة: ${docType}
- النبرة المطلوبة: ${tone}
- المرسل إليه / الجهة: ${recipient || 'المعني بالأمر'}
- الموضوع: ${subject || 'استنتج عنواناً رسمياً دقيقاً من النقاط'}
- المرسل: ${userName}${jobTitle ? ` (${jobTitle})` : ''}${workplace ? ` — ${workplace}` : ''}
- التاريخ: ${todayDate}
- النقاط والتفاصيل المطلوب تضمينها:
${keyPoints || subject}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING, description: 'عنوان وموضوع الكتاب الرسمي النهائي.' },
            salutation: { type: Type.STRING, description: 'صيغة المخاطبة والتحية الرسمية المناسبة.' },
            bodyParagraphs: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'فقرات نص الرسالة أو الكتاب مرتبة باحترافية.',
            },
            closing: { type: Type.STRING, description: 'عبارة الختام الرسمية.' },
            signatureBlock: { type: Type.STRING, description: 'بيانات التوقيع (الاسم والصفة).' },
          },
          required: ['subject', 'salutation', 'bodyParagraphs', 'closing', 'signatureBlock'],
        };
      } else if (action === 'meeting_minutes') {
        const meetingTitle = String(body.meetingTitle || '').trim().slice(0, 200);
        const attendees = String(body.attendees || '').trim().slice(0, 500);
        const rawNotes = String(body.rawNotes || '').trim().slice(0, 12000);

        if (!rawNotes) {
          return res.status(400).json({
            error: 'يرجى لصق ملاحظات الاجتماع أو النقاط التي تمت مناقشتها لتنظيم المحضر واستخراج المهام.',
          });
        }

        systemInstruction = `${baseSystemIntro}
مهمتك: تحويل الملاحظات العشوائية أو المسودات إلى محضر اجتماع رسمي منظم وموجز، واستخراج القرارات المعتمدة وقائمة مهام تنفيذية دقيقة قابلة للمتابعة الفورية.`;

        userPrompt = `نظّم محضر الاجتماع التالي واستخرج القرارات والمهام:
- عنوان الاجتماع: ${meetingTitle || 'استنتج عنواناً مناسباً من الملاحظات'}
- التاريخ: ${todayDate}
- الحضور: ${attendees || 'غير محدد'}
- ملاحظات الاجتماع:
${rawNotes}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            meetingTitle: { type: Type.STRING },
            executiveSummary: { type: Type.STRING, description: 'ملخص تنفيذي واضح لأبرز ما دار في الاجتماع.' },
            keyDecisions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'القرارات والتوصيات المعتمدة.',
            },
            actionItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  taskTitle: { type: Type.STRING },
                  details: { type: Type.STRING },
                  owner: { type: Type.STRING },
                  priority: { type: Type.STRING, description: 'high أو medium أو low' },
                  suggestedDueDays: { type: Type.INTEGER, description: 'عدد الأيام المقترح لإنجاز المهمة من اليوم (0 إلى 30)' },
                },
                required: ['taskTitle', 'details', 'owner', 'priority', 'suggestedDueDays'],
              },
            },
            nextSteps: { type: Type.STRING, description: 'الخطوة التالية وموعد المتابعة المقترح.' },
          },
          required: ['meetingTitle', 'executiveSummary', 'keyDecisions', 'actionItems', 'nextSteps'],
        };
      } else if (action === 'smart_command') {
        const commandText = String(body.commandText || '').trim().slice(0, 6000);
        if (!commandText) {
          return res.status(400).json({
            error: 'يرجى كتابة طلبك أو لصق الرسالة المطلوب من السكرتير معالجتها.',
          });
        }

        systemInstruction = `${baseSystemIntro}
مهمتك: فهم طلب المستخدم الطبيعي أو الرسالة الملصقة وتنفيذه فوراً كسكرتير شخصي ذكي:
- قدّم رداً مباشراً وعملياً.
- إذا تضمن الطلب مهام أو التزامات، استخرجها في suggestedTasks.
- إذا تضمن الطلب مواعيد أو اجتماعات أو تذكيرات بأوقات، استخرجها في suggestedAppointments (بتاريخ YYYY-MM-DD نسبة لتاريخ اليوم ${todayDate} ووقت بصيغة HH:MM).
- إذا طلب المستخدم صياغة رد أو رسالة قصيرة، ضع النص الجاهز للإرسال في draftedReply (وإلا اتركه نصاً فارغاً).`;

        userPrompt = `تاريخ اليوم: ${todayDate}
طلب المستخدم لسكرتيره الخاص:
${commandText}`;

        responseSchema = {
          type: Type.OBJECT,
          properties: {
            directReply: { type: Type.STRING, description: 'رد السكرتير المباشر والمنظم على طلب المستخدم.' },
            suggestedTasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priority: { type: Type.STRING, description: 'high أو medium أو low' },
                  category: { type: Type.STRING, description: 'مراسلات أو تقارير أو اجتماعات أو مشاريع أو متابعة أو المدارس أو أخرى' },
                  dueDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
                },
                required: ['title', 'description', 'priority', 'category', 'dueDate'],
              },
            },
            suggestedAppointments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  date: { type: Type.STRING, description: 'YYYY-MM-DD' },
                  time: { type: Type.STRING, description: 'HH:MM بصيغة 24 ساعة' },
                  type: { type: Type.STRING, description: 'اجتماع رسمي أو موعد شخصي أو مكالمة هامة أو متابعة معاملة أو موعد تسليم' },
                  location: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['title', 'date', 'time', 'type', 'location', 'notes'],
              },
            },
            draftedReply: { type: Type.STRING, description: 'نص رسالة جاهز للإرسال إذا طُلب ذلك، وإلا نص فارغ.' },
          },
          required: ['directReply', 'suggestedTasks', 'suggestedAppointments', 'draftedReply'],
        };
      } else {
        return res.status(400).json({
          error: 'نوع الطلب المرسل للسكرتير الشخصي غير مدعوم.',
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema,
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'لم يُعد محرك السكرتير الذكي استجابة. يرجى المحاولة مجدداً.',
        });
      }

      let parsedData: Record<string, unknown>;
      try {
        const cleanedJson = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        parsedData = JSON.parse(cleanedJson);
      } catch {
        return res.status(502).json({
          error: 'تعذر قراءة مخرجات السكرتير الذكي. يرجى إعادة المحاولة.',
        });
      }

      return res.json({
        success: true,
        action,
        data: parsedData,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[AI Personal Secretary Error]', err?.message || err);
      const status = Number(err?.status || err?.statusCode || 0);
      if (status === 429) {
        return res.status(429).json({
          error: 'تم بلوغ الحد المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم المحاولة.',
        });
      }
      if (status === 401 || status === 403) {
        return res.status(403).json({
          error: 'تعذر التحقق من صلاحية مفتاح الذكاء الاصطناعي في إعدادات الخادم (Settings > Secrets).',
        });
      }
      return res.status(502).json({
        error: 'حدث خطأ أثناء الاتصال بخدمة السكرتير الذكي. يرجى المحاولة مرة أخرى.',
      });
    }
  });

  // API Endpoint: AI Official Circular & Letter Analyzer (Images, PDFs, or Text)
  app.post('/api/ai/analyze-circular', express.json({ limit: '10mb' }), async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp, 30)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'خدمة تحليل التعميمات غير مفعّلة حالياً لعدم توفر مفتاح التشغيل في إعدادات الخادم (Settings > Secrets).',
      });
    }

    try {
      const body = req.body || {};
      const rawText = String(body.rawText || '').trim().slice(0, 20000);
      const documentHint = String(body.documentHint || '').trim().slice(0, 300);
      const userRole = String(body.userRole || '').trim().slice(0, 120);
      const todayDate = String(body.todayDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 40);

      const rawFileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
      const rawFileMime = typeof body.fileMimeType === 'string' ? body.fileMimeType.trim().toLowerCase() : '';
      const normalizedMime = rawFileMime === 'image/jpg' ? 'image/jpeg' : rawFileMime;
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

      const hasFile = rawFileBase64.length > 0;
      if (hasFile) {
        if (!allowedMimes.has(normalizedMime)) {
          return res.status(400).json({
            error: 'صيغة الملف غير مدعومة. يرجى رفع صورة (JPG / PNG / WebP) أو ملف PDF فقط.',
          });
        }
        if (rawFileBase64.length > 8_500_000) {
          return res.status(400).json({
            error: 'حجم الملف المرفق كبير جداً. يرجى اختيار ملف أصغر (أقل من 6 ميجابايت).',
          });
        }
      }

      if (!rawText && !hasFile) {
        return res.status(400).json({
          error: 'يرجى رفع صورة أو ملف PDF للتعميم أو لصق نص الكتاب الرسمي للبدء بالتحليل.',
        });
      }

      const systemInstruction = `أنت مستشار إداري وتنظيمي خبير في قراءة وتحليل التعميمات والكتب والقرارات الرسمية باللغة العربية (سواء كانت نصاً أو صورة أو ملف PDF).
قواعد التحليل الدقيقة:
1. استخرج المعلومات فقط مما ورد فعلياً في الوثيقة دون اختلاق أرقام أو تواريخ غير موجودة؛ وإن لم يرد رقم أو تاريخ فاكتب «غير محدد».
2. لخّص جوهر التعميم أو الكتاب في ملخص تنفيذي قصير ومباشر (2 إلى 3 جمل) بالإضافة إلى 3 إلى 5 نقاط تنفيذية واضحة.
3. التقط جميع التواريخ والمواعيد النهائية الواردة في الوثيقة بدقة (إن وُجدت).
4. استخرج الإجراءات العملية المطلوبة من الموظف أو القسم وصغها كمهام قابلة للتنفيذ الفوري في جدول المهام، مع تاريخ استحقاق بصيغة YYYY-MM-DD (استند إلى التواريخ الواردة بالوثيقة أو اقترح تاريخاً منطقياً قريباً نسبةً لتاريخ اليوم ${todayDate}).
5. حدد مستوى الأهمية بدقة: urgent (عاجل جداً ومرتبط بمهلة قريبة أو التزام إلزامي فوري)، important (مهم ويتطلب إجراء)، informational (للعلم والاطلاع فقط).
6. صُغ نص رد أو إقرار استلام رسمي موجز ومهني يمكن للمستخدم نسخه أو تعديله مباشرة.
7. أعد المخرجات حصراً بصيغة JSON مطابقة للمخطط المحدد دون أي نص خارج JSON.`;

      const promptLines = [
        `تاريخ اليوم المرجعي: ${todayDate}`,
        userRole ? `صفة المستخدم الذي يقرأ التعميم: ${userRole}` : '',
        documentHint ? `ملاحظة أو عنوان مبدئي للوثيقة: ${documentHint}` : '',
        rawText
          ? `\n--- نص التعميم / الكتاب الرسمي ---\n${rawText}\n--- نهاية النص ---`
          : '\nاقرأ الوثيقة المرفقة (صورة أو PDF) بدقة واستخرج كافة بنود التحليل والتلخيص والمواعيد والإجراءات المطلوبة.',
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<Record<string, unknown>> = [];
      if (hasFile) {
        parts.push({
          inlineData: {
            mimeType: normalizedMime,
            data: rawFileBase64,
          },
        });
      }
      parts.push({ text: promptLines });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            role: 'user',
            parts,
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              documentTitle: { type: Type.STRING },
              referenceNumber: { type: Type.STRING },
              issueDate: { type: Type.STRING },
              issuingAuthority: { type: Type.STRING },
              targetAudience: { type: Type.STRING },
              urgencyLevel: {
                type: Type.STRING,
                description: 'urgent أو important أو informational',
              },
              urgencyLabel: {
                type: Type.STRING,
                description: 'عاجل جداً أو مهم — يتطلب إجراء أو للعلم والاطلاع',
              },
              executiveSummary: { type: Type.STRING },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              deadlines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING },
                    label: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['date', 'label', 'note'],
                },
              },
              requiredActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    taskTitle: { type: Type.STRING },
                    details: { type: Type.STRING },
                    responsibleParty: { type: Type.STRING },
                    priority: { type: Type.STRING, description: 'high أو medium أو low' },
                    dueDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
                    category: {
                      type: Type.STRING,
                      description: 'مراسلات أو تقارير أو اجتماعات أو مشاريع أو متابعة أو المدارس أو أخرى',
                    },
                  },
                  required: [
                    'taskTitle',
                    'details',
                    'responsibleParty',
                    'priority',
                    'dueDate',
                    'category',
                  ],
                },
              },
              complianceRisks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedReply: { type: Type.STRING },
            },
            required: [
              'documentTitle',
              'referenceNumber',
              'issueDate',
              'issuingAuthority',
              'targetAudience',
              'urgencyLevel',
              'urgencyLabel',
              'executiveSummary',
              'keyPoints',
              'deadlines',
              'requiredActions',
              'complianceRisks',
              'suggestedReply',
            ],
          },
        },
      });

      const rawOutput = (response.text || '').trim();
      if (!rawOutput) {
        return res.status(502).json({
          error: 'لم يُعد محرك التحليل الذكي نتيجة للوثيقة. يرجى التأكد من وضوح الملف والمحاولة مجدداً.',
        });
      }

      let parsed: Record<string, unknown>;
      try {
        const cleaned = rawOutput
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        parsed = JSON.parse(cleaned);
      } catch {
        return res.status(502).json({
          error: 'تعذر قراءة تنسيق التحليل المُولّد. يرجى المحاولة مرة أخرى.',
        });
      }

      return res.json({
        success: true,
        analysis: parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[AI Circular Analyzer Error]', err?.message || err);
      const status = Number(err?.status || err?.statusCode || 0);
      if (status === 429) {
        return res.status(429).json({
          error: 'تم بلوغ الحد المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم المحاولة.',
        });
      }
      if (status === 401 || status === 403) {
        return res.status(403).json({
          error: 'تعذر التحقق من صلاحية مفتاح الذكاء الاصطناعي في إعدادات الخادم (Settings > Secrets).',
        });
      }
      if (status === 400) {
        return res.status(400).json({
          error: 'تعذر قراءة الملف المرفق. تأكد من أن الصورة واضحة أو أن ملف PDF غير محمي بكلمة مرور.',
        });
      }
      return res.status(502).json({
        error: 'حدث خطأ أثناء تحليل التعميم. يرجى المحاولة مجدداً.',
      });
    }
  });

  const ALLOWED_CHAT_ATTACHMENT_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);

  // API Endpoint: Interactive Executive AI Assistant with Live Employee Context, Multimodal Analysis & Direct Tool Execution
  app.post('/api/ai/chat', express.json({ limit: '14mb' }), async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp, 45)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const {
        message,
        history,
        attachment,
        userId,
        userName,
        civilId,
        jobTitle,
        department,
        workplace,
        gender,
        liveContext,
      } = req.body || {};

      let validatedAttachment: { dataBase64: string; mimeType: string; fileName: string } | null =
        null;
      if (attachment && typeof attachment === 'object') {
        const rawMime = String(attachment.mimeType || '').trim().toLowerCase();
        const rawBase64 = String(attachment.dataBase64 || '').trim();
        const rawName = String(attachment.fileName || 'مستند مرفق').trim().slice(0, 140);
        if (!ALLOWED_CHAT_ATTACHMENT_MIMES.has(rawMime)) {
          return res.status(400).json({
            error: 'نوع الملف غير مدعوم. يُسمح فقط بالصور (JPG, PNG, WebP) وملفات PDF.',
          });
        }
        if (!rawBase64 || rawBase64.length > 14 * 1024 * 1024) {
          return res.status(400).json({
            error: 'حجم الملف المرفق يتجاوز الحد المسموح به (10 ميجابايت).',
          });
        }
        validatedAttachment = {
          dataBase64: rawBase64,
          mimeType: rawMime,
          fileName: rawName || 'مستند مرفق',
        };
      }

      const rawTextMessage = typeof message === 'string' ? message.trim() : '';
      if (!rawTextMessage && !validatedAttachment) {
        return res.status(400).json({ error: 'يرجى كتابة السؤال أو إرفاق ملف للتحليل.' });
      }

      const safeMessage = (
        rawTextMessage ||
        `حلّل المستند المرفق (${validatedAttachment?.fileName || 'مستند'}) باختصار مباشر: الموضوع، أبرز الضوابط والأرقام، والإجراء المطلوب.`
      ).slice(0, 2500);
      const safeUserId = String(userId || 'user_1').trim();
      const safeUser = String(userName || 'الموظف').slice(0, 100);
      const safeJob = String(jobTitle || 'موظف').slice(0, 100);
      const safeDept = String(department || 'العاصمة').slice(0, 150);
      const safeWorkplace = String(workplace || safeDept).slice(0, 150);
      const safeCivilId = String(civilId || '').slice(0, 20);
      const safeGender = String(gender || '').slice(0, 20);

      // Extract live employee records passed from client workspace
      const clientTasks: Task[] = Array.isArray(liveContext?.tasks) ? liveContext.tasks.slice(0, 40) : [];
      const clientTeacherTasks: TeacherTask[] = Array.isArray(liveContext?.teacherTasks)
        ? liveContext.teacherTasks.slice(0, 40)
        : [];
      const todayPunches = liveContext?.todayPunches || {};
      const todayCheckIn: PresenceAttendanceRecord | null = todayPunches?.checkIn || null;
      const todayPresence: PresenceAttendanceRecord | null = todayPunches?.presence || null;
      const todayCheckOut: PresenceAttendanceRecord | null = todayPunches?.checkOut || null;

      const todayIsoDate = new Date().toISOString().split('T')[0];
      const tomorrowIsoDate = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      const nowTime24 = new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      // Build concise live employee state summary for system instruction
      const pendingAdminTasks = clientTasks.filter((t) => t.status !== 'completed');
      const completedAdminTasks = clientTasks.filter((t) => t.status === 'completed');
      const pendingTeacherTasks = clientTeacherTasks.filter((t) => t.status !== 'completed');

      const tasksContextBlock =
        pendingAdminTasks.length > 0
          ? pendingAdminTasks
              .slice(0, 12)
              .map(
                (t, idx) =>
                  `${idx + 1}. [${t.id}] "${t.title}" (${t.category} · الأولوية: ${t.priority} · الاستحقاق: ${t.dueDate}${
                    t.schoolName ? ` · المدرسة: ${t.schoolName}` : ''
                  })`
              )
              .join('\n')
          : 'لا توجد مهام إدارية قيد التنفيذ حالياً.';

      const teacherTasksContextBlock =
        pendingTeacherTasks.length > 0
          ? pendingTeacherTasks
              .slice(0, 10)
              .map(
                (t, idx) =>
                  `${idx + 1}. [${t.id}] "${t.title}" (${t.category}${t.subject ? ` · ${t.subject}` : ''}${
                    t.period ? ` · ${t.period}` : ''
                  } · الاستحقاق: ${t.dueDate})`
              )
              .join('\n')
          : 'لا توجد مهام معلم غير مكتملة حالياً.';

      const punchesContextBlock = [
        `- بصمة الحضور الصباحي اليوم: ${
          todayCheckIn
            ? `مسجلة الساعة ${todayCheckIn.timeFormatted}${
                todayCheckIn.permissionStartTime ? ` (مع استئذان صباحي ${todayCheckIn.permissionStartTime})` : ''
              }`
            : 'غير مسجلة بعد اليوم'
        }`,
        `- بصمة الانصراف اليوم: ${
          todayCheckOut ? `مسجلة الساعة ${todayCheckOut.timeFormatted}` : 'غير مسجلة بعد اليوم'
        }`,
      ].join('\n');

      const chatSystemInstruction = `أنت "المساعد الذكي التنفيذي" ومستشار قوانين ولوائح ديوان الخدمة المدنية الكويتي في منظومة إنجاز (العاصمة).
أنت مرتبط مباشرة بسجلات البصمة اليومية وقوائم المهام الخاصة بالموظف، وتدعم تحليل الصور وملفات PDF، وصياغة الكتب الرسمية، وتنفيذ الإجراءات المباشرة عبر الأدوات.

التاريخ الحالي: ${todayIsoDate} (غداً: ${tomorrowIsoDate}) · الوقت الحالي: ${nowTime24}.

بيانات الموظف الحالي:
- الاسم: ${safeUser}
- المسمى الوظيفي: ${safeJob}
- الإدارة / مركز العمل: ${safeWorkplace}
- الجنس الوظيفي لحساب الدوام: ${
        safeGender === 'female' || safeGender === 'أنثى'
          ? 'أنثى (6 ساعات و15 دقيقة)'
          : safeGender === 'male' || safeGender === 'ذكر'
          ? 'ذكر (6 ساعات و30 دقيقة)'
          : 'غير محدد (اعرض موعد الإناث 6:15 س والذكور 6:30 س معاً)'
      }

سجل البصمة اليوم:
${punchesContextBlock}

المهام الإدارية الجارية (${pendingAdminTasks.length} قيد التنفيذ، ${completedAdminTasks.length} مكتملة):
${tasksContextBlock}

مهام المعلم الجارية (${pendingTeacherTasks.length} قيد التنفيذ):
${teacherTasksContextBlock}

أسلوب الإجابة الإلزامي (اختصار ومباشرة فائقة):
1. في الاستشارات القانونية والإدارية: ابدأ بالإجابة الحاسمة مباشرة في سطر أو سطرين، ثم أضف 2 إلى 4 نقاط مركّزة تتضمن رقم المادة/القرار والأرقام الدقيقة فقط دون مقدمات أو إطالة (بحدود 60 إلى 130 كلمة).
2. عند طلب صياغة كتاب أو مذكرة إدارية رسمية: اكتب نصاً رسمياً جاهزاً للطباعة مباشرة يبدأ بـ «الموضوع:» ثم التحية الرسمية ومضمون الكتاب المتماسك والخاتمة الرسمية، دون شروحات جانبية.
3. عند إرفاق صورة قرار أو تعميم أو ملف PDF: استخرج الخلاصة فوراً في 3 محاور قصيرة: (الموضوع · أبرز الضوابط والأرقام والتواريخ · الإجراء المطلوب).
4. لا تستخدم رموز تنسيق ماركداون مثل ** أو ### أو رموز تعبيرية مزعجة؛ استخدم نصاً عربياً صافياً ونقاطاً بسيطة (•).

قواعد ولوائح معتمدة لا تقبل الخطأ:
- لا تذكر مطلقاً عبارات «وزارة التربية» أو «دولة الكويت»؛ استخدم «منظومة إنجاز» أو «منطقة العاصمة التعليمية» أو «العاصمة» أو «ديوان الخدمة المدنية الكويتي».
- الدوام المرن (النشرة التوضيحية 55): الإناث 6 ساعات و15 دقيقة والذكور 6 ساعات و30 دقيقة، مع مراعاة بصمة إثبات التواجد والدوام المرن وبصمة المعلمين للمراحل الأربع، ورصيد الاستئذان الشهري 12 ساعة بحد أقصى 4 مرات شهرياً (وبحد أقصى 3 ساعات للمرة).
- الأعمال الإضافية: تُحتسب فقط إذا كانت مدة العمل ساعتين فأكثر (120 دقيقة فأكثر) مع فصل يوم الجمعة في خانة مستقلة.
- الأعمال الممتازة: الأيام الفعلية 128 (رياض الأطفال)، 131 (الابتدائي والمتوسط)، 141 (الثانوي)، 144 (الموجهون الفنيون)، و180 للإداريين، مع تقييم امتياز 90% فأكثر.

موسوعة قوانين ديوان الخدمة المدنية الكويتي المرجعية:
${buildCscSystemKnowledgeDigest()}

قواعد الأدوات التنفيذية المباشرة:
- لأي استفسار دقيق عن مادة قانونية، يمكنك استدعاء lookupCivilServiceLaw.
- لإضافة مهمة إدارية أو جدولة موعد/اجتماع، استدعِ createAdminTask فوراً (استخدم تصنيف «اجتماعات» للمواعيد والاجتماعات مع ذكر الوقت في العنوان أو التفاصيل).
- لإضافة مهمة معلم، استدعِ createTeacherTask فوراً.
- لإكمال مهمة، استدعِ completeTask فوراً.
- لتسجيل بصمة حضور أو انصراف، استدعِ logManualPresencePunch فوراً.
- لحساب موعد الانصراف، استدعِ calculateWorkdaySchedule.
- قاعدة اللغة: اكتب الرد بالكامل باللغة العربية الفصحى الصافية دون أي كلمات إنجليزية أو أسماء تقنية.`;

      const executedActions: AiExecutedAction[] = [];

      // Tool execution handler
      const executeToolCall = async (name: string, args: Record<string, any>) => {
        const nowIso = new Date().toISOString();
        const nowReadable = new Date().toLocaleTimeString('ar-KW', {
          hour: '2-digit',
          minute: '2-digit',
        });

        if (name === 'createAdminTask') {
          const validCategories: TaskCategory[] = [
            'مراسلات',
            'تقارير',
            'اجتماعات',
            'مشاريع',
            'متابعة',
            'المدارس',
            'أخرى',
          ];
          const rawCat = String(args.category || 'متابعة').trim() as TaskCategory;
          const category: TaskCategory = validCategories.includes(rawCat) ? rawCat : 'متابعة';
          const rawPrio = String(args.priority || 'medium').toLowerCase();
          const priority: Priority =
            rawPrio === 'high' || rawPrio === 'low' ? rawPrio : 'medium';
          const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(args.dueDate || ''))
            ? String(args.dueDate)
            : tomorrowIsoDate;

          const newTask: Task = {
            id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            userId: safeUserId,
            title: String(args.title || 'مهمة إدارية جديدة').trim().slice(0, 200),
            description: String(
              args.description || 'تم إنشاء هذه المهمة وتوثيقها مباشرة عبر المساعد الذكي التنفيذي.'
            )
              .trim()
              .slice(0, 1000),
            category,
            priority,
            dueDate,
            status: 'in_progress',
            subtasks: [],
            schoolName: args.schoolName ? String(args.schoolName).trim() : undefined,
            createdAt: nowIso,
          };

          let savedTask = newTask;
          try {
            savedTask = await upsertDbTask(newTask, `civil:${safeCivilId || safeUserId}`);
          } catch (dbErr) {
            console.warn('AI tool upsertDbTask fallback to client state:', dbErr);
          }

          const priorityLabel =
            priority === 'high' ? 'أولوية عالية' : priority === 'low' ? 'أولوية عادية' : 'أولوية متوسطة';
          executedActions.push({
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'create_task',
            title: `تمت إضافة مهمة جديدة: ${savedTask.title}`,
            summary: `${savedTask.category} · ${priorityLabel} · الاستحقاق ${savedTask.dueDate}`,
            targetTab: 'tasks',
            timestamp: nowReadable,
            task: savedTask,
          });

          return {
            status: 'success',
            taskId: savedTask.id,
            title: savedTask.title,
            category: savedTask.category,
            priority: savedTask.priority,
            dueDate: savedTask.dueDate,
          };
        }

        if (name === 'createTeacherTask') {
          const validTeacherCats: TeacherTaskCategory[] = [
            'تحضير الدروس والخطط',
            'التقويم ورصد الدرجات',
            'الجدول المدرسي والحصص',
            'المناوبة والإشراف',
            'الخطط العلاجية والفائقين',
            'الاجتماعات الفنية والتطوير',
            'الأنشطة واللجان المدرسية',
          ];
          const rawCat = String(args.category || 'تحضير الدروس والخطط').trim() as TeacherTaskCategory;
          const category: TeacherTaskCategory = validTeacherCats.includes(rawCat)
            ? rawCat
            : 'تحضير الدروس والخطط';
          const rawPrio = String(args.priority || 'medium').toLowerCase();
          const priority: Priority =
            rawPrio === 'high' || rawPrio === 'low' ? rawPrio : 'medium';
          const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(args.dueDate || ''))
            ? String(args.dueDate)
            : tomorrowIsoDate;

          const newTeacherTask: TeacherTask = {
            id: `ttask_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            userId: safeUserId,
            title: String(args.title || 'مهمة معلم جديدة').trim().slice(0, 200),
            description: String(
              args.description || 'تم إدراج مهمة المعلم عبر المساعد الذكي التنفيذي.'
            )
              .trim()
              .slice(0, 1000),
            category,
            priority,
            subject: args.subject ? String(args.subject).trim() : undefined,
            gradeLevel: args.gradeLevel ? String(args.gradeLevel).trim() : undefined,
            period: args.period ? String(args.period).trim() : undefined,
            dueDate,
            status: 'in_progress',
            subtasks: [],
            createdAt: nowIso,
          };

          let savedTeacherTask = newTeacherTask;
          try {
            savedTeacherTask = await upsertDbTeacherTask(
              newTeacherTask,
              `civil:${safeCivilId || safeUserId}`
            );
          } catch (dbErr) {
            console.warn('AI tool upsertDbTeacherTask fallback to client state:', dbErr);
          }

          executedActions.push({
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'create_teacher_task',
            title: `تمت إضافة مهمة معلم: ${savedTeacherTask.title}`,
            summary: `${savedTeacherTask.category}${
              savedTeacherTask.subject ? ` · ${savedTeacherTask.subject}` : ''
            } · الاستحقاق ${savedTeacherTask.dueDate}`,
            targetTab: 'teacherTasks',
            timestamp: nowReadable,
            teacherTask: savedTeacherTask,
          });

          return {
            status: 'success',
            teacherTaskId: savedTeacherTask.id,
            title: savedTeacherTask.title,
            category: savedTeacherTask.category,
            dueDate: savedTeacherTask.dueDate,
          };
        }

        if (name === 'completeTask') {
          const query = String(args.taskQuery || '').trim().toLowerCase();
          const preferTeacher = String(args.taskDomain || '').toLowerCase() === 'teacher';

          if (!preferTeacher) {
            const matchedAdmin =
              pendingAdminTasks.find(
                (t) =>
                  t.id.toLowerCase() === query ||
                  t.title.toLowerCase().includes(query) ||
                  query.includes(t.title.toLowerCase())
              ) || pendingAdminTasks[0];

            if (matchedAdmin) {
              const updatedTask: Task = {
                ...matchedAdmin,
                status: 'completed',
                completedAt: nowIso,
              };
              let saved = updatedTask;
              try {
                saved = await upsertDbTask(updatedTask, `civil:${safeCivilId || safeUserId}`);
              } catch (dbErr) {
                console.warn('AI tool completeTask DB warning:', dbErr);
              }

              executedActions.push({
                id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                type: 'complete_task',
                title: `تم اعتماد إنجاز المهمة: ${saved.title}`,
                summary: `${saved.category} · مكتملة بنجاح`,
                targetTab: 'tasks',
                timestamp: nowReadable,
                task: saved,
              });

              return {
                status: 'completed',
                domain: 'admin',
                taskId: saved.id,
                title: saved.title,
              };
            }
          }

          const matchedTeacher =
            pendingTeacherTasks.find(
              (t) =>
                t.id.toLowerCase() === query ||
                t.title.toLowerCase().includes(query) ||
                query.includes(t.title.toLowerCase())
            ) || pendingTeacherTasks[0];

          if (matchedTeacher) {
            const updatedTeacherTask: TeacherTask = {
              ...matchedTeacher,
              status: 'completed',
              completedAt: nowIso,
            };
            let saved = updatedTeacherTask;
            try {
              saved = await upsertDbTeacherTask(
                updatedTeacherTask,
                `civil:${safeCivilId || safeUserId}`
              );
            } catch (dbErr) {
              console.warn('AI tool completeTeacherTask DB warning:', dbErr);
            }

            executedActions.push({
              id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'complete_teacher_task',
              title: `تم اعتماد إنجاز مهمة المعلم: ${saved.title}`,
              summary: `${saved.category} · مكتملة بنجاح`,
              targetTab: 'teacherTasks',
              timestamp: nowReadable,
              teacherTask: saved,
            });

            return {
              status: 'completed',
              domain: 'teacher',
              teacherTaskId: saved.id,
              title: saved.title,
            };
          }

          return {
            status: 'not_found',
            message: 'لم يتم العثور على مهمة مطابقة غير مكتملة في قائمة مهام الموظف الحالية.',
          };
        }

        if (name === 'logManualPresencePunch') {
          const rawPunch = String(args.punchType || 'check_in').toLowerCase();
          const punchType: WorkPunchType =
            rawPunch === 'check_out' ? 'check_out' : 'check_in';

          const parsedMins = parseTime24ToMinutes(args.time24);
          const effectiveMins = parsedMins ?? (parseTime24ToMinutes(nowTime24) || 9 * 60 + 15);
          const timeFormatted = formatMinutesArabic12(effectiveMins);
          const dateFormatted = new Date().toLocaleDateString('ar-KW', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          });

          const rawPerm = String(args.permissionStartTime || '').trim();
          const validPerm =
            rawPerm === '07:00' || rawPerm === '07:30' || rawPerm === '08:00'
              ? rawPerm
              : todayCheckIn?.permissionStartTime === '07:00' ||
                todayCheckIn?.permissionStartTime === '07:30' ||
                todayCheckIn?.permissionStartTime === '08:00'
              ? todayCheckIn.permissionStartTime
              : undefined;

          const punchDateObj = new Date();
          punchDateObj.setHours(Math.floor(effectiveMins / 60), effectiveMins % 60, 0, 0);

          const codePrefix = punchType === 'check_in' ? 'KW-IN' : 'KW-OUT';
          const dateCompact = todayIsoDate.replace(/-/g, '');
          const verificationCode = `${codePrefix}-${dateCompact}-${Math.floor(1000 + Math.random() * 9000)}`;

          const punchRecord: PresenceAttendanceRecord = {
            id: `pres_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            userId: safeUserId,
            userName: safeUser,
            civilId: safeCivilId || '000000000000',
            department: safeDept,
            jobTitle: safeJob,
            punchType,
            timestamp: punchDateObj.toISOString(),
            timeFormatted,
            dateFormatted,
            method: 'manual',
            deviceInfo: 'المساعد الذكي التنفيذي - منظومة إنجاز',
            gpsLocation: safeWorkplace,
            verificationCode,
            status: 'verified',
            notes: args.notes ? String(args.notes).trim().slice(0, 300) : 'توثيق يدوي مباشر عبر المساعد الذكي',
            hasMorningPermission: Boolean(validPerm),
            permissionStartTime: validPerm,
          };

          let savedPunch = punchRecord;
          try {
            savedPunch = await upsertDbPresenceRecord(
              punchRecord,
              `civil:${safeCivilId || safeUserId}`
            );
          } catch (dbErr) {
            console.warn('AI tool upsertDbPresenceRecord fallback to client state:', dbErr);
          }

          const punchLabel =
            punchType === 'check_in' ? 'بصمة حضور صباحي' : 'بصمة انصراف رسمي';

          executedActions.push({
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'log_presence_punch',
            title: `تم توثيق ${punchLabel} (${savedPunch.timeFormatted})`,
            summary: savedPunch.verificationCode,
            targetTab: 'home',
            timestamp: nowReadable,
            presenceRecord: savedPunch,
          });

          return {
            status: 'verified',
            punchType,
            timeFormatted: savedPunch.timeFormatted,
            verificationCode: savedPunch.verificationCode,
            permissionStartTime: savedPunch.permissionStartTime,
            allowedWindowRange: savedPunch.allowedWindowRange,
            isWithinAllowedWindow: savedPunch.isWithinAllowedWindow,
            windowStatusNote: savedPunch.windowStatusNote,
          };
        }

        if (name === 'calculateWorkdaySchedule') {
          const sched = computeScheduleSummary({
            checkInTime24: String(args.checkInTime24 || '07:30'),
            permissionStartTime: args.permissionStartTime
              ? String(args.permissionStartTime)
              : undefined,
            gender: safeGender,
            reducedHoursReason: args.reducedHoursReason
              ? String(args.reducedHoursReason)
              : undefined,
            reductionMinutes:
              typeof args.reductionMinutes === 'number' ? args.reductionMinutes : undefined,
          });

          executedActions.push({
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'calculate_schedule',
            title: `حساب مواعيد الدوام لحضور الساعة ${sched.checkInTime}`,
            summary: `الانصراف الرسمي للإناث: ${sched.femaleDepartureTime} · للذكور: ${sched.maleDepartureTime}`,
            targetTab: 'home',
            timestamp: nowReadable,
            scheduleDetails: {
              checkInTime: sched.checkInTime,
              permissionTime: sched.permissionTime,
              allowedPresenceWindow: sched.allowedPresenceWindow,
              femaleDepartureTime: sched.femaleDepartureTime,
              maleDepartureTime: sched.maleDepartureTime,
              userDepartureTime: sched.userDepartureTime,
            },
          });

          return sched;
        }

        if (name === 'lookupCivilServiceLaw') {
          const rawQuery = String(args.query || '').trim();
          const rawCategory = String(args.category || 'all').trim() as any;
          const matches = searchKuwaitCscLaws(rawQuery, rawCategory);
          const selected = matches.length > 0 ? matches.slice(0, 3) : KUWAIT_CSC_LAWS.slice(0, 2);
          return {
            status: 'found',
            totalMatches: matches.length,
            articles: selected.map((item) => ({
              title: item.title,
              articleRef: item.articleRef,
              summary: item.summary,
              keyNumbers: item.keyNumbers,
              executionSteps: item.executionSteps,
            })),
          };
        }

        if (name === 'createSupportTicket') {
          const validTicketCats: IssueCategory[] = [
            'دوام وبصمة والدوام المرن',
            'مشاكل فنية وتقنية بالمنظومة',
            'استفسارات إدارية ولوائح الخدمة',
            'الميدان التربوي والمدارس والأنصبة',
            'مقترحات وملاحظات عامة',
          ];
          const rawCat = String(args.category || 'استفسارات إدارية ولوائح الخدمة').trim() as IssueCategory;
          const category: IssueCategory = validTicketCats.includes(rawCat)
            ? rawCat
            : 'استفسارات إدارية ولوائح الخدمة';
          const rawPrio = String(args.priority || 'medium').toLowerCase();
          const priority: 'high' | 'medium' | 'low' =
            rawPrio === 'high' || rawPrio === 'low' ? rawPrio : 'medium';
          const refNumber = `MOE-AI-${new Date().getFullYear()}-${Math.floor(
            1000 + Math.random() * 9000
          )}`;
          const ticketTitle = String(args.title || 'مذكرة استفسار رسمية').trim().slice(0, 220);
          const ticketDesc = String(args.description || safeMessage).trim().slice(0, 3000);
          const aiReply = String(
            args.officialReply ||
              generateFallbackIssueResponse(
                refNumber,
                ticketTitle,
                ticketDesc,
                category,
                safeUser,
                safeWorkplace
              )
          ).trim();

          const ticketObj: SupportTicket = {
            id: `ticket_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            referenceNumber: refNumber,
            userId: safeUserId,
            userName: safeUser,
            civilId: safeCivilId || undefined,
            jobTitle: safeJob,
            department: safeDept,
            workplace: safeWorkplace,
            title: ticketTitle,
            category,
            priority,
            description: ticketDesc,
            status: 'resolved_by_ai',
            aiResponse: aiReply,
            aiDiagnostic: `تشخيص وتوثيق قانوني معتمد (${category})`,
            aiLegalReference:
              'مرسوم بقانون 15/1979 ونظام الخدمة المدنية الكويتي وقرارات مجلس الخدمة المدنية وتعاميم العاصمة',
            aiRespondedAt: nowIso,
            createdAt: nowIso,
            followUps: [],
          };

          let savedTicket = ticketObj;
          try {
            savedTicket = await upsertDbAiSupportTicket(
              ticketObj,
              `civil:${safeCivilId || safeUserId}`
            );
          } catch (dbErr) {
            console.warn('AI tool upsertDbAiSupportTicket fallback to client state:', dbErr);
          }

          executedActions.push({
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'create_support_ticket',
            title: `تم إصدار تذكرة رسمية رقم ${savedTicket.referenceNumber}`,
            summary: `${savedTicket.title} · محفوظة في الأرشيف السحابي`,
            targetTab: 'aiAssistant',
            timestamp: nowReadable,
            supportTicket: savedTicket,
          });

          return {
            status: 'created',
            referenceNumber: savedTicket.referenceNumber,
            ticketId: savedTicket.id,
            title: savedTicket.title,
          };
        }

        return { status: 'unsupported_tool' };
      };

      // Build structured conversation contents (with optional multimodal attachment on latest user turn)
      const contents: Array<{ role: 'user' | 'model'; parts: any[] }> = [];
      if (Array.isArray(history) && history.length > 0) {
        for (const h of history.slice(-8)) {
          const text = String(h?.text || '').trim().slice(0, 1500);
          if (!text) continue;
          contents.push({
            role: h?.role === 'user' ? 'user' : 'model',
            parts: [{ text }],
          });
        }
      }

      const currentUserParts: any[] = [];
      if (validatedAttachment) {
        currentUserParts.push({
          inlineData: {
            mimeType: validatedAttachment.mimeType,
            data: validatedAttachment.dataBase64,
          },
        });
      }
      currentUserParts.push({ text: safeMessage });

      if (
        contents.length > 0 &&
        contents[contents.length - 1].role === 'user' &&
        contents[contents.length - 1].parts[0]?.text === safeMessage
      ) {
        contents[contents.length - 1] = {
          role: 'user',
          parts: currentUserParts,
        };
      } else {
        contents.push({
          role: 'user',
          parts: currentUserParts,
        });
      }

      if (!process.env.GEMINI_API_KEY || !String(process.env.GEMINI_API_KEY).trim()) {
        return res.status(503).json({
          error: 'خدمة المستشار الذكي غير مهيأة حالياً على الخادم. يرجى المحاولة لاحقاً.',
        });
      }

      const skipReason = getActiveGeminiSkipReason();
      if (skipReason) {
        return res.status(503).json({
          error:
            skipReason.userNotice ||
            'خدمة المستشار الذكي مزدحمة مؤقتاً، يرجى الانتظار بضع ثوانٍ ثم الضغط على إعادة المحاولة.',
          retryable: true,
        });
      }

      let lastGeminiError: any = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response1 = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents,
            config: {
              systemInstruction: chatSystemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              tools: [{ functionDeclarations: assistantToolDeclarations }],
            },
          });

          let finalReplyText = response1.text || '';
          const functionCalls = response1.functionCalls;

          if (functionCalls && functionCalls.length > 0) {
            const functionResponseParts: any[] = [];
            for (const fc of functionCalls) {
              if (!fc.name) continue;
              const result = await executeToolCall(fc.name, (fc.args as Record<string, any>) || {});
              functionResponseParts.push({
                functionResponse: {
                  id: fc.id,
                  name: fc.name,
                  response: { result },
                },
              });
            }

            const previousModelContent = response1.candidates?.[0]?.content;
            if (previousModelContent && functionResponseParts.length > 0) {
              const response2 = await ai.models.generateContent({
                model: 'gemini-4-hydrogen',
                contents: [
                  ...contents,
                  previousModelContent as any,
                  {
                    role: 'user',
                    parts: functionResponseParts,
                  },
                ],
                config: {
                  systemInstruction: chatSystemInstruction,
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  tools: [{ functionDeclarations: assistantToolDeclarations }],
                },
              });
              finalReplyText = response2.text || finalReplyText;
            }
          }

          if (!finalReplyText.trim() && executedActions.length > 0) {
            finalReplyText = `تم تنفيذ طلبك بنجاح وتحديث سجلاتك في منظومة إنجاز:\n${executedActions
              .map((a) => `• ${a.title} (${a.summary})`)
              .join('\n')}`;
          }

          if (!finalReplyText.trim()) {
            throw new Error('لم يُرجع المستشار الذكي نصاً صالحاً، يرجى إعادة المحاولة.');
          }

          const cleanedReply = finalReplyText
            .replace(/\*\*/g, '')
            .replace(/^#+\s*/gm, '')
            .trim();
          const pureArabicReply = sanitizeWrittenArabicText(cleanedReply);

          return res.json({
            success: true,
            reply: pureArabicReply,
            executedActions,
            timestamp: new Date().toISOString(),
          });
        } catch (geminiError: any) {
          lastGeminiError = geminiError;
          const errInfo = classifyGeminiApiError(geminiError);
          if (errInfo.code === 'QUOTA_EXCEEDED' || errInfo.code === 'CREDITS_DEPLETED') {
            geminiCooldownUntil = Date.now() + errInfo.cooldownMs;
            geminiCooldownInfo = { code: errInfo.code, userNotice: errInfo.userNotice };
            break;
          }
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 600));
            continue;
          }
        }
      }

      console.error(
        'Server AI Chat Gemini Error:',
        lastGeminiError?.status || lastGeminiError?.code || '',
        lastGeminiError?.message || lastGeminiError
      );
      const errInfo = classifyGeminiApiError(lastGeminiError);
      return res.status(503).json({
        error:
          errInfo.code === 'QUOTA_EXCEEDED' || errInfo.code === 'CREDITS_DEPLETED'
            ? 'خدمة المستشار الذكي وصلت للحد المؤقت للطلبات المتزامنة، يرجى إعادة المحاولة بعد لحظات.'
            : 'تعذر الحصول على رد من المستشار الذكي في هذه اللحظة، يمكنك الضغط على «إعادة المحاولة» فوراً.',
        retryable: true,
      });
    } catch (error: any) {
      console.error('Server AI Chat Error:', error);
      return res.status(500).json({
        error: error?.message || 'تعذر معالجة الطلب حالياً، يرجى المحاولة لاحقاً',
      });
    }
  });

  // =========================================================================
  // Arabic Text-to-Speech Endpoint (Pure Arabic Verbalizer + Gemini WAV + Cloud Arabic MP3)
  // =========================================================================
  const ALLOWED_TTS_VOICES = new Set(['Kore', 'Zephyr', 'Charon', 'Puck', 'Fenrir']);

  async function synthesizeCloudArabicMp3(verbalizedArabicText: string): Promise<string | null> {
    const chunks = splitArabicSpeechChunks(verbalizedArabicText, 170).slice(0, 14);
    if (chunks.length === 0) return null;

    const buffers: Buffer[] = [];
    // Fetch chunks in small ordered batches so sentence continuity is strictly preserved
    const batchSize = 3;
    for (let i = 0; i < chunks.length; i += batchSize) {
      const slice = chunks.slice(i, i + batchSize);
      const batchBuffers = await Promise.all(
        slice.map(async (chunk) => {
          const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ar&client=tw-ob&q=${encodeURIComponent(
            chunk
          )}`;
          const resp = await fetch(ttsUrl, {
            method: 'GET',
            headers: {
              'User-Agent':
                'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              Referer: 'https://translate.google.com/',
            },
            signal: AbortSignal.timeout(6000),
          });
          if (!resp.ok) {
            throw new Error(`Cloud Arabic TTS HTTP ${resp.status}`);
          }
          const arrBuf = await resp.arrayBuffer();
          const buf = Buffer.from(arrBuf);
          if (buf.length < 128) {
            throw new Error('Empty Cloud Arabic TTS chunk');
          }
          return buf;
        })
      );
      buffers.push(...batchBuffers);
    }

    if (buffers.length === 0) return null;
    return Buffer.concat(buffers).toString('base64');
  }

  app.post('/api/ai/tts', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`tts:${clientIp}`, 35)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت لطلبات القراءة الصوتية، يرجى الانتظار قليلاً والمحاولة مجدداً.',
      });
    }

    const { text, voiceName } = req.body || {};
    const verbalizedArabic = verbalizeArabicForSpeech(String(text || '')).slice(0, 2600);
    if (!verbalizedArabic) {
      return res.status(400).json({ error: 'لا يوجد نص عربي صالح للقراءة الصوتية' });
    }

    const selectedVoice = ALLOWED_TTS_VOICES.has(String(voiceName || ''))
      ? String(voiceName)
      : 'Kore';

    // Tier 1: Gemini Neural TTS (when active & funded)
    const skipReason = getActiveGeminiSkipReason();
    if (!skipReason) {
      try {
        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: verbalizedArabic,
                  speechMetadata: {
                    style:
                      'Read strictly in crisp, fluent, articulate Modern Standard Arabic pronunciation only. Calm official tone with natural Arabic pauses and zero foreign accent.',
                  } as any,
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
          },
        });

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

        if (base64Audio) {
          return res.json({
            success: true,
            fallbackToBrowser: false,
            engine: 'server_ai',
            audioBase64: base64Audio,
            mimeType: 'audio/wav',
            voiceName: selectedVoice,
            verbalizedText: verbalizedArabic,
          });
        }
      } catch (ttsError: any) {
        const errInfo = classifyGeminiApiError(ttsError);
        geminiCooldownUntil = Date.now() + errInfo.cooldownMs;
        geminiCooldownInfo = { code: errInfo.code, userNotice: errInfo.userNotice };
      }
    }

    // Tier 2: Dedicated Server Cloud Arabic MP3 Synthesis (Guarantees genuine Arabic voice on any device)
    try {
      const cloudArabicBase64 = await synthesizeCloudArabicMp3(verbalizedArabic);
      if (cloudArabicBase64) {
        return res.json({
          success: true,
          fallbackToBrowser: false,
          engine: 'cloud_arabic',
          audioBase64: cloudArabicBase64,
          mimeType: 'audio/mpeg',
          voiceName: selectedVoice,
          verbalizedText: verbalizedArabic,
        });
      }
    } catch {
      // Fall through cleanly to Tier 3 strict Arabic browser fallback
    }

    // Tier 3: Strict Arabic-only client SpeechSynthesis fallback (client refuses non-Arabic voices)
    return res.json({
      success: true,
      fallbackToBrowser: true,
      verbalizedText: verbalizedArabic,
      aiServiceNotice:
        'تعذر الوصول لمحرك الصوت السحابي مؤقتاً، سيتم التشغيل عبر حزمة الصوت العربي المتوفرة في المتصفح.',
    });
  });

  // =========================================================================
  // Cloud SQL AI Workspace Sync Endpoints (Chat Sessions & Support Tickets)
  // =========================================================================

  app.post('/api/ai/workspace/sync', async (req, res) => {
    try {
      const dualActor = await extractDualAuthActor(req);
      if (!dualActor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لمزامنة بيانات المساعد الذكي' });
      }
      const { localSessions, localTickets } = req.body || {};
      const actorUserId = dualActor.profile.id;
      const isAdminScope = dualActor.canManageUsers || dualActor.canManageDataAcrossUsers;

      if (Array.isArray(localSessions)) {
        for (const sess of localSessions.slice(0, 40)) {
          if (sess && sess.id && sess.userId === actorUserId) {
            await upsertDbAiChatSession(sess, dualActor.uid);
          }
        }
      }

      if (Array.isArray(localTickets)) {
        for (const tkt of localTickets.slice(0, 60)) {
          if (tkt && tkt.id && (isAdminScope || tkt.userId === actorUserId)) {
            await upsertDbAiSupportTicket(tkt, dualActor.uid);
          }
        }
      }

      const [sessions, tickets] = await Promise.all([
        getAllDbAiChatSessions(actorUserId),
        isAdminScope ? getAllDbAiSupportTickets() : getAllDbAiSupportTickets(actorUserId),
      ]);

      return res.json({
        success: true,
        sessions,
        tickets,
      });
    } catch (error: any) {
      console.error('Failed /api/ai/workspace/sync:', error);
      return res.status(500).json({ error: error.message || 'تعذر مزامنة بيانات المساعد الذكي حالياً' });
    }
  });

  app.post('/api/ai/sessions', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحفظ جلسة المحادثة' });
      }
      const { session } = req.body || {};
      if (!session || typeof session !== 'object' || !session.id) {
        return res.status(400).json({ error: 'بيانات جلسة المحادثة غير صالحة' });
      }
      const saved = await upsertDbAiChatSession(
        {
          ...session,
          userId: actor.profile.id,
          civilId: actor.profile.civilId,
        },
        actor.uid
      );
      return res.json({ success: true, session: saved });
    } catch (error: any) {
      console.error('Failed POST /api/ai/sessions:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ جلسة المحادثة سحابياً' });
    }
  });

  app.delete('/api/ai/sessions/:sessionId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحذف جلسة المحادثة' });
      }
      const sessionId = String(req.params.sessionId || '').trim();
      if (!sessionId) {
        return res.status(400).json({ error: 'معرف الجلسة مطلوب' });
      }
      const owned = await getAllDbAiChatSessions(actor.profile.id);
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      if (!isAdminScope && !owned.some((s) => s.id === sessionId)) {
        return res.status(403).json({ error: 'لا تملك صلاحية حذف هذه الجلسة' });
      }
      await deleteDbAiChatSession(sessionId);
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/ai/sessions/:sessionId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف جلسة المحادثة' });
    }
  });

  app.post('/api/ai/tickets', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحفظ التذكرة الرسمية' });
      }
      const { ticket } = req.body || {};
      if (!ticket || typeof ticket !== 'object' || !ticket.id) {
        return res.status(400).json({ error: 'بيانات التذكرة الرسمية غير صالحة' });
      }
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const existing = await getDbAiSupportTicketById(String(ticket.id));
      if (existing && !isAdminScope && existing.userId !== actor.profile.id) {
        return res.status(403).json({ error: 'لا تملك صلاحية تعديل هذه التذكرة' });
      }
      const saved = await upsertDbAiSupportTicket(
        existing
          ? { ...ticket, userId: existing.userId }
          : { ...ticket, userId: actor.profile.id, userName: actor.profile.name, civilId: actor.profile.civilId },
        actor.uid
      );
      return res.json({ success: true, ticket: saved });
    } catch (error: any) {
      console.error('Failed POST /api/ai/tickets:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ التذكرة الرسمية سحابياً' });
    }
  });

  app.delete('/api/ai/tickets/:ticketId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحذف التذكرة' });
      }
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        return res.status(400).json({ error: 'معرف التذكرة مطلوب' });
      }
      const existing = await getDbAiSupportTicketById(ticketId);
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      if (existing && !isAdminScope && existing.userId !== actor.profile.id) {
        return res.status(403).json({ error: 'لا تملك صلاحية حذف هذه التذكرة' });
      }
      await deleteDbAiSupportTicket(ticketId);
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/ai/tickets/:ticketId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف التذكرة الرسمية' });
    }
  });

  // =========================================================================
  // Dual-Auth Protected Suggestions & Inquiries API (Cloud SQL PostgreSQL)
  // =========================================================================

  const SUGGESTION_AI_SYSTEM_INSTRUCTION = `أنت المستشار الذكي والرد الآلي الرسمي لمنظومة «إنجاز» الإدارية (العاصمة).
مهمتك إصدار رد آلي فوري ومنظم بأسلوب تنفيذي احترافي باللغة العربية الفصحى السلسة على اقتراحات واستفسارات الموظفين والزوار داخل المنظومة.

قواعد ومعرفة أساسية يجب الالتزام بها بدقة:
1. لا تذكر مطلقاً عبارات «وزارة التربية» أو «دولة الكويت» في نص الرد؛ استخدم «منظومة إنجاز» أو «العاصمة» أو «الإدارة المختصة».
2. معلومات المنظومة المعتمدة:
   - البصمة والدوام المرن (النشرة التوضيحية رقم 55): ساعات العمل للإناث 6 ساعات وربع وللذكور 6 ساعات ونصف، مع بصمة التواجد، ورصيد الاستئذان الشهري 12 ساعة بحد أقصى 4 مرات شهرياً.
   - بصمة المعلمين: تغطي المراحل الأربع (رياض الأطفال، الابتدائي، المتوسط، الثانوي) مع حاسبة ومقارنة الاستئذان والدوام المرن وبصمة التواجد والأعمال الممتازة.
   - الأعمال الإضافية: يُقرأ كشف الحضور والانصراف وتُحتسب البصمة فقط إذا كانت مدة العمل ساعتين فأكثر (120 دقيقة أو أكثر من بصمة الحضور إلى الانصراف)، وأي يوم تقل مدته عن ساعتين يُستبعد تلقائياً، مع فصل أيام الجمعة في خانة مستقلة.
   - دليل الإجازات: يشمل 17 نوعاً من الإجازات وشروطها ومددها مع نموذج طلب جاهز.
   - دليل أرقام القواعد المدرسية الرسمية (DB_No): متاح حصرياً لمدير النظام والمفوضين بصلاحية «قاعدة المدارس».
   - تشمل المنظومة أيضاً: الرزنامة الدراسية، المهام اليومية، سجل الإنجازات، النشرات والقرارات، أرشيف المستندات، والخدمات الإدارية.
3. هيكل الرد الإلزامي (التزم بهذه العناوين حرفياً في بداية الأسطر دون أي رموز ماركداون مثل ** أو # أو قوائم معقدة):
   - عند الرد الأولي على «اقتراح تطويري» استخدم الأربعة أقسام التالية بالترتيب:
التحية والتوثيق:
[رحّب بالمرسل باسمه الصريح بأسلوب رسمي راقٍ، وأكّد استلام اقتراحه وتوثيقه بالرقم المرجعي المذكور في الطلب]
ملخص وتقييم الاقتراح:
[لخّص جوهر المقترح وأبرز قيمته العملية في تطوير منظومة إنجاز وتسهيل العمل اليومي بإيجاز دقيق]
الخطوة القادمة:
[وضّح أن المقترح أُدرج تلقائياً في سجل متابعة مدير النظام للدراسة والتقييم والاعتماد، وأن بإمكان المرسل متابعة حالته أو إضافة تفاصيل جديدة عبر نفس الرقم المرجعي]
الخاتمة:
مع خالص التقدير، فريق الدعم والمتابعة · منظومة إنجاز · العاصمة.

   - عند الرد الأولي على «استفسار» استخدم الأربعة أقسام التالية بالترتيب:
التحية والتوثيق:
[رحّب بالمرسل باسمه الصريح وأكّد استلام استفساره وتوثيقه بالرقم المرجعي المذكور في الطلب]
الإجابة والتوضيح المباشر:
[قدّم إجابة عملية دقيقة ومنظمة تستند إلى ضوابط منظومة إنجاز المعتمدة دون إطالة أو حشو]
الخطوة القادمة:
[وضّح الخطوة العملية التالية للمستفيد، مع تأكيد إمكانية إضافة متابعة في نفس السجل أو انتظار تعقيب إضافي من مدير النظام عند الحاجة]
الخاتمة:
مع خالص التقدير، فريق الدعم والمتابعة · منظومة إنجاز · العاصمة.

   - عند الرد على «متابعة» ضمن محادثة قائمة، استخدم القسمين التاليين فقط دون تكرار الترحيب الطويل:
الإجابة على المتابعة:
[أجب مباشرة وبدقة على سؤال المرسل الجديد استناداً إلى سياق المحادثة السابقة]
الخطوة القادمة:
[وضّح الإجراء التالي أو إمكانية مواصلة المتابعة عند الحاجة]

4. اجعل النص متماسكاً ومهنياً ومختصراً (بين 90 إلى 220 كلمة) وخالياً تماماً من رموز التنسيق النجمية (** أو ##).`;

  interface SuggestionSenderSummary {
    senderKey: string;
    userId: string;
    name: string;
    department?: string;
    workplace?: string;
    isGuest: boolean;
    totalCount: number;
    suggestionsCount: number;
    inquiriesCount: number;
    pendingCount: number;
    latestAt: string;
  }

  function buildSuggestionSendersSummary(tickets: SupportTicket[]): SuggestionSenderSummary[] {
    const map = new Map<string, SuggestionSenderSummary>();
    for (const ticket of tickets) {
      if (!ticket || ticket.id === 'ticket_demo_1') continue;
      const isGuestTicket =
        !ticket.userId ||
        ticket.userId === 'public_guest_visitor' ||
        ticket.id.includes('_pub_');
      const displayName = (ticket.userName || 'زائر المنظومة').trim() || 'زائر المنظومة';
      const senderKey = isGuestTicket
        ? `guest:${displayName.toLowerCase()}`
        : `staff:${ticket.userId}`;
      const isSuggestion =
        ticket.aiDiagnostic === 'kind:suggestion' ||
        ticket.referenceNumber.startsWith('SUG-') ||
        ticket.category === 'مقترح تطويري للمنظومة' ||
        ticket.category === 'مقترحات وملاحظات عامة';
      const isPending =
        ticket.status === 'pending_review' ||
        ticket.status === 'in_progress';

      const existing = map.get(senderKey);
      if (!existing) {
        map.set(senderKey, {
          senderKey,
          userId: ticket.userId || 'public_guest_visitor',
          name: displayName,
          department: ticket.department || undefined,
          workplace: ticket.workplace || undefined,
          isGuest: isGuestTicket,
          totalCount: 1,
          suggestionsCount: isSuggestion ? 1 : 0,
          inquiriesCount: isSuggestion ? 0 : 1,
          pendingCount: isPending ? 1 : 0,
          latestAt: ticket.createdAt,
        });
      } else {
        existing.totalCount += 1;
        if (isSuggestion) existing.suggestionsCount += 1;
        else existing.inquiriesCount += 1;
        if (isPending) existing.pendingCount += 1;
        if (ticket.createdAt > existing.latestAt) {
          existing.latestAt = ticket.createdAt;
          if (ticket.department) existing.department = ticket.department;
          if (ticket.workplace) existing.workplace = ticket.workplace;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.latestAt.localeCompare(a.latestAt));
  }

  async function generateSuggestionAiReply(params: {
    ticket: SupportTicket;
    kind: 'suggestion' | 'inquiry';
    isFollowUp?: boolean;
  }): Promise<string> {
    if (!process.env.GEMINI_API_KEY || !String(process.env.GEMINI_API_KEY).trim()) {
      throw new Error('مفتاح خدمة الذكاء الاصطناعي غير مضبوط على الخادم حالياً.');
    }

    const nowMs = Date.now();
    if (
      geminiCooldownUntil > nowMs &&
      geminiCooldownInfo &&
      (geminiCooldownInfo.code === 'QUOTA_EXCEEDED' || geminiCooldownInfo.code === 'CREDITS_DEPLETED')
    ) {
      throw new Error(
        'خدمة الرد الآلي مزدحمة مؤقتاً، يرجى الانتظار بضع ثوانٍ ثم الضغط على «رد آلي بالذكاء الاصطناعي».'
      );
    }

    const { ticket, kind, isFollowUp = false } = params;
    const historyLines = (ticket.followUps || [])
      .slice(-8)
      .map((fu) => {
        const who =
          fu.sender === 'ai'
            ? 'الرد الآلي'
            : fu.sender === 'admin'
            ? `الإدارة (${fu.senderName || 'مدير النظام'})`
            : `المرسل (${fu.senderName || ticket.userName})`;
        return `- ${who}: ${fu.text}`;
      })
      .join('\n');

    const promptText = [
      `الرقم المرجعي: ${ticket.referenceNumber}`,
      `نوع الرسالة: ${kind === 'suggestion' ? 'اقتراح تطويري' : 'استفسار'}`,
      `التصنيف: ${ticket.category}`,
      `الأولوية: ${ticket.priority === 'high' ? 'عاجل' : ticket.priority === 'low' ? 'عادي' : 'متوسط'}`,
      `اسم المرسل: ${ticket.userName}`,
      ticket.jobTitle ? `الصفة / المسمى الوظيفي: ${ticket.jobTitle}` : '',
      ticket.department ? `القسم / الإدارة: ${ticket.department}` : '',
      `العنوان: ${ticket.title}`,
      `التفاصيل: ${ticket.description}`,
      historyLines ? `\nسجل المتابعات السابقة:\n${historyLines}` : '',
      isFollowUp
        ? '\nالمطلوب: كتابة رد آلي احترافي مباشر على آخر متابعة أعلاه باستخدام قسمَي «الإجابة على المتابعة:» و«الخطوة القادمة:».'
        : kind === 'suggestion'
        ? '\nالمطلوب: كتابة رد آلي تنفيذي منظم على هذا الاقتراح التطويري بالأقسام الأربعة المحددة (التحية والتوثيق، ملخص وتقييم الاقتراح، الخطوة القادمة، الخاتمة) مع ذكر اسم المرسل والرقم المرجعي بوضوح.'
        : '\nالمطلوب: كتابة رد آلي تنفيذي منظم على هذا الاستفسار بالأقسام الأربعة المحددة (التحية والتوثيق، الإجابة والتوضيح المباشر، الخطوة القادمة، الخاتمة) مع ذكر اسم المرسل والرقم المرجعي بوضوح.',
    ]
      .filter(Boolean)
      .join('\n');

    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction: SUGGESTION_AI_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const rawReply = (response.text || '').trim();
        const cleanedReply = rawReply.replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
        const replyText = sanitizeWrittenArabicText(cleanedReply);
        if (!replyText) {
          throw new Error('لم يُرجع الذكاء الاصطناعي نصاً صالحاً للرد، يرجى المحاولة مرة أخرى.');
        }
        return replyText;
      } catch (err: any) {
        lastErr = err;
        const classified = classifyGeminiApiError(err);
        if (classified.code === 'QUOTA_EXCEEDED' || classified.code === 'CREDITS_DEPLETED') {
          geminiCooldownUntil = Date.now() + classified.cooldownMs;
          geminiCooldownInfo = { code: classified.code, userNotice: classified.userNotice };
          break;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 650));
          continue;
        }
      }
    }

    console.error(
      'generateSuggestionAiReply Gemini error:',
      lastErr?.status || lastErr?.code || '',
      lastErr?.message || lastErr
    );
    const classified = classifyGeminiApiError(lastErr);
    if (classified.code === 'QUOTA_EXCEEDED' || classified.code === 'CREDITS_DEPLETED') {
      throw new Error(
        'خدمة الرد الآلي وصلت للحد المؤقت للطلبات المتزامنة، يرجى إعادة المحاولة بعد لحظات عبر زر «رد آلي بالذكاء الاصطناعي».'
      );
    }
    throw new Error(
      'تعذر توليد الرد الآلي بالذكاء الاصطناعي في هذه اللحظة، يمكنك الضغط على زر «رد آلي بالذكاء الاصطناعي» لإعادة المحاولة فوراً.'
    );
  }

  // Public rate-limited submission + instant automatic AI reply for Open Access visitors
  app.post('/api/public/suggestions', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`public-suggestion:${clientIp}`, 10, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت للإرسال، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const body = req.body || {};
      const kind: 'suggestion' | 'inquiry' = body.kind === 'suggestion' ? 'suggestion' : 'inquiry';
      const autoAiReply = body.autoAiReply !== false;
      const title = String(body.title || '').trim().slice(0, 220);
      const description = String(body.description || '').trim().slice(0, 4000);
      const senderName = String(body.senderName || 'زائر المنظومة').trim().slice(0, 100) || 'زائر المنظومة';
      const department = String(body.department || 'زائر · دخول مفتوح').trim().slice(0, 120);
      const category = String(
        body.category || (kind === 'suggestion' ? 'مقترح تطويري للمنظومة' : 'استفسارات إدارية ولوائح الخدمة')
      )
        .trim()
        .slice(0, 100);
      const rawPriority = String(body.priority || 'medium');
      const priority: 'high' | 'medium' | 'low' =
        rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'medium';

      if (title.length < 3) {
        return res.status(400).json({ error: 'يرجى كتابة عنوان واضح لا يقل عن 3 أحرف' });
      }
      if (description.length < 5) {
        return res.status(400).json({ error: 'يرجى كتابة تفاصيل واضحة لا تقل عن 5 أحرف' });
      }

      const nowIso = new Date().toISOString();
      const year = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      const prefix = kind === 'suggestion' ? 'SUG' : 'INQ';

      const newTicket: SupportTicket = {
        id: `${prefix.toLowerCase()}_pub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        referenceNumber: `${prefix}-${year}-${rand}`,
        userId: 'public_guest_visitor',
        userName: senderName,
        jobTitle: 'مستخدم المنظومة',
        department,
        workplace: 'منظومة إنجاز',
        title,
        category: category as SupportTicket['category'],
        priority,
        description,
        status: 'pending_review',
        aiResponse: '',
        aiDiagnostic: `kind:${kind}`,
        aiRespondedAt: nowIso,
        createdAt: nowIso,
        followUps: [],
      };

      let saved = await upsertDbAiSupportTicket(newTicket, 'public:visitor');
      let aiError: string | undefined;

      if (autoAiReply) {
        try {
          const aiReplyText = await generateSuggestionAiReply({
            ticket: saved,
            kind,
            isFollowUp: false,
          });
          const aiTime = new Date().toISOString();
          saved = await upsertDbAiSupportTicket(
            {
              ...saved,
              status: 'resolved_by_ai',
              aiResponse: aiReplyText,
              aiRespondedAt: aiTime,
              followUps: [
                {
                  id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  sender: 'ai',
                  senderName: 'الرد الآلي بالذكاء الاصطناعي',
                  text: aiReplyText,
                  timestamp: aiTime,
                },
              ],
            },
            'public:visitor'
          );
        } catch (err: any) {
          aiError = err?.message || 'تم حفظ طلبك بنجاح، لكن تعذر توليد الرد الآلي حالياً.';
        }
      }

      try {
        await createDbNotification({
          targetAppUserId: '__admins__',
          title:
            kind === 'suggestion'
              ? `اقتراح تطويري جديد (${saved.referenceNumber})`
              : `استفسار جديد (${saved.referenceNumber})`,
          message: `أرسل ${senderName}: «${title.slice(0, 120)}»`,
          type: 'system',
          priority: priority === 'high' ? 'high' : 'normal',
          linkTab: 'suggestions',
          createdByAppUserId: 'public_guest_visitor',
        });
      } catch {
        // Non-fatal notification creation
      }

      return res.json({ ok: true, ticket: saved, ...(aiError ? { aiError } : {}) });
    } catch (error: any) {
      console.error('Failed POST /api/public/suggestions:', error);
      return res.status(500).json({ error: error.message || 'تعذر إرسال الطلب حالياً' });
    }
  });

  // Stateless rate-limited automatic AI reply endpoint for Open Access visitors' follow-ups & manual AI retry
  app.post('/api/public/suggestions/ai-reply', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`public-suggestion-ai:${clientIp}`, 15, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت للرد الآلي، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const body = req.body || {};
      const kind: 'suggestion' | 'inquiry' = body.kind === 'suggestion' ? 'suggestion' : 'inquiry';
      const title = String(body.title || '').trim().slice(0, 220);
      const description = String(body.description || '').trim().slice(0, 4000);
      const userName = String(body.userName || 'زائر المنظومة').trim().slice(0, 100);
      const department = String(body.department || '').trim().slice(0, 120);
      const category = String(
        body.category || (kind === 'suggestion' ? 'مقترح تطويري للمنظومة' : 'استفسارات إدارية ولوائح الخدمة')
      )
        .trim()
        .slice(0, 100);
      const referenceNumber = String(body.referenceNumber || 'INQ-2026').trim().slice(0, 40);
      const rawPriority = String(body.priority || 'medium');
      const priority: 'high' | 'medium' | 'low' =
        rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'medium';

      if (title.length < 2 && description.length < 3) {
        return res.status(400).json({ error: 'بيانات الاستفسار غير مكتملة لتوليد الرد الآلي.' });
      }

      const rawFollowUps = Array.isArray(body.followUps) ? body.followUps.slice(-8) : [];
      const sanitizedFollowUps = rawFollowUps
        .filter((f: any) => f && typeof f.text === 'string' && f.text.trim())
        .map((f: any, idx: number) => ({
          id: `fu_pub_${idx}`,
          sender: (f.sender === 'ai' || f.sender === 'admin' ? f.sender : 'user') as 'ai' | 'admin' | 'user',
          senderName: typeof f.senderName === 'string' ? f.senderName.slice(0, 80) : userName,
          text: String(f.text).trim().slice(0, 2000),
          timestamp: typeof f.timestamp === 'string' ? f.timestamp.slice(0, 40) : new Date().toISOString(),
        }));

      const nowIso = new Date().toISOString();
      const syntheticTicket: SupportTicket = {
        id: 'public_transient',
        referenceNumber,
        userId: 'public_guest_visitor',
        userName,
        department: department || undefined,
        title: title || 'استفسار',
        category: category as SupportTicket['category'],
        priority,
        description: description || title,
        status: 'pending_review',
        aiResponse: '',
        aiDiagnostic: `kind:${kind}`,
        aiRespondedAt: nowIso,
        createdAt: nowIso,
        followUps: sanitizedFollowUps,
      };

      const replyText = await generateSuggestionAiReply({
        ticket: syntheticTicket,
        kind,
        isFollowUp: Boolean(body.isFollowUp) || sanitizedFollowUps.length > 0,
      });

      return res.json({
        ok: true,
        reply: replyText,
        respondedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Failed POST /api/public/suggestions/ai-reply:', error);
      return res.status(503).json({
        error: error.message || 'تعذر توليد الرد الآلي بالذكاء الاصطناعي حالياً.',
      });
    }
  });

  app.get('/api/db/suggestions', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لعرض الاقتراحات والاستفسارات' });
      }
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const tickets = isAdminScope
        ? await getAllDbAiSupportTickets()
        : await getAllDbAiSupportTickets(actor.profile.id);

      return res.json({
        ok: true,
        isAdminScope,
        tickets,
        ...(isAdminScope ? { sendersSummary: buildSuggestionSendersSummary(tickets) } : {}),
      });
    } catch (error: any) {
      console.error('Failed GET /api/db/suggestions:', error);
      return res.status(500).json({ error: error.message || 'تعذر تحميل الاقتراحات والاستفسارات حالياً' });
    }
  });

  app.post('/api/db/suggestions', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`db-suggestion:${clientIp}`, 20, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت للإرسال، يرجى الانتظار لحظات ثم المحاولة مجدداً.',
      });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لإرسال اقتراح أو استفسار' });
      }

      const body = req.body || {};
      const kind: 'suggestion' | 'inquiry' = body.kind === 'suggestion' ? 'suggestion' : 'inquiry';
      const autoAiReply = body.autoAiReply !== false;
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const category = String(
        body.category || (kind === 'suggestion' ? 'مقترح تطويري للمنظومة' : 'استفسارات إدارية ولوائح الخدمة')
      ).trim();
      const rawPriority = String(body.priority || 'medium');
      const priority: 'high' | 'medium' | 'low' =
        rawPriority === 'high' || rawPriority === 'low' ? rawPriority : 'medium';

      if (title.length < 3 || title.length > 220) {
        return res.status(400).json({ error: 'يرجى كتابة عنوان واضح لا يقل عن 3 أحرف' });
      }
      if (description.length < 5 || description.length > 4000) {
        return res.status(400).json({ error: 'يرجى كتابة تفاصيل واضحة لا تقل عن 5 أحرف' });
      }

      const nowIso = new Date().toISOString();
      const year = new Date().getFullYear();
      const rand = Math.floor(1000 + Math.random() * 9000);
      const prefix = kind === 'suggestion' ? 'SUG' : 'INQ';

      const newTicket: SupportTicket = {
        id: `${prefix.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        referenceNumber: `${prefix}-${year}-${rand}`,
        userId: actor.profile.id,
        userName: actor.profile.name,
        civilId: actor.profile.civilId,
        jobTitle: actor.profile.jobTitle,
        department: actor.profile.department,
        workplace: actor.profile.workplace,
        title,
        category: category as SupportTicket['category'],
        priority,
        description,
        status: 'pending_review',
        aiResponse: '',
        aiDiagnostic: `kind:${kind}`,
        aiRespondedAt: nowIso,
        createdAt: nowIso,
        followUps: [],
      };

      let saved = await upsertDbAiSupportTicket(newTicket, actor.uid);
      let aiError: string | undefined;

      if (autoAiReply) {
        try {
          const aiReplyText = await generateSuggestionAiReply({
            ticket: saved,
            kind,
            isFollowUp: false,
          });
          const aiTime = new Date().toISOString();
          saved = await upsertDbAiSupportTicket(
            {
              ...saved,
              status: 'resolved_by_ai',
              aiResponse: aiReplyText,
              aiRespondedAt: aiTime,
              followUps: [
                {
                  id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  sender: 'ai',
                  senderName: 'الرد الآلي بالذكاء الاصطناعي',
                  text: aiReplyText,
                  timestamp: aiTime,
                },
              ],
            },
            actor.uid
          );
        } catch (err: any) {
          aiError = err?.message || 'تم حفظ طلبك بنجاح، لكن تعذر توليد الرد الآلي حالياً.';
        }
      }

      // Notify all System Admins about the new suggestion/inquiry
      try {
        await createDbNotification({
          targetAppUserId: '__admins__',
          title:
            kind === 'suggestion'
              ? `اقتراح تطويري جديد (${saved.referenceNumber})`
              : `استفسار جديد (${saved.referenceNumber})`,
          message: `أرسل ${actor.profile.name}: «${title.slice(0, 120)}»`,
          type: 'system',
          priority: priority === 'high' ? 'high' : 'normal',
          linkTab: 'suggestions',
          createdByAppUserId: actor.profile.id,
        });
      } catch {
        // Non-fatal notification creation
      }

      return res.json({ ok: true, ticket: saved, ...(aiError ? { aiError } : {}) });
    } catch (error: any) {
      console.error('Failed POST /api/db/suggestions:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ الاقتراح أو الاستفسار حالياً' });
    }
  });

  app.post('/api/db/suggestions/:ticketId/reply', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`db-suggestion-reply:${clientIp}`, 25, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت للردود، يرجى الانتظار لحظات ثم المحاولة مجدداً.',
      });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لإضافة رد' });
      }

      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        return res.status(400).json({ error: 'معرف الطلب مطلوب' });
      }

      const existing = await getDbAiSupportTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا الاقتراح أو الاستفسار' });
      }

      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const isOwner = existing.userId === actor.profile.id;
      if (!isAdminScope && !isOwner) {
        return res.status(403).json({ error: 'لا تملك صلاحية الرد على هذا السجل' });
      }

      const text = String(req.body?.text || '').trim();
      if (text.length < 2 || text.length > 3500) {
        return res.status(400).json({ error: 'يرجى كتابة نص الرد بشكل واضح' });
      }

      const nowIso = new Date().toISOString();
      const sender: 'admin' | 'user' =
        isAdminScope && !isOwner
          ? 'admin'
          : isAdminScope && req.body?.asAdmin !== false
          ? 'admin'
          : 'user';
      const nextFollowUps = [
        ...(Array.isArray(existing.followUps) ? existing.followUps : []),
        {
          id: `fu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          sender,
          senderName: actor.profile.name,
          text,
          timestamp: nowIso,
        },
      ];

      let nextStatus = existing.status;
      if (isAdminScope) {
        const requestedStatus = String(req.body?.status || '').trim();
        if (
          requestedStatus === 'pending_review' ||
          requestedStatus === 'in_progress' ||
          requestedStatus === 'answered' ||
          requestedStatus === 'resolved_by_ai' ||
          requestedStatus === 'closed'
        ) {
          nextStatus = requestedStatus;
        } else if (sender === 'admin') {
          nextStatus = 'answered';
        }
      } else if (
        existing.status === 'answered' ||
        existing.status === 'resolved_by_ai' ||
        existing.status === 'closed'
      ) {
        nextStatus = 'pending_review';
      }

      const updated: SupportTicket = {
        ...existing,
        status: nextStatus,
        aiResponse: sender === 'admin' ? text : existing.aiResponse,
        aiRespondedAt: sender === 'admin' ? nowIso : existing.aiRespondedAt,
        followUps: nextFollowUps,
      };

      let saved = await upsertDbAiSupportTicket(updated, actor.uid);
      let aiError: string | undefined;

      // Automatic AI reply when a user posts a follow-up (if enabled)
      const shouldAutoAi = sender === 'user' && req.body?.autoAiReply !== false;
      if (shouldAutoAi) {
        try {
          const kind: 'suggestion' | 'inquiry' =
            saved.aiDiagnostic === 'kind:suggestion' || saved.referenceNumber.startsWith('SUG-')
              ? 'suggestion'
              : 'inquiry';
          const aiReplyText = await generateSuggestionAiReply({
            ticket: saved,
            kind,
            isFollowUp: true,
          });
          const aiTime = new Date().toISOString();
          saved = await upsertDbAiSupportTicket(
            {
              ...saved,
              status: 'resolved_by_ai',
              aiResponse: aiReplyText,
              aiRespondedAt: aiTime,
              followUps: [
                ...(Array.isArray(saved.followUps) ? saved.followUps : []),
                {
                  id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                  sender: 'ai',
                  senderName: 'الرد الآلي بالذكاء الاصطناعي',
                  text: aiReplyText,
                  timestamp: aiTime,
                },
              ],
            },
            actor.uid
          );
        } catch (err: any) {
          aiError = err?.message || 'تم حفظ متابعتك بنجاح، لكن تعذر توليد الرد الآلي حالياً.';
        }
      }

      // Notify the submitting registered user when an Admin posts an official reply
      if (
        sender === 'admin' &&
        existing.userId !== actor.profile.id &&
        existing.userId !== 'public_guest_visitor'
      ) {
        try {
          await createDbNotification({
            targetAppUserId: existing.userId,
            title: `رد رسمي من الإدارة (${existing.referenceNumber})`,
            message: `تم الرد على «${existing.title.slice(0, 90)}»: ${text.slice(0, 160)}`,
            type: 'system',
            priority: 'high',
            linkTab: 'suggestions',
            createdByAppUserId: actor.profile.id,
          });
        } catch {
          // Non-fatal notification creation
        }
      }

      return res.json({ ok: true, ticket: saved, ...(aiError ? { aiError } : {}) });
    } catch (error: any) {
      console.error('Failed POST /api/db/suggestions/:ticketId/reply:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ الرد حالياً' });
    }
  });

  app.post('/api/db/suggestions/:ticketId/ai-reply', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`db-suggestion-ai:${clientIp}`, 20, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت للرد الآلي، يرجى الانتظار لحظات ثم المحاولة مجدداً.',
      });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لتوليد الرد الآلي' });
      }

      const ticketId = String(req.params.ticketId || '').trim();
      const existing = await getDbAiSupportTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا السجل' });
      }

      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const isOwner = existing.userId === actor.profile.id;
      if (!isAdminScope && !isOwner) {
        return res.status(403).json({ error: 'لا تملك صلاحية توليد رد آلي لهذا السجل' });
      }

      const kind: 'suggestion' | 'inquiry' =
        existing.aiDiagnostic === 'kind:suggestion' || existing.referenceNumber.startsWith('SUG-')
          ? 'suggestion'
          : 'inquiry';

      const aiReplyText = await generateSuggestionAiReply({
        ticket: existing,
        kind,
        isFollowUp: Array.isArray(existing.followUps) && existing.followUps.length > 0,
      });

      const aiTime = new Date().toISOString();
      const saved = await upsertDbAiSupportTicket(
        {
          ...existing,
          status: existing.status === 'answered' ? 'answered' : 'resolved_by_ai',
          aiResponse: aiReplyText,
          aiRespondedAt: aiTime,
          followUps: [
            ...(Array.isArray(existing.followUps) ? existing.followUps : []),
            {
              id: `fu_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              sender: 'ai',
              senderName: 'الرد الآلي بالذكاء الاصطناعي',
              text: aiReplyText,
              timestamp: aiTime,
            },
          ],
        },
        actor.uid
      );

      return res.json({ ok: true, ticket: saved });
    } catch (error: any) {
      console.error('Failed POST /api/db/suggestions/:ticketId/ai-reply:', error);
      return res.status(503).json({
        error: error.message || 'تعذر توليد الرد الآلي بالذكاء الاصطناعي حالياً',
      });
    }
  });

  // Public anonymous FAQ statistics (zero PII — category frequency & aggregate satisfaction only)
  app.get('/api/public/suggestions/faq', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`public-faq:${clientIp}`, 60, 60000)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المؤقت للطلبات.' });
    }
    try {
      const stats = await getPublicSuggestionFaqStats();
      return res.json({ ok: true, ...stats });
    } catch (error: any) {
      console.error('Failed GET /api/public/suggestions/faq:', error);
      return res.status(500).json({ error: 'تعذر تحميل إحصائيات الأسئلة الشائعة حالياً.' });
    }
  });

  // Rate satisfaction on a suggestion/inquiry reply (owner or admin)
  app.post('/api/db/suggestions/:ticketId/rate', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`db-suggestion-rate:${clientIp}`, 30, 60000)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المؤقت للتقييم، يرجى الانتظار قليلاً.' });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحفظ التقييم' });
      }
      const ticketId = String(req.params.ticketId || '').trim();
      const existing = await getDbAiSupportTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا السجل' });
      }
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const isOwner = existing.userId === actor.profile.id;
      if (!isAdminScope && !isOwner) {
        return res.status(403).json({ error: 'لا تملك صلاحية تقييم هذا السجل' });
      }

      const rawRating = req.body?.rating;
      const parsedRating =
        typeof rawRating === 'number' && Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 5
          ? Math.round(rawRating)
          : undefined;
      const rawHelpful = req.body?.helpful;
      const parsedHelpful: 'helpful' | 'needs_followup' | undefined =
        rawHelpful === 'helpful' || rawHelpful === 'needs_followup' ? rawHelpful : undefined;

      if (!parsedRating && !parsedHelpful) {
        return res.status(400).json({ error: 'يرجى اختيار تقييم صالح (من 1 إلى 5 أو مفيد/يحتاج متابعة)' });
      }

      const saved = await rateDbAiSupportTicket(ticketId, {
        rating: parsedRating,
        helpful: parsedHelpful,
      });
      if (!saved) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا السجل' });
      }
      return res.json({ ok: true, ticket: saved });
    } catch (error: any) {
      console.error('Failed POST /api/db/suggestions/:ticketId/rate:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ التقييم حالياً' });
    }
  });

  // =========================================================================
  // Private Personal Documents & Attachments Archive API (Cloud SQL PostgreSQL)
  // =========================================================================

  const ALLOWED_DOCUMENT_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);
  const ALLOWED_DOCUMENT_CATEGORIES = new Set<PersonalDocumentCategory>([
    'دورات تدريبية',
    'قرارات وترقيات',
    'تقارير الكفاءة',
    'مرفقات الإجازات',
    'كتب رسمية',
    'مستندات أخرى',
  ]);

  app.get('/api/db/documents', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لعرض أرشيف المستندات الشخصي' });
      }
      const documents = await getDbPersonalDocuments(actor.profile.id);
      return res.json({ ok: true, documents });
    } catch (error: any) {
      console.error('Failed GET /api/db/documents:', error);
      return res.status(500).json({ error: error.message || 'تعذر تحميل أرشيف المستندات حالياً' });
    }
  });

  app.post('/api/db/documents', express.json({ limit: '8mb' }), async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`db-documents:${clientIp}`, 20, 60000)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المؤقت لرفع المستندات، يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول لحفظ المستندات في الأرشيف السحابي' });
      }

      const body = req.body || {};
      const title = String(body.title || '').trim().slice(0, 200);
      const rawCategory = String(body.category || 'مستندات أخرى').trim() as PersonalDocumentCategory;
      const category: PersonalDocumentCategory = ALLOWED_DOCUMENT_CATEGORIES.has(rawCategory)
        ? rawCategory
        : 'مستندات أخرى';
      const currentYear = new Date().getFullYear();
      const rawYear = Number(body.year);
      const year =
        Number.isInteger(rawYear) && rawYear >= 1990 && rawYear <= currentYear + 2
          ? rawYear
          : currentYear;
      const docDate =
        typeof body.docDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.docDate.trim())
          ? body.docDate.trim()
          : new Date().toISOString().slice(0, 10);
      const issuer = String(body.issuer || '').trim().slice(0, 150) || undefined;
      const notes = String(body.notes || '').trim().slice(0, 1200) || undefined;
      const fileName = String(body.fileName || 'document').trim().slice(0, 200);
      const mimeType = String(body.mimeType || '').trim().toLowerCase();
      const fileDataUrl = typeof body.fileDataUrl === 'string' ? body.fileDataUrl.trim() : '';

      if (title.length < 2) {
        return res.status(400).json({ error: 'يرجى كتابة عنوان واضح للمستند (حرفان على الأقل)' });
      }
      if (!ALLOWED_DOCUMENT_MIMES.has(mimeType)) {
        return res.status(400).json({
          error: 'صيغة الملف غير مدعومة. الصيغ المسموحة هي: PDF أو JPG أو PNG أو WebP.',
        });
      }
      const expectedPrefix = `data:${mimeType};base64,`;
      if (!fileDataUrl.startsWith(expectedPrefix)) {
        return res.status(400).json({ error: 'صيغة بيانات الملف غير صالحة أو غير مطابقة لنوعه.' });
      }
      const base64Body = fileDataUrl.slice(expectedPrefix.length);
      const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
      if (estimatedBytes <= 0 || estimatedBytes > 5 * 1024 * 1024) {
        return res.status(400).json({
          error: 'حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت). يرجى ضغط الملف ثم المحاولة.',
        });
      }

      const nowIso = new Date().toISOString();
      const newDoc: PersonalDocument = {
        id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        userId: actor.profile.id,
        title,
        category,
        year,
        docDate,
        issuer,
        notes,
        fileName,
        mimeType,
        fileSize: estimatedBytes,
        fileDataUrl,
        createdAt: nowIso,
      };

      const saved = await upsertDbPersonalDocument(newDoc, actor.uid);
      return res.json({ ok: true, document: saved });
    } catch (error: any) {
      console.error('Failed POST /api/db/documents:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ المستند حالياً' });
    }
  });

  app.delete('/api/db/documents/:docId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      }
      const docId = String(req.params.docId || '').trim();
      const existing = await getDbPersonalDocumentById(docId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا المستند' });
      }
      if (existing.userId !== actor.profile.id) {
        return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا المستند' });
      }
      await deleteDbPersonalDocument(docId);
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/documents/:docId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف المستند حالياً' });
    }
  });

  app.patch('/api/db/suggestions/:ticketId/status', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      }
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      if (!isAdminScope) {
        return res.status(403).json({ error: 'تحديث حالة الطلبات متاح لمدير النظام فقط' });
      }

      const ticketId = String(req.params.ticketId || '').trim();
      const requestedStatus = String(req.body?.status || '').trim();
      if (
        requestedStatus !== 'pending_review' &&
        requestedStatus !== 'in_progress' &&
        requestedStatus !== 'answered' &&
        requestedStatus !== 'resolved_by_ai' &&
        requestedStatus !== 'closed'
      ) {
        return res.status(400).json({ error: 'قيمة الحالة غير صالحة' });
      }

      const existing = await getDbAiSupportTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا السجل' });
      }

      const saved = await upsertDbAiSupportTicket({
        ...existing,
        status: requestedStatus,
      });
      return res.json({ ok: true, ticket: saved });
    } catch (error: any) {
      console.error('Failed PATCH /api/db/suggestions/:ticketId/status:', error);
      return res.status(500).json({ error: error.message || 'تعذر تحديث الحالة حالياً' });
    }
  });

  app.delete('/api/db/suggestions/:ticketId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      }
      const ticketId = String(req.params.ticketId || '').trim();
      const existing = await getDbAiSupportTicketById(ticketId);
      if (!existing) {
        return res.status(404).json({ error: 'لم يتم العثور على هذا السجل' });
      }

      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const isOwner = existing.userId === actor.profile.id;
      if (!isAdminScope && !isOwner) {
        return res.status(403).json({ error: 'لا تملك صلاحية حذف هذا السجل' });
      }

      await deleteDbAiSupportTicket(ticketId);
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/suggestions/:ticketId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف السجل حالياً' });
    }
  });

  // =========================================================================
  // Cloud SQL Circulars, Schools Directory & Mutual Notifications API
  // =========================================================================

  app.get('/api/db/circulars', async (_req, res) => {
    try {
      const list = await getAllDbCirculars();
      return res.json({ ok: true, circulars: list });
    } catch (error: any) {
      console.error('Failed GET /api/db/circulars:', error);
      return res.status(500).json({ error: 'تعذر تحميل النشرات السحابية حالياً' });
    }
  });

  app.post('/api/db/circulars', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً' });
      }
      const canManage =
        actor.canManageUsers ||
        actor.canManageDataAcrossUsers ||
        Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canManageCirculars);
      if (!canManage) {
        return res.status(403).json({ error: 'نشر وتعديل النشرات متاح لمدير النظام أو المفوض فقط' });
      }

      const circular = req.body?.circular;
      if (!circular || typeof circular !== 'object' || !circular.id || !circular.title) {
        return res.status(400).json({ error: 'بيانات النشرة غير مكتملة' });
      }

      const saved = await upsertDbCircular({
        ...circular,
        uploadedBy: circular.uploadedBy || actor.profile.name,
      });

      // Broadcast real cloud notification to ALL users when a new circular is published
      if (req.body?.broadcast !== false) {
        try {
          await createDbNotification({
            targetAppUserId: null,
            title: `نشرة وقرار جديد: ${saved.title}`,
            message: `رقم القرار (${saved.decreeNumber || '—'}) · ${saved.summary || 'اضغط لعرض التفاصيل في قسم النشرات والقرارات.'}`,
            type: 'circular',
            priority: saved.isImportant ? 'high' : 'normal',
            linkTab: 'circulars',
            createdByAppUserId: actor.profile.id,
          });
        } catch {
          // Non-fatal broadcast error
        }
      }

      return res.json({ ok: true, circular: saved });
    } catch (error: any) {
      console.error('Failed POST /api/db/circulars:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ النشرة سحابياً' });
    }
  });

  app.delete('/api/db/circulars/:circularId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const canManage =
        actor.canManageUsers ||
        actor.canManageDataAcrossUsers ||
        Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canManageCirculars);
      if (!canManage) return res.status(403).json({ error: 'صلاحية غير كافية لحذف النشرات' });

      await deleteDbCircular(String(req.params.circularId || '').trim());
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/circulars/:circularId:', error);
      return res.status(500).json({ error: 'تعذر حذف النشرة سحابياً' });
    }
  });

  app.delete('/api/db/circulars', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const canManage =
        actor.canManageUsers ||
        actor.canManageDataAcrossUsers ||
        Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canManageCirculars);
      if (!canManage) return res.status(403).json({ error: 'صلاحية غير كافية' });

      await clearAllDbCirculars();
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/circulars:', error);
      return res.status(500).json({ error: 'تعذر مسح النشرات السحابية' });
    }
  });

  app.get('/api/db/schools', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      const canSeeDbNo = Boolean(
        actor &&
          (actor.canManageUsers ||
            actor.canManageDataAcrossUsers ||
            (actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canAccessSchoolsDb))
      );
      const list = await getAllDbSchools(canSeeDbNo);
      return res.json({ ok: true, schools: list });
    } catch (error: any) {
      console.error('Failed GET /api/db/schools:', error);
      return res.status(500).json({ error: 'تعذر تحميل دليل المدارس السحابي' });
    }
  });

  app.post('/api/db/schools', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const canManage =
        actor.canManageUsers ||
        actor.canManageDataAcrossUsers ||
        Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canManageSchools);
      if (!canManage) return res.status(403).json({ error: 'إدارة دليل المدارس متاحة للمدير أو المفوض فقط' });

      const school = req.body?.school;
      if (!school || typeof school !== 'object' || !school.id || !school.name) {
        return res.status(400).json({ error: 'بيانات المدرسة غير مكتملة' });
      }
      const saved = await upsertDbSchool(school);
      return res.json({ ok: true, school: saved });
    } catch (error: any) {
      console.error('Failed POST /api/db/schools:', error);
      return res.status(500).json({ error: 'تعذر حفظ المدرسة سحابياً' });
    }
  });

  app.delete('/api/db/schools/:schoolId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const canManage =
        actor.canManageUsers ||
        actor.canManageDataAcrossUsers ||
        Boolean(actor.profile.isAuthorizedByAdmin && actor.profile.permissions?.canManageSchools);
      if (!canManage) return res.status(403).json({ error: 'صلاحية غير كافية' });

      await deleteDbSchool(String(req.params.schoolId || '').trim());
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/schools/:schoolId:', error);
      return res.status(500).json({ error: 'تعذر حذف المدرسة سحابياً' });
    }
  });

  app.get('/api/db/notifications', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      const list = await getDbNotificationsForUser(actor.profile.id, isAdminScope);
      return res.json({ ok: true, notifications: list });
    } catch (error: any) {
      console.error('Failed GET /api/db/notifications:', error);
      return res.status(500).json({ error: 'تعذر تحميل الإشعارات السحابية' });
    }
  });

  app.post('/api/db/notifications/:notificationId/read', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      await markDbNotificationRead(String(req.params.notificationId || '').trim(), actor.profile.id);
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed POST /api/db/notifications/:id/read:', error);
      return res.status(500).json({ error: 'تعذر تحديث حالة الإشعار' });
    }
  });

  app.post('/api/db/notifications/read-all', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      const isAdminScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
      await markAllDbNotificationsRead(actor.profile.id, isAdminScope);
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed POST /api/db/notifications/read-all:', error);
      return res.status(500).json({ error: 'تعذر تحديث الإشعارات' });
    }
  });

  app.delete('/api/db/notifications/:notificationId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) return res.status(401).json({ error: 'يرجى تسجيل الدخول' });
      await deleteDbNotificationForUser(
        String(req.params.notificationId || '').trim(),
        actor.profile.id
      );
      return res.json({ ok: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/notifications/:id:', error);
      return res.status(500).json({ error: 'تعذر حذف الإشعار' });
    }
  });

  // =========================================================================
  // Cloud SQL (PostgreSQL) Dual-Auth Protected User, Presence, Tasks & Achievements API
  // =========================================================================

  async function extractDualAuthActor(
    req: express.Request
  ): Promise<ResolvedDualAuthActor | null> {
    let uid: string | undefined;
    let verifiedAppUserId: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const bearerVal = authHeader.slice('Bearer '.length).trim();
      if (bearerVal.startsWith('app_sess_')) {
        const verified = verifyAppSessionToken(bearerVal);
        if (verified) verifiedAppUserId = verified.appUserId;
      } else {
        try {
          const decoded = await adminAuth.verifyIdToken(bearerVal);
          uid = decoded.uid;
        } catch {
          // Fall back to verified session token or Civil ID + PIN credentials below
        }
      }
    }

    if (!uid && !verifiedAppUserId) {
      const sessionHeader =
        typeof req.headers['x-app-session-token'] === 'string'
          ? req.headers['x-app-session-token'].trim()
          : undefined;
      const verified = verifyAppSessionToken(sessionHeader);
      if (verified) {
        verifiedAppUserId = verified.appUserId;
      }
    }

    const headerCivil =
      typeof req.headers['x-auth-civil-id'] === 'string'
        ? req.headers['x-auth-civil-id']
        : undefined;
    const headerPin =
      typeof req.headers['x-auth-pin'] === 'string' ? req.headers['x-auth-pin'] : undefined;
    const headerAppUserId =
      typeof req.headers['x-auth-app-user-id'] === 'string'
        ? req.headers['x-auth-app-user-id']
        : undefined;

    const bodyAuth =
      req.body && typeof req.body === 'object' && req.body.authCredentials
        ? req.body.authCredentials
        : {};

    return resolveDualAuthActor({
      uid,
      verifiedAppUserId,
      civilId:
        typeof bodyAuth.civilId === 'string'
          ? bodyAuth.civilId
          : typeof req.body?.civilId === 'string'
          ? req.body.civilId
          : headerCivil,
      pin:
        typeof bodyAuth.pin === 'string'
          ? bodyAuth.pin
          : typeof req.body?.pin === 'string'
          ? req.body.pin
          : headerPin,
      appUserId:
        typeof bodyAuth.appUserId === 'string'
          ? bodyAuth.appUserId
          : typeof req.body?.appUserId === 'string'
          ? req.body.appUserId
          : headerAppUserId,
    });
  }

  app.post('/api/db/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ error: 'غير مصرح' });
      }

      const email = req.user?.email || '';
      const displayName = req.user?.name || '';
      const {
        linkCivilId,
        linkPin,
        localUsers,
        localPresence,
        localTasks,
        localTeacherTasks,
        localAchievements,
        localAiSessions,
        localSupportTickets,
      } = req.body || {};

      let linkResult = await linkOrFindGoogleUser({
        firebaseUid: uid,
        email,
        displayName,
        linkCivilId: typeof linkCivilId === 'string' ? linkCivilId : undefined,
        linkPin: typeof linkPin === 'string' ? linkPin : undefined,
      });

      const actor = await resolveDualAuthActor({ uid });

      if (actor) {
        const isFullScope = actor.canManageUsers || actor.canManageDataAcrossUsers;
        await syncClientBatchToDb({
          firebaseUid: uid,
          scopeAppUserId: isFullScope ? undefined : actor.profile.id,
          allowUserDirectorySync: isFullScope,
          localUsers: isFullScope && Array.isArray(localUsers) ? localUsers : [],
          localPresence: Array.isArray(localPresence) ? localPresence : [],
          localTasks: Array.isArray(localTasks) ? localTasks : [],
          localTeacherTasks: Array.isArray(localTeacherTasks) ? localTeacherTasks : [],
          localAchievements: Array.isArray(localAchievements) ? localAchievements : [],
          localAiSessions: Array.isArray(localAiSessions) ? localAiSessions : [],
          localSupportTickets: Array.isArray(localSupportTickets) ? localSupportTickets : [],
        });

        linkResult = await linkOrFindGoogleUser({
          firebaseUid: uid,
          email,
          displayName,
        });
      }

      if (linkResult.linked && linkResult.user) {
        void recordDbUserActivity({
          firebaseUid: uid,
          appUserId: linkResult.user.id,
          civilId: linkResult.user.civilId,
          eventType: 'login',
          loginMethod: 'google',
          section: 'home',
          deviceSummary: String(req.headers['user-agent'] || '').slice(0, 100),
          details: 'تسجيل دخول ومزامنة عبر حساب Google',
        });
      }

      const snapshot = actor
        ? await getScopedDbSnapshotForActor(actor)
        : undefined;

      return res.json({
        ...linkResult,
        ...(snapshot ? { snapshot } : {}),
      });
    } catch (error: any) {
      console.error('Failed /api/db/auth/sync:', error);
      return res.status(500).json({ error: error.message || 'تعذر مزامنة بيانات الحساب حالياً' });
    }
  });

  // Authenticate with Civil ID / Name / Email + PIN and restore full scoped Cloud SQL snapshot
  app.post('/api/db/auth/civil-sync', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const rawId = String(req.body?.identifier || '').trim().toLowerCase().slice(0, 64);
    if (
      isRateLimited(`civil-sync:${clientIp}`, 20) ||
      (rawId && isRateLimited(`civil-sync-id:${clientIp}:${rawId}`, 8))
    ) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح لمحاولات الدخول مؤقتاً. يرجى الانتظار قليلاً ثم المحاولة.',
      });
    }

    try {
      const {
        identifier,
        pin,
        localPresence,
        localTasks,
        localTeacherTasks,
        localAchievements,
        localAiSessions,
        localSupportTickets,
      } = req.body || {};

      const result = await authenticateAndSyncCivilPinUser({
        identifier: typeof identifier === 'string' ? identifier : '',
        pin: typeof pin === 'string' ? pin : '',
        localPresence: Array.isArray(localPresence) ? localPresence : [],
        localTasks: Array.isArray(localTasks) ? localTasks : [],
        localTeacherTasks: Array.isArray(localTeacherTasks) ? localTeacherTasks : [],
        localAchievements: Array.isArray(localAchievements) ? localAchievements : [],
        localAiSessions: Array.isArray(localAiSessions) ? localAiSessions : [],
        localSupportTickets: Array.isArray(localSupportTickets) ? localSupportTickets : [],
        deviceSummary: String(req.headers['user-agent'] || '').slice(0, 100),
      });

      if (!result.ok) {
        return res.status(result.statusCode || 401).json({ error: result.error });
      }

      const sessionToken = result.user?.id
        ? signAppSessionToken({ appUserId: result.user.id, civilId: result.user.civilId })
        : undefined;

      return res.json({
        authenticated: true,
        user: result.user,
        snapshot: result.snapshot,
        ...(sessionToken ? { sessionToken } : {}),
      });
    } catch (error: any) {
      console.error('Failed /api/db/auth/civil-sync:', error);
      return res.status(500).json({ error: error.message || 'تعذر التحقق ومزامنة البيانات حالياً' });
    }
  });

  app.get('/api/db/bootstrap', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const snapshot = await getScopedDbSnapshotForActor(actor);
      return res.json(snapshot);
    } catch (error: any) {
      console.error('Failed GET /api/db/bootstrap:', error);
      return res.status(500).json({ error: error.message || 'تعذر استرجاع البيانات حالياً' });
    }
  });

  app.post('/api/db/bootstrap', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const snapshot = await getScopedDbSnapshotForActor(actor);
      return res.json(snapshot);
    } catch (error: any) {
      console.error('Failed POST /api/db/bootstrap:', error);
      return res.status(500).json({ error: error.message || 'تعذر استرجاع البيانات حالياً' });
    }
  });

  // Public aggregate app user count & non-PII summary (all users get live total count from DB)
  app.get('/api/db/users/stats', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`stats:${clientIp}`, 60)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح لطلبات الإحصائيات مؤقتاً.',
      });
    }
    try {
      const stats = await getDbPublicUserStats();
      return res.json(stats);
    } catch (error: any) {
      console.error('Failed /api/db/users/stats:', error);
      return res.status(500).json({ error: error.message || 'تعذر احتساب عدد المستخدمين حالياً' });
    }
  });

  // Admin-only detailed user analytics (role/department distribution + usage activity + newest entries)
  app.get('/api/db/users/analytics', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid;
      const result = await getDbAdminUserAnalytics(uid);
      if (!result.authorized || !result.analytics) {
        return res.status(403).json({
          error: 'هذه الإحصائيات التفصيلية متاحة لمدير النظام والمفوضين فقط.',
        });
      }
      return res.json(result.analytics);
    } catch (error: any) {
      console.error('Failed /api/db/users/analytics:', error);
      return res.status(500).json({ error: error.message || 'تعذر استرجاع إحصائيات المستخدمين حالياً' });
    }
  });

  // Admin-only detailed user analytics supporting Firebase Auth, signed session token, or Civil ID + PIN
  app.post('/api/db/users/analytics', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`admin-analytics:${clientIp}`, 30)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(403).json({
          error: 'هذه الإحصائيات التفصيلية متاحة لمدير النظام والمفوضين فقط.',
        });
      }

      const result = await getDbAdminUserAnalytics({
        verifiedAppUserId: actor.profile.id,
      });

      if (!result.authorized || !result.analytics) {
        return res.status(403).json({
          error: 'هذه الإحصائيات التفصيلية متاحة لمدير النظام والمفوضين فقط.',
        });
      }
      return res.json(result.analytics);
    } catch (error: any) {
      console.error('Failed POST /api/db/users/analytics:', error);
      return res.status(500).json({ error: 'تعذر استرجاع إحصائيات المستخدمين حالياً' });
    }
  });

  // Registered employees directory (authenticated via Firebase token, signed session token, or Civil ID + PIN)
  app.post('/api/db/users/directory', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`employee-directory:${clientIp}`, 40)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لطلبات دليل الموظفين مؤقتاً.' });
    }
    try {
      const actor = await extractDualAuthActor(req);

      if (!actor) {
        return res.status(401).json({
          error: 'يرجى تسجيل الدخول أولاً لعرض قائمة الموظفين المسجلين.',
        });
      }

      const directory = await getDbEmployeeDirectory(actor);
      return res.json(directory);
    } catch (error: any) {
      console.error('Failed POST /api/db/users/directory:', error);
      return res.status(500).json({ error: 'تعذر تحميل قائمة الموظفين المسجلين حالياً.' });
    }
  });

  // Track user login, session restore, and section navigation events in Cloud SQL
  app.post('/api/db/activity/track', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`track:${clientIp}`, 120)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لتسجيل النشاط مؤقتاً.' });
    }
    try {
      const actor = await extractDualAuthActor(req);
      const { appUserId, eventType, section, loginMethod, deviceSummary, details } = req.body || {};
      const userAgentFallback = String(req.headers['user-agent'] || '').slice(0, 120);
      const safeDevice =
        typeof deviceSummary === 'string' && deviceSummary.trim()
          ? deviceSummary.trim().slice(0, 140)
          : userAgentFallback;
      const safeSection = typeof section === 'string' ? section.trim().slice(0, 80) : undefined;
      const safeDetails = typeof details === 'string' ? details.trim().slice(0, 240) : undefined;

      if (actor) {
        // Authenticated caller: always bind activity log to the verified server actor
        const result = await recordDbUserActivity({
          firebaseUid: actor.uid,
          appUserId: actor.profile.id,
          civilId: actor.profile.civilId,
          eventType: eventType || 'section_visit',
          section: safeSection,
          loginMethod: typeof loginMethod === 'string' ? loginMethod.trim().slice(0, 60) : undefined,
          deviceSummary: safeDevice,
          details: safeDetails,
        });
        return res.json(result);
      }

      // Unauthenticated callers may ONLY log anonymous public viewer telemetry (never real employee IDs/civilIds)
      const isPublicViewerEvent =
        eventType === 'viewer_visit' || eventType === 'viewer_section';
      const cleanVisitorId = typeof appUserId === 'string' ? appUserId.trim() : '';
      const isValidVisitorId = /^visitor_[a-zA-Z0-9_-]{4,48}$/.test(cleanVisitorId);

      if (!isPublicViewerEvent || !isValidVisitorId) {
        return res.status(401).json({
          error: 'يتطلب تسجيل نشاط الحسابات المصادقة المسبقة.',
        });
      }

      const result = await recordDbUserActivity({
        appUserId: cleanVisitorId,
        eventType,
        section: safeSection || 'home',
        loginMethod: 'public_viewer',
        deviceSummary: safeDevice,
        details: safeDetails || 'مشاهدة وتصفح التطبيق',
      });

      return res.json(result);
    } catch (error: any) {
      console.error('Failed POST /api/db/activity/track:', error);
      return res.status(500).json({ error: 'تعذر تسجيل نشاط المستخدم حالياً' });
    }
  });

  // Always check Cloud SQL uniqueness (public + rate-limited; returns boolean/conflict metadata only, never user data)
  app.post('/api/db/users/check-unique', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`unique:${clientIp}`, 60)) {
      return res.status(429).json({
        valid: false,
        error: 'تم تجاوز الحد المسموح لطلبات التحقق مؤقتاً. يرجى الانتظار قليلاً.',
      });
    }
    try {
      const { name, civilId, excludeUserId } = req.body || {};
      const result = await checkDbUserUniqueness(
        String(name || ''),
        String(civilId || ''),
        typeof excludeUserId === 'string' ? excludeUserId : undefined
      );
      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/db/users/check-unique:', error);
      return res.status(500).json({ error: error.message || 'تعذر التحقق من عدم التكرار حالياً' });
    }
  });

  // Public employee registration persistence to Cloud SQL (strictly employee role, never admin elevation)
  app.post('/api/db/users/register', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`reg:${clientIp}`, 20)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لمحاولات التسجيل مؤقتاً.' });
    }
    try {
      const { profile } = req.body || {};
      if (!profile || typeof profile !== 'object') {
        return res.status(400).json({ error: 'بيانات حساب الموظف غير مكتملة' });
      }
      const sanitizedEmployee = {
        ...profile,
        role: 'employee' as const,
        isAuthorizedByAdmin: false,
        delegatedBy: undefined,
        delegatedAt: undefined,
        delegationNote: undefined,
        firebaseUid: undefined,
        permissions: {
          canManageUsers: false,
          canManageCirculars: false,
          canManageSchools: false,
          canAccessSchoolsDb: false,
          canExportBackup: false,
          canApproveTasks: false,
        },
      };

      const result = await upsertDbUser(sanitizedEmployee, undefined, { insertOnly: true });
      if (result.error) {
        return res.status(409).json({
          error: result.error,
          conflictField: result.conflictField,
        });
      }
      if (result.user) {
        void recordDbUserActivity({
          appUserId: result.user.id,
          civilId: result.user.civilId,
          eventType: 'register',
          loginMethod: 'register',
          section: 'home',
          deviceSummary: String(req.headers['user-agent'] || '').slice(0, 100),
          details: 'تسجيل حساب موظف جديد في التطبيق',
        });
      }
      return res.json({ user: result.user });
    } catch (error: any) {
      console.error('Failed /api/db/users/register:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ بيانات الموظف الجديد حالياً' });
    }
  });

  // PIN-authenticated self-update in Cloud SQL when Google session is inactive
  app.post('/api/db/users/update-self', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`self:${clientIp}`, 25)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لمحاولات التحديث مؤقتاً.' });
    }
    try {
      const { profile, currentPin } = req.body || {};
      if (!profile || typeof profile !== 'object') {
        return res.status(400).json({ error: 'بيانات التحديث غير مكتملة' });
      }
      const result = await updateSelfDbUserWithPin(profile, String(currentPin || ''));
      if (result.error) {
        return res.status(result.statusCode || 409).json({
          error: result.error,
          conflictField: result.conflictField,
        });
      }
      return res.json({ user: result.user });
    } catch (error: any) {
      console.error('Failed /api/db/users/update-self:', error);
      return res.status(500).json({ error: error.message || 'تعذر تحديث بيانات المستخدم حالياً' });
    }
  });

  app.post('/api/db/users/upsert', async (req, res) => {
    try {
      const { profile, linkCurrentGoogleAccount } = req.body || {};
      if (!profile || typeof profile !== 'object') {
        return res.status(400).json({ error: 'بيانات حساب الموظف غير مكتملة' });
      }

      // Allow unlinked Google user to register their own standard employee profile during initial Google link
      let actor = await extractDualAuthActor(req);
      let rawFirebaseUid: string | undefined;
      if (!actor && req.headers.authorization?.startsWith('Bearer ')) {
        try {
          const decoded = await adminAuth.verifyIdToken(req.headers.authorization.split('Bearer ')[1]);
          rawFirebaseUid = decoded.uid;
        } catch {
          // Ignore invalid token
        }
      }

      if (!actor && !rawFirebaseUid) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }

      if (!actor && rawFirebaseUid) {
        // Initial employee profile creation linked to verified Firebase UID (strictly employee role)
        const sanitizedEmployee = {
          ...profile,
          role: 'employee' as const,
          isAuthorizedByAdmin: false,
          delegatedBy: undefined,
          delegatedAt: undefined,
          delegationNote: undefined,
          permissions: {
            canManageUsers: false,
            canManageCirculars: false,
            canManageSchools: false,
            canAccessSchoolsDb: false,
            canExportBackup: false,
            canApproveTasks: false,
          },
        };
        const result = await upsertDbUser(
          sanitizedEmployee,
          linkCurrentGoogleAccount ? rawFirebaseUid : undefined,
          { insertOnly: true }
        );
        if (result.error) {
          return res.status(409).json({
            error: result.error,
            conflictField: result.conflictField,
          });
        }
        return res.json({ user: result.user });
      }

      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }

      const targetId = String(profile.id || '').trim();
      const isSelf = targetId === actor.profile.id;

      if (!actor.canManageUsers && !isSelf) {
        return res.status(403).json({
          error: 'تعديل بيانات الموظفين الآخرين متاح لمدير النظام والمفوضين فقط.',
        });
      }

      const safeProfile = actor.canManageUsers
        ? profile
        : {
            ...profile,
            id: actor.profile.id,
            role: actor.profile.role,
            isAuthorizedByAdmin: actor.profile.isAuthorizedByAdmin,
            permissions: actor.profile.permissions,
            delegatedBy: actor.profile.delegatedBy,
            delegatedAt: actor.profile.delegatedAt,
            delegationNote: actor.profile.delegationNote,
          };

      const result = await upsertDbUser(
        safeProfile,
        linkCurrentGoogleAccount && actor.viaGoogle ? actor.uid : undefined
      );

      if (result.error) {
        return res.status(409).json({
          error: result.error,
          conflictField: result.conflictField,
        });
      }

      return res.json({ user: result.user });
    } catch (error: any) {
      console.error('Failed /api/db/users/upsert:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ بيانات المستخدم حالياً' });
    }
  });

  app.post('/api/db/users/cleanup-duplicates', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor || !actor.canManageUsers) {
        return res.status(403).json({ error: 'تنظيف السجلات متاح لمدير النظام والمفوضين فقط.' });
      }
      const result = await cleanupDuplicateDbUsers();
      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/db/users/cleanup-duplicates:', error);
      return res.status(500).json({ error: error.message || 'تعذر تنظيف السجلات المكررة حالياً' });
    }
  });

  app.post('/api/db/users/purge', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor || !actor.canManageDataAcrossUsers) {
        return res.status(403).json({ error: 'إعادة ضبط الحسابات متاح لمدير النظام فقط.' });
      }
      const remaining = await purgeDbUsersExceptPermanentAdmin();
      return res.json({ users: remaining });
    } catch (error: any) {
      console.error('Failed /api/db/users/purge:', error);
      return res.status(500).json({ error: error.message || 'تعذر مسح الحسابات غير الأساسية' });
    }
  });

  // Self-service permanent account & data deletion (Apple Guideline 5.1.1(v) & Google Play Policy)
  app.delete('/api/db/account/self', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const result = await deleteSelfAccountFromDb(actor.profile.id);
      if (!result.deleted) {
        return res.status(403).json({
          error: result.reason || 'تعذر حذف هذا الحساب.',
        });
      }

      const uidToDelete = (actor.viaGoogle ? actor.uid : null) || result.firebaseUid;
      if (uidToDelete) {
        try {
          await adminAuth.deleteUser(uidToDelete);
        } catch (authErr) {
          console.warn('[Account Self-Delete] Firebase Auth user removal skipped:', authErr);
        }
      }

      return res.json({
        ok: true,
        message: 'تم حذف الحساب وجميع بياناته السحابية بنجاح.',
      });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/account/self:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف الحساب حالياً.' });
    }
  });

  app.post('/api/db/presence', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const { record } = req.body || {};
      if (!record || typeof record !== 'object') {
        return res.status(400).json({ error: 'سجل البصمة غير صالح' });
      }
      const scopedRecord = actor.canManageDataAcrossUsers
        ? record
        : { ...record, userId: actor.profile.id };
      const saved = await upsertDbPresenceRecord(scopedRecord, actor.uid);
      return res.json({ record: saved });
    } catch (error: any) {
      console.error('Failed /api/db/presence:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ سجل البصمة' });
    }
  });

  app.delete('/api/db/presence/:recordId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const recordId = String(req.params.recordId || '').trim();
      if (!recordId) {
        return res.status(400).json({ error: 'معرف سجل البصمة مطلوب' });
      }
      await deleteDbPresenceRecord(
        recordId,
        actor.canManageDataAcrossUsers ? undefined : actor.profile.id
      );
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/presence/:recordId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف سجل البصمة' });
    }
  });

  app.post('/api/db/tasks', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const { task } = req.body || {};
      if (!task || typeof task !== 'object') {
        return res.status(400).json({ error: 'بيانات المهمة غير صالحة' });
      }
      const scopedTask = actor.canManageDataAcrossUsers
        ? task
        : { ...task, userId: actor.profile.id };
      const saved = await upsertDbTask(scopedTask, actor.uid);
      return res.json({ task: saved });
    } catch (error: any) {
      console.error('Failed /api/db/tasks:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ المهمة' });
    }
  });

  app.delete('/api/db/tasks/:taskId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const taskId = String(req.params.taskId || '').trim();
      if (!taskId) {
        return res.status(400).json({ error: 'معرف المهمة مطلوب' });
      }
      await deleteDbTask(
        taskId,
        actor.canManageDataAcrossUsers ? undefined : actor.profile.id
      );
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/tasks/:taskId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف المهمة' });
    }
  });

  app.post('/api/db/teacher-tasks', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const { task } = req.body || {};
      if (!task || typeof task !== 'object') {
        return res.status(400).json({ error: 'بيانات مهمة المعلم غير صالحة' });
      }
      const scopedTask = actor.canManageDataAcrossUsers
        ? task
        : { ...task, userId: actor.profile.id };
      const saved = await upsertDbTeacherTask(scopedTask, actor.uid);
      return res.json({ task: saved });
    } catch (error: any) {
      console.error('Failed /api/db/teacher-tasks:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ مهمة المعلم' });
    }
  });

  app.delete('/api/db/teacher-tasks/:teacherTaskId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const teacherTaskId = String(req.params.teacherTaskId || '').trim();
      if (!teacherTaskId) {
        return res.status(400).json({ error: 'معرف مهمة المعلم مطلوب' });
      }
      await deleteDbTeacherTask(
        teacherTaskId,
        actor.canManageDataAcrossUsers ? undefined : actor.profile.id
      );
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/teacher-tasks/:teacherTaskId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف مهمة المعلم' });
    }
  });

  app.post('/api/db/achievements', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const { achievement } = req.body || {};
      if (!achievement || typeof achievement !== 'object') {
        return res.status(400).json({ error: 'بيانات الإنجاز غير صالحة' });
      }
      const scopedAchievement = actor.canManageDataAcrossUsers
        ? achievement
        : { ...achievement, userId: actor.profile.id };
      const saved = await upsertDbAchievement(scopedAchievement, actor.uid);
      return res.json({ achievement: saved });
    } catch (error: any) {
      console.error('Failed /api/db/achievements:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ الإنجاز' });
    }
  });

  app.delete('/api/db/achievements/:achievementId', async (req, res) => {
    try {
      const actor = await extractDualAuthActor(req);
      if (!actor) {
        return res.status(401).json({ error: 'غير مصرح: يرجى تسجيل الدخول أولاً.' });
      }
      const achievementId = String(req.params.achievementId || '').trim();
      if (!achievementId) {
        return res.status(400).json({ error: 'معرف الإنجاز مطلوب' });
      }
      await deleteDbAchievement(
        achievementId,
        actor.canManageDataAcrossUsers ? undefined : actor.profile.id
      );
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/db/achievements/:achievementId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف الإنجاز' });
    }
  });

  // =========================================================================
  // Cloud SQL Hybrid Backup Snapshots API (Dual Auth + Scope Isolation)
  // =========================================================================
  async function extractBackupCaller(req: express.Request): Promise<BackupCallerCredentials> {
    let uid: string | undefined;
    let verifiedAppUserId: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const bearerVal = authHeader.slice('Bearer '.length).trim();
      if (bearerVal.startsWith('app_sess_')) {
        const verified = verifyAppSessionToken(bearerVal);
        if (verified) verifiedAppUserId = verified.appUserId;
      } else {
        try {
          const decoded = await adminAuth.verifyIdToken(bearerVal);
          uid = decoded.uid;
        } catch {
          // Fall back to verified session token or civilId + pin verified against DB
        }
      }
    }

    if (!uid && !verifiedAppUserId) {
      const sessionHeader =
        typeof req.headers['x-app-session-token'] === 'string'
          ? req.headers['x-app-session-token'].trim()
          : undefined;
      const verified = verifyAppSessionToken(sessionHeader);
      if (verified) {
        verifiedAppUserId = verified.appUserId;
      }
    }

    const body = req.body || {};
    return {
      uid,
      verifiedAppUserId,
      civilId: typeof body.civilId === 'string' ? body.civilId : undefined,
      pin: typeof body.pin === 'string' ? body.pin : undefined,
      appUserId: typeof body.appUserId === 'string' ? body.appUserId : undefined,
    };
  }

  app.post('/api/db/backups/list', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`backup-list:${clientIp}`, 30)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const caller = await extractBackupCaller(req);
      const result = await listDbBackupSnapshots(caller);
      if (!result.authorized) {
        return res.status(401).json({ error: 'تعذر التحقق من هوية المستخدم لعرض النسخ السحابية.' });
      }
      return res.json({
        canFullSystem: result.canFullSystem,
        snapshots: result.snapshots,
      });
    } catch (error: any) {
      console.error('Failed /api/db/backups/list:', error);
      return res.status(500).json({ error: 'تعذر جلب النسخ الاحتياطية السحابية' });
    }
  });

  app.post('/api/db/backups/create', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`backup-create:${clientIp}`, 20)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لإنشاء النسخ مؤقتاً.' });
    }
    try {
      const caller = await extractBackupCaller(req);
      const {
        snapshotId,
        scope,
        trigger,
        label,
        contentHash,
        countsSummary,
        sizeBytes,
        payload,
        createdAt,
      } = req.body || {};

      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'حزمة النسخة الاحتياطية مطلوبة.' });
      }

      const normalizedScope: BackupScope = scope === 'full_system' ? 'full_system' : 'personal';
      const normalizedTrigger: BackupTriggerType =
        trigger === 'auto' || trigger === 'pre_restore' ? trigger : 'manual';

      const result = await createDbBackupSnapshot(caller, {
        snapshotId: typeof snapshotId === 'string' ? snapshotId : undefined,
        scope: normalizedScope,
        trigger: normalizedTrigger,
        label:
          typeof label === 'string' && label.trim()
            ? label.trim().slice(0, 140)
            : 'نسخة احتياطية',
        contentHash: typeof contentHash === 'string' ? contentHash : '',
        countsSummary:
          countsSummary && typeof countsSummary === 'object' ? countsSummary : {},
        sizeBytes: typeof sizeBytes === 'number' ? sizeBytes : 0,
        payload,
        createdAt: typeof createdAt === 'string' ? createdAt : undefined,
      });

      if (!result.authorized) {
        return res.status(401).json({ error: 'غير مصرح: تعذر التحقق من حساب المستخدم.' });
      }
      if (result.forbiddenScope) {
        return res.status(403).json({
          error: 'إنشاء نسخة كاملة للنظام متاح لمدير النظام والمفوضين فقط.',
        });
      }

      return res.json({
        ok: true,
        deduplicated: Boolean(result.deduplicated),
        snapshot: result.snapshot,
      });
    } catch (error: any) {
      console.error('Failed /api/db/backups/create:', error);
      return res.status(500).json({ error: 'تعذر حفظ النسخة الاحتياطية في القاعدة' });
    }
  });

  app.post('/api/db/backups/get', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`backup-get:${clientIp}`, 30)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const caller = await extractBackupCaller(req);
      const snapshotId = String(req.body?.snapshotId || '').trim();
      if (!snapshotId) {
        return res.status(400).json({ error: 'معرف النسخة الاحتياطية مطلوب.' });
      }
      const result = await getDbBackupSnapshotById(caller, snapshotId);
      if (!result.authorized) {
        return res.status(401).json({ error: 'غير مصرح للوصول إلى النسخة السحابية.' });
      }
      if (!result.found) {
        return res.status(404).json({ error: 'النسخة الاحتياطية غير موجودة.' });
      }
      if (result.forbidden) {
        return res.status(403).json({ error: 'غير مصرح لك باسترجاع هذه النسخة.' });
      }
      return res.json({ snapshot: result.snapshot });
    } catch (error: any) {
      console.error('Failed /api/db/backups/get:', error);
      return res.status(500).json({ error: 'تعذر جلب تفاصيل النسخة الاحتياطية' });
    }
  });

  app.post('/api/db/backups/delete', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`backup-delete:${clientIp}`, 20)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const caller = await extractBackupCaller(req);
      const snapshotId = String(req.body?.snapshotId || '').trim();
      if (!snapshotId) {
        return res.status(400).json({ error: 'معرف النسخة الاحتياطية مطلوب.' });
      }
      const result = await deleteDbBackupSnapshot(caller, snapshotId);
      if (!result.authorized) {
        return res.status(401).json({ error: 'غير مصرح.' });
      }
      if (!result.found) {
        return res.status(404).json({ error: 'النسخة الاحتياطية غير موجودة.' });
      }
      if (result.forbidden) {
        return res.status(403).json({ error: 'غير مصرح لك بحذف هذه النسخة.' });
      }
      return res.json({ ok: true, deleted: result.deleted });
    } catch (error: any) {
      console.error('Failed /api/db/backups/delete:', error);
      return res.status(500).json({ error: 'تعذر حذف النسخة الاحتياطية' });
    }
  });

  // =========================================================================
  // Email / WhatsApp / SMS OTP Challenge, Verification & PIN Recovery Routes
  // =========================================================================
  const otpRateLimitMap = new Map<string, { count: number; resetTime: number }>();
  const isOtpRateLimited = (key: string, limit = 12, windowMs = 60000): boolean => {
    const now = Date.now();
    const entry = otpRateLimitMap.get(key);
    if (!entry || now > entry.resetTime) {
      otpRateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
      return false;
    }
    if (entry.count >= limit) return true;
    entry.count += 1;
    return false;
  };

  app.post('/api/auth/recovery/check-civil', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isOtpRateLimited(`chk:${clientIp}`, 20)) {
      return res.status(429).json({
        error: 'تم تجاوز عدد محاولات فحص الرقم المدني مؤقتاً. يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const { civilId } = req.body || {};
      const result = await checkCivilIdRecoveryEligibility({
        civilId: String(civilId || ''),
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/recovery/check-civil:', error);
      return res.status(500).json({
        error: 'تعذر التحقق من الرقم المدني والبريد المسجل حالياً.',
      });
    }
  });

  app.post('/api/auth/whatsapp-otp/request', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isOtpRateLimited(`req:${clientIp}`, 12)) {
      return res.status(429).json({
        error: 'تم تجاوز عدد طلبات رموز التحقق المسموح بها مؤقتاً. يرجى الانتظار دقيقة والمحاولة مجدداً.',
      });
    }

    try {
      const {
        civilId,
        email,
        whatsappPhone,
        recoveryTicketToken,
        channel,
        purpose,
      } = req.body || {};
      const resolvedChannel =
        channel === 'whatsapp' || channel === 'phone' || channel === 'email'
          ? channel
          : 'email';
      const result = await createPinResetOtpChallenge({
        civilId: String(civilId || ''),
        email: typeof email === 'string' ? email : '',
        whatsappPhone: typeof whatsappPhone === 'string' ? whatsappPhone : '',
        recoveryTicketToken:
          typeof recoveryTicketToken === 'string' ? recoveryTicketToken : '',
        channel: resolvedChannel,
        purpose: purpose === 'login_2fa' ? 'login_2fa' : 'forgot_pin',
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/request:', error);
      return res.status(500).json({
        error: 'تعذر إصدار رمز التحقق حالياً.',
      });
    }
  });

  app.post('/api/auth/whatsapp-otp/verify', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isOtpRateLimited(`ver:${clientIp}`, 20)) {
      return res.status(429).json({
        error: 'تم تجاوز عدد محاولات التحقق المسموح بها مؤقتاً. يرجى الانتظار دقيقة.',
      });
    }

    try {
      const { challengeId, otpCode } = req.body || {};
      const result = await verifyPinResetOtpChallenge({
        challengeId: String(challengeId || ''),
        otpCode: String(otpCode || ''),
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({
          error: result.error,
          remainingAttempts: result.remainingAttempts,
        });
      }

      const sessionToken =
        result.purpose === 'login_2fa' && result.user?.id
          ? signAppSessionToken({ appUserId: result.user.id, civilId: result.user.civilId })
          : undefined;

      return res.json({
        ...result,
        ...(sessionToken ? { sessionToken } : {}),
      });
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/verify:', error);
      return res.status(500).json({
        error: 'تعذر التحقق من الرمز حالياً.',
      });
    }
  });

  app.post('/api/auth/whatsapp-otp/reset-pin', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isOtpRateLimited(`rst:${clientIp}`, 10)) {
      return res.status(429).json({
        error: 'تم تجاوز عدد طلبات تحديث الرقم السري مؤقتاً. يرجى الانتظار دقيقة.',
      });
    }

    try {
      const { challengeId, resetToken, newPin } = req.body || {};
      const result = await completePinResetWithToken({
        challengeId: String(challengeId || ''),
        resetToken: String(resetToken || ''),
        newPin: String(newPin || ''),
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      const sessionToken = result.user?.id
        ? signAppSessionToken({ appUserId: result.user.id, civilId: result.user.civilId })
        : undefined;

      return res.json({
        ...result,
        ...(sessionToken ? { sessionToken } : {}),
      });
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/reset-pin:', error);
      return res.status(500).json({
        error: 'تعذر حفظ الرقم السري الجديد في قاعدة البيانات حالياً.',
      });
    }
  });

  // API Endpoint: Analyze Attendance & Departure Sheet (Images / PDF / Text) to calculate Actual Working Days
  app.post(
    '/api/attendance-sheet/analyze',
    express.json({ limit: '20mb' }),
    async (req, res) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isRateLimited(clientIp, 20, 60000)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد المسموح به لطلبات تحليل الكشوف مؤقتاً، يرجى الانتظار دقيقة والمحاولة مجدداً.',
        });
      }

      try {
        const { files, rawText, employeeName, stageHint, mode } = req.body || {};
        const isOvertimeMode = String(mode || '').toLowerCase() === 'overtime';

        const validFiles: Array<{ name: string; mimeType: string; base64Data: string }> = [];
        const allowedMimes = new Set([
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/webp',
          'application/pdf',
        ]);

        if (Array.isArray(files)) {
          for (const item of files.slice(0, 8)) {
            if (!item || typeof item !== 'object') continue;
            const rawMime = String(item.mimeType || '').toLowerCase().trim();
            const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
            const base64Data = String(item.base64Data || '')
              .replace(/^data:[^;]+;base64,/i, '')
              .trim();
            if (!allowedMimes.has(mimeType) || !base64Data) continue;
            // Guard per-file decoded size (~12MB max)
            if (base64Data.length > 16_500_000) {
              return res.status(400).json({
                error: `حجم الملف "${String(item.name || 'المرفق').slice(0, 60)}" كبير جداً. يرجى رفع ملف بحجم أقل من 12 ميجابايت.`,
              });
            }
            validFiles.push({
              name: String(item.name || 'كشف_الحضور').slice(0, 120),
              mimeType,
              base64Data,
            });
          }
        }

        const safeRawText =
          typeof rawText === 'string' ? rawText.trim().slice(0, 100_000) : '';

        if (validFiles.length === 0 && !safeRawText) {
          return res.status(400).json({
            error: 'يرجى إرفاق صورة أو ملف PDF لكشف الحضور والانصراف أو لصق نص الكشف.',
          });
        }

        if (!process.env.GEMINI_API_KEY || !String(process.env.GEMINI_API_KEY).trim()) {
          return res.status(503).json({
            error:
              'خدمة قراءة الصور وملفات PDF غير مفعّلة حالياً على الخادم. يمكنك التحقق من إعداد المفتاح أو استخدام خيار رفع ملف CSV أو لصق نص الكشف للقراءة الفورية.',
          });
        }

        const safeEmployeeName = String(employeeName || '').slice(0, 100);
        const safeStageHint = String(stageHint || '').slice(0, 80);

        const extractionPrompt = isOvertimeMode
          ? `أنت مدقق شؤون إدارية متخصص في كشوف الحضور والانصراف الخاصة بالأعمال الإضافية والتكليفات الإضافية في العاصمة ( والجهات الحكومية).

المطلوب: قراءة جميع الصفوف والأيام الواردة في كشف الحضور والانصراف المرفق بدقة متناهية بنسبة 100% دون اختلاق أي يوم أو وقت بصمة غير موجود، واستخراج كل يوم كعنصر مستقل في مصفوفة days.

بيانات مساعدة من السياق (اختيارية):
- اسم الموظف المسجل بالتطبيق: ${safeEmployeeName || 'غير محدد'}
- نوع الكشف: الأعمال الإضافية (جميع أيام الأسبوع بما فيها الجمعة والسبت)

قواعد حاسمة للأعمال الإضافية لا تقبل الاستثناء:
- لا تتجاهل أبداً صفوف يوم الجمعة أو يوم السبت! يجب استخراج كل صف مطبوع في الكشف (الأحد، الإثنين، الثلاثاء، الأربعاء، الخميس، الجمعة، السبت) مع أوقات الحضور (checkIn) والانصراف (checkOut) الحقيقية المكتوبة أمامه بدقة.
- لا تخترع أو تخمّن أبداً وقت حضور (checkIn) أو وقت انصراف (checkOut) غير مكتوب صراحةً في الكشف. إذا وُجدت بصمة واحدة فقط اترك الحقل الآخر فارغاً "" بدقة.
- إذا احتوى يوم الجمعة أو يوم السبت على بصمتي حضور وانصراف معاً، ضع category = "actual_work" واستخرج checkIn و checkOut بدقة.
- إذا احتوى أي يوم على بصمة واحدة فقط (حضور بدون انصراف أو العكس)، ضع category = "incomplete_punch" واترك الحقل الناقص فارغاً "".
- إذا كان اليوم بدون بصمات، صنّفه بدقة ضمن weekend_or_holiday أو sick_leave أو unexcused_absence أو annual_or_special_leave وفق النص المكتوب.

قواعد دقيقة لاستخراج البيانات:
- حوّل الأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام قياسية (0-9) في التاريخ والوقت والدقائق.
- صيغة التاريخ الإلزامية في حقل date هي YYYY-MM-DD متى كان الشهر والسنة واضحين في الكشف.
- في checkIn و checkOut و presenceTime: اكتب الوقت بصيغة HH:MM (24 ساعة) إن وُجد فعلياً في الكشف، وإلا اتركه فارغاً "".
- إذا تضمن الكشف عدة صفحات، ادمج كافة الأيام بالترتيب الزمني دون تكرار.
- إذا كان أسفل الكشف جدول ملخص مطبوع، دوّنه بإيجاز في sheetSummaryNotes للتحقق فقط.${
              safeRawText ? `\n\nنص الكشف الملصق من المستخدم:\n${safeRawText}` : ''
            }`
          : `أنت مدقق شؤون إدارية ودوام متخصص في كشوف الحضور والانصراف الرسمية في العاصمة (، النظم المتكاملة لديوان الخدمة المدنية، تطبيق سهل، بوابة الموظفين، وكشوف البصمة المدرسية والإدارية).

المطلوب: قراءة جميع الصفوف والأيام الواردة في كشف الحضور والانصراف المرفق بدقة متناهية بنسبة 100% دون اختلاق أي يوم أو وقت بصمة غير موجود في الكشف، واستخراج كل يوم كعنصر مستقل في مصفوفة days.

بيانات مساعدة من السياق (اختيارية):
- اسم الموظف المسجل بالتطبيق: ${safeEmployeeName || 'غير محدد'}
- المرحلة/الفئة: ${safeStageHint || 'غير محدد'}

قواعد حاسمة لا تقبل الاستثناء:
- لا تخترع أو تخمّن أبداً وقت حضور (checkIn) أو وقت انصراف (checkOut) غير مكتوب صراحةً في الكشف. إذا وُجدت بصمة واحدة فقط اترك الحقل الآخر فارغاً "" بدقة.
- الأيام الفعلية في الكويت تكون من الأحد إلى الخميس فقط وبوجود بصمتي الحضور والانصراف معاً.

قواعد التصنيف الإلزامية لحقل category لكل يوم:
1. "actual_work": يوم دوام فعلي (الأحد – الخميس) يوجد به وقت حضور ووقت انصراف معاً، حتى لو وُجد استئذان أو تأخير جزئي.
2. "incomplete_punch": يوم عمل (الأحد – الخميس) توجد به بصمة واحدة فقط (حضور بدون انصراف أو انصراف بدون حضور) دون إجازة تغطي اليوم.
3. "weekend_or_holiday": يوم جمعة أو سبت أو عطلة رسمية في العاصمة (العيد الوطني، يوم التحرير، رأس السنة الميلادية أو الهجرية، الإسراء والمعراج، عيد الفطر، عرفة، عيد الأضحى، المولد النبوي، عطلة الربيع / منتصف العام، أو يوم راحة رسمي).
4. "official_mission": مهمة رسمية، دورة تدريبية، تكليف، ندب، ورشة عمل، مراقبة اختبارات، أو كنترول.
5. "sick_leave": إجازة مرضية أو طبية أو مستشفى أو عيادة أو مجلس طبي.
6. "unexcused_absence": غياب، انقطاع عن العمل، غياب بدون عذر، أو يوم عمل كامل بدون أي بصمة ودون إجازة معتمدة.
7. "annual_or_special_leave": إجازة دورية، إجازة خاصة، إجازة طارئة، إجازة وضع، أمومة، مرافقة مريض، رعاية أسرة، حج، عدة، أو تفرغ.

قواعد دقيقة لاستخراج البيانات:
- حوّل الأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام قياسية (0-9) في التاريخ والوقت والدقائق.
- صيغة التاريخ الإلزامية في حقل date هي YYYY-MM-DD متى كان الشهر والسنة واضحين في الكشف.
- في checkIn و checkOut و presenceTime: اكتب الوقت بصيغة HH:MM (24 ساعة) إن وُجد فعلياً في الكشف، وإلا اتركه فارغاً "".
- في lateMinutes و earlyLeaveMinutes: استخرج عدد الدقائق كرقم صحيح (0 إن لم يوجد).
- إذا تضمن الكشف عدة صفحات، ادمج كافة الأيام بالترتيب الزمني دون تكرار.
- إذا كان أسفل الكشف جدول ملخص مطبوع (مثل إجمالي أيام الحضور أو الغياب أو التأخير)، دوّنه بإيجاز في sheetSummaryNotes للتحقق فقط.${
              safeRawText ? `\n\nنص الكشف الملصق من المستخدم:\n${safeRawText}` : ''
            }`;

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        for (const f of validFiles) {
          parts.push({
            inlineData: {
              mimeType: f.mimeType,
              data: f.base64Data,
            },
          });
        }
        parts.push({ text: extractionPrompt });

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                employeeName: {
                  type: Type.STRING,
                  description: 'اسم الموظف أو المعلم كما يظهر في ترويسة الكشف إن وجد.',
                },
                civilId: {
                  type: Type.STRING,
                  description: 'الرقم المدني أو الرقم الوظيفي إن وجد في الكشف.',
                },
                periodLabel: {
                  type: Type.STRING,
                  description: 'الفترة الزمنية التي يغطيها الكشف (مثال: مارس 2026 أو من 2025/09/01 إلى 2026/05/31).',
                },
                sourceDepartment: {
                  type: Type.STRING,
                  description: 'اسم المدرسة أو الإدارة أو المنطقة التعليمية الظاهرة في الكشف إن وجدت.',
                },
                sheetSummaryNotes: {
                  type: Type.STRING,
                  description: 'ملاحظات أو مجاميع مطبوعة أسفل الكشف إن وجدت.',
                },
                days: {
                  type: Type.ARRAY,
                  description: 'قائمة جميع الأيام المستخرجة من كشف الحضور والانصراف.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: {
                        type: Type.STRING,
                        description: 'التاريخ بصيغة YYYY-MM-DD إن أمكن.',
                      },
                      dayNameAr: {
                        type: Type.STRING,
                        description: 'اسم اليوم بالعربية (الأحد، الإثنين، الثلاثاء، الأربعاء، الخميس، الجمعة، السبت).',
                      },
                      checkIn: {
                        type: Type.STRING,
                        description: 'وقت بصمة الحضور HH:MM أو فارغ.',
                      },
                      presenceTime: {
                        type: Type.STRING,
                        description: 'وقت بصمة التواجد إن وجد أو فارغ.',
                      },
                      checkOut: {
                        type: Type.STRING,
                        description: 'وقت بصمة الانصراف HH:MM أو فارغ.',
                      },
                      category: {
                        type: Type.STRING,
                        description:
                          'أحد التصنيفات السبعة فقط: actual_work, official_mission, sick_leave, unexcused_absence, annual_or_special_leave, weekend_or_holiday, incomplete_punch',
                      },
                      statusText: {
                        type: Type.STRING,
                        description: 'وصف الحالة بالعربية كما وردت في الكشف (مثال: حاضر، إجازة مرضية، غياب، عطلة نهاية أسبوع).',
                      },
                      lateMinutes: {
                        type: Type.INTEGER,
                        description: 'دقائق التأخير الصباحي (رقم صحيح >= 0).',
                      },
                      earlyLeaveMinutes: {
                        type: Type.INTEGER,
                        description: 'دقائق الانصراف المبكر (رقم صحيح >= 0).',
                      },
                      notes: {
                        type: Type.STRING,
                        description: 'أي ملاحظات إضافية مثل استئذان أو تخفيف ساعات.',
                      },
                    },
                    required: ['date', 'category', 'statusText'],
                  },
                },
              },
              required: ['days'],
            },
          },
        });

        const rawJson = (response.text || '').trim();
        if (!rawJson) {
          return res.status(502).json({
            error: 'لم يتم استخراج بيانات واضحة من الكشف المرفق. يرجى التأكد من وضوح الصورة أو الملف والمحاولة مرة أخرى.',
          });
        }

        let parsed: any;
        try {
          parsed = JSON.parse(rawJson);
        } catch {
          const match = rawJson.match(/\{[\s\S]*\}/);
          if (!match) {
            return res.status(502).json({
              error: 'تعذر قراءة بنية البيانات المستخرجة من الكشف. يرجى إعادة المحاولة بصورة أوضح.',
            });
          }
          parsed = JSON.parse(match[0]);
        }

        const allowedCategories = new Set([
          'actual_work',
          'official_mission',
          'sick_leave',
          'unexcused_absence',
          'annual_or_special_leave',
          'weekend_or_holiday',
          'incomplete_punch',
        ]);

        const normalizedDays = Array.isArray(parsed?.days)
          ? parsed.days
              .filter((d: any) => d && typeof d === 'object' && String(d.date || '').trim())
              .map((d: any, idx: number) => {
                const rawCat = String(d.category || 'actual_work').trim();
                const category = allowedCategories.has(rawCat) ? rawCat : 'actual_work';
                return {
                  id: `sheet_day_${Date.now()}_${idx}`,
                  date: String(d.date || '').trim().slice(0, 32),
                  dayNameAr: String(d.dayNameAr || '').trim().slice(0, 24),
                  checkIn: String(d.checkIn || '').trim().slice(0, 16),
                  presenceTime: String(d.presenceTime || '').trim().slice(0, 16),
                  checkOut: String(d.checkOut || '').trim().slice(0, 16),
                  category,
                  statusText: String(d.statusText || '').trim().slice(0, 120),
                  lateMinutes: Math.max(0, Math.min(480, Math.round(Number(d.lateMinutes) || 0))),
                  earlyLeaveMinutes: Math.max(
                    0,
                    Math.min(480, Math.round(Number(d.earlyLeaveMinutes) || 0))
                  ),
                  notes: String(d.notes || '').trim().slice(0, 180),
                };
              })
          : [];

        return res.json({
          success: true,
          employeeName: String(parsed?.employeeName || '').trim().slice(0, 120),
          civilId: String(parsed?.civilId || '').trim().slice(0, 30),
          periodLabel: String(parsed?.periodLabel || '').trim().slice(0, 120),
          sourceDepartment: String(parsed?.sourceDepartment || '').trim().slice(0, 140),
          sheetSummaryNotes: String(parsed?.sheetSummaryNotes || '').trim().slice(0, 400),
          days: normalizedDays,
          filesProcessed: validFiles.length,
        });
      } catch (error: any) {
        const rawMsg = String(error?.message || error || '');
        const lower = rawMsg.toLowerCase();
        const statusCode = Number(error?.status || error?.code || 0);

        if (
          statusCode === 401 ||
          statusCode === 403 ||
          lower.includes('permission_denied') ||
          lower.includes('api_key_invalid')
        ) {
          return res.status(403).json({
            error:
              'تعذر المصادقة مع محرك تحليل الصور والملفات (يرجى التحقق من مفتاح API في الإعدادات). يمكنك استخدام خيار ملف CSV أو لصق نص الكشف فوراً.',
          });
        }

        if (
          statusCode === 429 ||
          statusCode === 402 ||
          lower.includes('resource_exhausted') ||
          lower.includes('credits are depleted')
        ) {
          return res.status(429).json({
            error:
              'تم بلوغ الحد الأقصى المؤقت لتحليل الصور وملفات PDF. يمكنك المحاولة لاحقاً أو رفع ملف CSV / لصق نص الكشف للقراءة الفورية.',
          });
        }

        console.error('[Attendance Sheet Analyze Error]:', error);
        return res.status(500).json({
          error:
            'تعذر تحليل كشف الحضور والانصراف حالياً. يرجى التأكد من وضوح الملف والمحاولة مرة أخرى.',
        });
      }
    }
  );

  // API Endpoint: Fast Morning Check-In Time Reader from an Attached Attendance Sheet Photo
  app.post(
    '/api/attendance-sheet/read-morning',
    express.json({ limit: '10mb' }),
    async (req, res) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isRateLimited(clientIp, 30, 60000)) {
        return res.status(429).json({
          error: 'تم تجاوز الحد المؤقت لطلبات قراءة صور الكشف، يرجى الانتظار قليلاً والمحاولة مجدداً.',
        });
      }

      try {
        const { imageDataUrl, fileName, employeeName, scope, stageLabel, todayDateKey } =
          req.body || {};

        if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
          return res.status(400).json({
            error: 'يرجى إرفاق صورة صالحة لكشف الحضور أولاً.',
          });
        }

        const dataUrlMatch = imageDataUrl
          .trim()
          .match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);

        let mimeType = 'image/jpeg';
        let base64Data = '';

        if (dataUrlMatch) {
          mimeType = dataUrlMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataUrlMatch[1].toLowerCase();
          base64Data = dataUrlMatch[2].replace(/\s+/g, '');
        } else {
          return res.status(400).json({
            error: 'صيغة الصورة غير مدعومة. يرجى إرفاق صورة بصيغة JPG أو PNG أو WebP.',
          });
        }

        if (!base64Data || base64Data.length > 10_500_000) {
          return res.status(400).json({
            error: 'حجم الصورة كبير جداً. يرجى اختيار صورة أصغر حجماً.',
          });
        }

        if (!process.env.GEMINI_API_KEY || !String(process.env.GEMINI_API_KEY).trim()) {
          return res.status(503).json({
            error: 'خدمة قراءة الصور غير مفعّلة حالياً على الخادم. يمكنك تعديل وقت الحضور يدوياً داخل البطاقة.',
          });
        }

        const safeName = String(employeeName || '').trim().slice(0, 100);
        const safeStage = String(stageLabel || '').trim().slice(0, 80);
        const safeToday = String(todayDateKey || '').trim().slice(0, 20);
        const safeScopeLabel =
          scope === 'teacher'
            ? `معلم (${safeStage || 'مدارس العاصمة'})`
            : 'موظف بديوان عام الوزارة والمناطق التعليمية';

        const promptText = `أنت قارئ دقيق لكشوف ولقطات شاشة الحضور الصباحي في العاصمة (تطبيق سهل، النظم المتكاملة لديوان الخدمة المدنية، بوابة العاصمة، شاشات أجهزة البصمة، وكشوف الحضور الورقية).

المطلوب: استخراج **وقت الحضور الصباحي (بصمة الدخول)** فقط بدقة 100% من الصورة المرفقة دون أي تخمين أو اختلاق.

سياق إضافي:
- الفئة: ${safeScopeLabel}
- اسم المستخدم المسجّل (إن وجد في الكشف): ${safeName || 'غير محدد'}
- تاريخ اليوم الحالي: ${safeToday || 'غير محدد'}
- اسم الملف: ${String(fileName || '').slice(0, 80)}

قواعد صارمة:
1. لا تخترع أو تخمّن أي وقت حضور غير مكتوب صراحةً في الصورة. إذا لم تجد وقت حضور صباحي واضح، اجعل found = false واترك checkInTime24 فارغاً "" واكتب سبباً مختصراً في note.
2. حوّل الأرقام العربية الهندية (٠١٢٣٤٥٦٧٨٩) إلى أرقام إنجليزية قياسية (0-9).
3. أرجع وقت الحضور الصباحي دائماً بصيغة 24 ساعة HH:MM (مثال: 07:18 أو 08:05). انتبه للتمييز بين وقت الحضور/الدخول (عادةً صباحاً بين 06:00 و 12:30) وبين وقت التواجد أو الانصراف.
4. إذا احتوت الصورة على عدة أيام أو عدة صفوف:
   - إن وُجد صف يطابق تاريخ اليوم (${safeToday || 'اليوم'}) وبه وقت حضور، اختره في checkInTime24 و dateDetected.
   - وإلا اختر أحدث صف زمنياً يحتوي على وقت حضور صباحي في checkInTime24 و dateDetected.
   - وفي جميع الأحوال عند وجود أكثر من يوم به وقت حضور، أدرج حتى 6 صفوف (الأحدث أولاً) داخل candidates ليتمكن المستخدم من التبديل بينها إذا أراد.
5. إذا احتوت الصورة على أسماء عدة موظفين في كشف ورقي وكان اسم المستخدم (${safeName || 'غير محدد'}) ظاهراً بوضوح، استخرج وقت الصف المطابق لاسمه أولاً.
6. حدد sourceLabel بالعربية بإيجاز (مثال: "تطبيق سهل"، "النظم المتكاملة"، "جهاز البصمة"، "كشف حضور ورقي"، أو "لقطة شاشة حضور").`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              { text: promptText },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                found: {
                  type: Type.BOOLEAN,
                  description: 'هل تم العثور على وقت حضور صباحي واضح وموثوق في الصورة.',
                },
                checkInTime24: {
                  type: Type.STRING,
                  description: 'وقت الحضور الصباحي بصيغة HH:MM (24 ساعة) أو سلسلة فارغة إذا لم يُعثر عليه.',
                },
                dateDetected: {
                  type: Type.STRING,
                  description: 'تاريخ يوم الحضور المقروء بصيغة YYYY-MM-DD إن ظهر في الصورة.',
                },
                employeeName: {
                  type: Type.STRING,
                  description: 'اسم الموظف إن ظهر في الصورة.',
                },
                sourceLabel: {
                  type: Type.STRING,
                  description: 'مصدر صورة الكشف بالعربية بإيجاز.',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'مستوى الثقة في القراءة: high أو medium أو low.',
                },
                note: {
                  type: Type.STRING,
                  description: 'ملاحظة عربية موجزة حول ما تمت قراءته أو سبب عدم وجود وقت.',
                },
                candidates: {
                  type: Type.ARRAY,
                  description: 'مرشحو أوقات الحضور إذا احتوت الصورة على عدة أيام أو صفوف (حتى 6 عناصر).',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      date: {
                        type: Type.STRING,
                        description: 'التاريخ YYYY-MM-DD أو نص التاريخ كما ظهر.',
                      },
                      time24: {
                        type: Type.STRING,
                        description: 'وقت الحضور بصيغة HH:MM (24 ساعة).',
                      },
                      label: {
                        type: Type.STRING,
                        description: 'وصف قصير للصف مثل اسم اليوم أو التاريخ.',
                      },
                    },
                    required: ['time24'],
                  },
                },
              },
              required: ['found', 'checkInTime24', 'confidence', 'note'],
            },
          },
        });

        const rawJson = (response.text || '').trim();
        if (!rawJson) {
          return res.status(502).json({
            error: 'لم يتم استخراج قراءة واضحة من الصورة. يرجى المحاولة بصورة أوضح.',
          });
        }

        let parsed: any;
        try {
          parsed = JSON.parse(rawJson);
        } catch {
          const jsonMatch = rawJson.match(/\{[\s\S]*\}/);
          if (!jsonMatch) {
            return res.status(502).json({
              error: 'تعذر تفسير نتيجة قراءة الصورة. يرجى إعادة المحاولة.',
            });
          }
          parsed = JSON.parse(jsonMatch[0]);
        }

        const normalizeHHMM = (raw: unknown): string => {
          const str = String(raw || '')
            .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
            .trim();
          const m = str.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
          if (!m) return '';
          const h = parseInt(m[1], 10);
          const min = parseInt(m[2], 10);
          if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) {
            return '';
          }
          return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        };

        const rawCandidates = Array.isArray(parsed?.candidates) ? parsed.candidates : [];
        const normalizedCandidates: Array<{ date: string; time24: string; label: string }> = [];
        const seenKeys = new Set<string>();
        for (const item of rawCandidates.slice(0, 6)) {
          if (!item || typeof item !== 'object') continue;
          const t24 = normalizeHHMM((item as any).time24);
          if (!t24) continue;
          const dt = String((item as any).date || '').trim().slice(0, 24);
          const lbl = String((item as any).label || dt || t24).trim().slice(0, 48);
          const dedupKey = `${dt}_${t24}`;
          if (seenKeys.has(dedupKey)) continue;
          seenKeys.add(dedupKey);
          normalizedCandidates.push({ date: dt, time24: t24, label: lbl });
        }

        let primaryTime24 = normalizeHHMM(parsed?.checkInTime24);
        if (!primaryTime24 && normalizedCandidates.length > 0) {
          primaryTime24 = normalizedCandidates[0].time24;
        }

        const found = Boolean(parsed?.found) && Boolean(primaryTime24);
        const rawConf = String(parsed?.confidence || 'medium').toLowerCase().trim();
        const confidence: 'high' | 'medium' | 'low' =
          rawConf === 'high' || rawConf === 'low' ? rawConf : 'medium';

        return res.json({
          success: true,
          found,
          checkInTime24: found ? primaryTime24 : '',
          dateDetected: String(parsed?.dateDetected || '').trim().slice(0, 24),
          employeeName: String(parsed?.employeeName || '').trim().slice(0, 100),
          sourceLabel: String(parsed?.sourceLabel || '').trim().slice(0, 60),
          confidence,
          note: String(parsed?.note || '').trim().slice(0, 240),
          candidates: normalizedCandidates,
        });
      } catch (error: any) {
        const rawMsg = String(error?.message || error || '');
        const lower = rawMsg.toLowerCase();
        const statusCode = Number(error?.status || error?.code || 0);

        if (
          statusCode === 401 ||
          statusCode === 403 ||
          lower.includes('permission_denied') ||
          lower.includes('api_key_invalid')
        ) {
          return res.status(403).json({
            error: 'تعذر الاتصال بمحرك القراءة (يرجى التحقق من مفتاح API في الإعدادات).',
          });
        }

        if (
          statusCode === 429 ||
          statusCode === 402 ||
          lower.includes('resource_exhausted') ||
          lower.includes('credits are depleted')
        ) {
          return res.status(429).json({
            error: 'تم بلوغ الحد المؤقت لقراءة الصور. يمكنك إعادة المحاولة بعد لحظات أو إدخال الوقت يدوياً.',
          });
        }

        console.error('[Morning Sheet Read Error]:', error);
        return res.status(500).json({
          error: 'تعذر قراءة صورة كشف الحضور حالياً. يرجى التأكد من وضوح الصورة والمحاولة مجدداً.',
        });
      }
    }
  );

  // Health check & Live App Version endpoints
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      status: 'ok',
      service: 'moe-injaz-ai-engine',
      version: APP_VERSION,
      buildId: SERVER_BUILD_ID,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/app/version', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const effectiveOfficialUrl = activeCustomOfficialWebUrl || APP_OFFICIAL_WEB_URL;
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const integrityProof = crypto
      .createHash('sha256')
      .update(`${APP_COPYRIGHT_ID}|${APP_VERSION}|${SERVER_BUILD_ID}|${reqHost}`)
      .digest('hex')
      .slice(0, 24);
    res.json({
      version: APP_VERSION,
      buildId: SERVER_BUILD_ID,
      copyrightId: APP_COPYRIGHT_ID,
      integrityProof,
      releaseTag: APP_RELEASE_TAG,
      releaseDate: APP_RELEASE_DATE,
      serverStartedAt: SERVER_STARTED_AT,
      officialWebUrl: effectiveOfficialUrl,
      defaultOfficialWebUrl: APP_OFFICIAL_WEB_URL,
      isCustomOfficialWebUrl: Boolean(activeCustomOfficialWebUrl),
      devUrl: APP_DEV_PREVIEW_URL,
      highlights: APP_UPDATE_HIGHLIGHTS,
    });
  });

  // Verify System Administrator permission strictly via server-verified dual auth (no hardcoded fallback PIN)
  const verifyAdminForAppConfig = async (req: express.Request): Promise<boolean> => {
    try {
      const actor = await extractDualAuthActor(req);
      return Boolean(actor && (actor.canManageUsers || actor.canManageDataAcrossUsers));
    } catch {
      return false;
    }
  };

  app.put('/api/app/official-url', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`official-url:${clientIp}`, 15)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const authorized = await verifyAdminForAppConfig(req);
      if (!authorized) {
        return res.status(403).json({
          error: 'تعديل رابط التطبيق ويب الرسمي متاح لمدير النظام فقط.',
        });
      }
      const normalized = normalizeServerWebUrl(req.body?.officialWebUrl);
      if (!normalized) {
        return res.status(400).json({
          error: 'يرجى إدخال رابط ويب صحيح يبدأ بـ https:// أو http://.',
        });
      }
      if (normalized === APP_OFFICIAL_WEB_URL) {
        activeCustomOfficialWebUrl = null;
        persistSavedOfficialWebUrl(null);
      } else {
        activeCustomOfficialWebUrl = normalized;
        persistSavedOfficialWebUrl(normalized);
      }
      return res.json({
        ok: true,
        officialWebUrl: activeCustomOfficialWebUrl || APP_OFFICIAL_WEB_URL,
        defaultOfficialWebUrl: APP_OFFICIAL_WEB_URL,
        isCustomOfficialWebUrl: Boolean(activeCustomOfficialWebUrl),
      });
    } catch (error: any) {
      console.error('Failed PUT /api/app/official-url:', error);
      return res.status(500).json({
        error: 'تعذر حفظ رابط التطبيق الرسمي على الخادم.',
      });
    }
  });

  app.delete('/api/app/official-url', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`official-url:${clientIp}`, 15)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      const authorized = await verifyAdminForAppConfig(req);
      if (!authorized) {
        return res.status(403).json({
          error: 'استعادة رابط التطبيق الافتراضي متاحة لمدير النظام فقط.',
        });
      }
      activeCustomOfficialWebUrl = null;
      persistSavedOfficialWebUrl(null);
      return res.json({
        ok: true,
        officialWebUrl: APP_OFFICIAL_WEB_URL,
        defaultOfficialWebUrl: APP_OFFICIAL_WEB_URL,
        isCustomOfficialWebUrl: false,
      });
    } catch (error: any) {
      console.error('Failed DELETE /api/app/official-url:', error);
      return res.status(500).json({
        error: 'تعذر استعادة الرابط الافتراضي على الخادم.',
      });
    }
  });

  // Live Official Academic Calendar Sync Proxy (strictly allowlisted upstream endpoint with TTL cache)
  const OFFICIAL_CALENDAR_API_URL = 'https://moewebsitev2.azurewebsites.net/Pages/LoadCalendarNew';
  const OFFICIAL_CALENDAR_PAGE_URL = 'https://moewebsitev2.azurewebsites.net/pages/calendar';
  const CALENDAR_CACHE_TTL_MS = 30 * 60 * 1000;
  const CALENDAR_REFRESH_COOLDOWN_MS = 20 * 1000;
  let officialCalendarCache: {
    events: Array<{ id: string; title: string; fromDate: string; toDate: string }>;
    syncedAt: string;
    fetchedAtMs: number;
  } | null = null;

  app.get('/api/official-calendar', async (req, res) => {
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const nowMs = Date.now();

    if (
      officialCalendarCache &&
      (!forceRefresh
        ? nowMs - officialCalendarCache.fetchedAtMs < CALENDAR_CACHE_TTL_MS
        : nowMs - officialCalendarCache.fetchedAtMs < CALENDAR_REFRESH_COOLDOWN_MS)
    ) {
      return res.json({
        ok: true,
        sourceUrl: OFFICIAL_CALENDAR_PAGE_URL,
        syncedAt: officialCalendarCache.syncedAt,
        count: officialCalendarCache.events.length,
        isLive: true,
        cached: true,
        events: officialCalendarCache.events,
      });
    }

    try {
      const upstreamRes = await fetch(OFFICIAL_CALENDAR_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'AlAsimaInjazPortal/1.0',
        },
        body: '{}',
        signal: AbortSignal.timeout(10000),
      });

      if (!upstreamRes.ok) {
        throw new Error(`Upstream HTTP ${upstreamRes.status}`);
      }

      const rawJson: unknown = await upstreamRes.json();
      if (!Array.isArray(rawJson)) {
        throw new Error('Unexpected calendar payload format');
      }

      const sanitizedEvents: Array<{
        id: string;
        title: string;
        fromDate: string;
        toDate: string;
      }> = [];
      const seenKeys = new Set<string>();
      const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;

      for (let i = 0; i < Math.min(rawJson.length, 500); i += 1) {
        const entry = rawJson[i] as Record<string, unknown> | null;
        if (!entry || typeof entry !== 'object') continue;
        const rawTitle = typeof entry.Event === 'string' ? entry.Event : '';
        const cleanTitle = rawTitle
          .replace(/<[^>]*>/g, '')
          .replace(/[\u0000-\u001F\u007F]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 400);
        const rawFrom = typeof entry.FromdateStr === 'string' ? entry.FromdateStr.trim() : '';
        const rawTo = typeof entry.TodateStr === 'string' ? entry.TodateStr.trim() : rawFrom;

        if (!cleanTitle || !isoDateRe.test(rawFrom)) continue;
        const safeTo = isoDateRe.test(rawTo) && rawTo >= rawFrom ? rawTo : rawFrom;
        const dedupeKey = `${rawFrom}|${safeTo}|${cleanTitle}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        sanitizedEvents.push({
          id: `moe-${sanitizedEvents.length + 1}-${rawFrom}`,
          title: cleanTitle,
          fromDate: rawFrom,
          toDate: safeTo,
        });
      }

      if (sanitizedEvents.length > 0) {
        const syncedAt = new Date().toISOString();
        officialCalendarCache = {
          events: sanitizedEvents,
          syncedAt,
          fetchedAtMs: nowMs,
        };
        return res.json({
          ok: true,
          sourceUrl: OFFICIAL_CALENDAR_PAGE_URL,
          syncedAt,
          count: sanitizedEvents.length,
          isLive: true,
          cached: false,
          events: sanitizedEvents,
        });
      }

      throw new Error('Empty upstream calendar response');
    } catch {
      if (officialCalendarCache) {
        return res.json({
          ok: true,
          sourceUrl: OFFICIAL_CALENDAR_PAGE_URL,
          syncedAt: officialCalendarCache.syncedAt,
          count: officialCalendarCache.events.length,
          isLive: true,
          cached: true,
          events: officialCalendarCache.events,
        });
      }
      return res.status(503).json({
        ok: false,
        sourceUrl: OFFICIAL_CALENDAR_PAGE_URL,
        isLive: false,
        events: [],
      });
    }
  });

  // Public standalone Privacy Policy & Account Deletion Info routes (accessible without login for Google Play & App Store)
  app.get(['/privacy', '/privacy-policy', '/privacy.html', '/delete-account'], (_req, res) => {
    const prodFile = path.resolve(__dirname, 'dist', 'privacy.html');
    const devFile = path.resolve(__dirname, 'public', 'privacy.html');
    const targetFile =
      process.env.NODE_ENV === 'production' && fs.existsSync(prodFile) ? prodFile : devFile;
    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.sendFile(targetFile);
    }
    return res.status(404).send('Privacy policy page not found.');
  });

  // Public standalone Support & Help Center route (accessible without login for Apple App Store Support URL)
  app.get(['/support', '/help', '/support.html'], (_req, res) => {
    const prodFile = path.resolve(__dirname, 'dist', 'support.html');
    const devFile = path.resolve(__dirname, 'public', 'support.html');
    const targetFile =
      process.env.NODE_ENV === 'production' && fs.existsSync(prodFile) ? prodFile : devFile;
    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.sendFile(targetFile);
    }
    return res.status(404).send('Support page not found.');
  });

  // Real Server Web Push (VAPID) routes & background Kuwait-time smartwatch scheduler
  registerSmartwatchPushRoutes(app, isRateLimited);

  // Direct RFC 5545 (.ics) Calendar endpoint for Garmin Fenix 7 (Calendar Glance), Apple Watch, Wear OS & Galaxy Watch
  app.get('/api/smartwatch/alerts.ics', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`ics:${clientIp}`, 60)) {
      return res.status(429).type('text/plain; charset=utf-8').send('Too many calendar requests.');
    }
    const pickHHMM = (raw: unknown, fallback: string): string =>
      typeof raw === 'string' && /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
    const pickLead = (raw: unknown, fallback: WatchLeadMinutes): WatchLeadMinutes => {
      const n = Number(raw);
      return n === 0 || n === 5 || n === 10 || n === 15 ? n : fallback;
    };

    const mode =
      req.query.mode === 'weekly'
        ? 'weekly'
        : req.query.mode === 'quick_test'
          ? 'quick_test'
          : 'today';
    const shiftLabel =
      typeof req.query.shift === 'string' && req.query.shift.trim()
        ? req.query.shift.trim().slice(0, 80)
        : 'دوام منظومة إنجاز';
    const watchName =
      typeof req.query.watch === 'string' && req.query.watch.trim()
        ? req.query.watch.trim().slice(0, 32)
        : undefined;

    const ics = buildSmartwatchIcsContent({
      mode,
      shiftLabel,
      watchName,
      checkInEnabled: req.query.ci !== '0',
      checkInTime24: pickHHMM(req.query.ciTime, '07:00'),
      checkInGraceWarnEnabled: req.query.ciGrace !== '0',
      presenceEnabled: req.query.pr !== '0',
      presenceStart24: pickHHMM(req.query.prStart, '09:01'),
      presenceEnd24: pickHHMM(req.query.prEnd, '10:00'),
      presenceLeadMinutes: pickLead(req.query.prLead, 10),
      checkOutEnabled: req.query.co !== '0',
      checkOutTime24: pickHHMM(req.query.coTime, '13:15'),
      checkOutLeadMinutes: pickLead(req.query.coLead, 10),
    });

    const filename =
      mode === 'quick_test'
        ? 'injaz-garmin-quick-test.ics'
        : mode === 'weekly'
          ? 'injaz-smartwatch-weekly-alerts.ics'
          : 'injaz-smartwatch-today-alerts.ics';
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(ics);
  });

  // Digital Asset Links for PWABuilder / Google Play Trusted Web Activity (TWA)
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const prodFile = path.resolve(__dirname, 'dist', '.well-known', 'assetlinks.json');
    const devFile = path.resolve(__dirname, 'public', '.well-known', 'assetlinks.json');
    const targetFile =
      process.env.NODE_ENV === 'production' && fs.existsSync(prodFile) ? prodFile : devFile;
    if (fs.existsSync(targetFile)) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.sendFile(targetFile);
    }
    return res.status(404).json([]);
  });

  // Standalone iOS WebClip Configuration Profile (.mobileconfig) — wraps the canonical app URL
  // into a full-screen standalone Home Screen icon with zero Safari address bar
  const CANONICAL_WRAPPER_URL =
    'https://ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app';
  const CANONICAL_WRAPPER_HOST =
    'ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app';

  app.get('/api/app-wrapper/ios.mobileconfig', (_req, res) => {
    try {
      const prodIcon = path.resolve(__dirname, 'dist', 'apple-touch-icon.png');
      const devIcon = path.resolve(__dirname, 'public', 'apple-touch-icon.png');
      const iconPath = fs.existsSync(prodIcon) ? prodIcon : devIcon;
      const iconBase64 = fs.existsSync(iconPath)
        ? fs.readFileSync(iconPath).toString('base64')
        : '';

      const iconBlock = iconBase64
        ? `      <key>Icon</key>\n      <data>${iconBase64}</data>\n`
        : '';

      const mobileconfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconBlock}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>إنجاز</string>
      <key>PayloadDescription</key>
      <string>تطبيق منظومة إنجاز بالعاصمة بوضع الشاشة الكاملة المستقل</string>
      <key>PayloadDisplayName</key>
      <string>منظومة إنجاز | العاصمة</string>
      <key>PayloadIdentifier</key>
      <string>app.injaz.alasimah.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>9B63E2F4-4A1E-4D88-9F42-0F2C1C51A101</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${CANONICAL_WRAPPER_URL}/</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>تغليف وتثبيت تطبيق منظومة إنجاز على الشاشة الرئيسية للآيفون والآيباد بدون شريط المتصفح</string>
  <key>PayloadDisplayName</key>
  <string>منظومة إنجاز | العاصمة</string>
  <key>PayloadIdentifier</key>
  <string>app.injaz.alasimah.profile</string>
  <key>PayloadOrganization</key>
  <string>منظومة إنجاز · العاصمة</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>9B63E2F4-4A1E-4D88-9F42-0F2C1C51A100</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

      res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="injaz-app.mobileconfig"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.status(200).send(mobileconfigXml);
    } catch (err) {
      console.error('Failed to build iOS mobileconfig wrapper:', err);
      return res.status(500).json({ error: 'تعذر تجهيز ملف تغليف الآيفون حالياً' });
    }
  });

  // Android Trusted Web Activity (TWA / Bubblewrap) wrapper configuration
  app.get('/api/app-wrapper/twa-manifest.json', (_req, res) => {
    const twaManifest = {
      packageId: 'app.injaz.alasimah.twa',
      host: CANONICAL_WRAPPER_HOST,
      name: 'إنجاز | العاصمة',
      launcherName: 'إنجاز',
      display: 'standalone',
      themeColor: '#059669',
      themeColorDark: '#0f172a',
      navigationColor: '#0f172a',
      navigationColorDark: '#0f172a',
      backgroundColor: '#0f172a',
      enableNotifications: true,
      startUrl: '/',
      iconUrl: `${CANONICAL_WRAPPER_URL}/pwa-512x512.png`,
      maskableIconUrl: `${CANONICAL_WRAPPER_URL}/pwa-maskable-512x512.png`,
      webManifestUrl: `${CANONICAL_WRAPPER_URL}/manifest.webmanifest`,
      fallbackType: 'customtabs',
      orientation: 'portrait',
      appVersionName: APP_VERSION,
      appVersionCode: 435,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="twa-manifest.json"');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(JSON.stringify(twaManifest, null, 2));
  });

  // Live Weather & Midday/Afternoon (12:00-15:00) Temperature Forecast API (Open-Meteo)
  const weatherCache = new Map<string, { ts: number; data: Record<string, unknown> }>();
  const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

  app.get('/api/weather', async (req, res) => {
    try {
      const rawLat = Number(req.query.lat ?? 29.3759);
      const rawLon = Number(req.query.lon ?? 47.9774);
      const lat = Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90 ? rawLat : 29.3759;
      const lon = Number.isFinite(rawLon) && rawLon >= -180 && rawLon <= 180 ? rawLon : 47.9774;
      const areaId = String(req.query.areaId || 'asimah').trim().slice(0, 40);
      const areaNameAr = String(req.query.nameAr || 'العاصمة').trim().slice(0, 60);
      const areaNameEn = String(req.query.nameEn || 'Al-Asimah (Capital)').trim().slice(0, 60);

      const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
      const cached = weatherCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS) {
        return res.json({
          ok: true,
          data: {
            ...cached.data,
            areaId,
            areaNameAr,
            areaNameEn,
          },
        });
      }

      const meteoUrl = new URL('https://api.open-meteo.com/v1/forecast');
      meteoUrl.searchParams.set('latitude', lat.toFixed(4));
      meteoUrl.searchParams.set('longitude', lon.toFixed(4));
      meteoUrl.searchParams.set('timezone', 'Asia/Kuwait');
      meteoUrl.searchParams.set('forecast_days', '1');
      meteoUrl.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m'
      );
      meteoUrl.searchParams.set(
        'hourly',
        'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,uv_index'
      );
      meteoUrl.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(meteoUrl.toString(), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      }).finally(() => clearTimeout(timeout));

      if (!upstream.ok) {
        return res.status(503).json({
          ok: false,
          error: 'تعذر جلب بيانات الطقس المباشرة حالياً',
        });
      }

      const payload = (await upstream.json()) as {
        current?: {
          temperature_2m?: number;
          apparent_temperature?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          weather_code?: number;
          is_day?: number;
        };
        daily?: {
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
        };
        hourly?: {
          time?: string[];
          temperature_2m?: number[];
          apparent_temperature?: number[];
          relative_humidity_2m?: number[];
          weather_code?: number[];
          wind_speed_10m?: number[];
          uv_index?: number[];
        };
      };

      const times = payload.hourly?.time || [];
      const temps = payload.hourly?.temperature_2m || [];
      const feels = payload.hourly?.apparent_temperature || [];
      const hums = payload.hourly?.relative_humidity_2m || [];
      const codes = payload.hourly?.weather_code || [];
      const winds = payload.hourly?.wind_speed_10m || [];
      const uvs = payload.hourly?.uv_index || [];

      const afternoonHours = [12, 13, 14, 15];
      const slots: Array<{
        hour: number;
        timeIso: string;
        tempC: number;
        feelsLikeC: number;
        weatherCode: number;
        humidity: number;
        windKmh: number;
        uvIndex: number;
      }> = [];

      for (let i = 0; i < times.length; i++) {
        const timeIso = times[i];
        const hourPart = Number.parseInt(timeIso.slice(11, 13), 10);
        if (afternoonHours.includes(hourPart)) {
          slots.push({
            hour: hourPart,
            timeIso,
            tempC: Number(temps[i] ?? payload.current?.temperature_2m ?? 30),
            feelsLikeC: Number(feels[i] ?? temps[i] ?? 30),
            weatherCode: Number(codes[i] ?? payload.current?.weather_code ?? 0),
            humidity: Math.round(Number(hums[i] ?? payload.current?.relative_humidity_2m ?? 35)),
            windKmh: Math.round(Number(winds[i] ?? payload.current?.wind_speed_10m ?? 12)),
            uvIndex: Math.round(Number(uvs[i] ?? 5) * 10) / 10,
          });
        }
      }

      const currentTemp = Number(payload.current?.temperature_2m ?? slots[0]?.tempC ?? 28);
      const currentFeels = Number(payload.current?.apparent_temperature ?? currentTemp);
      const currentHumidity = Math.round(Number(payload.current?.relative_humidity_2m ?? 35));
      const currentWind = Math.round(Number(payload.current?.wind_speed_10m ?? 12));
      const currentCode = Number(payload.current?.weather_code ?? 0);
      const isDay = Number(payload.current?.is_day ?? 1) === 1;

      // Determine current hour UV index in Kuwait
      const kuwaitHour = Number.parseInt(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Kuwait',
          hour: '2-digit',
          hour12: false,
        }).format(new Date()),
        10
      );
      const currentUv =
        Number.isFinite(kuwaitHour) && uvs[kuwaitHour % 24] !== undefined
          ? Math.round(Number(uvs[kuwaitHour % 24]) * 10) / 10
          : slots[0]?.uvIndex ?? 0;

      const peakSlot =
        slots.reduce(
          (best, cur) => (cur.tempC > best.tempC ? cur : best),
          slots[0] || {
            hour: 14,
            timeIso: '',
            tempC: currentTemp,
            feelsLikeC: currentFeels,
            weatherCode: currentCode,
            humidity: currentHumidity,
            windKmh: currentWind,
            uvIndex: currentUv,
          }
        );

      const avgTempC =
        slots.length > 0
          ? Math.round((slots.reduce((sum, s) => sum + s.tempC, 0) / slots.length) * 10) / 10
          : currentTemp;
      const humidityAvg =
        slots.length > 0
          ? Math.round(slots.reduce((sum, s) => sum + s.humidity, 0) / slots.length)
          : currentHumidity;
      const uvPeak =
        slots.length > 0 ? Math.max(...slots.map((s) => s.uvIndex)) : currentUv;
      const windPeakKmh =
        slots.length > 0 ? Math.max(...slots.map((s) => s.windKmh)) : currentWind;

      const normalized = {
        areaId,
        areaNameAr,
        areaNameEn,
        lat,
        lon,
        fetchedAt: new Date().toISOString(),
        current: {
          tempC: Math.round(currentTemp * 10) / 10,
          feelsLikeC: Math.round(currentFeels * 10) / 10,
          humidity: currentHumidity,
          windKmh: currentWind,
          weatherCode: currentCode,
          isDay,
          uvIndex: currentUv,
        },
        daily: {
          maxTempC: Math.round(Number(payload.daily?.temperature_2m_max?.[0] ?? peakSlot.tempC) * 10) / 10,
          minTempC: Math.round(Number(payload.daily?.temperature_2m_min?.[0] ?? Math.max(8, currentTemp - 9)) * 10) / 10,
        },
        afternoon: {
          peakTempC: Math.round(peakSlot.tempC * 10) / 10,
          peakFeelsLikeC: Math.round(peakSlot.feelsLikeC * 10) / 10,
          avgTempC,
          peakHour: peakSlot.hour,
          weatherCode: peakSlot.weatherCode,
          uvPeak,
          humidityAvg,
          windPeakKmh,
          slots,
        },
      };

      weatherCache.set(cacheKey, { ts: Date.now(), data: normalized });
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.status(200).json({ ok: true, data: normalized });
    } catch (err) {
      console.error('[Weather API Error]', err);
      return res.status(503).json({
        ok: false,
        error: 'تعذر الاتصال بخدمة الطقس حالياً',
      });
    }
  });

  // PWABuilder-friendly open headers for manifest, service worker, icons & screenshots
  app.use((req, res, next) => {
    if (
      req.path === '/manifest.webmanifest' ||
      req.path === '/manifest.json' ||
      req.path === '/sw.js' ||
      req.path === '/registerSW.js' ||
      req.path.startsWith('/pwa-') ||
      req.path.startsWith('/screenshots/') ||
      req.path === '/apple-touch-icon.png' ||
      req.path === '/icon.svg'
    ) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.path === '/sw.js' || req.path === '/registerSW.js') {
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (req.path === '/manifest.webmanifest' || req.path === '/manifest.json') {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    }
    next();
  });

  // Dev server with Vite middlewares / Production static build
  if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
      if (
        req.path.startsWith('/assets/optimized/') ||
        req.path.startsWith('/assets/aistudio/') ||
        req.path.startsWith('/pwa-') ||
        req.path === '/apple-touch-icon.png' ||
        req.path === '/icon.svg'
      ) {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
      }
      next();
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.get('/manifest.json', (_req, res) => {
      const manifestPath = path.resolve(__dirname, 'dist', 'manifest.webmanifest');
      if (fs.existsSync(manifestPath)) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        return res.sendFile(manifestPath);
      }
      return res.status(404).end();
    });
    app.use(
      express.static(path.resolve(__dirname, 'dist'), {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('registerSW.js')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(?:js|mjs|css|map|json|webmanifest|png|jpe?g|webp|svg|ico|woff2?|ttf|pdf)$/i.test(
          req.path
        )
      ) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.status(404).type('text/plain').send('Asset not found');
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      return res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[MOE Injaz AI Server] running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[MOE Injaz Server Error]', err);
  process.exit(1);
});
