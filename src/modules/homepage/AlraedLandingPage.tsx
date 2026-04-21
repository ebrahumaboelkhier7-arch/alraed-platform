import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  ChevronLeft,
  Facebook,
  FileText,
  Instagram,
  LayoutGrid,
  Mail,
  LoaderCircle,
  MessageCircleMore,
  Phone,
  Play,
  RefreshCcw,
  Sparkles,
  Star,
  Users,
  Video,
  Youtube,
  BarChart3,
} from 'lucide-react';
import type { LandingPageContent, HomeSectionKey } from './types';
import { landingPageDefaults } from './default-data';
import { Badge, Button, Card, Input } from '../../components/ui';

const iconMap = {
  BookOpen,
  Video,
  FileText,
  Users,
  LayoutGrid,
  RefreshCcw,
  MessageCircleMore,
  BarChart3,
  Award,
  Sparkles,
} as const;

type Props = {
  content?: LandingPageContent;
  onAction?: (action: string) => void;
  reviewSubmission?: {
    form: { studentName: string; content: string; rating: number };
    state: { loading: boolean; error: string; success: string };
    onChange: (patch: Partial<{ studentName: string; content: string; rating: number }>) => void;
    onSubmit: () => void;
  };
};

const sectionAnchorMap: Record<HomeSectionKey, string> = {
  hero: 'hero',
  features: 'features',
  featuredCourses: 'courses',
  featuredLessons: 'lessons',
  topStudents: 'top-students',
  testimonials: 'testimonials',
  preview: 'preview',
  contact: 'contact',
  footer: 'footer',
};

const mergeContent = (incoming?: LandingPageContent): LandingPageContent => {
  if (!incoming) return landingPageDefaults;
  return {
    ...landingPageDefaults,
    ...incoming,
    hero: { ...landingPageDefaults.hero, ...incoming.hero },
    features: { ...landingPageDefaults.features, ...incoming.features },
    featuredCourses: { ...landingPageDefaults.featuredCourses, ...incoming.featuredCourses },
    featuredLessons: { ...landingPageDefaults.featuredLessons, ...incoming.featuredLessons },
    topStudents: { ...landingPageDefaults.topStudents, ...incoming.topStudents },
    testimonials: { ...landingPageDefaults.testimonials, ...incoming.testimonials },
    preview: { ...landingPageDefaults.preview, ...incoming.preview },
    contact: { ...landingPageDefaults.contact, ...incoming.contact },
    footer: { ...landingPageDefaults.footer, ...incoming.footer },
  };
};

const SectionShell = ({ id, eyebrow, title, description, children }: React.PropsWithChildren<{ id: string; eyebrow?: string; title: string; description?: string }>) => (
  <section id={id} className="relative py-14 md:py-20 xl:py-24">
    <div className="mx-auto max-w-7xl px-4 sm:px-5 md:px-6">
      <motion.div initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.55 }} className="mb-8 md:mb-14 max-w-3xl">
        {eyebrow ? <div className="section-heading-badge mb-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold"><Sparkles size={14} /> {eyebrow}</div> : null}
        <h2 className="text-2xl sm:text-3xl md:text-5xl font-black text-white leading-tight">{title}</h2>
        {description ? <p className="mt-4 text-slate-300 leading-7 sm:leading-8 text-sm md:text-lg">{description}</p> : null}
      </motion.div>
      {children}
    </div>
  </section>
);

