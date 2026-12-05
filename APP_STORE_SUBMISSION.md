# دليل رفع تطبيق «إنجـــاز» على Apple App Store

هذا الدليل جاهز بالكامل لرفع تطبيق **إنجـــاز** عبر حسابك في **Apple Developer Program**.

---

## 1. بيانات App Store Connect الجاهزة للنسخ واللصق

| الحقل في App Store Connect | القيمة الجاهزة |
|---|---|
| **Apple Developer Account** | `ahmadq81987@gmail.com` |
| **Bundle ID** | `kw.injaz.alasima` |
| **App Name (العربية)** | `إنجـــاز — المهام والدوام` |
| **App Name (English)** | `Injaz — Tasks & Work Hours` |
| **Subtitle (العربية)** | `حاسبة الدوام المرن والاستئذانات` |
| **Subtitle (English)** | `Flexible Work Hours & Tasks` |
| **Primary Category** | `Productivity` (الإنتاجية) |
| **Secondary Category** | `Utilities` (الأدوات) |
| **Support URL** | `https://ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app/support.html` |
| **Privacy Policy URL** | `https://ais-pre-grevaiqqtcpuqpcfgzppeh-556947663162.europe-west2.run.app/privacy.html` |
| **Age Rating** | `4+` (جميع الإجابات None / No) |
| **Export Compliance** | `No` (تم ضبط `ITSAppUsesNonExemptEncryption = false` تلقائياً) |

### الكلمات المفتاحية (Keywords — أقل من 100 حرف)
- **العربية:** `دوام,بصمة,استئذان,مهام,إنجاز,رزنامة,حاسبة,إجازات,جدول,عمل`
- **English:** `attendance,tasks,work hours,schedule,leaves,calendar,calculator,productivity,injaz`

### الوصف المختصر للترويج (Promotional Text)
- **العربية:**
  > نظّم مهامك اليومية، وتابع بصمة الدوام المرن والعادي وموعد الانصراف المطلوب ورصيد الاستئذان الشهري والرزنامة الدراسية في تطبيق واحد هادئ وسريع.
- **English:**
  > Organize daily tasks, calculate flexible work hours, track monthly permission limits, and follow key calendar dates in one clean productivity workspace.

### الوصف الكامل (Description — العربية)
> **إنجـــاز** هو تطبيق إنتاجي وتنظيمي مستقل مصمم لمساعدة الموظفين والمعلمين على تنظيم مهام العمل اليومية ومتابعة ساعات الدوام والالتزام المهني بسهولة ودقة.
>
> **أبرز المزايا:**
> - **ملخص يومي سريع:** عرض فوري لحالة البصمة اليومية، موعد الانصراف المطلوب، رصيد الاستئذان المتبقي، وأقرب حدث في الرزنامة.
> - **حاسبة الدوام المرن والبصمة:** متابعة دقيقة لأوقات الحضور، نافذة إثبات التواجد، وموعد الانصراف المطلوب مع دعم جداول المراحل التعليمية.
> - **إدارة الاستئذانات الشهرية:** تتبع رصيد الساعات (12 ساعة / 4 مرات شهرياً) مع تنبيهات منظمة.
> - **الرزنامة الدراسية والمواعيد:** استعراض شهري وزمني لأبرز المحطات والاختبارات والعطل.
> - **المهام والإنجازات المهنية:** تسجيل المهام اليومية وتوثيق الإنجازات وإصدار التقارير الشهرية.
> - **الأرشيف والنشرات:** حفظ واستعراض الوثائق والنشرات المرجعية مع بحث فوري.
>
> *ملاحظة:* هذا التطبيق أداة تنظيمية وإنتاجية مستقلة ولا يمثل أي جهة حكومية.

### الوصف الكامل (Description — English)
> **Injaz** is an independent productivity and schedule-management app designed to help employees and educators organize daily tasks, track flexible work hours, manage monthly permission balances, and stay on top of important calendar dates.
>
> **Key Features:**
> - **Daily Quick Summary:** View today's check-in status, required departure time, remaining monthly permission hours, and upcoming calendar events at a glance.
> - **Flexible Work Hours & Attendance Calculator:** Accurate calculation of arrival grace periods, presence proof windows, and required departure times.
> - **Monthly Permissions Tracker:** Monitor used and remaining monthly permission hours and requests cleanly.
> - **Academic Calendar & Milestones:** Interactive monthly calendar, timeline view, and upcoming dates.
> - **Tasks, Achievements & Reports:** Track daily work tasks, document achievements, and export clean summaries.
>
> *Disclaimer:* Injaz is an independent personal productivity utility and is not affiliated with or endorsed by any government agency.

