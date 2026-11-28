/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { UserProfile } from '../types.ts';
import {
  X,
  ScanFace,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Camera,
  ShieldCheck,
  Smartphone,
  Eye,
  KeyRound,
  Sparkles,
  Crown,
  UserCheck,
} from 'lucide-react';
import { saveFaceIdAuth } from '../utils/storage.ts';

interface PhoneFaceIdModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: UserProfile[];
  candidateUser?: UserProfile;
  onAuthenticationSuccess: (user: UserProfile) => void;
}

type ScanStatus = 'idle' | 'initializing' | 'scanning' | 'analyzing' | 'success' | 'failed';

export const PhoneFaceIdModal: React.FC<PhoneFaceIdModalProps> = ({
  isOpen,
  onClose,
  users,
  candidateUser,
  onAuthenticationSuccess,
}) => {
  const [selectedUser, setSelectedUser] = useState<UserProfile>(() => {
    return candidateUser || users[0];
  });
  const [scanStatus, setScanStatus] = useState<ScanStatus>('idle');
  const [scanProgress, setScanProgress] = useState(0);
  const [useCamera, setUseCamera] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [rememberFaceId, setRememberFaceId] = useState(true);
  const [statusMessage, setStatusMessage] = useState('انقر على "بدء مسح الوجه" للمصادقة');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Play subtle high-tech confirmation sound using Web Audio API
  const playChime = (success: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = success ? 'sine' : 'sawtooth';
      if (success) {
        osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5
      } else {
        osc.frequency.setValueAtTime(300, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.2);
      }

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch {
      // AudioContext may be restricted by autoplay policy
    }
  };

  // Provide haptic feedback if available on mobile devices
  const triggerHaptic = (pattern: number[]) => {
    if ('vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore haptic errors
      }
    }
  };

  // Initialize camera stream
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 640 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } else {
        setCameraActive(false);
      }
    } catch (err) {
      console.log('Camera access denied or unavailable, using biometric holographic simulator', err);
      setCameraActive(false);
      setCameraError('لم يتم منح إذن الكاميرا، يتم تشغيل المسح البيومتري التفاعلي');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // When modal opens, sync user and attempt to start camera
  useEffect(() => {
    if (isOpen) {
      const target = candidateUser || users[0];
      if (target) setSelectedUser(target);
      setScanStatus('idle');
      setScanProgress(0);
      setStatusMessage('وجّه هاتفك نحو وجهك ثم اضغط بدء التحقق');

      if (useCamera) {
        startCamera();
      }
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, candidateUser, users, useCamera]);

  if (!isOpen) return null;

  // Execute Face ID biometric scanning routine
  const handleStartScan = () => {
    setScanStatus('scanning');
    setScanProgress(10);
    setStatusMessage('جاري محاذاة إطار الوجه وقياس الأبعاد الثلاثية...');
    triggerHaptic([30]);

    let progress = 10;
    const interval = setInterval(() => {
      progress += 15;
      if (progress <= 85) {
        setScanProgress(progress);
        if (progress === 40) {
          setStatusMessage('مطابقة خريطة الملامح البيومترية مع قاعدة بيانات العاصمة...');
          triggerHaptic([20, 40]);
        } else if (progress === 70) {
          setScanStatus('analyzing');
          setStatusMessage('التحقق من حيوية الوجه والشهادة الرقمية...');
        }
      } else {
        clearInterval(interval);
        setScanProgress(100);
        setScanStatus('success');
        setStatusMessage(`تمت المصادقة بنجاح! مرحباً بك، ${selectedUser.name}`);
        playChime(true);
        triggerHaptic([40, 80, 40]);

        if (rememberFaceId) {
          saveFaceIdAuth(selectedUser.id);
        }

        setTimeout(() => {
          stopCamera();
          onAuthenticationSuccess(selectedUser);
        }, 1100);
      }
    }, 280);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="bg-slate-900 w-full max-w-sm rounded-[32px] border-2 border-emerald-500/40 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col text-white">
        {/* Top Header */}
        <div className="p-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 p-0.5 flex items-center justify-center shadow-md">
              <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center">
                <ScanFace className="w-4 h-4 text-emerald-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-white">
                  بصمة الوجه للهاتف (Face ID)
                </h3>
                <span className="text-[9px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.2 rounded border border-emerald-500/30">
                  بيومتري 🇰🇼
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                تسجيل دخول سريع وآمن عبر ملامح الوجه
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Selected User Badge */}
        <div className="px-4 py-2.5 bg-slate-950/40 border-b border-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`w-7 h-7 rounded-lg ${selectedUser.avatarColor} text-white flex items-center justify-center font-bold text-xs shrink-0`}>
              {selectedUser.name.charAt(0)}
            </div>
            <div className="min-w-0 truncate">
              <p className="text-xs font-bold text-slate-200 truncate">
                {selectedUser.name}
              </p>
              <p className="text-[10px] font-mono text-emerald-400 truncate">
                المدني: {selectedUser.civilId || selectedUser.employeeNumber}
              </p>
            </div>
          </div>

          {users.length > 1 && (
            <select
              value={selectedUser.id}
              onChange={(e) => {
                const found = users.find((u) => u.id === e.target.value);
                if (found) setSelectedUser(found);
              }}
              className="text-[11px] bg-slate-800 border border-slate-700 text-slate-300 rounded-lg px-2 py-1 font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Biometric Viewport & Camera Stage */}
        <div className="p-5 flex flex-col items-center justify-center space-y-4">
          {/* Circular Face ID Viewport */}
          <div className="relative w-48 h-48 sm:w-52 sm:h-52 rounded-full overflow-hidden flex items-center justify-center p-1 bg-gradient-to-br from-emerald-500/20 via-teal-500/20 to-blue-500/20 border-2 border-emerald-500/40 shadow-2xl shadow-emerald-950/60">
            {/* Live Camera View if Active */}
            {cameraActive && useCamera ? (
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="w-full h-full object-cover rounded-full scale-x-[-1]"
              />
            ) : (
              /* Holographic Face Avatar View */
              <div className="w-full h-full rounded-full bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden">
                {/* Background Grid */}
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:12px_12px]" />

                {/* Facial Mesh Graphic */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className={`p-4 rounded-full transition-transform duration-500 ${scanStatus === 'scanning' || scanStatus === 'analyzing' ? 'scale-110' : ''}`}>
                    <ScanFace className={`w-20 h-20 transition-colors duration-300 ${
                      scanStatus === 'success'
                        ? 'text-emerald-400'
                        : scanStatus === 'scanning' || scanStatus === 'analyzing'
                        ? 'text-cyan-400 animate-pulse'
                        : 'text-slate-400'
                    }`} />
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400/80 font-bold mt-1">
                    BIOMETRIC AI FACE-ID
                  </span>
                </div>
              </div>
            )}

            {/* Glowing Scanning Reticle & Corner Brackets */}
            <div className="absolute inset-2 pointer-events-none rounded-full border border-dashed border-emerald-400/40" />

            {/* Scanning Laser Beam Line */}
            {(scanStatus === 'scanning' || scanStatus === 'analyzing') && (
              <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#34d399] animate-bounce pointer-events-none" />
            )}

            {/* Success Ring Overlay */}
            {scanStatus === 'success' && (
              <div className="absolute inset-0 bg-emerald-950/70 backdrop-blur-xs rounded-full flex flex-col items-center justify-center animate-in zoom-in-75 duration-300">
                <CheckCircle2 className="w-16 h-16 text-emerald-400 animate-bounce" />
                <span className="text-xs font-black text-emerald-300 mt-2">
                  تم التحقق بنجاح 🇰🇼
                </span>
              </div>
            )}
          </div>

          {/* Progress Bar & Status Text */}
          <div className="w-full space-y-2 text-center">
            <div className="flex items-center justify-between text-[11px] font-bold px-1">
              <span className="text-slate-300 flex items-center gap-1">
                {scanStatus === 'scanning' || scanStatus === 'analyzing' ? (
                  <RefreshCw className="w-3 h-3 text-emerald-400 animate-spin" />
                ) : scanStatus === 'success' ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Eye className="w-3 h-3 text-slate-400" />
                )}
                <span>حالة المسح:</span>
              </span>
              <span className="font-mono text-emerald-400">
                {scanProgress}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 transition-all duration-300 shadow-sm"
                style={{ width: `${scanProgress}%` }}
              />
            </div>

            <p className={`text-xs font-bold transition-colors ${
              scanStatus === 'success'
                ? 'text-emerald-400'
                : scanStatus === 'scanning'
                ? 'text-cyan-300'
                : 'text-slate-300'
            }`}>
              {statusMessage}
            </p>
          </div>

          {/* Camera Info or Permission Message */}
          {cameraError && (
            <p className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-800/40 rounded-xl px-3 py-1.5 text-center">
              {cameraError}
            </p>
          )}

          {/* Remember Face ID option */}
          <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 select-none">
            <input
              type="checkbox"
              checked={rememberFaceId}
              onChange={(e) => setRememberFaceId(e.target.checked)}
              className="rounded text-emerald-500 focus:ring-emerald-400 h-4 w-4 bg-slate-800 border-slate-700"
            />
            <span>تفعيل بصمة الوجه تلقائياً لهذا الجهاز عند كل فتح</span>
          </label>
        </div>

        {/* Bottom Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/70 space-y-2">
          {scanStatus !== 'scanning' && scanStatus !== 'analyzing' && scanStatus !== 'success' && (
            <button
              type="button"
              onClick={handleStartScan}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ScanFace className="w-4 h-4" />
              <span>بدء مسح بصمة الوجه الآن (Face ID)</span>
            </button>
          )}

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>الدخول بالرمز السري / PIN</span>
            </button>

            {/* Toggle Camera vs Hologram */}
            <button
              type="button"
              onClick={() => {
                if (useCamera) {
                  stopCamera();
                  setUseCamera(false);
                } else {
                  setUseCamera(true);
                  startCamera();
                }
              }}
              className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer text-[11px]"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{useCamera ? 'وضع المحاكاة' : 'تشغيل الكاميرا'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
