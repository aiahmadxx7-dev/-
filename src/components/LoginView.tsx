/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, SavedLoginCredential, AppLoginMethod } from '../types.ts';
import {
  LogIn,
  UserPlus,
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  KeyRound,
  Sparkles,
  AlertCircle,
  Globe,
  CheckCircle2,
  Check,
  Building2,
  Phone,
  Mail,
  Zap,
  Trash2,
  UserCheck,
  Briefcase,
  ArrowRight,
  Shield,
  Clock,
  RotateCcw,
  Copy,
  Smartphone,
  Key,
  HelpCircle,
  CheckCheck,
  Send,
  MessageSquare,
  Bell,
  ExternalLink,
  X,
  RefreshCw,
  MessageCircle,
  Search,
} from 'lucide-react';
import {
  getSavedLoginCredentials,
  saveLoginCredentials,
  removeSavedLoginCredential,
  checkUserUniqueness,
  isCivilIdTaken,
  isUserNameTaken,
  updateUserProfile,
  cleanExactFullName,
  normalizeKuwaitCivilId,
  isValidKuwaitCivilId,
  getNamePartCount,
  findUserByExactNameOrCivilId,
  findUserByLoginIdentifier,
  convertArabicDigitsToEnglish,
  hydrateFromCloudSnapshot,
  getPresenceLogs,
  getTasks,
  getTeacherTasks,
  getAchievements,
  getAiChatSessions,
  getSupportTickets,
  getUsers,
} from '../utils/storage.ts';
import {
  signInWithGooglePopup,
  signInWithApplePopup,
  consumePendingOAuthRedirectResult,
  syncGoogleSessionWithDb,
  syncCivilPinSessionWithDb,
  fetchCloudBootstrap,
  setActiveCloudSessionCredentials,
  checkCloudUserUniqueness,
  registerCloudUser,
  isGoogleSessionActive,
  requestWhatsAppOtpChallenge,
  verifyWhatsAppOtpChallenge,
  resetPinWithWhatsAppToken,
  checkCivilIdRecoveryAccount,
  CivilIdRecoveryLookupResponse,
} from '../lib/cloudSync.ts';
import { isRevokedDemoCivilId } from '../utils/identity.ts';
import { MinistryOfEducationLogo } from './MinistryOfEducationLogo.tsx';
import { APP_RELEASE_TAG } from '../utils/appVersion.ts';
import {
  QuickShareLinkType,
  buildQuickShareWebLink,
  buildQuickWhatsAppShareMessage,
  buildWhatsAppShareHref,
  useOfficialWebUrl,
} from '../utils/appLinks.ts';
import { performFullAppUpdate } from '../utils/appUpdate.ts';

interface LoginViewProps {
  users: UserProfile[];
  onLoginSuccess: (
    user: UserProfile,
    loginMethod?: AppLoginMethod,
    rememberSession?: boolean
  ) => void;
  onRegisterUser: (
    newUser: Omit<UserProfile, 'id'> & { id?: string },
    options?: { linkCurrentGoogleAccount?: boolean; skipCloudPush?: boolean }
  ) => void;
  onCloudSnapshotSynced?: () => void;
  onOpenAppIcon?: () => void;
  onOpenShareLink?: () => void;
  onOpenCopyright?: () => void;
  onOpenPrivacy?: () => void;
  onUpdateApp?: () => void;
  isUpdatingApp?: boolean;
}

// Delivery Channel Type for One-Time Password (defaults to Email)
export type OtpDeliveryChannel = 'email' | 'whatsapp' | 'phone';