export default function AlraedLandingPage({ content, onAction, reviewSubmission }: Props) {
  const data = useMemo(() => mergeContent(content), [content]);
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [contactState, setContactState] = useState<{ loading: boolean; error: string; success: string }>({ loading: false, error: '', success: '' });

  const orderedSections = [...data.sections].filter((section) => section.enabled).sort((a, b) => a.order - b.order);
  const enabledTestimonials = data.testimonials.items.filter((item) => item.enabled);
  const activeTestimonial = enabledTestimonials[testimonialIndex] || enabledTestimonials[0];
  const navPlatformName = data.hero.platformName || data.hero.title || 'المنصة التعليمية';
  const navItems = orderedSections.filter((section) => section.id !== 'hero' && section.id !== 'footer').slice(0, 4);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };


  const submitContactForm = async () => {
    if (contactState.loading) return;
    setContactState({ loading: true, error: '', success: '' });
    try {
      const res = await fetch('/api/public/contact-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'تعذر إرسال الرسالة حالياً');
      setContactForm({ name: '', email: '', phone: '', message: '' });
      setContactState({ loading: false, error: '', success: data?.message || 'تم إرسال رسالتك بنجاح' });
    } catch (error: any) {
      setContactState({ loading: false, error: error?.message || 'تعذر إرسال الرسالة حالياً', success: '' });
    }
  };

  const renderAction = (action: typeof data.hero.actions[number]) => {
    const variants = {
      primary: 'solid',
      secondary: 'soft',
      ghost: 'ghost',
    } as const;
    return (
      <Button key={action.id} type="button" onClick={() => onAction?.(action.action || action.href || action.id)} variant={variants[action.variant || 'primary']} size="lg" className="w-full sm:w-auto shadow-[0_18px_50px_rgba(37,99,235,.18)]" icon={<ArrowLeft size={18} />}>
        {action.label}
      </Button>
    );
  };

  return (
    <div dir="rtl" className="auth-shell min-h-screen overflow-x-hidden text-white mobile-safe-scroll">
      <div className="theme-auth-background fixed inset-0 -z-10" />
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="hero-glow-orb absolute right-[10%] top-[10%] h-56 w-56 rounded-full bg-blue-500/18 blur-[100px]" />
        <div className="hero-glow-orb absolute left-[8%] top-[32%] h-64 w-64 rounded-full bg-cyan-400/12 blur-[120px]" style={{ animationDelay: '1.1s' }} />
        <div className="hero-glow-orb absolute bottom-[8%] right-[20%] h-52 w-52 rounded-full bg-sky-300/10 blur-[90px]" style={{ animationDelay: '2s' }} />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-[linear-gradient(180deg,rgba(8,17,36,0.88),rgba(8,17,36,0.72))] shadow-[0_14px_40px_rgba(8,17,36,.12)] backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-5 md:px-6">
          <button type="button" onClick={() => scrollToSection('hero')} className="group flex items-center gap-3 text-right transition-all hover:opacity-100">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-sky-300 via-blue-500 to-indigo-600 text-xl font-black text-white shadow-[0_18px_46px_rgba(37,99,235,.24)] ring-1 ring-white/10 transition-all duration-300 group-hover:scale-[1.04]">
              {data.hero.logoImageUrl ? <img src={data.hero.logoImageUrl} alt={navPlatformName} className="h-full w-full object-cover" /> : <span>{data.hero.logoLetter || 'ر'}</span>}
            </div>
            <div>
              {data.hero.navBrandVisible !== false ? <div className="text-[11px] font-black uppercase tracking-[0.28em] text-sky-200/80">{data.hero.navEnglishLabel || 'ALRAED PLATFORM'}</div> : null}
              {data.hero.navBrandVisible !== false ? <div className="text-sm font-black text-white sm:text-base">{navPlatformName}</div> : null}
            </div>
          </button>

          <div className="hidden items-center gap-2 lg:flex">
            {navItems.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => scrollToSection(sectionAnchorMap[section.id])}
                className="fresh-button-secondary rounded-full px-4 py-2 text-sm font-bold text-slate-100"
              >
                {section.id === 'featuredCourses' ? 'الكورسات' : section.id === 'featuredLessons' ? 'الدروس' : section.id === 'topStudents' ? 'المتفوقون' : section.id === 'testimonials' ? 'آراء الطلاب' : section.id === 'features' ? 'المميزات' : section.id === 'preview' ? 'معاينة' : section.id === 'contact' ? 'تواصل معنا' : section.id}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button type="button" onClick={() => onAction?.('login')} variant="soft" className="px-4 py-2.5 text-sm sm:px-5">تسجيل الدخول</Button>
            <Button type="button" onClick={() => onAction?.('register')} className="px-4 py-2.5 text-sm sm:px-5">إنشاء حساب</Button>
          </div>
        </div>
      </header>

      {orderedSections.map((section) => {
        switch (section.id) {
          case 'hero':
            return (
              <section key={section.id} id="hero" className="relative isolate min-h-[100svh] overflow-hidden">
                {data.hero.backgroundImageUrl ? <img src={data.hero.backgroundImageUrl} className="absolute inset-0 h-full w-full object-cover opacity-20" /> : null}
                <div className="pointer-events-none absolute inset-0">
                  <motion.div animate={{ y: [0, -18, 0], x: [0, 12, 0] }} transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }} className="absolute right-[12%] top-[18%] h-20 w-20 rounded-[2rem] border border-white/10 bg-white/10 backdrop-blur-xl" />
                  <motion.div animate={{ y: [0, 16, 0], x: [0, -10, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }} className="absolute left-[10%] top-[28%] h-14 w-14 rounded-[1.5rem] border border-sky-300/20 bg-sky-300/10 backdrop-blur-xl" />
                  <motion.div animate={{ y: [0, -12, 0], x: [0, 8, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }} className="absolute bottom-[16%] right-[18%] h-16 w-16 rounded-full border border-cyan-300/20 bg-cyan-300/10 backdrop-blur-xl" />
                </div>
                <div className="mx-auto flex min-h-[calc(100svh-72px)] max-w-7xl flex-col justify-center px-4 py-12 sm:px-5 md:px-6 md:py-16">
                  <div className="mx-auto max-w-5xl text-center">
                    {data.hero.badge ? <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-5"><Badge tone="accent" className="px-4 py-2 text-xs md:text-sm"><Sparkles size={15} /> {data.hero.badge}</Badge></motion.div> : null}
                    <motion.h1 initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.05 }} className="mx-auto max-w-4xl text-4xl sm:text-5xl font-black leading-[1.1] text-white md:text-6xl xl:text-7xl">{data.hero.title}</motion.h1>
                    {data.hero.subtitle ? <motion.p initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.15 }} className="mt-4 text-base sm:text-lg md:text-2xl font-bold text-slate-100">{data.hero.subtitle}</motion.p> : null}
                    <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.25 }} className="mx-auto mt-5 max-w-3xl text-sm sm:text-base leading-7 sm:leading-8 text-slate-300 md:text-xl">{data.hero.description}</motion.p>
                    {data.hero.heroLogoVisible !== false ? (
                      <motion.div initial={{ opacity: 0, scale: 0.9, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.7, delay: 0.2 }} className="mx-auto mt-8 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center overflow-hidden rounded-[28px] bg-gradient-to-br from-sky-400 via-blue-500 to-blue-700 text-4xl font-black text-white shadow-[0_22px_70px_rgba(37,99,235,.35)] md:h-28 md:w-28 md:text-5xl">
                        {data.hero.logoImageUrl ? <img src={data.hero.logoImageUrl} alt={data.hero.title} className="h-full w-full object-cover" /> : <span>{data.hero.logoLetter || 'ر'}</span>}
                      </motion.div>
                    ) : null}
                    {data.hero.promoImageUrl ? (
                      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.3 }} className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-[2rem] border border-white/10 bg-white/6 p-3 shadow-[0_24px_90px_rgba(2,6,23,.34)] backdrop-blur-2xl">
                        <img src={data.hero.promoImageUrl} alt={data.hero.title} className="max-h-[420px] w-full rounded-[1.5rem] object-cover" />
                      </motion.div>
                    ) : null}
                    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.35 }} className="mt-9 flex flex-col items-center gap-3 md:gap-4">
                      {data.hero.actions.map(renderAction)}
                    </motion.div>
                    {data.hero.trustIndicators?.length ? (
                      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.45 }} className="mt-8 flex flex-wrap justify-center gap-3">
                        {data.hero.trustIndicators.map((item) => <Badge key={item} tone="neutral" className="px-4 py-2 text-sm">{item}</Badge>)}
                      </motion.div>
                    ) : null}
                  </div>

                  <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45 }} className="relative mx-auto mt-12 w-full max-w-6xl">
                    <div className="absolute -inset-6 rounded-[38px] bg-gradient-to-br from-sky-400/18 via-blue-500/10 to-transparent blur-3xl" />
                    <div className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] border border-white/10 bg-white/6 p-4 sm:p-5 shadow-[0_24px_90px_rgba(2,6,23,.34)] backdrop-blur-2xl">
                      <div className="absolute left-0 right-0 top-0 h-px bg-gradient-to-l from-transparent via-sky-300/60 to-transparent" />
                      <div className="grid gap-3 md:grid-cols-3">
                        {data.hero.quickStats.map((stat, index) => (
                          <motion.div key={stat.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.18 + index * 0.1 }} className="rounded-[22px] border border-white/8 bg-slate-950/35 p-4 sm:p-5 shadow-inner shadow-white/5 text-center">
                            <div className="text-3xl font-black text-white">{stat.value}</div>
                            <div className="mt-2 text-sm font-bold text-slate-200">{stat.label}</div>
                            {stat.hint ? <div className="mt-1 text-xs text-slate-400">{stat.hint}</div> : null}
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                </div>
              </section>
            );
          case 'features':
            return (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="ميزات المنصة" title={data.features.title} description={data.features.description}>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {data.features.items.filter((item) => item.enabled).map((item, index) => {
                    const Icon = iconMap[item.icon as keyof typeof iconMap] || Sparkles;
                    return (
                      <Card as={motion.article} key={item.id} variant="soft" interactive initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.45, delay: index * 0.08 }} className="group relative overflow-hidden rounded-[28px] p-6">
                        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-sky-300/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                        <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/20 to-blue-600/20 text-sky-200 ring-1 ring-white/10"><Icon size={24} /></div>
                        <h3 className="text-xl font-black text-white">{item.title}</h3>
                        <p className="mt-3 text-sm leading-7 text-slate-300">{item.description}</p>
                      </Card>
                    );
                  })}
                </div>
              </SectionShell>
            );
          case 'featuredCourses':
            return (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="كورسات مختارة" title={data.featuredCourses.title} description={data.featuredCourses.description}>
                <div className="grid gap-6 lg:grid-cols-3">
                  {data.featuredCourses.items.filter((item) => item.enabled).map((item, index) => (
                    <Card as={motion.article} key={item.id} interactive initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.08 }} className="overflow-hidden rounded-[30px]">
                      <div className="relative h-52 overflow-hidden bg-gradient-to-br from-sky-500/30 to-blue-900/40">
                        {item.imageUrl ? <img src={item.imageUrl} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" /> : <div className="flex h-full items-center justify-center text-slate-200"><BookOpen size={42} /></div>}
                        {item.badge ? <span className="absolute right-4 top-4 rounded-full border border-white/10 bg-slate-950/55 px-3 py-1 text-xs font-black text-white backdrop-blur-xl">{item.badge}</span> : null}
                      </div>
                      <div className="p-6">
                        <h3 className="text-2xl font-black text-white">{item.title}</h3>
                        <p className="mt-3 line-clamp-2 text-sm leading-7 text-slate-300">{item.description}</p>
                        <div className="mt-5 flex flex-wrap gap-3 text-xs font-black text-slate-200">
                          <span className="rounded-full bg-white/7 px-3 py-2">{item.lessonCount} درس</span>
                          <span className="rounded-full bg-white/7 px-3 py-2">{item.studentCount} طالب</span>
                        </div>
                        <Button type="button" onClick={() => onAction?.(item.href || item.id)} className="mt-6" icon={<ChevronLeft size={17} />}>
                          {item.ctaLabel || 'عرض التفاصيل'}
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </SectionShell>
            );
          case 'featuredLessons':
            return (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="دروس مختارة" title={data.featuredLessons.title} description={data.featuredLessons.description}>
                <div className={`grid gap-5 ${data.featuredLessons.layout === 'slider' ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-2 xl:grid-cols-4'}`}>
                  {data.featuredLessons.items.filter((item) => item.enabled).map((item, index) => (
                    <motion.article key={item.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.08 }} className="overflow-hidden rounded-[26px] border border-white/10 bg-slate-950/30 p-4 backdrop-blur-xl">
                      <div className="mb-4 flex h-40 items-center justify-center rounded-[22px] bg-gradient-to-br from-blue-900/70 to-sky-500/20 text-slate-100">
                        {item.thumbnailUrl ? <img src={item.thumbnailUrl} className="h-full w-full rounded-[22px] object-cover" /> : <Play size={34} />}
                      </div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-black text-white">{item.title}</h3>
                          <p className="mt-2 text-xs font-bold text-slate-400">{item.courseTitle}</p>
                        </div>
                        <span className="rounded-full bg-white/7 px-3 py-2 text-[11px] font-black text-slate-200">{item.duration}</span>
                      </div>
                      <button type="button" onClick={() => onAction?.(item.href || item.id)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/6 px-4 py-3 font-black text-white transition-all hover:bg-white/10">مشاهدة <Play size={15} /></button>
                    </motion.article>
                  ))}
                </div>
              </SectionShell>
            );
          case 'topStudents':
            return (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="لوحة الشرف" title={data.topStudents.title} description={data.topStudents.description}>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {data.topStudents.items.filter((item) => item.enabled).map((item, index) => (
                    <motion.article key={item.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: index * 0.08 }} className="rounded-[24px] sm:rounded-[28px] border border-white/10 bg-white/6 p-4 sm:p-5 backdrop-blur-xl">
                      <div className="flex items-center gap-4">
                        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[22px] bg-gradient-to-br from-sky-400/25 to-blue-600/25 text-sky-100">
                          {item.imageUrl ? <img src={item.imageUrl} className="h-full w-full object-cover" /> : <Users size={26} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-xl font-black text-white">{item.name}</h3>
                          <p className="mt-1 text-sm font-bold text-slate-300">{item.subject}</p>
                        </div>
                        <span className="rounded-full bg-amber-300 px-3 py-2 text-xs font-black text-slate-950">{item.score}</span>
                      </div>
                      {item.badge ? <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/12 px-4 py-2 text-xs font-black text-amber-200"><Award size={14} /> {item.badge}</div> : null}
                    </motion.article>
                  ))}
                </div>
              </SectionShell>
            );
          case 'testimonials':
            return (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="آراء حقيقية" title={data.testimonials.title} description={data.testimonials.description}>
                <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
                  <div>
                    {activeTestimonial ? (
                      <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
                        <div className="testimonial-spotlight-card rounded-[30px] p-6 md:p-7">
                          <div className="flex items-center gap-4">
                            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[22px] bg-gradient-to-br from-sky-400/25 to-blue-600/25 text-sky-100">
                              {activeTestimonial.imageUrl ? <img src={activeTestimonial.imageUrl} className="h-full w-full object-cover" /> : <Users size={25} />}
                            </div>
                            <div>
                              <h3 className="text-xl font-black text-white">{activeTestimonial.name}</h3>
                              <p className="mt-1 text-sm font-bold text-slate-300">{activeTestimonial.role || 'طالب'}</p>
                            </div>
                          </div>
                          <div className="mt-6 flex gap-1 text-amber-300">{Array.from({ length: activeTestimonial.rating || 5 }).map((_, i) => <Star key={i} size={18} fill="currentColor" />)}</div>
                          <p className="mt-6 text-lg leading-9 text-slate-100">“{activeTestimonial.quote}”</p>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 lg:grid-cols-1 auto-rows-fr">
                          {enabledTestimonials.map((item, index) => (
                            <button key={item.id} type="button" onClick={() => setTestimonialIndex(index)} className={`testimonial-list-card h-full rounded-[24px] p-5 text-right ${index === testimonialIndex ? 'border-sky-300/28 bg-sky-400/12 shadow-[0_18px_40px_rgba(14,165,233,.18)]' : 'hover:-translate-y-1'}`}>
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <div className="font-black text-white">{item.name}</div>
                                  <div className="mt-1 text-xs font-bold text-slate-400">{item.role || 'طالب'}</div>
                                </div>
                                <div className="flex gap-0.5 text-amber-300">{Array.from({ length: Math.min(item.rating || 5, 5) }).map((_, i) => <Star key={i} size={14} fill="currentColor" />)}</div>
                              </div>
                              <p className="mt-4 line-clamp-3 text-sm leading-7 text-slate-300">{item.quote}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {reviewSubmission ? (
                    <div className="fresh-card rounded-[30px] p-6 md:p-7">
                      <div className="mb-5">
                        <h3 className="text-2xl font-black text-white">اكتب رأيك</h3>
                        <p className="mt-2 text-sm leading-7 text-slate-300">اكتب تقييمك كطالب، وسيظهر بعد مراجعة الإدارة. التقييمات المثبتة قد تظهر أولاً، والباقي يظهر عشوائيًا.</p>
                      </div>
                      <div className="space-y-4">
                        <Input value={reviewSubmission.form.studentName} onChange={(e) => reviewSubmission.onChange({ studentName: e.target.value })} placeholder="اسم الطالب" className="px-4 py-4" />
                        <div>
                          <div className="mb-2 text-sm font-black text-slate-200">عدد النجوم</div>
                          <div className="flex items-center gap-2">
                            {Array.from({ length: 5 }).map((_, index) => {
                              const starValue = index + 1;
                              const active = starValue <= Number(reviewSubmission.form.rating || 0);
                              return (
                                <button key={starValue} type="button" onClick={() => reviewSubmission.onChange({ rating: starValue })} className={`rounded-2xl border px-3 py-2 transition-all duration-300 ${active ? 'border-amber-300/30 bg-amber-300/10 text-amber-300 shadow-[0_12px_24px_rgba(245,158,11,.16)]' : 'border-white/10 bg-white/5 text-slate-500 hover:-translate-y-0.5 hover:text-amber-200'}`}>
                                  <Star size={20} fill={active ? 'currentColor' : 'none'} />
                                </button>
                              );
                            })}
                            <span className="text-sm font-black text-slate-300">{reviewSubmission.form.rating} / 5</span>
                          </div>
                        </div>
                        <textarea value={reviewSubmission.form.content} onChange={(e) => reviewSubmission.onChange({ content: e.target.value })} placeholder="اكتب رأيك في المنصة أو الشرح أو التجربة" rows={5} className="fresh-input px-4 py-4" />
                        <Button type="button" onClick={reviewSubmission.onSubmit} loading={reviewSubmission.state.loading} className="w-full rounded-2xl px-5 py-4 font-black disabled:opacity-70 disabled:cursor-not-allowed">{reviewSubmission.state.loading ? 'جارٍ الإرسال...' : 'إرسال الرأي'}</Button>
                        {reviewSubmission.state.error ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-100">{reviewSubmission.state.error}</div> : null}
                        {reviewSubmission.state.success ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-black text-emerald-100">{reviewSubmission.state.success}</div> : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              </SectionShell>
            );
          case 'preview':
            return data.preview.enabled ? (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="معاينة سريعة" title={data.preview.title} description={data.preview.description}>
                <div className="grid items-center gap-6 lg:gap-8 lg:grid-cols-[1.05fr_.95fr]">
                  <div className="rounded-[26px] sm:rounded-[32px] border border-white/10 bg-white/6 p-4 sm:p-6 backdrop-blur-xl">
                    <div className="relative flex min-h-[220px] sm:min-h-[280px] items-center justify-center overflow-hidden rounded-[24px] sm:rounded-[28px] bg-gradient-to-br from-blue-950 to-sky-700/30">
                      {data.preview.imageUrl ? <img src={data.preview.imageUrl} className="absolute inset-0 h-full w-full object-cover opacity-80" /> : null}
                      <button type="button" onClick={() => onAction?.(data.preview.videoUrl || 'preview')} className="relative z-10 inline-flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-white/12 text-white backdrop-blur-xl transition-all hover:scale-105 hover:bg-white/18"><Play size={30} fill="currentColor" /></button>
                    </div>
                  </div>
                  <div>
                    <div className="rounded-[26px] sm:rounded-[32px] border border-white/10 bg-slate-950/30 p-4 sm:p-6 backdrop-blur-xl">
                      <h3 className="text-2xl font-black text-white">فيديو تعريفي أو صورة Preview</h3>
                      <p className="mt-4 text-base leading-8 text-slate-300">هذا القسم اختياري بالكامل، ويمكن للأدمن استبدال الصورة، تغيير رابط الفيديو، أو إخفاء القسم بالكامل.</p>
                      <Button type="button" onClick={() => onAction?.(data.preview.videoUrl || 'preview')} className="mt-6" icon={<Play size={17} />}>{data.preview.ctaLabel || 'شاهد الآن'}</Button>
                    </div>
                  </div>
                </div>
              </SectionShell>
            ) : null;
          case 'contact':
            return data.contact.enabled ? (
              <SectionShell key={section.id} id={sectionAnchorMap[section.id]} eyebrow="تواصل مباشر" title={data.contact.title} description={data.contact.description}>
                <div className="grid gap-5 lg:gap-6 lg:grid-cols-[.95fr_1.05fr]">
                  <div className="rounded-[24px] sm:rounded-[30px] border border-white/10 bg-white/6 p-4 sm:p-6 backdrop-blur-xl">
                    <div className="space-y-4">
                      <Input value={contactForm.name} onChange={(e) => setContactForm((prev) => ({ ...prev, name: e.target.value }))} placeholder="الاسم" className="px-4 py-4" />
                      <Input value={contactForm.email} onChange={(e) => setContactForm((prev) => ({ ...prev, email: e.target.value }))} placeholder="البريد الإلكتروني" className="px-4 py-4" />
                      <Input value={contactForm.phone} onChange={(e) => setContactForm((prev) => ({ ...prev, phone: e.target.value }))} placeholder="رقم الهاتف (اختياري)" className="px-4 py-4" />
                      <textarea value={contactForm.message} onChange={(e) => setContactForm((prev) => ({ ...prev, message: e.target.value }))} placeholder="اكتب رسالتك" rows={5} className="fresh-input px-4 py-4" />
                      <Button type="button" onClick={submitContactForm} loading={contactState.loading} className="w-full rounded-2xl px-5 py-4 font-black disabled:opacity-70 disabled:cursor-not-allowed">{contactState.loading ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}</Button>
                      {contactState.error ? <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm font-black text-rose-100">{contactState.error}</div> : null}
                      {contactState.success ? <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm font-black text-emerald-100">{contactState.success}</div> : null}
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <ContactCard icon={<Phone size={20} />} title="الهاتف" value={data.contact.phone} />
                    <ContactCard icon={<Mail size={20} />} title="البريد" value={data.contact.email} />
                    <ContactCard icon={<MessageCircleMore size={20} />} title="واتساب" value={data.contact.whatsapp} />
                    <ContactCard icon={<LayoutGrid size={20} />} title="العنوان" value={data.contact.address} />
                    <div className="sm:col-span-2 rounded-[28px] border border-white/10 bg-white/6 p-5 backdrop-blur-xl">
                      <div className="mb-4 text-sm font-black text-slate-300">روابط التواصل</div>
                      <div className="flex flex-wrap gap-3">
                        {data.contact.facebook ? <SocialLink href={data.contact.facebook} label="Facebook" icon={<Facebook size={18} />} /> : null}
                        {data.contact.instagram ? <SocialLink href={data.contact.instagram} label="Instagram" icon={<Instagram size={18} />} /> : null}
                        {data.contact.youtube ? <SocialLink href={data.contact.youtube} label="Youtube" icon={<Youtube size={18} />} /> : null}
                      </div>
                    </div>
                  </div>
                </div>
              </SectionShell>
            ) : null;
          case 'footer':
            return data.footer.enabled ? (
              <footer key={section.id} id={sectionAnchorMap[section.id]} className="border-t border-white/10 bg-slate-950/40 py-10 backdrop-blur-xl">
                <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-5 md:px-6 lg:grid-cols-[1.1fr_.9fr_.9fr]">
                  <div>
                    <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-[22px] bg-gradient-to-br from-sky-400 via-blue-500 to-blue-700 text-2xl font-black">{data.hero.logoLetter || 'ر'}</div>
                    <p className="max-w-md text-sm leading-8 text-slate-300">{data.footer.about}</p>
                  </div>
                  <FooterList title="روابط سريعة" links={data.footer.quickLinks} />
                  <FooterList title="صفحات مهمة" links={data.footer.pageLinks} />
                </div>
                <div className="mx-auto mt-8 max-w-7xl border-t border-white/10 px-4 pt-6 text-sm text-slate-400 md:px-6">{data.footer.copyright}</div>
              </footer>
            ) : null;
          default:
            return null;
        }
      })}
    </div>
  );
}

function ContactCard({ icon, title, value }: { icon: React.ReactNode; title: string; value?: string }) {
  return (
    <div className="rounded-[24px] sm:rounded-[28px] border border-white/10 bg-white/6 p-4 sm:p-5 backdrop-blur-xl">
      <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-400/15 text-sky-200">{icon}</div>
      <div className="text-sm font-black text-slate-300">{title}</div>
      <div className="mt-2 text-base font-bold text-white break-all">{value || '—'}</div>
    </div>
  );
}

function SocialLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex w-full justify-center sm:w-auto items-center gap-2 rounded-2xl border border-white/10 bg-white/7 px-4 py-3 text-sm font-black text-white transition-all hover:bg-white/12">
      {icon}
      {label}
    </a>
  );
}

function FooterList({ title, links }: { title: string; links: Array<{ id: string; label: string; href: string }> }) {
  return (
    <div>
      <h3 className="mb-4 text-lg font-black text-white">{title}</h3>
      <div className="space-y-3">
        {links.map((item) => (
          <a key={item.id} href={item.href} className="block text-sm font-bold text-slate-300 transition-colors hover:text-white py-1">{item.label}</a>
        ))}
      </div>
    </div>
  );
}
