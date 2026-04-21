import React, { useState } from 'react';
import { getGradeLabel } from '../../utils/grades';
import AlraedLandingPage from '../../modules/homepage/AlraedLandingPage';
import { landingPageDefaults } from '../../modules/homepage/default-data';
import {
  usePublicPlatformData,
  usePublicHomepageFeed,
  usePublicTopStudents,
} from '../app-utils';
import { buildPublicPreviewPath } from '../routes';

const rankLabels = ['🥇 الأول', '🥈 الثاني', '🥉 الثالث'];

const LandingPageContainer = ({ 
  onAuth, 
  onOpenPublicPreview 
}: { 
  onAuth: (mode: 'login' | 'register') => void
  onOpenPublicPreview: (type: 'course' | 'lesson', id: number | string) => void 
}) => {
  const { settings, stats } = usePublicPlatformData();
  const homepageFeed = usePublicHomepageFeed();
  const topStudentGroups = usePublicTopStudents();
  const [reviewForm, setReviewForm] = useState({ studentName: '', content: '', rating: 5 });
  const [reviewState, setReviewState] = useState({ loading: false, error: '', success: '' });

  const handleReviewChange = (patch: Partial<{ studentName: string; content: string; rating: number }>) => {
    setReviewForm((prev) => ({ ...prev, ...patch }));
  };

  const submitStudentReview = async () => {
    if (reviewState.loading) return;
    setReviewState({ loading: true, error: '', success: '' });
    try {
      const res = await fetch('/api/public/student-reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          student_name: reviewForm.studentName, 
          content: reviewForm.content, 
          rating: reviewForm.rating 
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'تعذر إرسال الرأي حالياً');
      setReviewForm({ studentName: '', content: '', rating: 5 });
      setReviewState({ loading: false, error: '', success: data?.message || 'تم إرسال رأيك بنجاح' });
    } catch (error: any) {
      setReviewState({ loading: false, error: error?.message || 'تعذر إرسال الرأي حالياً', success: '' });
    }
  };

  const computedContent = React.useMemo(() => {
    const mapLiveCourses = () => (homepageFeed.courses || []).map((item: any) => ({
      id: `course-${item.id}`,
      title: item.title,
      description: item.description || 'كورس مضاف حديثًا داخل المنصة.',
      imageUrl: item.imageUrl || '',
      lessonCount: Number(item.lessonCount || 0),
      studentCount: Number(item.studentCount || 0),
      badge: item.badge || 'أحدث الكورسات',
      ctaLabel: item.ctaLabel || 'اشترك الآن',
      href: buildPublicPreviewPath('course', item.id),
      enabled: true,
      featured: true,
    }));

    const mapLiveLessons = () => (homepageFeed.lessons || []).map((item: any) => ({
      id: `lesson-${item.id}`,
      title: item.title,
      duration: item.duration || 'محتوى جديد',
      courseTitle: item.courseTitle || 'بدون كورس',
      thumbnailUrl: item.thumbnailUrl || '',
      href: buildPublicPreviewPath('lesson', item.id),
      enabled: true,
    }));

    const mapTestimonials = () => (homepageFeed.testimonials || []).map((item: any, index: number) => ({
      id: `testimonial-${item.id || index}`,
      name: item.name,
      role: item.role || 'طالب',
      imageUrl: item.imageUrl || '',
      quote: item.quote,
      rating: Number(item.rating || 5),
      enabled: true,
    }));

    const topStudentsPrimaryGroup = (topStudentGroups || []).find((group: any) => 
      Array.isArray(group?.students) && group.students.length > 0
    );
    const mapLiveTopStudents = () => {
      return (topStudentsPrimaryGroup?.students || []).slice(0, 3).map((student: any, index: number) => ({
        id: `top-student-${student.id || index}`,
        name: student.name || `الطالب ${index + 1}`,
        imageUrl: student.avatar || '',
        score: `${Math.round(Number(student.avg_percentage || 0))}%`,
        subject: topStudentsPrimaryGroup?.grade_label 
          ? `الأوائل - ${getGradeLabel(topStudentsPrimaryGroup.grade_label)}` 
          : 'الطلاب المتفوقون',
        badge: rankLabels[index] || `المركز ${index + 1}`,
        enabled: true,
      }));
    };

    try {
      const rawContent = settings?.home_page_content;
      const parsed = rawContent ? JSON.parse(rawContent) : {};
      const quickStats = Array.isArray(parsed?.hero?.quickStats) && parsed.hero.quickStats.length
        ? parsed.hero.quickStats
        : [
            {
              id: 'students',
              label: 'طالب داخل المنصة',
              value: `${Number(stats?.studentCount || 0)}+`,
              hint: 'نشاط مستمر',
              icon: 'Users'
            },
            {
              id: 'lessons',
              label: 'درس فيديو',
              value: `${Number(stats?.lessonCount || 0)}+`,
              hint: 'شرح مبسط',
              icon: 'Video'
            },
            {
              id: 'exams',
              label: 'امتحان شامل',
              value: `${Number(stats?.examCount || 0)}+`,
              hint: 'تقييم مستمر',
              icon: 'FileText'
            }
          ];

      return {
        ...landingPageDefaults,
        ...parsed,
        hero: {
          ...landingPageDefaults.hero,
          ...(parsed?.hero || {}),
          title: parsed?.hero?.title || settings.platform_name || landingPageDefaults.hero.title,
          subtitle: parsed?.hero?.subtitle || [settings.platform_owner_name, settings.platform_owner_title].filter(Boolean).join(' | ') || landingPageDefaults.hero.subtitle,
          description: parsed?.hero?.description || settings.platform_tagline || landingPageDefaults.hero.description,
          backgroundImageUrl: parsed?.hero?.backgroundImageUrl || settings.background_image_url || '',
          logoImageUrl: parsed?.hero?.logoImageUrl || settings.logo_image_url || '',
          quickStats,
        },
        featuredCourses: {
          ...landingPageDefaults.featuredCourses,
          ...(parsed?.featuredCourses || {}),
          items: mapLiveCourses().length ? mapLiveCourses() : ((parsed?.featuredCourses?.items || landingPageDefaults.featuredCourses.items)),
        },
        featuredLessons: {
          ...landingPageDefaults.featuredLessons,
          ...(parsed?.featuredLessons || {}),
          items: mapLiveLessons().length ? mapLiveLessons() : ((parsed?.featuredLessons?.items || landingPageDefaults.featuredLessons.items)),
        },
        topStudents: {
          ...landingPageDefaults.topStudents,
          ...(parsed?.topStudents || {}),
          items: mapLiveTopStudents().length ? mapLiveTopStudents() : ((parsed?.topStudents?.items || landingPageDefaults.topStudents.items)),
          description: parsed?.topStudents?.description
            || (topStudentsPrimaryGroup?.grade_label 
              ? `يتم عرض المراكز الثلاثة الأولى تلقائياً من النظام الفعلي لصف ${getGradeLabel(topStudentsPrimaryGroup.grade_label)}.` 
              : landingPageDefaults.topStudents.description),
        },
        testimonials: {
          ...landingPageDefaults.testimonials,
          ...(parsed?.testimonials || {}),
          items: mapTestimonials().length ? mapTestimonials() : ((parsed?.testimonials?.items || landingPageDefaults.testimonials.items)),
        },
        contact: {
          ...landingPageDefaults.contact,
          ...(parsed?.contact || {}),
          phone: parsed?.contact?.phone || settings.contact_phone || landingPageDefaults.contact.phone,
          email: parsed?.contact?.email || settings.contact_email || landingPageDefaults.contact.email,
          whatsapp: parsed?.contact?.whatsapp || settings.contact_whatsapp || landingPageDefaults.contact.whatsapp,
          facebook: parsed?.contact?.facebook || settings.contact_facebook || landingPageDefaults.contact.facebook,
          instagram: parsed?.contact?.instagram || settings.contact_instagram || landingPageDefaults.contact.instagram,
          youtube: parsed?.contact?.youtube || settings.contact_youtube || landingPageDefaults.contact.youtube,
        }
      };
    } catch {
      return {
        ...landingPageDefaults,
        hero: {
          ...landingPageDefaults.hero,
          title: settings.platform_name || landingPageDefaults.hero.title,
          subtitle: [settings.platform_owner_name, settings.platform_owner_title].filter(Boolean).join(' | ') || landingPageDefaults.hero.subtitle,
          description: settings.platform_tagline || landingPageDefaults.hero.description,
          backgroundImageUrl: settings.background_image_url || '',
          logoImageUrl: settings.logo_image_url || '',
          quickStats: [
            { id: 'students', label: 'طالب داخل المنصة', value: `${Number(stats?.studentCount || 0)}+`, hint: 'نشاط مستمر', icon: 'Users' },
            { id: 'lessons', label: 'درس فيديو', value: `${Number(stats?.lessonCount || 0)}+`, hint: 'شرح مبسط', icon: 'Video' },
            { id: 'exams', label: 'امتحان شامل', value: `${Number(stats?.examCount || 0)}+`, hint: 'تقييم مستمر', icon: 'FileText' },
          ],
        },
        featuredCourses: { ...landingPageDefaults.featuredCourses, items: mapLiveCourses().length ? mapLiveCourses() : landingPageDefaults.featuredCourses.items },
        featuredLessons: { ...landingPageDefaults.featuredLessons, items: mapLiveLessons().length ? mapLiveLessons() : landingPageDefaults.featuredLessons.items },
        topStudents: {
          ...landingPageDefaults.topStudents,
          items: mapLiveTopStudents().length ? mapLiveTopStudents() : landingPageDefaults.topStudents.items,
          description: topStudentsPrimaryGroup?.grade_label
            ? `يتم عرض المراكز الثلاثة الأولى تلقائياً من النظام الفعلي لصف ${getGradeLabel(topStudentsPrimaryGroup.grade_label)}.`
            : landingPageDefaults.topStudents.description,
        },
        testimonials: { ...landingPageDefaults.testimonials, items: mapTestimonials().length ? mapTestimonials() : landingPageDefaults.testimonials.items },
        contact: {
          ...landingPageDefaults.contact,
          phone: settings.contact_phone || landingPageDefaults.contact.phone,
          email: settings.contact_email || landingPageDefaults.contact.email,
          whatsapp: settings.contact_whatsapp || landingPageDefaults.contact.whatsapp,
          facebook: settings.contact_facebook || landingPageDefaults.contact.facebook,
          instagram: settings.contact_instagram || landingPageDefaults.contact.instagram,
          youtube: settings.contact_youtube || landingPageDefaults.contact.youtube,
        }
      };
    }
  }, [settings, stats, homepageFeed, topStudentGroups]);

  return (
    <AlraedLandingPage
      content={computedContent}
      reviewSubmission={{ form: reviewForm, state: reviewState, onChange: handleReviewChange, onSubmit: submitStudentReview }}
      onAction={(action) => {
        if (action === 'register') onAuth('register');
        else if (action === 'login') onAuth('login');
        else if (action === 'courses') document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth' });
        else if (action === 'contact') document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
        else if (typeof action === 'string' && /^\/course\/\d+$/.test(action)) onOpenPublicPreview('course', action.split('/').pop() || '');
        else if (typeof action === 'string' && /^\/lesson\/\d+$/.test(action)) onOpenPublicPreview('lesson', action.split('/').pop() || '');
        else if (typeof action === 'string' && /^https?:\/\//.test(action)) window.open(action, '_blank', 'noopener,noreferrer');
      }}
    />
  );
};

export default LandingPageContainer;
