import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Trophy } from 'lucide-react';
import { getGradeLabel } from '../../utils/grades';

const rankLabels = ['🥇 الأول', '🥈 الثاني', '🥉 الثالث'];

const InfoBadge = ({ children, tone = 'slate', icon: Icon }: any) => {
  const toneClasses = {
    slate: 'bg-slate-500/15 text-slate-100',
    warning: 'bg-amber-500/15 text-amber-100',
    danger: 'bg-red-500/15 text-red-100',
    primary: 'bg-blue-500/15 text-blue-100',
  };
  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${toneClasses[tone as keyof typeof toneClasses]}`}>
      {Icon && <Icon size={14} />}
      {children}
    </div>
  );
};

const SurfaceCard = ({ children, className = '' }: any) => (
  <div className={`rounded-[2rem] border border-white/10 bg-white/8 backdrop-blur-2xl ${className}`}>
    {children}
  </div>
);

export const TopStudentsShowcase = ({ compact = false, variant = 'list' }: { compact?: boolean; variant?: 'list' | 'circles' }) => {
  const [groups, setGroups] = useState<any[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    fetch('/api/public/top-students')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setGroups(data);
      })
      .catch(() => {});
  }, []);

  const getRankLabel = (rank: number) => rankLabels[rank - 1] || `المركز ${rank}`;

  useEffect(() => {
    if (groups.length <= 1) return;
    const timer = window.setInterval(() => setIndex((prev) => (prev + 1) % groups.length), 3500);
    return () => window.clearInterval(timer);
  }, [groups.length]);

  const active = groups[index];
  if (!active) return null;

  if (variant === 'circles') {
    return (
      <div className={`rounded-[2rem] border border-white/10 bg-white/8 backdrop-blur-2xl ${compact ? 'p-4' : 'p-6 md:p-8'}`}>
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <p className="text-sky-200 text-xs font-black mb-1">لوحة الشرف</p>
            <h3 className="text-xl font-black text-white">{getGradeLabel(active.grade)}</h3>
          </div>
          <InfoBadge tone="warning" icon={Trophy}>أفضل 3 طلاب</InfoBadge>
        </div>
        <div className="flex flex-wrap justify-center gap-4 md:gap-6">
          {(active.students || []).map((student: any, idx: number) => (
            <motion.div 
              key={`${active.grade}-${student.id}`} 
              initial={{ opacity: 0, y: 12 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="flex flex-col items-center text-center gap-2"
            >
              <div className="relative">
                <img 
                  src={student.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}&background=0f172a&color=fff`} 
                  className="w-20 h-20 md:w-24 md:h-24 rounded-full object-cover border-2 border-white/20 shadow-xl" 
                  referrerPolicy="no-referrer" 
                />
                <span className="absolute -bottom-1 -left-1 min-w-8 h-8 px-2 rounded-full bg-gradient-to-br from-amber-300 to-orange-400 text-slate-950 text-[10px] font-black flex items-center justify-center border border-white/40">
                  {idx + 1}
                </span>
              </div>
              <div>
                <p className="font-black text-white text-sm md:text-base max-w-[110px] line-clamp-2">
                  {student.name}
                </p>
                <p className="text-[11px] text-amber-200 font-black">{getRankLabel(idx + 1)}</p>
                <p className="text-[11px] text-slate-300 font-bold">الدرجة: {Math.round(Number(student.avg_percentage || 0))}%</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-[2rem] border border-white/10 bg-white/8 backdrop-blur-2xl ${compact ? 'p-4' : 'p-6 md:p-8'}`}>
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-sky-200 text-xs font-black mb-1">الأوائل المتصدرون</p>
          <h3 className="text-xl font-black text-white">{getGradeLabel(active.grade)}</h3>
        </div>
        <InfoBadge tone="warning" icon={Trophy}>أفضل 3 طلاب</InfoBadge>
      </div>
      <div className="space-y-3">
        {(active.students || []).map((student: any, idx: number) => (
          <motion.div 
            key={`${active.grade}-${student.id}`} 
            initial={{ opacity: 0, y: 12 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="flex items-center gap-3 rounded-[1.5rem] border border-white/10 bg-slate-950/30 p-3"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 text-slate-950 flex items-center justify-center font-black">
              {idx + 1}
            </div>
            <img 
              src={student.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}&background=0f172a&color=fff`} 
              className="w-12 h-12 rounded-2xl object-cover border border-white/10" 
              referrerPolicy="no-referrer" 
            />
            <div className="min-w-0 flex-1">
              <p className="font-black text-white truncate">{student.name}</p>
              <p className="text-xs text-amber-200 font-black">{getRankLabel(idx + 1)}</p>
              <p className="text-xs text-slate-300 font-bold">
                الدرجة: {Math.round(Number(student.avg_percentage || 0))}% 
                {student.best_duration_seconds ? ` • أسرع وقت: ${Math.max(1, Math.round(student.best_duration_seconds / 60))} د` : ''}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

const TopStudentsPage = () => (
  <div className="space-y-6">
    <SurfaceCard className="p-6 md:p-8 bg-gradient-to-l from-slate-950 via-slate-900 to-primary text-white border-0">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sky-200 font-black mb-2">لوحة الشرف</p>
          <h2 className="text-3xl md:text-4xl font-black">أوائل الطلاب</h2>
          <p className="text-white/80 leading-7 mt-3">
            أفضل الطلاب يتم ترتيبهم تلقائياً حسب أعلى متوسط درجات ثم أقل وقت مُستغرق داخل الامتحانات، مع إمكانية إضافة أوائل يدويين من لوحة الأدمن.
          </p>
        </div>
        <InfoBadge tone="warning" icon={Trophy}>تحفيز مستمر للتفوق</InfoBadge>
      </div>
    </SurfaceCard>
    <TopStudentsShowcase variant="circles" />
  </div>
);

export default TopStudentsPage;
