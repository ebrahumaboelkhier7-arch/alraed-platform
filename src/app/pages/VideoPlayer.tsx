import React, { useState, useEffect } from 'react';
import { AlertCircle, X, Trash2 } from 'lucide-react';
import Plyr from 'plyr';
import 'plyr/dist/plyr.css';
import { useAuth } from '../../hooks/useAuth';
import { useActiveTermMode, getAvailableTermOptions } from '../app-utils';

const VideoPlayer = ({ lesson, onBack }: any) => {
  const { apiFetch, user } = useAuth();
  const activeTermMode = useActiveTermMode(true);
  const termOptions = getAvailableTermOptions(activeTermMode, { includeAll: true });
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [playback, setPlayback] = useState<any>(null);
  const [loadingPlayback, setLoadingPlayback] = useState(true);
  const [playbackError, setPlaybackError] = useState('');
  const [watermarkTick, setWatermarkTick] = useState(Date.now());
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const plyrRef = React.useRef<any>(null);
  const progressRef = React.useRef(0);
  const lastSentProgressRef = React.useRef(0);
  const initialProgressRef = React.useRef(typeof lesson?.progress_percent === 'number' ? lesson.progress_percent : 0);

  const saveProgress = async (forcedProgress?: number) => {
    const nextProgress = Math.max(0, Math.min(100, Math.round(forcedProgress ?? progressRef.current ?? 0)));
    if (nextProgress <= 0) return;
    if (!forcedProgress && Math.abs(nextProgress - lastSentProgressRef.current) < 4 && nextProgress < 100) return;
    lastSentProgressRef.current = nextProgress;
    await apiFetch(`/api/lessons/${lesson.id}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ progress_percent: nextProgress })
    }).catch(() => null);
  };

  useEffect(() => {
    let cancelled = false;
    const fetchPlayback = async () => {
      setLoadingPlayback(true);
      setPlaybackError('');
      try {
        const res = await apiFetch(`/api/lessons/${lesson.id}/playback`);
        if (!res) return;
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'تعذر تحميل الفيديو');
        if (!cancelled) setPlayback(data);
      } catch (err: any) {
        if (!cancelled) setPlaybackError(err?.message || 'تعذر تحميل الفيديو');
      } finally {
        if (!cancelled) setLoadingPlayback(false);
      }
    };
    fetchPlayback();
    return () => { cancelled = true; };
  }, [lesson?.id]);

  useEffect(() => {
    if (playback?.stream_url && playback?.provider !== 'youtube' && !plyrRef.current) {
      plyrRef.current = new Plyr(videoRef.current, {
        controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'captions', 'settings', 'fullscreen'],
        autoplay: false,
        clickToPlay: true,
        hideControls: false,
        resetOnEnd: false,
        disableContextMenu: true,
        loadSprite: true,
        iconPrefix: 'plyr',
        iconUrl: 'https://cdn.plyr.io/3.7.8/plyr.svg',
        blankVideo: '',
        quality: { default: 576, options: [4320, 2880, 2160, 1440, 1080, 720, 576, 480, 360, 240] },
        loop: { active: false },
        speed: { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] },
        keyboard: { focused: true, global: false },
        tooltips: { controls: false, seek: true },
        captions: { active: false, language: 'auto', update: false },
        fullscreen: { enabled: true, fallback: true, iosNative: false },
        storage: { enabled: true, key: 'plyr' },
        ads: { enabled: false },
        previewThumbnails: { enabled: false },
        vimeo: { byline: false, portrait: false, title: false, speed: true, transparent: false },
        youtube: { rel: 0, showinfo: 0, iv_load_policy: 3, modestbranding: 1, customControls: true, noCookie: false },
      });

      const player = plyrRef.current;
      if (player) {
        player.on('ready', () => {
          const initialPercent = initialProgressRef.current || 0;
          if (initialPercent > 0 && initialPercent < 95) {
            const duration = player.duration;
            if (duration) {
              const targetTime = Math.min(duration - 3, (initialPercent / 100) * duration);
              if (Number.isFinite(targetTime) && targetTime > 0) {
                (player as any)?.seek?.(targetTime);
              }
            }
          }
        });

        player.on('timeupdate', () => {
          const currentTime = player.currentTime || 0;
          const duration = player.duration || 1;
          const percent = Math.max(progressRef.current, (currentTime / duration) * 100);
          progressRef.current = percent;
        });

        player.on('pause', () => { void saveProgress(); });
        player.on('ended', () => {
          progressRef.current = 100;
          void saveProgress(100);
        });
      }
    }

    return () => {
      if (plyrRef.current) {
        plyrRef.current.destroy();
        plyrRef.current = null;
      }
    };
  }, [playback]);

  useEffect(() => {
    const fetchData = async () => {
      const res = await apiFetch(`/api/lessons/${lesson.id}/comments`);
      if (res) {
        const data = await res.json();
        if (Array.isArray(data)) setComments(data);
      }
    };
    fetchData();
  }, [lesson.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setWatermarkTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      void saveProgress();
    };
  }, []);

  const handlePostComment = async () => {
    if (!newComment.trim()) return;
    const res = await apiFetch(`/api/lessons/${lesson.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: newComment })
    });
    if (res && res.ok) {
      setComments([{
        id: Date.now(),
        content: newComment,
        user_name: user?.name,
        user_avatar: user?.avatar,
        created_at: new Date().toISOString()
      }, ...comments]);
      setNewComment('');
    }
  };

  const handleDeleteComment = async (id: number) => {
    const res = await apiFetch(`/api/comments/${id}`, { method: 'DELETE' });
    if (res && res.ok) {
      setComments(comments.filter(c => c.id !== id));
    }
  };

  const watermarkLabel = playback?.watermark_text || `${user?.name || 'طالب'} • ${new Date(watermarkTick).toLocaleTimeString('ar-EG')}`;
  const watermarkPositions = [
    'top-4 right-4',
    'bottom-4 left-4',
    'top-1/2 right-6 -translate-y-1/2',
    'bottom-8 right-1/3'
  ];
  const watermarkPosition = watermarkPositions[Math.floor(watermarkTick / 30000) % watermarkPositions.length];

  return (
    <div className="space-y-4 md:space-y-6">
      <button onClick={onBack} className="flex items-center gap-2 text-slate-500 hover:text-primary font-bold">
        <X size={20} /> عودة للدروس
      </button>
      <div className="bg-white p-4 md:p-6 rounded-3xl shadow-lg border border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 md:gap-4 mb-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold leading-tight">{lesson.title}</h2>
            <p className="text-slate-400 text-sm mt-2">نسبة التقدم الحالية: {Math.max(0, Math.round(progressRef.current || lesson.progress_percent || 0))}%</p>
          </div>
          <div className="text-xs font-black px-3 py-2 rounded-xl bg-primary/5 text-primary border border-primary/10">
            نظام مشاهدة محمي
          </div>
        </div>

        <div
          className="aspect-video bg-black rounded-2xl overflow-hidden mb-6 relative select-none"
          onContextMenu={(e) => e.preventDefault()}
        >
          {loadingPlayback ? (
            <div className="absolute inset-0 flex items-center justify-center text-white/80 bg-slate-950">
              <div className="text-center space-y-3">
                <div className="w-10 h-10 mx-auto border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <p className="font-bold">جار تجهيز الفيديو بشكل آمن...</p>
              </div>
            </div>
          ) : playbackError ? (
            <div className="absolute inset-0 flex items-center justify-center text-white bg-slate-950 p-6 text-center">
              <div className="space-y-4 max-w-xl">
                <AlertCircle className="mx-auto" size={42} />
                <p className="font-black text-lg">تعذر تشغيل هذا الدرس الآن</p>
                <p className="text-white/75 leading-7">{playbackError}</p>
              </div>
            </div>
          ) : playback?.provider === 'youtube' ? (
            <>
              <iframe
                src={playback.embed_url}
                className="w-full h-full"
                loading="lazy"
                frameBorder="0"
                allowFullScreen
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-same-origin allow-scripts allow-presentation"
                title={lesson.title}
              ></iframe>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/80 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/40 to-transparent" />
              <div className={`pointer-events-none absolute ${watermarkPosition} max-w-[70vw] bg-black/35 text-white text-[10px] md:text-[11px] px-2.5 md:px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-sm font-bold truncate`}>
                {watermarkLabel}
              </div>
            </>
          ) : playback?.stream_url ? (
            <>
              <video
                ref={videoRef}
                src={playback.stream_url}
                className="w-full h-full"
                playsInline
              ></video>
              <div className={`pointer-events-none absolute ${watermarkPosition} max-w-[70vw] bg-black/35 text-white text-[10px] md:text-[11px] px-2.5 md:px-3 py-1.5 rounded-full border border-white/10 backdrop-blur-sm font-bold truncate`}>
                {watermarkLabel}
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-white bg-slate-950 p-6 text-center">
              <div className="space-y-4 max-w-xl">
                <AlertCircle className="mx-auto" size={42} />
                <p className="font-black text-lg">لم يتم إعداد فيديو صالح لهذا الدرس</p>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px] text-slate-500 mb-6">
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-start gap-2">
            <AlertCircle size={14} className="text-primary mt-0.5 shrink-0" />
            <span>تم تحسين نظام الدروس ليخفي الرابط المباشر عن شاشة الطالب، مع حفظ التقدم الفعلي وإضافة طبقة حماية داخل المشغل.</span>
          </div>
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-start gap-2">
            <AlertCircle size={14} className="text-primary mt-0.5 shrink-0" />
            <span>تم تعطيل التحميل المباشر من مشغل HTML5 قدر الإمكان، ومنع الضغط بزر الفأرة الأيمن، مع علامة مائية متحركة أثناء المشاهدة.</span>
          </div>
        </div>

        <p className="text-slate-600 leading-relaxed mb-6 md:mb-8 text-sm md:text-base">{lesson.description}</p>

        <div className="border-t border-slate-100 pt-8">
          <h3 className="text-xl font-bold mb-6">التعليقات ({comments.length})</h3>

          <div className="flex gap-4 mb-8">
            <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-slate-100 shrink-0">
              <img 
                src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name}&background=random`} 
                className="w-full h-full object-cover" 
              />
            </div>
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                placeholder="اكتب تعليقك هنا..."
                className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl px-6 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all font-bold"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handlePostComment()}
              />
              <button
                onClick={handlePostComment}
                className="bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all"
              >
                نشر
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {comments.map(comment => (
              <div key={comment.id} className="flex gap-4">
                <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-100 shrink-0">
                  <img 
                    src={comment.user_avatar || `https://ui-avatars.com/api/?name=${comment.user_name}&background=random`} 
                    className="w-full h-full object-cover" 
                  />
                </div>
                <div className="flex-1 bg-slate-50 p-4 rounded-2xl rounded-tr-none">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900">{comment.user_name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">{new Date(comment.created_at).toLocaleString('ar-EG')}</span>
                      {(user?.role === 'admin' || user?.role === 'supervisor' || user?.id === comment.user_id) && (
                        <button 
                          onClick={() => handleDeleteComment(comment.id)} 
                          className="text-red-400 hover:text-red-600 p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-slate-600 text-sm leading-relaxed">{comment.content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