// Gentle audio chime for OTP reception / validation (Web Audio API)
const playChimeTone = () => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Ignore if blocked by browser policy
  }
};

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  onLoginSuccess,
  onRegisterUser,
  onCloudSnapshotSynced,
  onOpenAppIcon,
  onOpenShareLink,
  onOpenCopyright,
  onOpenPrivacy,
  onUpdateApp,
  isUpdatingApp = false,
}) => {
  const officialWebUrl = useOfficialWebUrl();
  // Official Web Link Copy & Pre-Login App Update State
  const [loginQuickLinkType, setLoginQuickLinkType] = useState<QuickShareLinkType>('home');
  const [copiedOfficialWebUrl, setCopiedOfficialWebUrl] = useState(false);
  const [isUpdatingWebVersion, setIsUpdatingWebVersion] = useState(false);
  const [localUpdateMessage, setLocalUpdateMessage] = useState<string | null>(null);

  const activeLoginQuickUrl = buildQuickShareWebLink({
    baseUrl: officialWebUrl,
    linkType: loginQuickLinkType,
  });

  const handleCopyOfficialWebUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(activeLoginQuickUrl).then(() => {
        setCopiedOfficialWebUrl(true);
        setTimeout(() => setCopiedOfficialWebUrl(false), 2200);
      });
    }
  };

  const handleLoginScreenAppUpdate = async () => {
    if (isUpdatingWebVersion) return;
    setIsUpdatingWebVersion(true);
    setLocalUpdateMessage('جاري فحص الإصدار وتفريغ الكاش ومزامنة التطبيق...');
    try {
      const result = await performFullAppUpdate({
        onRefreshLocalData: onCloudSnapshotSynced,
        forceReloadOnSuccess: true,
      });
      setLocalUpdateMessage(result.message);
      if (result.shouldReload) {
        setTimeout(() => {
          window.location.reload();
        }, 900);
      } else {
        setIsUpdatingWebVersion(false);
      }
    } catch {
      setLocalUpdateMessage('تم تحديث البيانات، جاري إعادة التحميل...');
      setTimeout(() => {
        window.location.reload();
      }, 650);
    }
  };

  // Navigation Modes: 'login' | 'register' | 'forgot_password'
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot_password'>('login');

  // In Login Mode: 'pin' (Direct PIN) vs 'otp' (Passwordless OTP via Email, WhatsApp, or SMS)
  const [loginMethod, setLoginMethod] = useState<'pin' | 'otp'>('pin');

  // OTP Delivery Channel Selection: 'email' (Primary), 'whatsapp' (Alternative), or 'phone' (SMS)
  const [otpChannel, setOtpChannel] = useState<OtpDeliveryChannel>('email');

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Google / Apple Sign-In & Civil ID Linking state
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);
  const [pendingGoogleLink, setPendingGoogleLink] = useState<{
    email: string;
    suggestedName: string;
    uid: string;
  } | null>(null);
  const [linkCivilId, setLinkCivilId] = useState('');
  const [linkPin, setLinkPin] = useState('');
  const [isLinkingCivil, setIsLinkingCivil] = useState(false);
  const [linkGoogleDuringRegister, setLinkGoogleDuringRegister] = useState(false);
  const [isSubmittingRegister, setIsSubmittingRegister] = useState(false);
  const [isSubmittingLogin, setIsSubmittingLogin] = useState(false);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regJobTitle, setRegJobTitle] = useState('');
  const [regDepartment, setRegDepartment] = useState('');
  const [regCivilId, setRegCivilId] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regAvatarColor, setRegAvatarColor] = useState('bg-emerald-600');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [cloudRegConflict, setCloudRegConflict] = useState<{
    field?: 'name' | 'civilId' | 'both';
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (authMode !== 'register') {
      setCloudRegConflict(null);
      return;
    }
    const cleanName = cleanExactFullName(regName);
    const cleanCivil = normalizeKuwaitCivilId(regCivilId);
    const shouldCheckName = getNamePartCount(cleanName) >= 3;
    const shouldCheckCivil = isValidKuwaitCivilId(cleanCivil);
    if (!shouldCheckName && !shouldCheckCivil) {
      setCloudRegConflict(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await checkCloudUserUniqueness(
        shouldCheckName ? cleanName : '',
        shouldCheckCivil ? cleanCivil : ''
      );
      if (cancelled || !res) return;
      if (!res.valid) {
        setCloudRegConflict({ field: res.field, error: res.error });
      } else {
        setCloudRegConflict(null);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [authMode, regName, regCivilId]);

  // Forgot Password / Identity Verification OTP Flow States
  // Steps: 'identify' (enter Civil ID & matching Email or Phone) -> 'otp_verify' (6-digit OTP) -> 'new_pin' (set new PIN)
  const [forgotStep, setForgotStep] = useState<'identify' | 'otp_verify' | 'new_pin'>('identify');
  const [forgotCivilId, setForgotCivilId] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotWhatsappPhone, setForgotWhatsappPhone] = useState('');
  const [recoveryLookupResult, setRecoveryLookupResult] =
    useState<CivilIdRecoveryLookupResponse | null>(null);
  const [isCheckingRecoveryAccount, setIsCheckingRecoveryAccount] = useState<boolean>(false);
  const [targetOtpUser, setTargetOtpUser] = useState<UserProfile | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [verifiedResetToken, setVerifiedResetToken] = useState<string | null>(null);
  const [whatsappDispatchUrl, setWhatsappDispatchUrl] = useState<string>('');
  const [wasSentViaApi, setWasSentViaApi] = useState<boolean>(false);
  const [maskedOtpPhone, setMaskedOtpPhone] = useState<string>('');
  const [maskedOtpEmail, setMaskedOtpEmail] = useState<string>('');
  const [isRequestingOtp, setIsRequestingOtp] = useState<boolean>(false);
  const [isSavingNewPin, setIsSavingNewPin] = useState<boolean>(false);

  // OTP Active Verification States
  const [otpCode, setOtpCode] = useState<string>('');
  const [otpInputs, setOtpInputs] = useState<string[]>(['', '', '', '', '', '']);
  const [otpCountdown, setOtpCountdown] = useState<number>(60);
  const [canResend, setCanResend] = useState<boolean>(false);
  const [otpValiditySeconds, setOtpValiditySeconds] = useState<number>(300);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState<boolean>(false);
  const [copiedOtp, setCopiedOtp] = useState<boolean>(false);

  // Purpose of active OTP session: 'login_2fa' (instant login) vs 'forgot_pin' (reset PIN)
  const [otpPurpose, setOtpPurpose] = useState<'login_2fa' | 'forgot_pin'>('forgot_pin');

  // New PIN States
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // OTP input element references
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Saved credentials state (manual one-click access only — auto-login disabled)
  const userEditedRef = useRef<boolean>(false);
  const [savedCredentials, setSavedCredentials] = useState<SavedLoginCredential[]>(() =>
    getSavedLoginCredentials()
  );
  const [rememberCredentials, setRememberCredentials] = useState<boolean>(() => {
    try {
      const creds = getSavedLoginCredentials();
      return creds.length > 0 && localStorage.getItem('masari_remember_login_v1') === 'true';
    } catch {
      return false;
    }
  });

  // Guarantee Civil ID and PIN fields open completely empty and clear any aggressive browser autofill
  useEffect(() => {
    userEditedRef.current = false;
    setIdentifier('');
    setPin('');
    const clearTimer = setTimeout(() => {
      if (!userEditedRef.current) {
        setIdentifier('');
        setPin('');
      }
    }, 150);
    return () => clearTimeout(clearTimer);
  }, []);

  // Refresh saved credentials without triggering any automatic login
  useEffect(() => {
    const creds = getSavedLoginCredentials();
    setSavedCredentials(creds);
  }, [users]);

  // OTP Countdown & validity tick
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    const isOtpActive =
      (authMode === 'forgot_password' && forgotStep === 'otp_verify') ||
      (authMode === 'login' && loginMethod === 'otp' && forgotStep === 'otp_verify');

    if (isOtpActive) {
      interval = setInterval(() => {
        setOtpCountdown((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });

        setOtpValiditySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [authMode, loginMethod, forgotStep]);

  // Focus the first OTP input box when reaching the OTP verify step
  useEffect(() => {
    const isOtpActive =
      (authMode === 'forgot_password' && forgotStep === 'otp_verify') ||
      (authMode === 'login' && loginMethod === 'otp' && forgotStep === 'otp_verify');

    if (isOtpActive) {
      const timer = setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [authMode, loginMethod, forgotStep]);

  const showNotice = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  const handleQuickLogin = async (cred: SavedLoginCredential) => {
    if (isRevokedDemoCivilId(cred.civilId)) {
      removeSavedLoginCredential(cred.civilId);
      setSavedCredentials(getSavedLoginCredentials());
      setErrorMsg('تم إلغاء هذا الرقم المدني من تسجيل الدخول.');
      return;
    }

    setErrorMsg(null);
    setIsSubmittingLogin(true);
    try {
      const cloudAuth = await syncCivilPinSessionWithDb({
        identifier: cred.civilId,
        pin: cred.pin || '1234',
        localPresence: getPresenceLogs(),
        localTasks: getTasks(),
        localTeacherTasks: getTeacherTasks(),
        localAchievements: getAchievements(),
        localAiSessions: getAiChatSessions(),
        localSupportTickets: getSupportTickets(),
      });

      if (cloudAuth.authenticated && cloudAuth.user) {
        if (cloudAuth.snapshot) {
          hydrateFromCloudSnapshot(cloudAuth.snapshot);
          onCloudSnapshotSynced?.();
        }
        saveLoginCredentials(cloudAuth.user, cloudAuth.user.pin || cred.pin, false);
        setSavedCredentials(getSavedLoginCredentials());
        onLoginSuccess(cloudAuth.user, 'quick_login', true);
        return;
      }

      if (!cloudAuth.networkError) {
        setIdentifier(cred.civilId);
        setPin('');
        setErrorMsg(cloudAuth.error || 'يرجى إدخال الرمز السري المحدّث لتسجيل الدخول.');
        return;
      }

      // Offline fallback when server is unreachable
      const foundUser = users.find(
        (u) =>
          normalizeKuwaitCivilId(u.civilId) === normalizeKuwaitCivilId(cred.civilId) &&
          !isRevokedDemoCivilId(u.civilId)
      );
      if (foundUser) {
        setActiveCloudSessionCredentials({
          appUserId: foundUser.id,
          civilId: foundUser.civilId,
          pin: cred.pin || foundUser.pin || '1234',
        });
        saveLoginCredentials(foundUser, cred.pin, false);
        onLoginSuccess(foundUser, 'quick_login', true);
      } else {
        setIdentifier(cred.civilId);
        setPin('');
      }
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  const handleRemoveSavedCredential = (civilId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    removeSavedLoginCredential(civilId);
    const updated = getSavedLoginCredentials();
    setSavedCredentials(updated);
    if (identifier === civilId) {
      setIdentifier('');
      setPin('');
    }
    showNotice('تم حذف الحساب المحفوظ من هذا الجهاز.');
  };

  const avatarColors = [
    { label: 'أخضر وزاري', value: 'bg-emerald-600' },
    { label: 'أزرق كويتي', value: 'bg-blue-600' },
    { label: 'نيلي ملكي', value: 'bg-indigo-600' },
    { label: 'فيروزي بحري', value: 'bg-teal-600' },
    { label: 'عنبري ذهبي', value: 'bg-amber-600' },
    { label: 'رمادي حجري', value: 'bg-slate-700' },
  ];

  const normalizeLocalKuwaitDigits = (raw?: string) => {
    let digits = (raw || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length === 8) return `965${digits}`;
    return digits;
  };

  const doLocalEmailsMatch = (stored?: string, entered?: string) => {
    const a = (stored || '').trim().toLowerCase();
    const b = (entered || '').trim().toLowerCase();
    if (!a || !b) return false;
    return a === b;
  };

  const isValidLocalEmail = (raw?: string) => {
    const val = (raw || '').trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
  };

  const doLocalPhonesMatch = (stored?: string, entered?: string) => {
    const rawDigits = (entered || '').replace(/\D/g, '');
    if (rawDigits.length < 8) return false;
    const normA = normalizeLocalKuwaitDigits(stored);
    const normB = normalizeLocalKuwaitDigits(entered);
    if (!normA || !normB) return false;
    return normA === normB || normA.slice(-8) === normB.slice(-8);
  };

  const buildLocalWhatsAppLink = (phoneRaw: string, userName: string, code: string) => {
    const digits = normalizeLocalKuwaitDigits(phoneRaw) || '96599881234';
    const actionLabel =
      otpPurpose === 'login_2fa' ? 'تسجيل الدخول المباشر' : 'استعادة وتعيين الرقم السري (PIN)';
    const textBody =
      `*العاصمة*\n` +
      `*منظومة إنجاز الإلكترونية*\n\n` +
      `مرحباً بك زميلنا: *${userName}*\n` +
      `رمز التحقق لمرة واحدة (OTP) الخاص بطلب *${actionLabel}* هو:\n\n` +
      `*${code}*\n\n` +
      `صلاحية الرمز: 5 دقائق.\n` +
      `لا تشارك هذا الرمز السري مع أي طرف حفاظاً على أمان حسابك الوظيفي.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(textBody)}`;
  };

  const getChannelArabicLabel = (ch: OtpDeliveryChannel) => {
    if (ch === 'email') return 'البريد الإلكتروني المسجل';
    if (ch === 'whatsapp') return 'رسالة واتساب (WhatsApp)';
    return 'رسالة نصية (SMS)';
  };

  // Check Civil ID in database and verify registered Email existence before dispatching SMTP OTP
  const handleCheckCivilIdForRecovery = async (): Promise<boolean> => {
    setErrorMsg(null);
    const cleanCiv = (authMode === 'forgot_password' ? forgotCivilId : identifier)
      .replace(/\D/g, '')
      .trim();

    if (isRevokedDemoCivilId(cleanCiv)) {
      setErrorMsg(
        'تم إلغاء هذا الرقم المدني من تسجيل الدخول. يرجى استخدام رقمك المدني الفعلي أو إنشاء حساب موظف جديد.'
      );
      return false;
    }

    if (cleanCiv.length !== 12) {
      setErrorMsg('يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً بدقة.');
      return false;
    }

    const localFound = users.find(
      (u) =>
        (u.civilId && u.civilId.replace(/\D/g, '') === cleanCiv) ||
        (u.employeeNumber && u.employeeNumber.replace(/\D/g, '') === cleanCiv)
    );

    setIsCheckingRecoveryAccount(true);
    try {
      const lookup = await checkCivilIdRecoveryAccount({
        civilId: cleanCiv,
        localUserHint: localFound,
      });
      setRecoveryLookupResult(lookup);
      if (lookup.hasRegisteredEmail) {
        showNotice('تم التحقق من الرقم المدني والعثور على بريد إلكتروني مسجل. يمكنك إرسال الرمز الآن.');
      } else {
        showNotice('تم العثور على الحساب دون بريد إلكتروني موثق — تتوفر الاستعادة عبر واتساب أو SMS.');
      }
      return true;
    } catch (err: any) {
      // Offline PWA fallback using locally stored user records
      if (err instanceof TypeError && localFound) {
        const cleanStoredEmail = (localFound.email || '').trim().toLowerCase();
        const isPlaceholder = cleanStoredEmail === `${cleanCiv}@moe.edu.kw`;
        const hasRealEmail = isValidLocalEmail(cleanStoredEmail) && !isPlaceholder;
        const hasPhone = (localFound.phone || '').replace(/\D/g, '').length >= 8;
        setRecoveryLookupResult({
          ok: true,
          found: true,
          hasRegisteredEmail: hasRealEmail,
          isDefaultMinistryEmail: isPlaceholder,
          maskedEmail: isValidLocalEmail(cleanStoredEmail) ? maskEmail(cleanStoredEmail) : null,
          hasRegisteredPhone: hasPhone,
          maskedPhone: hasPhone ? maskPhone(localFound.phone) : null,
          smtpConfigured: false,
          userSummary: {
            id: localFound.id,
            name: localFound.name,
            civilId: localFound.civilId,
            jobTitle: localFound.jobTitle,
            department: localFound.department,
            avatarColor: localFound.avatarColor || 'bg-emerald-600',
          },
        });
        return true;
      }

      setRecoveryLookupResult(null);
      setErrorMsg(
        err?.message || 'تعذر العثور على هذا الرقم المدني في قاعدة البيانات. تأكد من الرقم وأعد المحاولة.'
      );
      return false;
    } finally {
      setIsCheckingRecoveryAccount(false);
    }
  };

  // Issue or Re-issue OTP Challenge via Cloud SQL + SMTP Email / WhatsApp Gateway (with offline PWA fallback)
  const issueOtpChallenge = async (
    channelToUse: OtpDeliveryChannel = otpChannel,
    options?: { isChannelSwitch?: boolean; overrideTicketToken?: string }
  ) => {
    setErrorMsg(null);
    const cleanCiv = (authMode === 'forgot_password' ? forgotCivilId : identifier)
      .replace(/\D/g, '')
      .trim();
    const cleanEmail = forgotEmail.trim().toLowerCase();
    const cleanPhone = forgotWhatsappPhone.trim();
    const activeTicketToken =
      options?.overrideTicketToken ||
      (recoveryLookupResult?.userSummary?.civilId === cleanCiv
        ? recoveryLookupResult.recoveryTicketToken
        : undefined);
    const hasEmail = isValidLocalEmail(cleanEmail);
    const hasPhone = cleanPhone.replace(/\D/g, '').length >= 8;
    const hasLookupTicket = Boolean(activeTicketToken);

    if (isRevokedDemoCivilId(cleanCiv)) {
      setErrorMsg(
        'تم إلغاء هذا الرقم المدني من تسجيل الدخول. يرجى استخدام رقمك المدني الفعلي أو إنشاء حساب موظف جديد.'
      );
      return false;
    }

    if (cleanCiv.length !== 12) {
      setErrorMsg('يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً بدقة.');
      return false;
    }

    if (channelToUse === 'email') {
      if (!hasLookupTicket && !hasEmail && !(options?.isChannelSwitch && hasPhone)) {
        setErrorMsg('يرجى التحقق من الرقم المدني والبريد الإلكتروني المسجل أولاً قبل إرسال الرمز.');
        return false;
      }
    } else if (!hasLookupTicket && !hasPhone && !(options?.isChannelSwitch && hasEmail)) {
      setErrorMsg('يرجى إدخال رقم هاتف الواتساب المسجل بالحساب (8 أرقام كويتية على الأقل) لمطابقة الهوية.');
      return false;
    }

    const localFound = users.find(
      (u) =>
        (u.civilId && u.civilId.replace(/\D/g, '') === cleanCiv) ||
        (u.employeeNumber && u.employeeNumber.replace(/\D/g, '') === cleanCiv)
    );

    setIsRequestingOtp(true);
    try {
      const res = await requestWhatsAppOtpChallenge({
        civilId: cleanCiv,
        email: cleanEmail || undefined,
        whatsappPhone: cleanPhone || undefined,
        recoveryTicketToken: activeTicketToken,
        channel: channelToUse,
        purpose: otpPurpose,
        localUserHint: localFound,
      });

      const summary = res.userSummary;
      const resolvedUser: UserProfile = localFound
        ? {
            ...localFound,
            id: summary?.id || localFound.id,
            name: summary?.name || localFound.name,
            civilId: summary?.civilId || localFound.civilId,
            jobTitle: summary?.jobTitle || localFound.jobTitle,
            avatarColor: summary?.avatarColor || localFound.avatarColor,
          }
        : {
            id: summary?.id || `user_${Date.now()}`,
            name: summary?.name || 'موظف بالعاصمة',
            civilId: summary?.civilId || cleanCiv,
            employeeNumber: summary?.civilId || cleanCiv,
            jobTitle: summary?.jobTitle || 'موظف',
            department: 'العاصمة',
            email: cleanEmail || `${cleanCiv}@moe.edu.kw`,
            phone: cleanPhone,
            avatarColor: summary?.avatarColor || 'bg-emerald-600',
            joinDate: new Date().toISOString().split('T')[0],
            role: 'employee',
          };

      setTargetOtpUser(resolvedUser);
      setActiveChallengeId(res.challengeId || null);
      setVerifiedResetToken(null);
      setWasSentViaApi(Boolean(res.sentAutomatically));
      setWhatsappDispatchUrl(res.whatsappUrl || '');
      setOtpCode(res.directVerifyCode || '');
      setMaskedOtpPhone(res.maskedPhone || maskPhone(resolvedUser.phone));
      setMaskedOtpEmail(res.maskedEmail || maskEmail(resolvedUser.email));
      setOtpInputs(['', '', '', '', '', '']);
      setOtpCountdown(60);
      setOtpValiditySeconds(res.expiresInSeconds || 300);
      setCanResend(false);
      setForgotStep('otp_verify');
      playChimeTone();

      if (channelToUse === 'email') {
        if (res.sentAutomatically) {
          showNotice('تم إرسال رمز التحقق بنجاح عبر خدمة SMTP إلى بريدك الإلكتروني المسجل.');
        } else {
          showNotice('تم إصدار رمز التحقق عبر معاينة البريد الفورية الاحتياطية.');
        }
      } else if (res.sentAutomatically) {
        showNotice('تم إرسال رمز التحقق تلقائياً عبر بوابة واتساب إلى رقمك المسجل.');
      } else {
        showNotice(`تمت مطابقة الهوية وإصدار رمز التحقق عبر ${getChannelArabicLabel(channelToUse)}.`);
      }
      return true;
    } catch (err: any) {
      // Only fall back to local offline verification if network fetch itself failed
      if (err instanceof TypeError && localFound) {
        const offlineVerified =
          recoveryLookupResult?.found && recoveryLookupResult.userSummary?.civilId === cleanCiv;
        if (!offlineVerified) {
          if (channelToUse === 'email') {
            if (hasEmail && !doLocalEmailsMatch(localFound.email, cleanEmail)) {
              setErrorMsg(
                'البريد الإلكتروني المدخل غير مطابق للبريد الإلكتروني المسجل لهذا الرقم المدني في الملف الوظيفي.'
              );
              return false;
            }
          } else if (hasPhone && !doLocalPhonesMatch(localFound.phone, cleanPhone)) {
            setErrorMsg(
              'رقم هاتف الواتساب المدخل غير مطابق للرقم المسجل لهذا الرقم المدني في الملف الوظيفي.'
            );
            return false;
          }
        }

        const localCode = Math.floor(100000 + Math.random() * 900000).toString();
        setTargetOtpUser(localFound);
        setActiveChallengeId(null);
        setVerifiedResetToken(null);
        setWasSentViaApi(false);
        setOtpCode(localCode);
        setWhatsappDispatchUrl(
          buildLocalWhatsAppLink(localFound.phone || cleanPhone, localFound.name, localCode)
        );
        setMaskedOtpPhone(maskPhone(localFound.phone));
        setMaskedOtpEmail(maskEmail(localFound.email));
        setOtpInputs(['', '', '', '', '', '']);
        setOtpCountdown(60);
        setOtpValiditySeconds(300);
        setCanResend(false);
        setForgotStep('otp_verify');
        playChimeTone();
        showNotice(
          channelToUse === 'email'
            ? 'تمت مطابقة الهوية محلياً وتجهيز رسالة التحقق البريدية.'
            : 'تم إصدار رمز التحقق محلياً وتجهيز رسالة واتساب المباشرة.'
        );
        return true;
      }

      setErrorMsg(
        err?.message ||
          (channelToUse === 'email'
            ? 'تعذر التحقق وإصدار الرمز عبر البريد. تأكد من الرقم المدني والبريد المسجل.'
            : 'تعذر التحقق وإصدار الرمز. تأكد من الرقم المدني ورقم الواتساب المسجل.')
      );
      return false;
    } finally {
      setIsRequestingOtp(false);
    }
  };

  // Switch Delivery Channel (Email <-> WhatsApp <-> SMS) and re-issue OTP
  const handleSwitchChannel = async (newChannel: OtpDeliveryChannel) => {
    if (newChannel === otpChannel || isRequestingOtp) return;
    const previousChannel = otpChannel;
    setOtpChannel(newChannel);
    const ok = await issueOtpChallenge(newChannel, { isChannelSwitch: true });
    if (!ok) {
      setOtpChannel(previousChannel);
    }
  };

  // Start Self-Service Forgot PIN / Account Recovery Flow (Civil ID -> Registered Email Check -> SMTP OTP)
  const handleStartForgotPassword = () => {
    setErrorMsg(null);
    const resolvedFromInput = findUserByLoginIdentifier(identifier, users).user;
    const cleanCurrentId =
      resolvedFromInput?.civilId || normalizeKuwaitCivilId(identifier);
    setForgotCivilId(cleanCurrentId);
    setForgotEmail('');
    setForgotWhatsappPhone('');
    setRecoveryLookupResult(null);
    setOtpChannel('email');
    setForgotStep('identify');
    setOtpPurpose('forgot_pin');
    setNewPin('');
    setConfirmNewPin('');
    setAuthMode('forgot_password');
  };

  // Start Instant Passwordless OTP Login (Defaults to Email OTP)
  const handleStartPasswordlessOtpLogin = () => {
    setErrorMsg(null);
    const resolvedFromInput = findUserByLoginIdentifier(identifier, users).user;
    if (resolvedFromInput?.civilId && normalizeKuwaitCivilId(identifier).length !== 12) {
      setIdentifier(resolvedFromInput.civilId);
    }
    setForgotEmail('');
    setForgotWhatsappPhone('');
    setRecoveryLookupResult(null);
    setOtpChannel('email');
    setLoginMethod('otp');
    setForgotStep('identify');
    setOtpPurpose('login_2fa');
  };

  // Step 1 Submit: When Email channel -> check Civil ID first if not checked yet, else send OTP; WhatsApp/SMS sends directly
  const handleRequestOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCiv = (authMode === 'forgot_password' ? forgotCivilId : identifier)
      .replace(/\D/g, '')
      .trim();

    if (otpChannel === 'email') {
      if (!recoveryLookupResult || recoveryLookupResult.userSummary?.civilId !== cleanCiv) {
        await handleCheckCivilIdForRecovery();
        return;
      }
      if (recoveryLookupResult.hasRegisteredEmail) {
        await issueOtpChallenge('email');
      }
      return;
    }

    await issueOtpChallenge(otpChannel);
  };

  // Open Native SMS App on Mobile Device (when SMS channel is chosen)
  const handleOpenNativeSmsOtp = () => {
    if (!otpCode) return;
    const rawNumber = forgotWhatsappPhone || targetOtpUser?.phone || '+96599881234';
    const cleanNumber = rawNumber.replace(/[^\d+]/g, '');
    const body = `العاصمة - منظومة إنجاز: رمز التحقق (OTP) الخاص بك هو: ${otpCode}`;
    window.location.href = `sms:${cleanNumber}?body=${encodeURIComponent(body)}`;
  };

  // Trigger Native Web Push / Mobile Device Notification
  const handleSendDevicePushNotification = () => {
    if (!otpCode) {
      showNotice('تم إرسال الرمز مباشرة إلى تطبيق واتساب على رقمك المسجل.');
      return;
    }
    if (!('Notification' in window)) {
      showNotice('متصفحك الحالي لا يدعم إشعارات النظام المباشرة.');
      return;
    }
    if (Notification.permission === 'granted') {
      try {
        new Notification('العاصمة - منظومة إنجاز', {
          body: `رمز التحقق لمرة واحدة (OTP) هو: ${otpCode} (صالح لمدة 5 دقائق)`,
          icon: '/assets/aistudio/______________50906eb8.jpeg',
        });
        showNotice('تم إرسال إشعار فوري برمز التحقق إلى شاشة جهازك.');
      } catch {
        showNotice(`رمز التحقق الخاص بك هو: ${otpCode}`);
      }
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((perm) => {
        if (perm === 'granted') {
          try {
            new Notification('العاصمة - منظومة إنجاز', {
              body: `رمز التحقق لمرة واحدة (OTP) هو: ${otpCode}`,
              icon: '/assets/aistudio/______________50906eb8.jpeg',
            });
            showNotice('تم إرسال إشعار فوري برمز التحقق إلى شاشة جهازك.');
          } catch {
            showNotice(`رمز التحقق الخاص بك هو: ${otpCode}`);
          }
        } else {
          showNotice('يرجى السماح بالإشعارات من المتصفح أو استلام الرمز عبر واتساب.');
        }
      });
    } else {
      showNotice('يرجى استخدام زر فتح واتساب لاستلام رسالة رمز التحقق مباشرة.');
    }
  };

  // Handle OTP digit boxes
  const handleOtpBoxChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    const newInputs = [...otpInputs];

    if (cleaned.length > 1) {
      const digits = cleaned.slice(0, 6).split('');
      for (let i = 0; i < 6; i++) {
        newInputs[i] = digits[i] || '';
      }
      setOtpInputs(newInputs);
      if (digits.length === 6) {
        void verifyOtpCode(newInputs.join(''));
      } else {
        const nextIdx = Math.min(digits.length, 5);
        otpInputRefs.current[nextIdx]?.focus();
      }
      return;
    }

    newInputs[index] = cleaned;
    setOtpInputs(newInputs);

    if (cleaned && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }

    if (newInputs.every((d) => d !== '') && newInputs.join('').length === 6) {
      void verifyOtpCode(newInputs.join(''));
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!otpInputs[index] && index > 0) {
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowRight' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;

    const digits = pasted.split('');
    const newArr = ['', '', '', '', '', ''];
    digits.forEach((d, i) => {
      if (i < 6) newArr[i] = d;
    });
    setOtpInputs(newArr);

    if (digits.length === 6) {
      void verifyOtpCode(newArr.join(''));
    } else {
      otpInputRefs.current[Math.min(digits.length, 5)]?.focus();
    }
  };

  // Verify OTP Code against Cloud SQL challenge (or offline local challenge)
  const verifyOtpCode = async (enteredCode: string) => {
    setErrorMsg(null);
    setIsVerifyingOtp(true);

    try {
      if (activeChallengeId) {
        const res = await verifyWhatsAppOtpChallenge({
          challengeId: activeChallengeId,
          otpCode: enteredCode,
        });

        playChimeTone();

        if (res.purpose === 'login_2fa' && res.user) {
          const syncedUser = updateUserProfile(res.user);
          setActiveCloudSessionCredentials({
            appUserId: syncedUser.id,
            civilId: syncedUser.civilId,
            pin: syncedUser.pin || '1234',
          });
          const bootstrapSnap = await fetchCloudBootstrap();
          if (bootstrapSnap) {
            hydrateFromCloudSnapshot(bootstrapSnap);
            onCloudSnapshotSynced?.();
          }
          if (rememberCredentials) {
            saveLoginCredentials(syncedUser, syncedUser.pin || '1234', false);
          }
          showNotice(`تم التحقق بنجاح — مرحباً بك ${syncedUser.name}`);
          setTimeout(() => {
            onLoginSuccess(syncedUser, 'otp', rememberCredentials);
          }, 400);
          return;
        }

        setVerifiedResetToken(res.resetToken || null);
        showNotice('تم تأكيد رمز التحقق بنجاح — يمكنك الآن تعيين الرقم السري الجديد.');
        setForgotStep('new_pin');
        return;
      }

      // Offline PWA fallback verification
      if (enteredCode !== otpCode) {
        setErrorMsg(
          `رمز التحقق غير صحيح، يرجى التأكد من الأرقام الستة المرسلة عبر ${getChannelArabicLabel(otpChannel)}.`
        );
        otpInputRefs.current[0]?.focus();
        return;
      }

      playChimeTone();
      if (otpPurpose === 'login_2fa' && targetOtpUser) {
        if (rememberCredentials) {
          saveLoginCredentials(targetOtpUser, targetOtpUser.pin || '1234', false);
        }
        showNotice(`تم التحقق بنجاح — مرحباً بك ${targetOtpUser.name}`);
        setTimeout(() => {
          onLoginSuccess(targetOtpUser, 'otp', rememberCredentials);
        }, 400);
        return;
      }

      showNotice('تم تأكيد رمز التحقق بنجاح — يمكنك الآن تعيين الرقم السري الجديد.');
      setForgotStep('new_pin');
    } catch (err: any) {
      setErrorMsg(err?.message || 'رمز التحقق المدخل غير صحيح، يرجى المحاولة مرة أخرى.');
      otpInputRefs.current[0]?.focus();
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleConfirmOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpInputs.join('');
    if (code.length < 6) {
      setErrorMsg('يرجى إدخال كامل أرقام رمز التحقق المكون من 6 أرقام.');
      return;
    }
    void verifyOtpCode(code);
  };

  // Auto-fill OTP when in direct WhatsApp link mode
  const handleAutoFillOtp = () => {
    if (!otpCode) return;
    const digits = otpCode.split('');
    setOtpInputs(digits);
    playChimeTone();
    void verifyOtpCode(otpCode);
  };

  // Copy OTP Code
  const handleCopyOtp = () => {
    if (!otpCode) return;
    navigator.clipboard.writeText(otpCode);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  // Save New PIN to Cloud SQL PostgreSQL & Login Immediately
  const handleSaveNewPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanNewPin = newPin.trim();
    const cleanConfirm = confirmNewPin.trim();

    if (!cleanNewPin || cleanNewPin.length < 4) {
      setErrorMsg('يجب أن يتكون الرقم السري الجديد (PIN) من 4 أرقام أو خانات على الأقل.');
      return;
    }

    if (cleanNewPin !== cleanConfirm) {
      setErrorMsg('الرقمان السريان غير متطابقين، يرجى كتابة نفس الرمز في الخانتين.');
      return;
    }

    if (!targetOtpUser) {
      setErrorMsg('حدث خطأ في جلسة استعادة الحساب، يرجى إعادة المحاولة.');
      return;
    }

    setIsSavingNewPin(true);
    try {
      let updatedProfile: UserProfile;

      if (activeChallengeId && verifiedResetToken) {
        const cloudResult = await resetPinWithWhatsAppToken({
          challengeId: activeChallengeId,
          resetToken: verifiedResetToken,
          newPin: cleanNewPin,
        });
        updatedProfile = updateUserProfile({
          ...cloudResult.user,
          pin: cleanNewPin,
        });
      } else {
        updatedProfile = updateUserProfile({
          ...targetOtpUser,
          pin: cleanNewPin,
        });
      }

      if (rememberCredentials) {
        saveLoginCredentials(updatedProfile, cleanNewPin, false);
        setSavedCredentials(getSavedLoginCredentials());
      }
      setActiveCloudSessionCredentials({
        appUserId: updatedProfile.id,
        civilId: updatedProfile.civilId,
        pin: cleanNewPin,
      });
      const bootstrapSnap = await fetchCloudBootstrap();
      if (bootstrapSnap) {
        hydrateFromCloudSnapshot(bootstrapSnap);
      }
      onCloudSnapshotSynced?.();

      showNotice(
        `تم حفظ الرقم السري الجديد بنجاح — جارٍ الدخول لحساب (${updatedProfile.name})...`
      );
      playChimeTone();

      setTimeout(() => {
        onLoginSuccess(updatedProfile, 'otp', rememberCredentials);
      }, 450);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ الرقم السري الجديد حالياً. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSavingNewPin(false);
    }
  };

  // Handle Login Credentials submission (Supports 12-digit Civil ID, Full Name, or Email + PIN)
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const rawId = identifier.trim();
    const cleanPin = convertArabicDigitsToEnglish(pin).trim();

    if (!rawId) {
      setErrorMsg('يرجى إدخال الرقم المدني أو الاسم الكامل للموظف.');
      return;
    }

    const cleanDigits = normalizeKuwaitCivilId(rawId);
    if (cleanDigits && isRevokedDemoCivilId(cleanDigits)) {
      setErrorMsg(
        'تم إلغاء هذا الرقم المدني من تسجيل الدخول. يرجى الدخول برقمك المدني المسجل أو إنشاء حساب موظف جديد.'
      );
      return;
    }

    if (!cleanPin) {
      setErrorMsg('يرجى إدخال رمز المرور السري (PIN)');
      return;
    }

    setIsSubmittingLogin(true);
    try {
      const cloudAuth = await syncCivilPinSessionWithDb({
        identifier: rawId,
        pin: cleanPin,
        localPresence: getPresenceLogs(),
        localTasks: getTasks(),
        localTeacherTasks: getTeacherTasks(),
        localAchievements: getAchievements(),
        localAiSessions: getAiChatSessions(),
        localSupportTickets: getSupportTickets(),
      });

      if (cloudAuth.authenticated && cloudAuth.user) {
        if (cloudAuth.snapshot) {
          hydrateFromCloudSnapshot(cloudAuth.snapshot);
          setSavedCredentials(getSavedLoginCredentials());
          onCloudSnapshotSynced?.();
        }
        if (rememberCredentials) {
          saveLoginCredentials(cloudAuth.user, cleanPin, false);
        } else {
          removeSavedLoginCredential(cloudAuth.user.civilId);
        }
        onLoginSuccess(cloudAuth.user, 'civil_pin', rememberCredentials);
        return;
      }

      if (!cloudAuth.networkError) {
        setErrorMsg(
          cloudAuth.error ||
            'البيانات غير مسجلة أو الرقم السري غير صحيح. يمكنك الضغط على «نسيت رمز الدخول (PIN)؟» لتعيين رمز جديد فوراً.'
        );
        return;
      }

      // Offline fallback only when server is unreachable
      const resolution = findUserByLoginIdentifier(rawId, users);
      if (!resolution.user) {
        setErrorMsg(
          resolution.error ||
            'البيانات غير مسجلة في النظام. يرجى التأكد من الرقم المدني أو الاسم أو إنشاء حساب موظف جديد.'
        );
        return;
      }

      const foundUser = resolution.user;
      const expectedPin = convertArabicDigitsToEnglish(foundUser.pin || '1234').trim();

      if (cleanPin !== expectedPin) {
        setErrorMsg(
          'الرقم السري غير صحيح. يمكنك الضغط على «نسيت رمز الدخول (PIN)؟» لتعيين رمز جديد فوراً.'
        );
        return;
      }

      setActiveCloudSessionCredentials({
        appUserId: foundUser.id,
        civilId: foundUser.civilId,
        pin: cleanPin,
      });

      if (rememberCredentials) {
        saveLoginCredentials(foundUser, cleanPin, false);
      } else {
        removeSavedLoginCredential(foundUser.civilId);
      }

      onLoginSuccess(foundUser, 'civil_pin', rememberCredentials);
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  // Handle Google Sign-In & Cloud Account Sync
  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsGoogleLoading(true);
    try {
      const identity = await signInWithGooglePopup();
      const res = await syncGoogleSessionWithDb({
        localUsers: getUsers(),
        localPresence: getPresenceLogs(),
        localTasks: getTasks(),
        localTeacherTasks: getTeacherTasks(),
        localAchievements: getAchievements(),
        localAiSessions: getAiChatSessions(),
        localSupportTickets: getSupportTickets(),
      });

      if (res.snapshot) {
        hydrateFromCloudSnapshot(res.snapshot);
        setSavedCredentials(getSavedLoginCredentials());
        onCloudSnapshotSynced?.();
      }

      if (res.linked && res.user) {
        if (rememberCredentials) {
          saveLoginCredentials(res.user, res.user.pin || '1234', false);
        }
        showNotice(`مرحباً بك ${res.user.name} — تم تسجيل الدخول عبر Google بنجاح.`);
        onLoginSuccess(res.user, 'google', rememberCredentials);
        return;
      }

      // Google account is authenticated, prompt to link an existing Civil ID or register a new profile
      setPendingGoogleLink({
        email: res.email || identity.email,
        suggestedName: cleanExactFullName(res.suggestedName || identity.displayName),
        uid: identity.uid,
      });
      if (identifier.replace(/\D/g, '').length === 12) {
        setLinkCivilId(identifier.replace(/\D/g, ''));
      }
      showNotice('تم التحقق من حساب Google — اربطه برقمك المدني أو أنشئ ملفاً جديداً.');
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setErrorMsg(err?.message || 'تعذر تسجيل الدخول عبر حساب Google حالياً.');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Complete any pending OAuth redirect sign-in (iOS WKWebView / Capacitor fallback)
  useEffect(() => {
    let active = true;
    consumePendingOAuthRedirectResult().then(async (identity) => {
      if (!active || !identity) return;
      try {
        const res = await syncGoogleSessionWithDb({
          localUsers: getUsers(),
          localPresence: getPresenceLogs(),
          localTasks: getTasks(),
          localTeacherTasks: getTeacherTasks(),
          localAchievements: getAchievements(),
          localAiSessions: getAiChatSessions(),
          localSupportTickets: getSupportTickets(),
        });
        if (!active) return;
        if (res.snapshot) {
          hydrateFromCloudSnapshot(res.snapshot);
          setSavedCredentials(getSavedLoginCredentials());
          onCloudSnapshotSynced?.();
        }
        if (res.linked && res.user) {
          onLoginSuccess(res.user, 'google', rememberCredentials);
          return;
        }
        setPendingGoogleLink({
          email: res.email || identity.email,
          suggestedName: cleanExactFullName(res.suggestedName || identity.displayName),
          uid: identity.uid,
        });
      } catch {
        // Ignore silent redirect sync errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Handle Sign in with Apple (Apple App Store Guideline 4.8 compliance)
  const handleAppleSignIn = async () => {
    setErrorMsg(null);
    setIsAppleLoading(true);
    try {
      const identity = await signInWithApplePopup();
      const res = await syncGoogleSessionWithDb({
        localUsers: getUsers(),
        localPresence: getPresenceLogs(),
        localTasks: getTasks(),
        localTeacherTasks: getTeacherTasks(),
        localAchievements: getAchievements(),
        localAiSessions: getAiChatSessions(),
        localSupportTickets: getSupportTickets(),
      });

      if (res.snapshot) {
        hydrateFromCloudSnapshot(res.snapshot);
        setSavedCredentials(getSavedLoginCredentials());
        onCloudSnapshotSynced?.();
      }

      if (res.linked && res.user) {
        if (rememberCredentials) {
          saveLoginCredentials(res.user, res.user.pin || '1234', false);
        }
        showNotice(`مرحباً بك ${res.user.name} — تم تسجيل الدخول عبر Apple بنجاح.`);
        onLoginSuccess(res.user, 'google', rememberCredentials);
        return;
      }

      setPendingGoogleLink({
        email: res.email || identity.email,
        suggestedName: cleanExactFullName(res.suggestedName || identity.displayName),
        uid: identity.uid,
      });
      showNotice('تم التحقق من حساب Apple — اربطه برقمك المدني أو أنشئ ملفاً جديداً.');
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        const msg =
          err?.code === 'auth/operation-not-allowed'
            ? 'يرجى تفعيل موفر تسجيل الدخول عبر Apple من لوحة Firebase Authentication.'
            : err?.message || 'تعذر تسجيل الدخول عبر حساب Apple حالياً.';
        setErrorMsg(msg);
      }
    } finally {
      setIsAppleLoading(false);
    }
  };

  // One-click Guest / Reviewer Demo Mode (allows full preview without personal Civil ID - Apple 2.1)
  const handleGuestDemoLogin = () => {
    setErrorMsg(null);
    const demoUser: UserProfile = {
      id: 'demo_reviewer_account',
      name: 'مستخدم تجريبي (معاينة)',
      civilId: '299010100001',
      employeeNumber: '299010100001',
      jobTitle: 'معلم / موظف — حساب معاينة',
      department: 'العاصمة — وضع المعاينة السريعة',
      workplace: 'العاصمة',
      zone: 'العاصمة',
      role: 'employee',
      email: 'demo@alasima-injaz.app',
      phone: '',
      joinDate: new Date().toISOString().slice(0, 10),
      avatarColor: 'bg-emerald-600',
      pin: '0000',
    };
    onRegisterUser(demoUser, { skipCloudPush: true });
    onLoginSuccess(demoUser, 'civil_pin', false);
  };

  // Link authenticated Google identity to an existing Civil ID + PIN
  const handleLinkExistingCivilId = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanCiv = linkCivilId.replace(/\D/g, '').trim();
    if (isRevokedDemoCivilId(cleanCiv)) {
      setErrorMsg('تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن ربطه.');
      return;
    }
    if (cleanCiv.length < 12) {
      setErrorMsg('يرجى إدخال الرقم المدني الكويتي المكون من 12 رقماً لربط الحساب.');
      return;
    }
    if (!linkPin.trim()) {
      setErrorMsg('يرجى إدخال رمز المرور السري (PIN) الخاص بحسابك لتأكيد الربط.');
      return;
    }

    setIsLinkingCivil(true);
    try {
      const res = await syncGoogleSessionWithDb({
        linkCivilId: cleanCiv,
        linkPin: linkPin.trim(),
        localUsers: getUsers(),
        localPresence: getPresenceLogs(),
        localTasks: getTasks(),
        localTeacherTasks: getTeacherTasks(),
        localAchievements: getAchievements(),
        localAiSessions: getAiChatSessions(),
        localSupportTickets: getSupportTickets(),
      });

      if (res.snapshot) {
        hydrateFromCloudSnapshot(res.snapshot);
        setSavedCredentials(getSavedLoginCredentials());
        onCloudSnapshotSynced?.();
      }

      if (!res.linked || !res.user) {
        setErrorMsg(res.error || 'تعذر ربط الرقم المدني بحساب Google. تأكد من صحة الرقم المدني والرمز السري.');
        return;
      }

      if (rememberCredentials) {
        saveLoginCredentials(res.user, res.user.pin || linkPin.trim(), false);
      }
      setPendingGoogleLink(null);
      showNotice(`تم ربط حساب Google بالملف الوظيفي (${res.user.name}) بنجاح!`);
      onLoginSuccess(res.user, 'google', rememberCredentials);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إتمام ربط الرقم المدني بحساب Google.');
    } finally {
      setIsLinkingCivil(false);
    }
  };

  // Handle Registration submission
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const name = cleanExactFullName(regName);
    const job = regJobTitle.trim();
    const civId = normalizeKuwaitCivilId(regCivilId);

    if (!name || !job) {
      setErrorMsg('يرجى إدخال الاسم الكامل للموظف والمسمى الوظيفي.');
      return;
    }

    if (getNamePartCount(name) < 3) {
      setErrorMsg('يرجى كتابة الاسم الثلاثي على الأقل (مثال: خالد فهد الرشيدي) لمنع تشابه الأسماء.');
      return;
    }

    if (isRevokedDemoCivilId(civId)) {
      setErrorMsg('تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استخدامه.');
      return;
    }

    if (!isValidKuwaitCivilId(civId)) {
      setErrorMsg('الرقم المدني الكويتي يجب أن يتكون من 12 رقماً إنجليزياً صحيحاً.');
      return;
    }

    const uniqueness = checkUserUniqueness(name, civId);
    if (!uniqueness.valid) {
      setErrorMsg(uniqueness.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
      return;
    }

    setIsSubmittingRegister(true);
    try {
      // Always verify against Cloud SQL regardless of whether Google sign-in is active
      const cloudCheck = await checkCloudUserUniqueness(name, civId);
      if (cloudCheck && !cloudCheck.valid) {
        setErrorMsg(cloudCheck.error || 'عذراً، هذا الاسم الثلاثي أو الرقم المدني مسجل مسبقاً في السحابة لموظف آخر.');
        return;
      }

      const cleanPhone = regPhone.trim();
      const cleanEmail = regEmail.trim();
      const phoneToUse = cleanPhone
        ? cleanPhone.startsWith('+')
          ? cleanPhone
          : `+965 ${cleanPhone}`
        : '+965 9988 1234';
      const emailToUse = cleanEmail || `${civId}@moe.edu.kw`;

      const newProfileData: Omit<UserProfile, 'id'> = {
        name,
        jobTitle: job,
        department: regDepartment.trim() || 'الإدارة العامة للشؤون التعليمية',
        civilId: civId,
        employeeNumber: civId,
        pin: regPin.trim() || '1234',
        avatarColor: regAvatarColor,
        email: emailToUse,
        phone: phoneToUse,
        joinDate: new Date().toISOString().split('T')[0],
        role: 'employee',
        isAuthorizedByAdmin: false,
        permissions: {
          canManageUsers: false,
          canManageCirculars: false,
          canManageSchools: false,
          canExportBackup: false,
          canApproveTasks: false,
        },
      };

      let reservedUserId = `user_${Date.now()}`;
      let didCloudRegister = false;

      // Reserve user in Cloud SQL when registering without Google session
      if (!isGoogleSessionActive()) {
        const regCloudRes = await registerCloudUser({
          ...newProfileData,
          id: reservedUserId,
        });
        if (regCloudRes?.error) {
          setErrorMsg(regCloudRes.error);
          return;
        }
        if (regCloudRes?.user?.id) {
          reservedUserId = regCloudRes.user.id;
          didCloudRegister = true;
        }
      }

      onRegisterUser(
        { ...newProfileData, id: reservedUserId },
        {
          linkCurrentGoogleAccount: linkGoogleDuringRegister || isGoogleSessionActive(),
          skipCloudPush: didCloudRegister,
        }
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'عذراً، الاسم الثلاثي أو الرقم المدني مسجل مسبقاً لموظف آخر.');
    } finally {
      setIsSubmittingRegister(false);
    }
  };

  // Mask phone number for security (e.g. +965 99•• ••34)
  const maskPhone = (phone?: string) => {
    if (!phone) return '+965 99•• ••34';
    const clean = phone.replace(/[^\d+]/g, '');
    if (clean.length < 8) return '+965 99•• ••34';
    return `${clean.slice(0, 6)}••••${clean.slice(-2)}`;
  };

  // Mask email for security (e.g. ad••••@gov.kw)
  const maskEmail = (email?: string) => {
    if (!email) return 'ad••••@gov.kw';
    const [localPart, domain] = email.split('@');
    if (!domain) return email;
    const maskedLocal = localPart.length > 2 ? `${localPart.slice(0, 2)}••••` : `${localPart}•••`;
    return `${maskedLocal}@${domain}`;
  };

  return (
    <div className="min-h-full flex flex-col justify-center px-4 py-6 sm:py-10 max-w-2xl mx-auto w-full">
      {/* Kuwait Ministry of Education Official Header */}
      <header className="text-center space-y-4 mb-6">
        <div className="flex flex-col items-center justify-center">
          <button
            type="button"
            className="relative group cursor-pointer rounded-[26px] p-0.5 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 shadow-xl shadow-emerald-950/25 transition-transform hover:scale-105 active:scale-95"
            onClick={onOpenAppIcon}
            title="معاينة وتحميل شعار بوابة إنجاز الإلكترونية"
            aria-label="شعار بوابة إنجاز الإلكترونية"
          >
            <img
              src="/assets/aistudio/______________50906eb8.jpeg"
              alt="شعار بوابة إنجاز الإلكترونية - العاصمة العاصمة"
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-[24px] object-cover block"
            />
          </button>

          <div className="mt-4 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>العاصمة</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              بوابة إنجاز الإلكترونية
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              المنصة الموحدة لإدارة المهام الميدانية، متابعة المشاريع التعليمية وبصمة الحضور والانصراف اليومي
            </p>
          </div>
        </div>

        {/* Quick Utility Links (App Icon, Share Link & Direct App Update) */}
        <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
          {onOpenAppIcon && (
            <button
              type="button"
              onClick={onOpenAppIcon}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>أيقونة التطبيق</span>
            </button>
          )}

          {onOpenShareLink && (
            <button
              type="button"
              onClick={onOpenShareLink}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/90 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-xs font-bold text-blue-800 dark:text-blue-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>إنشاء رابط ويب</span>
            </button>
          )}

          <button
            type="button"
            disabled={isUpdatingApp || isUpdatingWebVersion}
            onClick={() => {
              if (onUpdateApp) {
                onUpdateApp();
              } else {
                void handleLoginScreenAppUpdate();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/90 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-xs font-bold text-teal-800 dark:text-teal-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-65"
            title="فحص النسخة الأحدث ومسح الكاش وتحديث التطبيق قبل الدخول"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-teal-600 dark:text-teal-400 ${
                isUpdatingApp || isUpdatingWebVersion ? 'animate-spin' : ''
              }`}
            />
            <span>
              {isUpdatingApp || isUpdatingWebVersion ? 'جاري التحديث...' : 'تحديث التطبيق'}
            </span>
          </button>
        </div>

        {/* Official Direct Web App URL Bar on Login Screen */}
        <div className="p-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 text-right space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>رابط التطبيق ويب السريع</span>
              <span className="text-[11px] font-mono tabular-nums font-normal text-slate-500 dark:text-slate-400">
                · {APP_RELEASE_TAG}
              </span>
            </span>

            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setLoginQuickLinkType('home')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  loginQuickLinkType === 'home'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                الشاشة الرئيسية
              </button>
              <button
                type="button"
                onClick={() => setLoginQuickLinkType('install')}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  loginQuickLinkType === 'install'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                رابط التثبيت
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center">
              <span className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300 truncate dir-ltr text-left w-full select-all">
                {activeLoginQuickUrl}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyOfficialWebUrl}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedOfficialWebUrl ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedOfficialWebUrl ? 'تم النسخ' : 'نسخ الرابط'}</span>
              </button>

              <a
                href={activeLoginQuickUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-emerald-500 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                title="فتح رابط الويب الرسمي في تبويب جديد"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>فتح كويب</span>
              </a>

              <a
                href={buildWhatsAppShareHref(
                  buildQuickWhatsAppShareMessage({
                    linkType: loginQuickLinkType,
                    url: activeLoginQuickUrl,
                  })
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                title="إرسال رابط الويب الرسمي عبر واتساب"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>واتساب</span>
              </a>
            </div>
          </div>

          {localUpdateMessage && (
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 pt-1">
              {localUpdateMessage}
            </p>
          )}
        </div>
      </header>

      {/* Main Container Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-5 sm:p-7 space-y-5">
        {/* Navigation Switcher: Show Tabs if in Login or Register, or Breadcrumb if in Forgot Password */}
        {authMode !== 'forgot_password' ? (
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg(null);
                setForgotStep('identify');
              }}
              className={`py-2.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-2 ${
                authMode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>تسجيل الدخول</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg(null);
              }}
              className={`py-2.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-2 ${
                authMode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-sm font-black'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>إنشاء موظف جديد</span>
            </button>
          </div>
        ) : (
          /* Breadcrumb for Forgot Password via Email (with WhatsApp/SMS fallback) */
          <div className="space-y-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-700 dark:text-emerald-300">
                  {otpChannel === 'email' ? (
                    <Mail className="w-4 h-4" />
                  ) : (
                    <MessageSquare className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    {otpChannel === 'email'
                      ? 'استعادة الرقم السري عبر البريد الإلكتروني'
                      : otpChannel === 'whatsapp'
                      ? 'استعادة الرقم السري عبر واتساب'
                      : 'استعادة الرقم السري عبر رسالة SMS'}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {otpChannel === 'email'
                      ? 'مطابقة الرقم المدني والبريد الإلكتروني · رمز تحقق (OTP) · حفظ ودخول فوري'
                      : 'مطابقة الرقم المدني ورقم الهاتف · رمز تحقق (OTP) · حفظ ودخول فوري'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setLoginMethod('pin');
                  setForgotStep('identify');
                  setErrorMsg(null);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة للدخول</span>
              </button>
            </div>

            {/* Clean Step Progress Bar */}
            <div className="flex items-center justify-between text-[11px] font-bold px-1">
              <span
                className={
                  forgotStep === 'identify'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-400'
                }
              >
                {otpChannel === 'email' ? '1. مطابقة المدني والبريد' : '1. مطابقة المدني والهاتف'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span
                className={
                  forgotStep === 'otp_verify'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-400'
                }
              >
                2. رمز التحقق (OTP)
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span
                className={
                  forgotStep === 'new_pin'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-400'
                }
              >
                3. تعيين الرمز والدخول
              </span>
            </div>
          </div>
        )}

        {/* Inline Alerts & Feedback */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successToast && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>{successToast}</span>
            </div>
          </div>
        )}

        {/* Auto-login removed intentionally — users always authenticate explicitly */}

        {/* Quick Access Accounts (Saved Profiles) */}
        {authMode === 'login' && savedCredentials.length > 0 && forgotStep === 'identify' && (
          <div className="space-y-2 pt-1 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>الحسابات المحفوظة على هذا الجهاز ({savedCredentials.length})</span>
              </div>
              <span className="text-[10px] text-slate-500 font-normal">دخول بنقرة واحدة</span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {savedCredentials.map((cred) => (
                <div
                  key={cred.civilId}
                  onClick={() => handleQuickLogin(cred)}
                  className="group p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 hover:bg-emerald-50/50 dark:bg-slate-800/60 dark:hover:bg-emerald-950/20 hover:border-emerald-400 dark:hover:border-emerald-600 transition-all cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg ${
                        cred.avatarColor || 'bg-emerald-600'
                      } text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      {cred.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {cred.name}
                        </p>
                        {cred.role === 'admin' && (
                          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 px-1.5 py-0.2 rounded border border-amber-200 dark:border-amber-800">
                            مدير
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        الرقم المدني: {cred.civilId}
                        {cred.jobTitle ? ` · ${cred.jobTitle}` : ''}
                        {cred.firebaseUid ? ' · مرتبط بـ Google' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickLogin(cred);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                      title="تسجيل الدخول الفوري"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>دخول</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleRemoveSavedCredential(cred.civilId, e)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      title="حذف هذا الحساب من البيانات المحفوظة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* MODE 1: LOGIN FORM (Supports Google + PIN + OTP Login)   */}
        {/* ======================================================== */}
        {authMode === 'login' && (
          <div className="space-y-4">
            {/* Google Account Fast Sign-In & Linking */}
            {forgotStep === 'identify' && (
              <div className="space-y-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isGoogleLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>
                    {isGoogleLoading
                      ? 'جارٍ التحقق عبر حساب Google...'
                      : 'المتابعة والربط عبر حساب Google'}
                  </span>
                </button>

                {/* Sign in with Apple (Apple App Store Guideline 4.8) */}
                <button
                  type="button"
                  disabled={isAppleLoading || isGoogleLoading}
                  onClick={handleAppleSignIn}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-900 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                  </svg>
                  <span>
                    {isAppleLoading
                      ? 'جارٍ التحقق عبر حساب Apple...'
                      : 'المتابعة عبر حساب Apple'}
                  </span>
                </button>

                {/* Instant Guest / Demo Preview Mode (No personal Civil ID required) */}
                <button
                  type="button"
                  onClick={handleGuestDemoLogin}
                  className="w-full py-2 px-4 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 hover:bg-emerald-100/70 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>تجربة التطبيق الآن (دخول معاينة بدون حساب)</span>
                </button>

                {/* Inline Civil ID Link Card when Google Identity is Not Yet Linked */}
                {pendingGoogleLink && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          ربط حساب Google ({pendingGoogleLink.email}) بالرقم المدني
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          أدخل رقمك المدني المسجل لتفعيله مع Google، أو أنشئ ملف موظف جديد مرتبطاً بحسابك.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingGoogleLink(null)}
                        className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-bold cursor-pointer shrink-0"
                      >
                        إغلاق
                      </button>
                    </div>

                    <form onSubmit={handleLinkExistingCivilId} className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={linkCivilId}
                          onChange={(e) => setLinkCivilId(e.target.value.replace(/\D/g, '').slice(0, 12))}
                          placeholder="الرقم المدني (12 رقماً)"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                        />
                        <input
                          type="password"
                          value={linkPin}
                          onChange={(e) => setLinkPin(e.target.value)}
                          placeholder="رمز PIN السري للحساب"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row items-center gap-2">
                        <button
                          type="submit"
                          disabled={isLinkingCivil}
                          className="w-full sm:flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {isLinkingCivil ? 'جارٍ ربط الحساب...' : 'ربط بحسابي المسجل والدخول'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!regName.trim() && pendingGoogleLink.suggestedName) {
                              setRegName(pendingGoogleLink.suggestedName);
                            }
                            if (pendingGoogleLink.email) {
                              setRegEmail(pendingGoogleLink.email);
                            }
                            setLinkGoogleDuringRegister(true);
                            setPendingGoogleLink(null);
                            setErrorMsg(null);
                            setAuthMode('register');
                          }}
                          className="w-full sm:w-auto py-2 px-3 rounded-lg border border-emerald-600/40 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          تسجيل موظف جديد بهذا الحساب
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* Login Method Sub-Switcher: PIN vs Passwordless OTP */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                طريقة تسجيل الدخول:
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('pin');
                    setForgotStep('identify');
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                    loginMethod === 'pin'
                      ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  <span>رمز PIN</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartPasswordlessOtpLogin}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                    loginMethod === 'otp'
                      ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>رمز OTP لمرة واحدة</span>
                </button>
              </div>
            </div>

            {/* Standard PIN Form */}
            {loginMethod === 'pin' ? (
              <form onSubmit={handleLoginSubmit} autoComplete="off" className="space-y-4">
                {/* Hidden decoy inputs to absorb browser password-manager autofill */}
                <div className="sr-only" aria-hidden="true">
                  <input
                    type="text"
                    name="decoy_username_trap"
                    tabIndex={-1}
                    readOnly
                    autoComplete="username"
                  />
                  <input
                    type="password"
                    name="decoy_password_trap"
                    tabIndex={-1}
                    readOnly
                    autoComplete="current-password"
                  />
                </div>

                {/* Civil ID or Full Name Input */}
                {(() => {
                  const trimmedId = identifier.trim();
                  const convertedId = convertArabicDigitsToEnglish(trimmedId);
                  const isNumericEntry = trimmedId.length > 0 && /^[\d\s-]+$/.test(convertedId);
                  const numericDigitsCount = normalizeKuwaitCivilId(identifier).length;
                  const liveMatchedUser =
                    trimmedId.length >= 3
                      ? findUserByLoginIdentifier(identifier, users).user
                      : undefined;

                  return (
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          الرقم المدني أو الاسم الكامل
                        </label>
                        {isNumericEntry ? (
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {numericDigitsCount} / 12
                          </span>
                        ) : liveMatchedUser ? (
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 truncate max-w-[200px]">
                            ✓ {liveMatchedUser.name}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            12 رقماً أو الاسم الكامل
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <User className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          name="injaz_civil_id_manual"
                          required
                          inputMode="text"
                          value={identifier}
                          onChange={(e) => {
                            userEditedRef.current = true;
                            setIdentifier(e.target.value);
                            setErrorMsg(null);
                          }}
                          placeholder="أدخل الرقم المدني (12 رقماً) أو الاسم الكامل"
                          autoComplete="off"
                          data-lpignore="true"
                          data-form-type="other"
                          className={`w-full pr-10 ${
                            identifier.length > 0 ? 'pl-9' : 'pl-4'
                          } py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none ${
                            isNumericEntry ? 'font-mono tabular-nums tracking-wider' : ''
                          } transition-all`}
                        />
                        {identifier.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              userEditedRef.current = true;
                              setIdentifier('');
                              setErrorMsg(null);
                            }}
                            className="absolute left-3 top-3 text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                            title="مسح البيانات المدخلة"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* PIN Input & Self-Service PIN Recovery Trigger */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      رمز المرور السري (PIN)
                    </label>
                    <button
                      type="button"
                      onClick={handleStartForgotPassword}
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:underline cursor-pointer flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                    >
                      <KeyRound className="w-3 h-3 shrink-0" />
                      <span>نسيت رمز الدخول (PIN)؟</span>
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="injaz_pin_code_manual"
                      required
                      value={pin}
                      onChange={(e) => {
                        userEditedRef.current = true;
                        setPin(e.target.value);
                      }}
                      placeholder="أدخل رمز المرور السري"
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-form-type="other"
                      className={`w-full pr-10 ${
                        pin.length > 0 ? 'pl-16' : 'pl-10'
                      } py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none font-mono transition-all`}
                    />
                    <div className="absolute left-3 top-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        title={showPassword ? 'إخفاء الرمز' : 'إظهار الرمز'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      {pin.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            userEditedRef.current = true;
                            setPin('');
                            setErrorMsg(null);
                          }}
                          className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          title="مسح رمز المرور السري"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Remember Me & Session Persistence Option */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberCredentials}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setRememberCredentials(checked);
                        try {
                          localStorage.setItem('masari_remember_login_v1', checked ? 'true' : 'false');
                        } catch {
                          // Ignore storage error
                        }
                      }}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800 dark:text-slate-200">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>تذكرني وحفظ الجلسة على هذا الجهاز</span>
                    </div>
                  </label>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {rememberCredentials ? 'تجاوز الدخول عند إعادة الفتح' : 'جلسة مؤقتة لهذه النافذة'}
                  </span>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmittingLogin}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                >
                  {isSubmittingLogin ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4" />
                  )}
                  <span>{isSubmittingLogin ? 'جاري التحقق والدخول...' : 'تسجيل الدخول إلى المنظومة'}</span>
                </button>
              </form>
            ) : null}

            {/* Account Recovery & New Employee Onboarding Callouts */}
            {loginMethod === 'pin' && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                {/* Explicit Account Recovery Callout Button */}
                <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-right">
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>نسيت رمز الدخول أو بيانات الحساب؟</span>
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      تحقق بالرقم المدني للتحقق من بريدك الإلكتروني المسجل وإرسال رمز التحقق (OTP) مباشرة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartForgotPassword}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>استعادة الحساب</span>
                  </button>
                </div>

                {/* New Employee Onboarding Callout */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-right">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      تفتح الرابط لأول مرة؟
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      أنشئ حساب موظف جديد برقمك المدني الخاص لتكون بياناتك ومهامك مستقلة ومحمية بالكامل.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setErrorMsg(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>إنشاء حساب موظف جديد</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* IDENTITY OTP WORKFLOW: FORGOT PIN OR PASSWORDLESS LOGIN  */}
        {/* ======================================================== */}
        {((authMode === 'login' && loginMethod === 'otp') || authMode === 'forgot_password') && (
          <div className="space-y-4">
            {/* Step 1: Identify by Civil ID -> Verify Registered Email -> Issue SMTP OTP */}
            {forgotStep === 'identify' && (
              <form onSubmit={handleRequestOtpSubmit} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      {otpPurpose === 'login_2fa'
                        ? otpChannel === 'email'
                          ? 'تسجيل الدخول السريع برمز التحقق على البريد الإلكتروني'
                          : 'تسجيل الدخول السريع برمز تحقق (OTP)'
                        : otpChannel === 'email'
                        ? 'شاشة استعادة الحساب: فحص الرقم المدني والبريد المسجل'
                        : 'المتابعة الفورية برمز التحقق (OTP): مطابقة الرقم المدني ورقم الهاتف'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {otpChannel === 'email'
                      ? 'أدخل الرقم المدني المكون من 12 رقماً للتحقق من وجود بريد إلكتروني مسجل بحسابك وإرسال رمز التحقق (OTP) إليه عبر خدمة SMTP.'
                      : 'أدخل الرقم المدني المكون من 12 رقماً ورقم هاتف الواتساب المطابق للمسجل في ملفك الوظيفي لإصدار رمز التحقق الآمن.'}
                  </p>
                </div>

                {/* Preferred OTP Channel Selection (Email Primary + WhatsApp + SMS) */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    اختر قناة التحقق واستلام الرمز (OTP):
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {/* Option 1: Registered Email (Primary) */}
                    <button
                      type="button"
                      onClick={() => {
                        setOtpChannel('email');
                        setErrorMsg(null);
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                        otpChannel === 'email'
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          otpChannel === 'email'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}
                      >
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold truncate">البريد الإلكتروني</p>
                          {otpChannel === 'email' && (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          القناة الأساسية
                        </p>
                      </div>
                    </button>

                    {/* Option 2: WhatsApp Official (Alternative) */}
                    <button
                      type="button"
                      onClick={() => {
                        setOtpChannel('whatsapp');
                        setErrorMsg(null);
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                        otpChannel === 'whatsapp'
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          otpChannel === 'whatsapp'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold truncate">رسالة واتساب</p>
                          {otpChannel === 'whatsapp' && (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          قناة بديلة
                        </p>
                      </div>
                    </button>

                    {/* Option 3: Mobile Phone / SMS (Alternative) */}
                    <button
                      type="button"
                      onClick={() => {
                        setOtpChannel('phone');
                        setErrorMsg(null);
                      }}
                      className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center gap-2.5 ${
                        otpChannel === 'phone'
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500 text-emerald-900 dark:text-emerald-200 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          otpChannel === 'phone'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                        }`}
                      >
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="text-xs font-bold truncate">رسالة SMS</p>
                          {otpChannel === 'phone' && (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          تطبيق الرسائل
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Civil ID Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      الرقم المدني للموظف (12 رقماً) *
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400">
                      {(authMode === 'forgot_password' ? forgotCivilId : identifier).replace(/\D/g, '').length} / 12
                    </span>
                  </div>
                  <div className="relative">
                    <User className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={authMode === 'forgot_password' ? forgotCivilId : identifier}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 12);
                        setErrorMsg(null);
                        setRecoveryLookupResult(null);
                        if (authMode === 'forgot_password') {
                          setForgotCivilId(val);
                        } else {
                          setIdentifier(val);
                        }
                      }}
                      placeholder="أدخل الرقم المدني المكون من 12 رقماً"
                      maxLength={12}
                      autoComplete="off"
                      className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none font-mono tabular-nums tracking-wider transition-all"
                    />
                  </div>
                </div>

                {/* Email Recovery Check Result Card OR WhatsApp Phone Input */}
                {otpChannel === 'email' ? (
                  recoveryLookupResult &&
                  recoveryLookupResult.userSummary &&
                  recoveryLookupResult.userSummary.civilId ===
                    (authMode === 'forgot_password' ? forgotCivilId : identifier)
                      .replace(/\D/g, '')
                      .trim() ? (
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/70 space-y-3">
                      {/* Verified Employee Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl ${
                              recoveryLookupResult.userSummary.avatarColor || 'bg-emerald-600'
                            } text-white font-bold text-xs flex items-center justify-center shrink-0`}
                          >
                            {recoveryLookupResult.userSummary.name.slice(0, 1)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {recoveryLookupResult.userSummary.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                              {recoveryLookupResult.userSummary.jobTitle} · {recoveryLookupResult.userSummary.civilId}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setRecoveryLookupResult(null);
                            setErrorMsg(null);
                          }}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                        >
                          تغيير الرقم المدني
                        </button>
                      </div>

                      {recoveryLookupResult.hasRegisteredEmail ? (
                        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>تم العثور على بريد إلكتروني مسجل بالحساب</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                            <span>البريد المسجل:</span>
                            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white dir-ltr">
                              {recoveryLookupResult.maskedEmail}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-400">
                              {recoveryLookupResult.smtpConfigured
                                ? 'إرسال SMTP مفعّل ومباشر'
                                : 'إصدار بالمعاينة الاحتياطية لعدم ضبط SMTP'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2">
                          <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <p className="font-bold">
                                لا يوجد بريد إلكتروني شخصي أو وزاري موثق مسجل لهذا الرقم المدني
                              </p>
                              <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                                {recoveryLookupResult.hasRegisteredPhone
                                  ? `يتوفر رقم هاتف مسجل (${recoveryLookupResult.maskedPhone})، ويمكنك استعادة الحساب فوراً عبر واتساب أو رسالة SMS.`
                                  : 'يرجى التواصل مع الإدارة لتحديث بريدك الإلكتروني في الملف الوظيفي.'}
                              </p>
                            </div>
                          </div>

                          {recoveryLookupResult.hasRegisteredPhone && (
                            <button
                              type="button"
                              onClick={() => {
                                setOtpChannel('whatsapp');
                                void issueOtpChallenge('whatsapp', {
                                  overrideTicketToken: recoveryLookupResult.recoveryTicketToken,
                                });
                              }}
                              disabled={isRequestingOtp}
                              className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                              <span>المتابعة وإرسال رمز التحقق عبر واتساب</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        رقم هاتف الواتساب المسجل بالحساب *
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {forgotWhatsappPhone.replace(/\D/g, '').length >= 8
                          ? 'صيغة رقم مكتملة ✓'
                          : 'مثال: 99881234 أو +965 9988 1234'}
                      </span>
                    </div>
                    <div className="relative">
                      <Phone className="w-4 h-4 absolute right-3.5 top-3.5 text-emerald-600 dark:text-emerald-400 pointer-events-none" />
                      <input
                        type="tel"
                        required={
                          !recoveryLookupResult?.recoveryTicketToken ||
                          recoveryLookupResult.userSummary?.civilId !==
                            (authMode === 'forgot_password' ? forgotCivilId : identifier)
                              .replace(/\D/g, '')
                              .trim()
                        }
                        inputMode="tel"
                        value={forgotWhatsappPhone}
                        onChange={(e) => {
                          setForgotWhatsappPhone(e.target.value);
                          setErrorMsg(null);
                        }}
                        placeholder="+965 9988 1234"
                        className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none font-mono tabular-nums tracking-wider dir-ltr text-right transition-all"
                      />
                    </div>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1">
                      يشترط تطابق الرقم مع رقم الواتساب المحفوظ في ملفك الشخصي لحماية الحساب من أي وصول غير مصرح به.
                    </p>
                  </div>
                )}

                <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                  {otpChannel === 'email' ? (
                    !recoveryLookupResult ||
                    recoveryLookupResult.userSummary?.civilId !==
                      (authMode === 'forgot_password' ? forgotCivilId : identifier)
                        .replace(/\D/g, '')
                        .trim() ? (
                      <button
                        type="submit"
                        disabled={isCheckingRecoveryAccount}
                        className="w-full sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                      >
                        <Search className="w-4 h-4 shrink-0" />
                        <span>
                          {isCheckingRecoveryAccount
                            ? 'جارٍ التحقق من الرقم المدني والبريد المسجل...'
                            : 'التحقق من الرقم المدني والبريد المسجل'}
                        </span>
                      </button>
                    ) : recoveryLookupResult.hasRegisteredEmail ? (
                      <button
                        type="submit"
                        disabled={isRequestingOtp}
                        className="w-full sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span>
                          {isRequestingOtp
                            ? 'جارٍ إرسال رمز التحقق إلى البريد المسجل...'
                            : 'إرسال رمز التحقق (OTP) إلى البريد المسجل'}
                        </span>
                      </button>
                    ) : null
                  ) : (
                    <button
                      type="submit"
                      disabled={isRequestingOtp}
                      className="w-full sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      <Send className="w-4 h-4 shrink-0" />
                      <span>
                        {isRequestingOtp
                          ? 'جارٍ مطابقة الهوية وإرسال الرمز...'
                          : `التحقق وإرسال الرمز عبر ${
                              otpChannel === 'whatsapp' ? 'واتساب' : 'رسالة SMS'
                            }`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setLoginMethod('pin');
                      setForgotStep('identify');
                      setRecoveryLookupResult(null);
                      setErrorMsg(null);
                    }}
                    className="w-full sm:w-auto px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    إلغاء والعودة
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: One-Time Password (OTP) Verification Screen */}
            {forgotStep === 'otp_verify' && targetOtpUser && (
              <form onSubmit={handleConfirmOtpSubmit} className="space-y-4">
                {/* Verified Employee Summary */}
                <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {otpPurpose === 'login_2fa'
                          ? 'تمت مطابقة الهوية — التحقق للدخول المباشر'
                          : otpChannel === 'email'
                          ? 'الخطوة 2: تمت مطابقة الرقم المدني والبريد الإلكتروني بنجاح'
                          : 'الخطوة 2: تمت مطابقة الرقم المدني ورقم الهاتف بنجاح'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <div
                      className={`w-10 h-10 rounded-xl ${
                        targetOtpUser.avatarColor || 'bg-emerald-600'
                      } text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs`}
                    >
                      {targetOtpUser.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                        {targetOtpUser.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5">
                        {targetOtpUser.jobTitle || 'موظف بالعاصمة'} · الرقم المدني: {targetOtpUser.civilId}
                      </p>
                      <div className="flex items-center gap-2 text-[10.5px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1 flex-wrap">
                        <span>البريد: {maskedOtpEmail || maskEmail(targetOtpUser.email)}</span>
                        <span>·</span>
                        <span>هاتف: {maskedOtpPhone || maskPhone(targetOtpUser.phone)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dynamic Channel Switcher */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>قناة استلام الرمز النشطة:</span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                      تبديل قناة الاستلام
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleSwitchChannel('email')}
                      className={`py-2 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        otpChannel === 'email'
                          ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>البريد</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSwitchChannel('whatsapp')}
                      className={`py-2 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        otpChannel === 'whatsapp'
                          ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span>واتساب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSwitchChannel('phone')}
                      className={`py-2 px-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                        otpChannel === 'phone'
                          ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span>هاتف SMS</span>
                    </button>
                  </div>
                </div>

                {/* Email / WhatsApp / SMS Delivery Card */}
                {otpChannel === 'email' ? (
                  <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-3 shadow-md">
                    <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2 gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-bold text-blue-400">
                        <Mail className="w-4 h-4 shrink-0" />
                        <span>
                          {wasSentViaApi
                            ? 'البريد الإلكتروني الرسمي · إرسال SMTP معتمد'
                            : 'البريد الإلكتروني · معاينة فورية احتياطية'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-300 font-mono tabular-nums">
                        إلى: {maskedOtpEmail || maskEmail(targetOtpUser.email)}
                      </span>
                    </div>

                    {wasSentViaApi ? (
                      <div className="p-3 rounded-xl bg-blue-950/50 border border-blue-700/60 text-xs text-blue-100 space-y-1">
                        <p className="font-bold text-blue-300">
                          تم إرسال رسالة رمز التحقق بنجاح إلى بريدك الإلكتروني المسجل
                        </p>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          افتح صندوق الوارد (أو مجلد الرسائل غير المرغوب فيها) في بريدك الإلكتروني وأدخل الرمز المكون من 6 أرقام بالأسفل لإتمام العملية.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] text-slate-300 space-y-1">
                          <p className="font-bold text-slate-200">
                            الموضوع: رمز التحقق المعتمد لمرة واحدة - منظومة إنجاز
                          </p>
                          <p className="text-slate-400 text-[10.5px] leading-relaxed">
                            الزميل {targetOtpUser.name}، وضع المعاينة الاحتياطية مفعل لعدم ضبط خادم SMTP حالياً — يمكنك نسخ رمز التحقق أو تعبئته مباشرة:
                          </p>
                        </div>

                        {otpCode && (
                          <div className="flex items-center justify-between bg-black/40 p-2.5 rounded-xl border border-blue-500/30">
                            <span className="text-xl sm:text-2xl font-mono tabular-nums font-black tracking-widest text-blue-400">
                              {otpCode}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handleAutoFillOtp}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1"
                              >
                                <Zap className="w-3.5 h-3.5" />
                                <span>تعبئة تلقائية</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCopyOtp}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer"
                                title="نسخ رمز التحقق"
                              >
                                {copiedOtp ? (
                                  <Check className="w-4 h-4 text-blue-400" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-3 shadow-md">
                    <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800 gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                        <MessageSquare className="w-4 h-4 shrink-0" />
                        <span>
                          {otpChannel === 'whatsapp'
                            ? 'ربط رمز التحقق عبر واتساب (WhatsApp OTP)'
                            : 'رسالة التحقق عبر الهاتف المحمول'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-300 font-mono tabular-nums">
                        إلى: {maskedOtpPhone || maskPhone(targetOtpUser.phone)}
                      </span>
                    </div>

                    {wasSentViaApi ? (
                      <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/60 text-xs text-emerald-200 space-y-1">
                        <p className="font-bold text-emerald-300">
                          تم إرسال رسالة التحقق تلقائياً عبر بوابة WhatsApp API إلى هاتفك المسجل
                        </p>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          افتح تطبيق واتساب على هاتفك وأدخل الرمز المكون من 6 أرقام بالأسفل لإتمام العملية.
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          اضغط على زر فتح واتساب بالأسفل لاستلام الرسالة الرسمية الموثقة على رقمك مباشرة، أو انسخ الرمز المعتمد لإدخاله:
                        </p>

                        {otpCode && (
                          <div className="flex items-center justify-between bg-black/50 p-2.5 rounded-xl border border-emerald-500/40">
                            <span className="text-xl sm:text-2xl font-mono tabular-nums font-black tracking-widest text-emerald-400">
                              {otpCode}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={handleAutoFillOtp}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-95 flex items-center gap-1"
                                title="تعبئة الرمز تلقائياً في الخانات"
                              >
                                <Zap className="w-3.5 h-3.5" />
                                <span>تعبئة تلقائية</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCopyOtp}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors cursor-pointer"
                                title="نسخ رمز التحقق"
                              >
                                {copiedOtp ? (
                                  <Check className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Direct Accessible WhatsApp Link (Safe inside iframes — never uses window.open) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {whatsappDispatchUrl && (
                        <a
                          href={whatsappDispatchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            showNotice('تم فتح محادثة واتساب الرسمية لإرسال واستلام رمز التحقق مباشرة.')
                          }
                          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4 text-emerald-100 shrink-0" />
                          <span>فتح واستلام الرسالة في واتساب</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={handleSendDevicePushNotification}
                        className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>إشعار فوري على شاشة الجهاز</span>
                      </button>
                    </div>

                    {otpChannel === 'phone' && otpCode && (
                      <div className="text-center pt-0.5">
                        <button
                          type="button"
                          onClick={handleOpenNativeSmsOtp}
                          className="text-[11px] text-slate-400 hover:text-emerald-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>فتح تطبيق الرسائل النصية (SMS) بالجهاز</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 6 Segmented Digit Input Boxes */}
                <div className="space-y-2">
                  <label className="block text-center text-xs font-bold text-slate-700 dark:text-slate-300">
                    أدخل رمز التحقق المكون من 6 أرقام المستلم عبر {getChannelArabicLabel(otpChannel)}:
                  </label>

                  <div
                    className="flex items-center justify-center gap-2 dir-ltr"
                    onPaste={handleOtpPaste}
                  >
                    {otpInputs.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        className={`w-11 h-13 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-black font-mono tabular-nums rounded-xl border-2 transition-all focus:outline-none ${
                          digit
                            ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-xs ring-1 ring-emerald-500/30'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Validity Progress Meter (5 minutes) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>صلاحية رمز التحقق (OTP):</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {Math.floor(otpValiditySeconds / 60)}:
                      {(otpValiditySeconds % 60).toString().padStart(2, '0')} دقيقة
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-1000"
                      style={{ width: `${(otpValiditySeconds / 300) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Resend Countdown Timer */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {otpCountdown > 0 ? (
                      <span>
                        إعادة الإرسال بعد:{' '}
                        <strong className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          00:{otpCountdown < 10 ? `0${otpCountdown}` : otpCountdown}
                        </strong>
                      </span>
                    ) : (
                      <span className="text-emerald-600 font-bold">يمكنك طلب رمز تحقق جديد الآن</span>
                    )}
                  </span>

                  <button
                    type="button"
                    disabled={!canResend || isRequestingOtp}
                    onClick={() => void issueOtpChallenge(otpChannel)}
                    className={`text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      canResend && !isRequestingOtp
                        ? 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400'
                        : 'text-slate-400 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>
                      إعادة إرسال الرمز عبر{' '}
                      {otpChannel === 'email'
                        ? 'البريد الإلكتروني'
                        : otpChannel === 'whatsapp'
                        ? 'واتساب'
                        : 'SMS'}
                    </span>
                  </button>
                </div>

                {/* Submit Verification Button */}
                <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                  <button
                    type="submit"
                    disabled={isVerifyingOtp}
                    className="w-full sm:flex-1 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    {isVerifyingOtp ? (
                      <>
                        <RotateCcw className="w-4 h-4 animate-spin" />
                        <span>جارٍ التحقق من الرمز...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {otpPurpose === 'login_2fa'
                            ? 'تأكيد رمز التحقق والدخول الفوري للحساب'
                            : 'تأكيد رمز التحقق والمتابعة لتعيين الرقم السري'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('identify');
                      setErrorMsg(null);
                    }}
                    className="w-full sm:w-auto px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    الخطوة السابقة
                  </button>
                </div>
              </form>
            )}

            {/* Step 3: Set New Password / PIN & Save to Cloud SQL + Instant Login */}
            {authMode === 'forgot_password' && forgotStep === 'new_pin' && targetOtpUser && (
              <form onSubmit={handleSaveNewPinSubmit} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <CheckCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>الخطوة 3: تعيين الرقم السري الجديد وحفظه للدخول الفوري</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    تم توثيق هوية الموظف ({targetOtpUser.name}) عبر{' '}
                    {otpChannel === 'email'
                      ? 'البريد الإلكتروني'
                      : otpChannel === 'whatsapp'
                      ? 'واتساب'
                      : 'الرسالة النصية'}
                    . أدخل الرقم السري الجديد ليتم حفظه في حسابك وتسجيل دخولك مباشرة.
                  </p>
                </div>

                {/* New PIN */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    الرقم السري الجديد (PIN) *
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="أدخل الرمز الجديد (4 خانات على الأقل)"
                      className="w-full pr-10 pl-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none font-mono tabular-nums transition-all"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute left-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm New PIN */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      تأكيد الرقم السري الجديد *
                    </label>
                    {confirmNewPin && (
                      <span
                        className={`text-[11px] font-bold ${
                          newPin === confirmNewPin ? 'text-emerald-600' : 'text-rose-500'
                        }`}
                      >
                        {newPin === confirmNewPin ? '✓ الرمزان متطابقان' : '✕ الرمزان غير متطابقين'}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute right-3.5 top-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={confirmNewPin}
                      onChange={(e) => {
                        setConfirmNewPin(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="أعد إدخال الرقم السري الجديد للتأكيد"
                      className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none font-mono tabular-nums transition-all"
                    />
                  </div>
                </div>

                {/* Save & Login Immediately Button */}
                <button
                  type="submit"
                  disabled={isSavingNewPin}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isSavingNewPin
                      ? 'جارٍ حفظ الرقم السري الجديد وتسجيل الدخول...'
                      : 'حفظ الرقم السري الجديد والدخول الفوري للحساب'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* MODE 3: REGISTER NEW EMPLOYEE FORM                       */}
        {/* ======================================================== */}
        {authMode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>تسجيل حساب موظف جديد بالمنظومة</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                يتم إنشاء الملف الوظيفي بالاسم الكامل غير المكرر والرقم المدني الكويتي لبدء متابعة المهام والإنجازات اليومية.
              </p>
              {(linkGoogleDuringRegister || isGoogleSessionActive()) && (
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 pt-0.5">
                  سيتم ربط هذا الملف تلقائياً بحساب Google النشط للدخول السريع.
                </p>
              )}
            </div>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                اسم الموظف الثلاثي أو الرباعي (يُمنع تشابه الأسماء الثلاثية) *
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => {
                  setRegName(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="مثال: يوسف خالد الرشيدي"
                className={`w-full px-3.5 py-2.5 rounded-xl border ${
                  (cleanExactFullName(regName) && isUserNameTaken(regName)) ||
                  cloudRegConflict?.field === 'name' ||
                  cloudRegConflict?.field === 'both'
                    ? 'border-rose-400 focus:ring-rose-400'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                } bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:outline-none transition-all`}
              />
              {(cleanExactFullName(regName) && isUserNameTaken(regName)) ||
              cloudRegConflict?.field === 'name' ||
              cloudRegConflict?.field === 'both' ? (
                <div className="mt-1.5 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1.5">
                  <p className="text-[11px] font-bold text-rose-600 dark:text-rose-300 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {cloudRegConflict?.error ||
                        'هذا الاسم الثلاثي مسجل أو متشابه إملائياً مع موظف آخر — يرجى كتابة الاسم الرباعي المميز.'}
                    </span>
                  </p>
                  {(() => {
                    const existingByName = findUserByExactNameOrCivilId(regName, '');
                    if (!existingByName) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier('');
                          setPin('');
                          setLoginMethod('pin');
                          setAuthMode('login');
                          setErrorMsg(null);
                        }}
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <LogIn className="w-3 h-3" />
                        <span>الانتقال لتسجيل الدخول برقمك المدني المسجل</span>
                      </button>
                    );
                  })()}
                </div>
              ) : cleanExactFullName(regName) && getNamePartCount(regName) < 3 ? (
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>يرجى إدخال الاسم الثلاثي على الأقل (3 مقاطع) لضمان عدم التكرار</span>
                </p>
              ) : getNamePartCount(regName) >= 3 ? (
                <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1">
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>الاسم الثلاثي متاح وغير مكرر محلياً وسحابياً</span>
                </p>
              ) : null}
            </div>

            {/* Job Title */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                المسمى الوظيفي *
              </label>
              <input
                type="text"
                required
                value={regJobTitle}
                onChange={(e) => setRegJobTitle(e.target.value)}
                placeholder="مثال: موجه فني أول / معلم / باحث قانوني"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all"
              />
            </div>

            {/* Department & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  الإدارة / القسم / المدرسة
                </label>
                <input
                  type="text"
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  placeholder="إدارة الشؤون التعليمية"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رقم هاتف الواتساب (لاستعادة الرقم السري ورمز التحقق) *
                </label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+965 9988 1234"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono tabular-nums transition-all"
                />
              </div>
            </div>

            {/* Civil ID & PIN */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    الرقم المدني الكويتي (12 رقماً) *
                  </label>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {normalizeKuwaitCivilId(regCivilId).length} / 12
                  </span>
                </div>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  value={regCivilId}
                  onChange={(e) => {
                    setRegCivilId(normalizeKuwaitCivilId(e.target.value).slice(0, 12));
                    setErrorMsg(null);
                  }}
                  placeholder="أدخل الرقم المدني المكون من 12 رقماً"
                  maxLength={12}
                  className={`w-full px-3.5 py-2.5 rounded-xl border ${
                    (normalizeKuwaitCivilId(regCivilId) && isCivilIdTaken(regCivilId)) ||
                    isRevokedDemoCivilId(regCivilId) ||
                    cloudRegConflict?.field === 'civilId' ||
                    cloudRegConflict?.field === 'both'
                      ? 'border-rose-400 focus:ring-rose-400'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                  } bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:outline-none font-mono tabular-nums transition-all`}
                />
                {isRevokedDemoCivilId(regCivilId) ? (
                  <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>تم إلغاء هذا الرقم المدني من تسجيل الدخول ولا يمكن استخدامه</span>
                  </p>
                ) : (normalizeKuwaitCivilId(regCivilId) && isCivilIdTaken(regCivilId)) ||
                cloudRegConflict?.field === 'civilId' ||
                cloudRegConflict?.field === 'both' ? (
                  <div className="mt-1 space-y-1">
                    <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {cloudRegConflict?.field === 'civilId' || cloudRegConflict?.field === 'both'
                          ? cloudRegConflict.error
                          : 'الرقم المدني مسجل مسبقاً لموظف بالمنظومة'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifier(normalizeKuwaitCivilId(regCivilId));
                        setLoginMethod('pin');
                        setAuthMode('login');
                        setErrorMsg(null);
                      }}
                      className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>تسجيل الدخول بهذا الرقم المدني</span>
                    </button>
                  </div>
                ) : normalizeKuwaitCivilId(regCivilId).length > 0 && !isValidKuwaitCivilId(regCivilId) ? (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>مطلوب إكمال 12 رقماً للرقم المدني الكويتي</span>
                  </p>
                ) : isValidKuwaitCivilId(regCivilId) ? (
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>الرقم المدني صحيح ومتاح للتسجيل</span>
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  رمز PIN السري للحساب *
                </label>
                <input
                  type="password"
                  required
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value)}
                  placeholder="أدخل الرمز السري (4 خانات فأكثر)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono transition-all"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                البريد الإلكتروني الشخصي أو الوزاري (يُربط بالرقم المدني لاستعادة كلمة السر) *
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/40 focus:outline-none font-mono transition-all text-left dir-ltr"
              />
            </div>

            {/* Avatar Color Picker */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                لون الشارة والملف الشخصي
              </label>
              <div className="flex items-center gap-2">
                {avatarColors.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setRegAvatarColor(c.value)}
                    className={`w-7 h-7 rounded-lg ${c.value} transition-transform cursor-pointer ${
                      regAvatarColor === c.value
                        ? 'ring-2 ring-offset-2 ring-emerald-500 scale-110 shadow-sm'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
            </div>

            {/* Submit Registration Button */}
            <button
              type="submit"
              disabled={isSubmittingRegister}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-950/20 active:scale-[0.99] transition-all cursor-pointer mt-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {isSubmittingRegister
                  ? 'جارٍ التحقق وإنشاء الحساب...'
                  : 'إنشاء الحساب وبدء العمل مباشرة'}
              </span>
            </button>
          </form>
        )}
      </div>

      {/* Official Government Security Banner */}
      <div className="mt-4 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>منظومة إنجاز محمية ومعتمدة وفق معايير الحوكمة الحكومية بالعاصمة</span>
        </div>
        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
          بوابة موحدة
        </span>
      </div>

      {/* Official Copyright Footer */}
      <footer className="mt-6 text-center space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center justify-center gap-1.5 font-medium flex-wrap">
          <span className="font-bold text-slate-700 dark:text-slate-300">
            جميع الحقوق محفوظة © 2024 - 2026
          </span>
          <span>·</span>
          <span>العاصمة</span>
        </div>
        <div className="flex items-center justify-center gap-2 text-[11px] flex-wrap">
          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
            منظومة إنجـــاز المعتمدة
          </span>
          <span>·</span>
          <span className="font-bold text-slate-700 dark:text-slate-300">
            تم عمل التطبيق من قبل احمد الحبيشي
          </span>
          {onOpenPrivacy ? (
            <>
              <span>·</span>
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
              >
                سياسة الخصوصية
              </button>
            </>
          ) : (
            <>
              <span>·</span>
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
              >
                سياسة الخصوصية
              </a>
            </>
          )}
          {onOpenCopyright && (
            <>
              <span>·</span>
              <button
                type="button"
                onClick={onOpenCopyright}
                className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold cursor-pointer"
              >
                وثيقة حفظ الحقوق والملكية 📜
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
};
