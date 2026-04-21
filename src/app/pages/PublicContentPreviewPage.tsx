import React, { useState, useEffect } from 'react';
import { usePublicPlatformData } from '../app-utils';

const PublicContentPreviewPage = ({ 
  type, 
  id, 
  onAuth, 
  onBack 
}: { 
  type: 'course' | 'lesson'
  id: string
  onAuth: (mode: 'login' | 'register') => void
  onBack: () => void 
}) => {
  const { settings } = usePublicPlatformData();
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [preview, setPreview] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoadingPreview(true);
    setError('');
    fetch(`/api/public/${type}s/${id}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'تعذر تحميل المحتوى');
        setPreview(data);
      })
      .catch((err: any) => setError(err?.message || 'تعذر تحميل المحتوى'))
      .finally(() => setLoadingPreview(false));
  }, [type, id]);

  return (
    <div dir="rtl" className="min-h-screen bg-[#020817] text-white">
      <div className="theme-auth-background fixed inset-0 -z-10" />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <button onClick={onBack} className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 font-black text-white">الرجوع للرئيسية</button>
          <div className="text-right">
            <div className="text-sm font-black text-sky-200">معاينة قبل التسجيل</div>
            <div className="text-2xl font-black text-white">{settings.platform_name || 'الدكتور في اللغة العربية'}</div>
          </div>
        </div>

        {loadingPreview ? <div className="rounded-[2rem] border border-white/10 bg-white/5 p-10 text-center font-black">جاري تحميل التفاصيل...</div> : null}
        {error ? <div className="rounded-[2rem] border border-rose-400/20 bg-rose-500/10 p-6 text-center font-black text-rose-100">{error}</div> : null}
        {!loadingPreview && !error && preview ? (
          <div className="grid gap-6 lg:grid-cols-[1.1fr,0.9fr]">
            <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/6 backdrop-blur-xl">
              <div className="relative h-72 bg-slate-950/60">
                {preview.image_url ? (
                  <img src={preview.image_url} alt={preview.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-6xl font-black text-sky-200">
                    {type === 'course' ? 'ك' : 'د'}
                  </div>
                )}
              </div>
              <div className="space-y-4 p-6 md:p-8">
                <div className="inline-flex rounded-full border border-sky-300/20 bg-sky-400/10 px-4 py-2 text-sm font-black text-sky-100">
                  {type === 'course' ? 'كورس فعلي داخل المنصة' : 'درس فعلي داخل المنصة'}
                </div>
                <h1 className="text-3xl font-black text-white md:text-4xl">{preview.title}</h1>
                <p className="text-base leading-8 text-slate-300">
                  {preview.description || 'هذا المحتوى متاح داخل المنصة بعد التسجيل أو تسجيل الدخول.'}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="text-xs font-black text-slate-400">الصف</div>
                    <div className="mt-2 font-black text-white">{preview.grade || 'عام'}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="text-xs font-black text-slate-400">عدد الدروس</div>
                    <div className="mt-2 font-black text-white">{preview.lesson_count ?? 1}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="text-xs font-black text-slate-400">عدد الطلاب</div>
                    <div className="mt-2 font-black text-white">{preview.student_count ?? 0}</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-5">
              <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6 backdrop-blur-xl">
                <h2 className="text-2xl font-black text-white">جاهز تبدأ؟</h2>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  سجل حسابك أو ادخل الآن عشان تفتح المحتوى الحقيقي، تشوف الكارت الكامل، وتبدأ المشاهدة أو الاشتراك.
                </p>
                <div className="mt-6 grid gap-3">
                  <button 
                    onClick={() => onAuth('register')} 
                    className="rounded-2xl bg-gradient-to-l from-sky-400 via-blue-500 to-blue-700 px-5 py-4 font-black text-white shadow-[0_18px_40px_rgba(37,99,235,.32)]"
                  >
                    إنشاء حساب
                  </button>
                  <button 
                    onClick={() => onAuth('login')} 
                    className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 font-black text-white"
                  >
                    تسجيل الدخول
                  </button>
                </div>
              </div>
              <div className="rounded-[2rem] border border-white/10 bg-slate-950/50 p-6">
                <h3 className="text-lg font-black text-white">ماذا ستجد بعد الدخول؟</h3>
                <div className="mt-4 space-y-3 text-sm font-bold text-slate-300">
                  <div className="auth-panel-soft rounded-2xl px-4 py-3">عرض الكورس أو الدرس بكامل التفاصيل</div>
                  <div className="auth-panel-soft rounded-2xl px-4 py-3">متابعة المشاهدة والتقدم داخل المنصة</div>
                  <div className="auth-panel-soft rounded-2xl px-4 py-3">الوصول للاختبارات والمرفقات والتعليقات</div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default PublicContentPreviewPage;