---

## 2. ملاحظات لفريق مراجعة Apple (App Review Notes)

انسخ النص التالي وضعه في خانة **Notes** داخل قسم **App Review Information**:

```text
Thank you for reviewing Injaz.
1. Independent Utility Disclaimer: This app is an independent productivity and work-hours calculator tool for personal and professional organization. It does not represent any government agency.
2. Sign-In & Demo Access: The app supports Sign in with Apple, Sign in with Google, and standard ID/PIN login, plus quick guest/demo access for testing all features.
3. In-App Account Deletion (Guideline 5.1.1v): Signed-in users can permanently delete their account and all associated cloud/local data directly inside the app via: Profile (Edit Profile) -> Delete Account Permanently.
4. Privacy & Support URLs are live and publicly accessible in both Arabic and English.
```

---

## 3. قائمة التحقق من جاهزية التطبيق لمتطلبات Apple

- [x] **تسجيل الدخول بحساب Apple (Guideline 4.8):** متوفر ومفعل في شاشة تسجيل الدخول بجانب Google.
- [x] **حذف الحساب من داخل التطبيق (Guideline 5.1.1v):** متوفر في `تعديل الملف الشخصي ← حذف الحساب والبيانات نهائياً`.
- [x] **صفحة سياسة الخصوصية (عربي/إنجليزي):** متاحة على `/privacy.html` مع إخلاء مسؤولية واضح.
- [x] **صفحة الدعم الفني (عربي/إنجليزي):** متاحة على `/support.html`.
- [x] **ملف تغليف Capacitor iOS:** جاهز في `capacitor.config.ts` بمعرف `kw.injaz.alasima`.
- [x] **ملف البناء السحابي Codemagic:** جاهز في `codemagic.yaml` للرفع المباشر إلى TestFlight دون الحاجة لجهاز Mac.

---

## 4. خطوات البناء والرفع إلى App Store Connect

### المسار الأول: إذا كان لديك جهاز Mac مع Xcode
1. أنشئ **Bundle ID** باسم `kw.injaz.alasima` داخل حسابك في `developer.apple.com` (مع تفعيل قدرة **Sign in with Apple**).
2. أنشئ تطبيقاً جديداً في `appstoreconnect.apple.com` بنفس الـ Bundle ID (`kw.injaz.alasima`).
3. شغّل الأوامر التالية في مجلد المشروع على جهاز Mac:
   ```bash
   npm install
   npm run build
   npm run ios:init
   npm run ios:open
   ```
4. داخل **Xcode**:
   - اختر هدف **App** ← تبويب **Signing & Capabilities** ← اختر فريق حساب المطور الخاص بك (**Team**)، وأضف **Sign in with Apple**.
   - أضف أيقونة `1024×1024` (مأخوذة من `public/pwa-512x512.png`) في `Assets.xcassets → AppIcon`.
   - من القائمة العلوية اختر: **Product → Archive** ← ثم **Distribute App → App Store Connect → Upload**.
5. بعد وصول النسخة إلى **TestFlight** (خلال 10–15 دقيقة)، اخترها داخل صفحة التطبيق في **App Store Connect**، أضف لقطات الشاشة (Screenshots)، ثم اضغط **Submit for Review**.

### المسار الثاني: إذا لم يتوفر لديك جهاز Mac (عبر Codemagic السحابي)
1. ارفع هذا المشروع إلى مستودع خاص على **GitHub**.
2. سجّل الدخول إلى `codemagic.io` واربط المستودع.
3. من إعدادات Codemagic أضف ربط **App Store Connect API Key** باسم `InjazAppStoreConnect` (يتم إنشاؤه من `App Store Connect → Users and Access → Integrations → Keys`).
4. اضغط **Start new build** واختر المسار `ios-app-store-release` — سيقوم Codemagic تلقائياً ببناء التطبيق وتوقيعه بشهادة Apple ورفعه مباشرة إلى **TestFlight / App Store Connect**.
