export type HomeSectionKey =
  | 'hero'
  | 'features'
  | 'featuredCourses'
  | 'featuredLessons'
  | 'topStudents'
  | 'testimonials'
  | 'preview'
  | 'contact'
  | 'footer';

export type SectionVisibility = {
  id: HomeSectionKey;
  enabled: boolean;
  order: number;
};

export type QuickStat = {
  id: string;
  label: string;
  value: string;
  hint?: string;
  icon?: string;
};

export type HeroAction = {
  id: string;
  label: string;
  href?: string;
  action?: 'register' | 'login' | 'courses' | 'contact' | 'custom';
  variant?: 'primary' | 'secondary' | 'ghost';
  openInNewTab?: boolean;
};

export type HeroSettings = {
  badge?: string;
  title: string;
  subtitle?: string;
  description: string;
  logoLetter?: string;
  platformName?: string;
  logoImageUrl?: string;
  backgroundImageUrl?: string;
  promoImageUrl?: string;
  navBrandVisible?: boolean;
  heroLogoVisible?: boolean;
  navEnglishLabel?: string;
  quickStats: QuickStat[];
  actions: HeroAction[];
  trustIndicators?: string[];
};

export type FeatureItem = {
  id: string;
  title: string;
  description: string;
  icon: string;
  enabled: boolean;
};

export type CourseCard = {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  lessonCount: number;
  studentCount: number;
  badge?: string;
  ctaLabel?: string;
  href?: string;
  featured?: boolean;
  enabled: boolean;
};

export type LessonCard = {
  id: string;
  title: string;
  duration: string;
  courseTitle: string;
  thumbnailUrl?: string;
  href?: string;
  enabled: boolean;
};

export type TopStudent = {
  id: string;
  name: string;
  imageUrl?: string;
  score: string;
  subject: string;
  badge?: string;
  enabled: boolean;
};

export type Testimonial = {
  id: string;
  name: string;
  role?: string;
  imageUrl?: string;
  quote: string;
  rating?: number;
  enabled: boolean;
};

export type PreviewSection = {
  enabled: boolean;
  title: string;
  description: string;
  imageUrl?: string;
  videoUrl?: string;
  ctaLabel?: string;
};

export type ContactSettings = {
  enabled: boolean;
  title: string;
  description: string;
  phone?: string;
  email?: string;
  address?: string;
  whatsapp?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
};

export type FooterSettings = {
  enabled: boolean;
  about: string;
  copyright: string;
  quickLinks: Array<{ id: string; label: string; href: string }>;
  pageLinks: Array<{ id: string; label: string; href: string }>;
};

export type LandingPageContent = {
  sections: SectionVisibility[];
  hero: HeroSettings;
  features: {
    title: string;
    description: string;
    items: FeatureItem[];
  };
  featuredCourses: {
    title: string;
    description: string;
    items: CourseCard[];
  };
  featuredLessons: {
    title: string;
    description: string;
    layout: 'grid' | 'slider';
    items: LessonCard[];
  };
  topStudents: {
    title: string;
    description: string;
    items: TopStudent[];
  };
  testimonials: {
    title: string;
    description: string;
    items: Testimonial[];
  };
  preview: PreviewSection;
  contact: ContactSettings;
  footer: FooterSettings;
};
