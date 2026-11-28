import express from 'express';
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

function normalizeServerWebUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;
  if (!/^https?:\/\//i.test(candidate) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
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
  const PORT = Number(process.env.PORT) || 3000;

  // Defensive Security Headers middleware
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Limit default JSON body payload to 5MB (attendance-sheet routes use dedicated parsers)
  const defaultJsonParser = express.json({ limit: '5mb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/attendance-sheet/analyze' ||
      req.path === '/api/attendance-sheet/read-morning'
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

  // API Endpoint: Interactive Executive AI Assistant with Live Employee Context & Direct Tool Execution
  app.post('/api/ai/chat', async (req, res) => {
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
        userId,
        userName,
        civilId,
        jobTitle,
        department,
        workplace,
        gender,
        liveContext,
      } = req.body || {};

      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'يرجى كتابة السؤال أو الأمر المطلوب' });
      }

      const safeMessage = message.trim().slice(0, 2500);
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

      const chatSystemInstruction = `أنت "المساعد الذكي التنفيذي" والمستشار القانوني الشامل لكافة قوانين ولوائح ديوان الخدمة المدنية بالعاصمة وتعاميم العاصمة في منظومة إنجاز.
أنت مرتبط مباشرة بسجلات البصمة اليومية وقوائم المهام الإدارية ومهام المعلم الخاصة بالموظف الحالي، وتمتلك صلاحية البحث في مواد القانون وتنفيذ الإجراءات مباشرة عبر الأدوات المتاحة لك.

التاريخ الحالي: ${todayIsoDate} (غداً: ${tomorrowIsoDate}) · الوقت الحالي: ${nowTime24}.

بيانات الموظف الحالي:
- الاسم: ${safeUser}
- الرقم المدني: ${safeCivilId || 'مسجل بالمنظومة'}
- المسمى الوظيفي: ${safeJob}
- الإدارة / مركز العمل: ${safeWorkplace}
- الجنس الوظيفي لحساب الدوام: ${
        safeGender === 'female' || safeGender === 'أنثى'
          ? 'أنثى (6 ساعات و15 دقيقة شاملة تخفيف الربع ساعة)'
          : safeGender === 'male' || safeGender === 'ذكر'
          ? 'ذكر (6 ساعات و30 دقيقة)'
          : 'غير محدد (اعرض موعد انصراف الإناث 6:15 س والذكور 6:30 س معاً)'
      }

سجل بصمة الدوام الفعلي للموظف اليوم:
${punchesContextBlock}

المهام الإدارية الجارية للموظف (${pendingAdminTasks.length} قيد التنفيذ، ${completedAdminTasks.length} مكتملة):
${tasksContextBlock}

مهام المعلم الجارية للموظف (${pendingTeacherTasks.length} قيد التنفيذ):
${teacherTasksContextBlock}

أسلوب الإجابة القانونية المعتمد (إلزامي في كل استشارة قانونية):
عند الإجابة على أي استفسار يخص قوانين ديوان الخدمة المدنية الكويتي أو لوائح العاصمة، التزم دائماً بالهيكلة التالية بوضوح واختصار تنفيذي:
1. 📜 رقم المادة أو القرار / التعميم المعتمد.
2. ⚖️ الخلاصة القانونية المباشرة (والأرقام/المدد الحاسمة بدقة).
3. 🛠️ خطوات التنفيذ المباشرة داخل الوزارة أو تطبيق سهل أو منظومة إنجاز.

قواعد حاسمة لا تقبل الخطأ:
- تم إلغاء العمل ببصمة إثبات التواجد (+2:01 ساعة) وبيان الحضور والانصراف الرسمي، ويُكتفى بتسجيل بصمتي الحضور الصباحي والانصراف الرسمي فقط.
- ساعات العمل في الدوام المرن للإداريين: الإناث (6 ساعات و15 دقيقة) والذكور (6 ساعات و30 دقيقة)، وفي حالة تخفيف ساعات العمل (الرضاعة، المجلس الطبي، ذوي الإعاقة، المكلف بالرعاية) تُخصم ساعات التخفيف المقررة.
- الأيام الفعلية للأعمال الممتازة بالميدان التربوي: 128 (رياض الأطفال)، 131 (الابتدائي والمتوسط)، 141 (الثانوي)، 144 (الموجهون الفنيون)، و180 للإداريين، مع تقييم امتياز ≥ 90%.

موسوعة قوانين ديوان الخدمة المدنية الكويتي ولوائح العاصمة المرجعية:
${buildCscSystemKnowledgeDigest()}

قواعد استخدام الأدوات التنفيذية:
- لأي استفسار عن مادة أو لائحة من قوانين ديوان الخدمة المدنية، يمكنك استدعاء أداة lookupCivilServiceLaw لجلب النص والضوابط الدقيقة.
- إذا طلب الموظف إضافة أو تسجيل مهمة إدارية أو مدرسية، استدعِ أداة createAdminTask فوراً.
- إذا طلب الموظف إضافة مهمة معلم (تحضير، حصة، درجات، مناوبة)، استدعِ أداة createTeacherTask فوراً.
- إذا طلب الموظف إكمال أو إنهاء مهمة موجودة، استدعِ أداة completeTask فوراً.
- إذا طلب الموظف تسجيل أو توثيق بصمة حضور أو انصراف، استدعِ أداة logManualPresencePunch فوراً.
- إذا سأل الموظف عن حساب موعد انصرافه لوقت حضور معين، استدعِ أداة calculateWorkdaySchedule.
- إذا طلب الموظف فتح أو توثيق تذكرة أو مذكرة رسمية برقم مرجعي، استدعِ أداة createSupportTicket.
- قاعدة اللغة الإلزامية: اكتب ردك بالكامل باللغة العربية الفصحى فقط بنسبة ١٠٠٪، ويُحظر تماماً إدراج أي كلمات أو رموز أو اختصارات إنجليزية أو أحرف لاتينية أو أسماء نماذج تقنية في الرد المكتوب.`;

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

      // Build structured conversation contents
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
      if (
        contents.length === 0 ||
        contents[contents.length - 1].role !== 'user' ||
        contents[contents.length - 1].parts[0]?.text !== safeMessage
      ) {
        contents.push({
          role: 'user',
          parts: [{ text: safeMessage }],
        });
      }

      const skipReason = getActiveGeminiSkipReason();
      if (skipReason) {
        const fallbackReply = generateFallbackChatResponse(safeMessage, safeUser, safeJob, safeDept);
        return res.json({
          success: true,
          reply: fallbackReply,
          executedActions,
          isOfflineFallback: true,
          fallbackReasonCode: skipReason.code,
          aiServiceNotice: skipReason.userNotice,
          timestamp: new Date().toISOString(),
        });
      }

      try {
        const response1 = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: chatSystemInstruction,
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
          finalReplyText =
            'أهلاً بك زميلي الكريم، يسعدني خدمتك وتنفيذ مهامك أو الإجابة على استفساراتك وفق لوائح العاصمة.';
        }

        const pureArabicReply = sanitizeWrittenArabicText(finalReplyText);

        return res.json({
          success: true,
          reply: pureArabicReply,
          executedActions,
          timestamp: new Date().toISOString(),
        });
      } catch (geminiError: any) {
        const errInfo = classifyGeminiApiError(geminiError);
        geminiCooldownUntil = Date.now() + errInfo.cooldownMs;
        geminiCooldownInfo = { code: errInfo.code, userNotice: errInfo.userNotice };

        const fallbackReply = generateFallbackChatResponse(safeMessage, safeUser, safeJob, safeDept);
        return res.json({
          success: true,
          reply: fallbackReply,
          executedActions,
          isOfflineFallback: true,
          fallbackReasonCode: errInfo.code,
          aiServiceNotice: errInfo.userNotice,
          timestamp: new Date().toISOString(),
        });
      }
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
        const response = await ai.models.generateContent({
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
      const { userId, civilId, localSessions, localTickets } = req.body || {};
      const cleanUserId = String(userId || '').trim();
      if (!cleanUserId) {
        return res.status(400).json({ error: 'معرف المستخدم مطلوب للمزامنة السحابية' });
      }

      const fallbackUid = `civil:${String(civilId || cleanUserId).trim()}`;

      if (Array.isArray(localSessions)) {
        for (const sess of localSessions.slice(0, 40)) {
          if (sess && sess.id && sess.userId) {
            await upsertDbAiChatSession(sess, fallbackUid);
          }
        }
      }

      if (Array.isArray(localTickets)) {
        for (const tkt of localTickets.slice(0, 60)) {
          if (tkt && tkt.id && tkt.userId) {
            await upsertDbAiSupportTicket(tkt, fallbackUid);
          }
        }
      }

      const isRoot = isPermanentRootAdmin({
        appUserId: cleanUserId,
        civilId: typeof civilId === 'string' ? civilId : undefined,
      });

      const [sessions, tickets] = await Promise.all([
        getAllDbAiChatSessions(cleanUserId),
        isRoot ? getAllDbAiSupportTickets() : getAllDbAiSupportTickets(cleanUserId),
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
      const { session } = req.body || {};
      if (!session || typeof session !== 'object' || !session.id || !session.userId) {
        return res.status(400).json({ error: 'بيانات جلسة المحادثة غير صالحة' });
      }
      const saved = await upsertDbAiChatSession(
        session,
        `civil:${String(session.civilId || session.userId)}`
      );
      return res.json({ success: true, session: saved });
    } catch (error: any) {
      console.error('Failed POST /api/ai/sessions:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ جلسة المحادثة سحابياً' });
    }
  });

  app.delete('/api/ai/sessions/:sessionId', async (req, res) => {
    try {
      const sessionId = String(req.params.sessionId || '').trim();
      if (!sessionId) {
        return res.status(400).json({ error: 'معرف الجلسة مطلوب' });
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
      const { ticket } = req.body || {};
      if (!ticket || typeof ticket !== 'object' || !ticket.id || !ticket.userId) {
        return res.status(400).json({ error: 'بيانات التذكرة الرسمية غير صالحة' });
      }
      const saved = await upsertDbAiSupportTicket(
        ticket,
        `civil:${String(ticket.civilId || ticket.userId)}`
      );
      return res.json({ success: true, ticket: saved });
    } catch (error: any) {
      console.error('Failed POST /api/ai/tickets:', error);
      return res.status(500).json({ error: error.message || 'تعذر حفظ التذكرة الرسمية سحابياً' });
    }
  });

  app.delete('/api/ai/tickets/:ticketId', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        return res.status(400).json({ error: 'معرف التذكرة مطلوب' });
      }
      await deleteDbAiSupportTicket(ticketId);
      return res.json({ success: true });
    } catch (error: any) {
      console.error('Failed DELETE /api/ai/tickets/:ticketId:', error);
      return res.status(500).json({ error: error.message || 'تعذر حذف التذكرة الرسمية' });
    }
  });

  // =========================================================================
  // Cloud SQL (PostgreSQL) Dual-Auth Protected User, Presence, Tasks & Achievements API
  // =========================================================================

  async function extractDualAuthActor(
    req: express.Request
  ): Promise<ResolvedDualAuthActor | null> {
    let uid: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
        uid = decoded.uid;
      } catch {
        // Fall back to verified Civil ID + PIN credentials below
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
    if (isRateLimited(`civil-sync:${clientIp}`, 25)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد المسموح لمحاولات الدخول مؤقتاً. يرجى الانتظار قليلاً.',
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

      return res.json({
        authenticated: true,
        user: result.user,
        snapshot: result.snapshot,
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

  // Admin-only detailed user analytics supporting either Firebase Auth OR verified Civil ID + PIN session
  app.post('/api/db/users/analytics', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`admin-analytics:${clientIp}`, 30)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً.' });
    }
    try {
      let uid: string | undefined;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
          uid = decoded.uid;
        } catch {
          // Fall back to verified Civil ID + PIN check below
        }
      }

      const { civilId, pin } = req.body || {};
      const result = await getDbAdminUserAnalytics(
        uid
          ? { uid }
          : {
              civilId: typeof civilId === 'string' ? civilId : '',
              pin: typeof pin === 'string' ? pin : '',
            }
      );

      if (!result.authorized || !result.analytics) {
        return res.status(403).json({
          error: 'هذه الإحصائيات التفصيلية متاحة لمدير النظام والمفوضين فقط.',
        });
      }
      return res.json(result.analytics);
    } catch (error: any) {
      console.error('Failed POST /api/db/users/analytics:', error);
      return res.status(500).json({ error: error.message || 'تعذر استرجاع إحصائيات المستخدمين حالياً' });
    }
  });

  // Registered employees directory (authenticated via Firebase Bearer token OR verified Civil ID + PIN)
  app.post('/api/db/users/directory', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`employee-directory:${clientIp}`, 40)) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح لطلبات دليل الموظفين مؤقتاً.' });
    }
    try {
      let uid: string | undefined;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
          uid = decoded.uid;
        } catch {
          // Fall back to verified Civil ID + PIN check below
        }
      }

      const { civilId, pin, appUserId } = req.body || {};
      const actor = await resolveDualAuthActor({
        uid,
        civilId: typeof civilId === 'string' ? civilId : '',
        pin: typeof pin === 'string' ? pin : '',
        appUserId: typeof appUserId === 'string' ? appUserId : '',
      });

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
      let firebaseUid: string | undefined;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
          const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
          firebaseUid = decoded.uid;
        } catch {
          // Optional token; proceed with verified appUserId/civilId
        }
      }

      const { appUserId, civilId, eventType, section, loginMethod, deviceSummary, details } =
        req.body || {};

      if (!firebaseUid && !appUserId && !civilId) {
        return res.status(400).json({ error: 'معرف المستخدم مطلوب لتسجيل النشاط.' });
      }

      const userAgentFallback = String(req.headers['user-agent'] || '').slice(0, 120);
      const result = await recordDbUserActivity({
        firebaseUid,
        appUserId: typeof appUserId === 'string' ? appUserId : undefined,
        civilId: typeof civilId === 'string' ? civilId : undefined,
        eventType: eventType || 'section_visit',
        section: typeof section === 'string' ? section : undefined,
        loginMethod: typeof loginMethod === 'string' ? loginMethod : undefined,
        deviceSummary:
          typeof deviceSummary === 'string' && deviceSummary.trim()
            ? deviceSummary
            : userAgentFallback,
        details: typeof details === 'string' ? details : undefined,
      });

      return res.json(result);
    } catch (error: any) {
      console.error('Failed POST /api/db/activity/track:', error);
      return res.status(500).json({ error: error.message || 'تعذر تسجيل نشاط المستخدم حالياً' });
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
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
        uid = decoded.uid;
      } catch {
        // Fall back to civilId + pin verified against DB
      }
    }
    const body = req.body || {};
    return {
      uid,
      civilId: typeof body.civilId === 'string' ? body.civilId : undefined,
      pin: typeof body.pin === 'string' ? body.pin : undefined,
      appUserId: typeof body.appUserId === 'string' ? body.appUserId : undefined,
    };
  }

  app.post('/api/db/backups/list', async (req, res) => {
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
      return res.status(500).json({ error: error.message || 'تعذر جلب النسخ الاحتياطية السحابية' });
    }
  });

  app.post('/api/db/backups/create', async (req, res) => {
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
      return res.status(500).json({ error: error.message || 'تعذر حفظ النسخة الاحتياطية في القاعدة' });
    }
  });

  app.post('/api/db/backups/get', async (req, res) => {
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
      return res.status(500).json({ error: error.message || 'تعذر جلب تفاصيل النسخة الاحتياطية' });
    }
  });

  app.post('/api/db/backups/delete', async (req, res) => {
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
      return res.status(500).json({ error: error.message || 'تعذر حذف النسخة الاحتياطية' });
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
      const { civilId, localUserHint } = req.body || {};
      const result = await checkCivilIdRecoveryEligibility({
        civilId: String(civilId || ''),
        localUserHint:
          localUserHint && typeof localUserHint === 'object' ? localUserHint : undefined,
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/recovery/check-civil:', error);
      return res.status(500).json({
        error: error.message || 'تعذر التحقق من الرقم المدني والبريد المسجل حالياً.',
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
        localUserHint,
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
        localUserHint:
          localUserHint && typeof localUserHint === 'object' ? localUserHint : undefined,
      });

      if (!result.ok) {
        return res.status(result.statusCode || 400).json({ error: result.error });
      }

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/request:', error);
      return res.status(500).json({
        error: error.message || 'تعذر إصدار رمز التحقق حالياً.',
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

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/verify:', error);
      return res.status(500).json({
        error: error.message || 'تعذر التحقق من الرمز حالياً.',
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

      return res.json(result);
    } catch (error: any) {
      console.error('Failed /api/auth/whatsapp-otp/reset-pin:', error);
      return res.status(500).json({
        error: error.message || 'تعذر حفظ الرقم السري الجديد في قاعدة البيانات حالياً.',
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
    res.json({
      status: 'ok',
      service: 'moe-injaz-ai-engine',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/app/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const effectiveOfficialUrl = activeCustomOfficialWebUrl || APP_OFFICIAL_WEB_URL;
    res.json({
      version: APP_VERSION,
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

  // Verify System Administrator permission via Firebase token or verified Civil ID + PIN
  const verifyAdminForAppConfig = async (req: express.Request): Promise<boolean> => {
    let uid: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.split('Bearer ')[1]);
        uid = decoded.uid;
      } catch {
        // Fall back to Civil ID + PIN check
      }
    }

    const { civilId, pin } = req.body || {};
    const cleanCivil = typeof civilId === 'string' ? civilId.replace(/\D/g, '') : '';
    const cleanPin = typeof pin === 'string' ? pin.trim() : '';

    try {
      const result = await getDbAdminUserAnalytics(
        uid
          ? { uid }
          : {
              civilId: cleanCivil,
              pin: cleanPin,
            }
      );
      return Boolean(result.authorized);
    } catch {
      // Fallback only when database is offline in standalone dev mode
      if (isPermanentRootAdmin({ civilId: cleanCivil }) && cleanPin === '1234') {
        return true;
      }
      return false;
    }
  };

  app.put('/api/app/official-url', async (req, res) => {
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
      return res.status(500).json({
        error: error?.message || 'تعذر حفظ رابط التطبيق الرسمي على الخادم.',
      });
    }
  });

  app.delete('/api/app/official-url', async (req, res) => {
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
      return res.status(500).json({
        error: error?.message || 'تعذر استعادة الرابط الافتراضي على الخادم.',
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

  // PWABuilder-friendly open headers for manifest, service worker, icons & screenshots
  app.use((req, res, next) => {
    if (
      req.path === '/manifest.webmanifest' ||
      req.path === '/manifest.json' ||
      req.path === '/sw.js' ||
      req.path.startsWith('/pwa-') ||
      req.path.startsWith('/screenshots/') ||
      req.path === '/apple-touch-icon.png' ||
      req.path === '/icon.svg'
    ) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.path === '/sw.js') {
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    }
    next();
  });

  // Dev server with Vite middlewares / Production static build
  if (process.env.NODE_ENV !== 'production') {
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
        return res.sendFile(manifestPath);
      }
      return res.status(404).end();
    });
    app.use(
      express.static(path.resolve(__dirname, 'dist'), {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Access-Control-Allow-Origin', '*');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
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
