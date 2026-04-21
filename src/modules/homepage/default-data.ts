import type { LandingPageContent } from './types';

export const landingPageDefaults: LandingPageContent = {
  sections: [
    { id: 'hero', enabled: true, order: 1 },
    { id: 'features', enabled: true, order: 2 },
    { id: 'featuredCourses', enabled: true, order: 3 },
    { id: 'featuredLessons', enabled: true, order: 4 },
    { id: 'topStudents', enabled: true, order: 5 },
    { id: 'testimonials', enabled: true, order: 6 },
    { id: 'preview', enabled: true, order: 7 },
    { id: 'contact', enabled: true, order: 8 },
    { id: 'footer', enabled: true, order: 9 },
  ],
  hero: {
    badge: 'منصة تعليمية حديثة لطلاب اللغة العربية',
    title: 'الدكتور في اللغة العربية',
    subtitle: 'الدكتور إسماعيل أحمد | الدكتور في اللغة العربية',
    description: 'تعلم حديث بتجربة عربية متطورة، دروس مركزة، امتحانات شاملة، ومتابعة أداء تدفع الطالب للاستمرار والتفوق.',
    logoLetter: 'ر',
    platformName: 'الدكتور في اللغة العربية',
    logoImageUrl: '',
    quickStats: [
      { id: 'students', label: 'طالب داخل المنصة', value: '+4', hint: 'متابعون نشطون' },
      { id: 'lessons', label: 'درس فيديو', value: '+2', hint: 'محتوى مبسط' },
      { id: 'exams', label: 'امتحان شامل', value: '+3', hint: 'تقييم مستمر' },
    ],
    actions: [
      { id: 'start', label: 'ابدأ الآن', action: 'register', variant: 'primary' },
      { id: 'courses', label: 'مشاهدة الكورسات', action: 'courses', variant: 'ghost' },
    ],
    trustIndicators: ['دروس مبسطة', 'متابعة مستمرة', 'اختبارات تفاعلية'],
  },
  features: {
    title: 'مميزات تدعم رحلة الطالب',
    description: 'المنصة مبنية لتقديم تجربة هادئة وسريعة وواضحة، مع عناصر تشجع الطالب على التفاعل والاستمرار.',
    items: [
      { id: 'f1', title: 'امتحانات شاملة', description: 'اختبارات تغطي الوحدات والمهارات الأساسية مع نتائج واضحة.', icon: 'FileText', enabled: true },
      { id: 'f2', title: 'فيديوهات مبسطة', description: 'شرح قصير وواضح يناسب الطالب ويختصر عليه الوقت.', icon: 'Video', enabled: true },
      { id: 'f3', title: 'متابعة الأداء', description: 'مؤشرات وإنجازات تعطي الطالب صورة مستمرة عن مستواه.', icon: 'BarChart3', enabled: true },
      { id: 'f4', title: 'واجهة سهلة', description: 'تنقل بسيط وسريع يناسب الموبايل والكمبيوتر.', icon: 'LayoutGrid', enabled: true },
      { id: 'f5', title: 'محتوى محدث', description: 'إمكانية تحديث الأقسام والعناصر بالكامل من لوحة الإدارة.', icon: 'RefreshCcw', enabled: true },
      { id: 'f6', title: 'دعم وتواصل', description: 'طرق تواصل مباشرة مع بيانات واضحة ونموذج سريع.', icon: 'MessageCircleMore', enabled: true },
    ],
  },
  featuredCourses: {
    title: 'الكورسات المميزة',
    description: 'اعرض أفضل الكورسات أو الأكثر طلباً مباشرة في الصفحة الرئيسية.',
    items: [
      { id: 'c1', title: 'مراجعة النحو', description: 'ملخصات مركزة واختبارات سريعة.', lessonCount: 12, studentCount: 180, badge: 'الأكثر طلباً', ctaLabel: 'عرض التفاصيل', enabled: true, featured: true },
      { id: 'c2', title: 'حل الامتحانات', description: 'شرح عملي لنماذج الامتحانات وأساليب الحل.', lessonCount: 8, studentCount: 124, badge: 'مميز', ctaLabel: 'ابدأ التعلم', enabled: true, featured: true },
      { id: 'c3', title: 'التأسيس السريع', description: 'خطة مبسطة للطالب الراجع من البداية.', lessonCount: 10, studentCount: 95, badge: 'جديد', ctaLabel: 'عرض الكورس', enabled: true, featured: true },
    ],
  },
  featuredLessons: {
    title: 'أحدث الدروس',
    description: 'يمكن عرض الدروس كشبكة أو كسلايدر حسب ما يتم اختياره من لوحة الإدارة.',
    layout: 'grid',
    items: [
      { id: 'l1', title: 'مقدمة الوحدة الأولى', duration: '14 دقيقة', courseTitle: 'مراجعة النحو', enabled: true },
      { id: 'l2', title: 'حل نموذج امتحان', duration: '18 دقيقة', courseTitle: 'حل الامتحانات', enabled: true },
      { id: 'l3', title: 'أهم المفاهيم الأساسية', duration: '11 دقيقة', courseTitle: 'التأسيس السريع', enabled: true },
      { id: 'l4', title: 'أسئلة متوقعة', duration: '9 دقائق', courseTitle: 'مراجعة النحو', enabled: true },
    ],
  },
  topStudents: {
    title: 'الطلاب المتفوقون',
    description: 'قسم محفز يعرض الطلاب الأوائل مع بطاقات أنيقة وشارات واضحة.',
    items: [
      { id: 's1', name: 'أحمد محمد', score: '98%', subject: 'اللغة العربية', badge: 'المركز الأول', enabled: true },
      { id: 's2', name: 'سارة علي', score: '96%', subject: 'اللغة العربية', badge: 'متفوقة', enabled: true },
      { id: 's3', name: 'محمد خالد', score: '95%', subject: 'اللغة العربية', badge: 'إنجاز مميز', enabled: true },
    ],
  },
  testimonials: {
    title: 'آراء الطلاب',
    description: 'رسائل قصيرة تبني الثقة وتزيد التحويل بدون إزعاج بصري.',
    items: [
      { id: 't1', name: 'ملك أحمد', role: 'طالبة', quote: 'الشرح واضح جداً والواجهة مريحة وسهلة، حسيت أني أعرف أركز أكثر.', rating: 5, enabled: true },
      { id: 't2', name: 'يوسف سامح', role: 'طالب', quote: 'الاختبارات والمتابعة خلوني أعرف نقاط الضعف بسرعة وأراجعها.', rating: 5, enabled: true },
      { id: 't3', name: 'نور خالد', role: 'طالبة', quote: 'منصة مرتبة وشكلها حديث وخلتني أتحمس للدراسة فعلاً.', rating: 4, enabled: true },
    ],
  },
  preview: {
    enabled: true,
    title: 'تعرف على المنصة قبل البدء',
    description: 'يمكن هنا عرض فيديو تعريفي أو صورة Preview مع زر تشغيل أنيق.',
    ctaLabel: 'شاهد الآن',
  },
  contact: {
    enabled: true,
    title: 'تواصل معنا',
    description: 'للاستفسار أو الدعم أو التسجيل، اترك رسالتك وسيتم الرد عليك سريعاً.',
    phone: '+20 100 000 0000',
    email: 'support@alraed.com',
    address: 'المنصورة - مصر',
    whatsapp: 'https://wa.me/201000000000',
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
  },
  footer: {
    enabled: true,
    about: 'منصة تعليمية عربية حديثة تقدم تجربة مريحة للطالب مع محتوى بصري واضح وإدارة مرنة.',
    copyright: '© 2026 الدكتور في اللغة العربية. جميع الحقوق محفوظة.',
    quickLinks: [
      { id: 'q1', label: 'الرئيسية', href: '#hero' },
      { id: 'q2', label: 'المميزات', href: '#features' },
      { id: 'q3', label: 'الكورسات', href: '#courses' },
    ],
    pageLinks: [
      { id: 'p1', label: 'سياسة الخصوصية', href: '/privacy' },
      { id: 'p2', label: 'الشروط والأحكام', href: '/terms' },
      { id: 'p3', label: 'تواصل معنا', href: '#contact' },
    ],
  },
};
