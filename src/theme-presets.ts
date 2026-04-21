export type ThemeMode = 'light' | 'dark';

export type ThemeCssVariables = Record<string, string>;

export interface ThemeTokens {
  vars: ThemeCssVariables;
}

export interface ThemePreset {
  key: string;
  name: string;
  family: string;
  mood: string;
  description: string;
  preview: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
  };
  light: ThemeTokens;
  dark: ThemeTokens;
}

type PaletteSeed = {
  key: string;
  name: string;
  family: string;
  mood: string;
  description: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  darkBase: [string, string, string];
  lightBase: [string, string, string];
};

const clamp = (value: number, min = 0, max = 255) => Math.min(max, Math.max(min, value));

const hexToRgb = (hex: string) => {
  const normalized = String(hex || '').replace('#', '').trim();
  const full = normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized.padEnd(6, '0').slice(0, 6);
  const parsed = Number.parseInt(full, 16);
  return {
    r: clamp((parsed >> 16) & 255),
    g: clamp((parsed >> 8) & 255),
    b: clamp(parsed & 255),
  };
};

const rgbToHex = ({ r, g, b }: { r: number; g: number; b: number }) =>
  `#${[r, g, b].map((value) => clamp(Math.round(value)).toString(16).padStart(2, '0')).join('')}`;

const mix = (a: string, b: string, ratio = 0.5) => {
  const first = hexToRgb(a);
  const second = hexToRgb(b);
  const safeRatio = Math.max(0, Math.min(1, ratio));
  return rgbToHex({
    r: first.r + (second.r - first.r) * safeRatio,
    g: first.g + (second.g - first.g) * safeRatio,
    b: first.b + (second.b - first.b) * safeRatio,
  });
};

const withAlpha = (hex: string, alpha: number) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
};

const buildBackground = (primary: string, secondary: string, accent: string, base: [string, string, string], mode: ThemeMode) => {
  const [start, middle, end] = base;
  return [
    `radial-gradient(circle at 12% 16%, ${withAlpha(primary, mode === 'dark' ? 0.24 : 0.14)}, transparent 26%)`,
    `radial-gradient(circle at 88% 8%, ${withAlpha(secondary, mode === 'dark' ? 0.2 : 0.12)}, transparent 24%)`,
    `radial-gradient(circle at 50% 100%, ${withAlpha(accent, mode === 'dark' ? 0.16 : 0.1)}, transparent 32%)`,
    `linear-gradient(145deg, ${start} 0%, ${middle} 42%, ${end} 100%)`,
  ].join(', ');
};

const buildThemeTokens = (seed: PaletteSeed, mode: ThemeMode): ThemeTokens => {
  const { primary, secondary, accent } = seed.colors;
  const primarySoft = mix(primary, mode === 'dark' ? '#e2e8f0' : '#ffffff', mode === 'dark' ? 0.18 : 0.38);
  const secondarySoft = mix(secondary, mode === 'dark' ? '#f8fafc' : '#ffffff', mode === 'dark' ? 0.16 : 0.35);
  const appBase = mode === 'dark' ? seed.darkBase : seed.lightBase;

  const surface = mode === 'dark' ? withAlpha(mix(appBase[0], primary, 0.1), 0.78) : withAlpha('#ffffff', 0.9);
  const surfaceStrong = mode === 'dark' ? withAlpha(mix(appBase[1], secondary, 0.1), 0.92) : withAlpha(mix('#ffffff', secondary, 0.05), 0.98);
  const surfaceSoft = mode === 'dark' ? withAlpha(mix(appBase[1], accent, 0.08), 0.72) : withAlpha(mix('#f8fafc', accent, 0.08), 0.96);
  const surfaceSofter = mode === 'dark' ? withAlpha(mix(appBase[2], primary, 0.12), 0.86) : withAlpha(mix('#eef2ff', primary, 0.1), 0.99);
  const card = mode === 'dark' ? withAlpha('#ffffff', 0.07) : withAlpha('#ffffff', 0.94);
  const cardHover = mode === 'dark' ? withAlpha('#ffffff', 0.12) : withAlpha('#ffffff', 0.995);
  const input = mode === 'dark' ? withAlpha(mix(appBase[0], '#020617', 0.16), 0.88) : withAlpha('#ffffff', 0.99);
  const border = mode === 'dark' ? withAlpha(mix(primarySoft, secondarySoft, 0.5), 0.22) : withAlpha(mix(primary, '#94a3b8', 0.58), 0.3);
  const borderStrong = mode === 'dark' ? withAlpha(primarySoft, 0.4) : withAlpha(primary, 0.34);
  const textPrimary = mode === 'dark' ? '#f8fbff' : '#0f172a';
  const textSecondary = mode === 'dark' ? mix('#e2e8f0', secondarySoft, 0.28) : '#334155';
  const textMuted = mode === 'dark' ? '#d6e1f0' : '#475569';
  const textSoft = mode === 'dark' ? '#9eb0c9' : '#64748b';
  const shadow = mode === 'dark' ? withAlpha('#020617', 0.3) : withAlpha('#0f172a', 0.11);
  const overlay = mode === 'dark' ? withAlpha(primary, 0.14) : withAlpha(primary, 0.09);
  const background = mode === 'dark' ? mix(appBase[1], '#071124', 0.35) : mix(appBase[0], '#ffffff', 0.42);

  return {
    vars: {
      '--page-fg': textPrimary,
      '--page-bg': buildBackground(primary, secondary, accent, appBase, mode),
      '--auth-bg': buildBackground(primary, secondary, accent, appBase, mode),
      '--app-bg': buildBackground(primary, secondary, accent, appBase, mode),
      '--color-primary': primary,
      '--color-secondary': secondary,
      '--color-accent': accent,
      '--color-background': background,
      '--color-surface': surfaceStrong,
      '--color-border': border,
      '--text-primary-strong': textPrimary,
      '--text-primary': textPrimary,
      '--text-secondary': textSecondary,
      '--text-tertiary': textMuted,
      '--text-quaternary': textSoft,
      '--surface': surface,
      '--surface-strong': surfaceStrong,
      '--surface-soft': surfaceSoft,
      '--surface-softer': surfaceSofter,
      '--surface-card': card,
      '--surface-card-hover': cardHover,
      '--surface-input': input,
      '--text-muted': textMuted,
      '--text-soft': textSoft,
      '--border-color': border,
      '--border-strong': borderStrong,
      '--shadow-color': shadow,
      '--theme-primary-soft': primarySoft,
      '--theme-secondary-soft': secondarySoft,
      '--theme-overlay': overlay,
      '--theme-header-bg': mode === 'dark' ? withAlpha(mix(appBase[0], primary, 0.12), 0.82) : withAlpha('#ffffff', 0.8),
      '--theme-sidebar-bg': mode === 'dark' ? withAlpha(mix(appBase[1], secondary, 0.12), 0.86) : withAlpha('#ffffff', 0.9),
      '--theme-table-head-bg': mode === 'dark' ? withAlpha(primary, 0.12) : withAlpha(primary, 0.08),
      '--theme-menu-hover': mode === 'dark' ? withAlpha(primarySoft, 0.12) : withAlpha(primary, 0.08),
      '--theme-button-secondary-bg': mode === 'dark' ? withAlpha(secondary, 0.18) : withAlpha(secondary, 0.12),
      '--theme-focus-ring': withAlpha(accent, mode === 'dark' ? 0.32 : 0.26),
    },
  };
};

const presetSeeds: PaletteSeed[] = [
  { key: 'royal-sapphire', name: 'الملكي الياقوتي', family: 'فاخر', mood: 'ملكي', description: 'ثيم فاخر بدرجات ياقوتية يمنح المنصة حضورًا رسميًا قويًا.', colors: { primary: '#2563eb', secondary: '#7c3aed', accent: '#38bdf8' }, darkBase: ['#020617', '#08142d', '#102a68'], lightBase: ['#f8fbff', '#edf4ff', '#e3edfb'] },
  { key: 'emerald-campus', name: 'الجامعي الزمردي', family: 'أكاديمي', mood: 'أكاديمي', description: 'مظهر أكاديمي هادئ مناسب للمنصات التعليمية والمؤسساتية.', colors: { primary: '#0f766e', secondary: '#22c55e', accent: '#38bdf8' }, darkBase: ['#041512', '#09241f', '#0b3b31'], lightBase: ['#f6fffb', '#ebf9f3', '#dff4ea'] },
  { key: 'sunrise-coral', name: 'شروق المرجان', family: 'شبابي', mood: 'حيوي', description: 'ألوان دافئة عصرية تبني تجربة حيوية للطلاب والشباب.', colors: { primary: '#f97316', secondary: '#ef4444', accent: '#facc15' }, darkBase: ['#1c0c05', '#351109', '#4b1d0f'], lightBase: ['#fffaf5', '#fff1e7', '#ffe5d2'] },
  { key: 'midnight-circuit', name: 'الدائرة الليلية', family: 'تقني', mood: 'تقني', description: 'ثيم تقني داكن بإضاءات سيانية ولمسات هندسية.', colors: { primary: '#06b6d4', secondary: '#3b82f6', accent: '#22d3ee' }, darkBase: ['#020617', '#051423', '#082f49'], lightBase: ['#f5fcff', '#e9f8ff', '#dff1fb'] },
  { key: 'desert-gold', name: 'ذهب الصحراء', family: 'فاخر', mood: 'دافئ', description: 'ثيم عربي دافئ بلمسات ذهبية مناسبة لهوية عربية فخمة.', colors: { primary: '#d97706', secondary: '#b45309', accent: '#fbbf24' }, darkBase: ['#180f03', '#2b1c06', '#4a2f0b'], lightBase: ['#fffbf2', '#fff3dc', '#fde9b9'] },
  { key: 'lavender-bloom', name: 'تفتح الخزامى', family: 'هادئ', mood: 'ناعم', description: 'ألوان هادئة مريحة للعين تناسب الدراسة الطويلة.', colors: { primary: '#8b5cf6', secondary: '#ec4899', accent: '#c084fc' }, darkBase: ['#12081e', '#211033', '#30184b'], lightBase: ['#fcfaff', '#f4edff', '#ecddff'] },
  { key: 'graphite-pro', name: 'الجرافيت الاحترافي', family: 'احترافي', mood: 'رصين', description: 'ثيم احترافي رصين مناسب للإدارات ولوحات التحكم الثقيلة.', colors: { primary: '#475569', secondary: '#0f172a', accent: '#38bdf8' }, darkBase: ['#020617', '#0f172a', '#1e293b'], lightBase: ['#f8fafc', '#f1f5f9', '#e2e8f0'] },
  { key: 'ruby-palace', name: 'القصر الياقوتي', family: 'ملكي', mood: 'ملكي', description: 'مظهر فاخر بتدرجات روبي عميقة ولمسات ذهبية وردية.', colors: { primary: '#be123c', secondary: '#7e22ce', accent: '#fb7185' }, darkBase: ['#17040b', '#2a0712', '#430d1c'], lightBase: ['#fff7fb', '#ffeaf3', '#ffd9e7'] },
  { key: 'ocean-breeze', name: 'نسيم المحيط', family: 'هادئ', mood: 'مريح', description: 'ثيم مريح باللونين الأزرق والتركواز لواجهة يومية ناعمة.', colors: { primary: '#0284c7', secondary: '#14b8a6', accent: '#7dd3fc' }, darkBase: ['#03121c', '#072535', '#0b4362'], lightBase: ['#f4fcff', '#e7f8ff', '#d8eff8'] },
  { key: 'forest-lecture', name: 'محاضرة الغابة', family: 'أكاديمي', mood: 'متزن', description: 'أسلوب تعليمي متزن بدرجات خضراء أكاديمية.', colors: { primary: '#166534', secondary: '#15803d', accent: '#84cc16' }, darkBase: ['#041208', '#092012', '#10391f'], lightBase: ['#f6fff8', '#ecfaf0', '#def1e4'] },
  { key: 'violet-neon', name: 'البنفسجي النيون', family: 'شبابي', mood: 'جريء', description: 'ثيم شبابي جريء بإضاءات بنفسجية وسيانية لواجهة عصرية.', colors: { primary: '#7c3aed', secondary: '#06b6d4', accent: '#e879f9' }, darkBase: ['#080414', '#140726', '#25104b'], lightBase: ['#fbf8ff', '#f0e9ff', '#e5d8ff'] },
  { key: 'sandstone-library', name: 'مكتبة الحجر الرملي', family: 'أكاديمي', mood: 'كلاسيكي', description: 'طابع أكاديمي كلاسيكي بدفء المكتبات وقاعات الدراسة.', colors: { primary: '#92400e', secondary: '#a16207', accent: '#f59e0b' }, darkBase: ['#120a03', '#241407', '#3d240d'], lightBase: ['#fffaf4', '#fef1de', '#f9e2ba'] },
  { key: 'aurora-sky', name: 'سماء الشفق', family: 'تقني', mood: 'مستقبلي', description: 'لمسات مستقبلية متعددة الألوان مع توازن ممتاز في القراءة.', colors: { primary: '#4f46e5', secondary: '#06b6d4', accent: '#22c55e' }, darkBase: ['#050617', '#0a1230', '#112b5f'], lightBase: ['#f8faff', '#edf1ff', '#e1e9ff'] },
  { key: 'rose-academy', name: 'الأكاديمية الوردية', family: 'هادئ', mood: 'لطيف', description: 'ثيم لطيف ومنظم مناسب للمنصات النسائية أو الدروس الهادئة.', colors: { primary: '#db2777', secondary: '#f472b6', accent: '#fb7185' }, darkBase: ['#16050e', '#2a0b1a', '#42122b'], lightBase: ['#fff8fb', '#ffeef6', '#ffddeb'] },
  { key: 'obsidian-ops', name: 'العمليات السبجية', family: 'احترافي', mood: 'داكن', description: 'أسلوب داكن أنيق مناسب للعمليات والإدارة اليومية المكثفة.', colors: { primary: '#111827', secondary: '#1d4ed8', accent: '#22d3ee' }, darkBase: ['#020617', '#090f1e', '#13213b'], lightBase: ['#f8fafc', '#edf2ff', '#e0eaff'] },
  { key: 'mint-focus', name: 'تركيز النعناع', family: 'هادئ', mood: 'منعش', description: 'ثيم منعش وخفيف يركز على الوضوح والراحة البصرية.', colors: { primary: '#0f766e', secondary: '#10b981', accent: '#99f6e4' }, darkBase: ['#03120f', '#08211c', '#0f3f34'], lightBase: ['#f2fffb', '#e5fbf5', '#d3f5eb'] },
  { key: 'amber-classic', name: 'الكلاسيكي العنبري', family: 'كلاسيكي', mood: 'تقليدي', description: 'مظهر كلاسيكي أنيق بلمسات عنبرية ثابتة واحترافية.', colors: { primary: '#b45309', secondary: '#d97706', accent: '#fcd34d' }, darkBase: ['#140b02', '#2a1604', '#432509'], lightBase: ['#fffaf1', '#fff0d8', '#fde5b3'] },
  { key: 'pearl-light', name: 'اللؤلؤي الفاتح', family: 'فاتح', mood: 'نظيف', description: 'واجهة فاتحة جدًا بنقاء عالٍ مناسبة للمؤسسات الرسمية.', colors: { primary: '#2563eb', secondary: '#94a3b8', accent: '#60a5fa' }, darkBase: ['#071120', '#0d1d34', '#183257'], lightBase: ['#ffffff', '#f8fbff', '#edf3fb'] },
  { key: 'cobalt-lab', name: 'مختبر الكوبالت', family: 'تقني', mood: 'بحثي', description: 'ثيم تقني متزن مناسب للواجهات التعليمية والتحليلية.', colors: { primary: '#1d4ed8', secondary: '#0ea5e9', accent: '#38bdf8' }, darkBase: ['#020817', '#071630', '#0e2e63'], lightBase: ['#f7fbff', '#ecf4ff', '#deebff'] },
  { key: 'plum-royale', name: 'البرقوق الملكي', family: 'ملكي', mood: 'نبيل', description: 'ألوان نبيلة وقوية تمنح المنصة طابعًا مميزًا وفخمًا.', colors: { primary: '#6d28d9', secondary: '#9333ea', accent: '#f472b6' }, darkBase: ['#090415', '#140927', '#22103f'], lightBase: ['#fcf9ff', '#f2eaff', '#e9dbff'] },
  { key: 'teal-command', name: 'غرفة القيادة الفيروزية', family: 'احترافي', mood: 'قيادي', description: 'مظهر احترافي حديث بدرجات فيروزية واضح في الشاشات الكبيرة.', colors: { primary: '#0f766e', secondary: '#0891b2', accent: '#67e8f9' }, darkBase: ['#031018', '#06202a', '#0a3f53'], lightBase: ['#f5feff', '#e7fbff', '#d9f5fa'] },
  { key: 'ivory-manuscript', name: 'المخطوط العاجي', family: 'أكاديمي', mood: 'تراثي', description: 'ثيم مستلهم من المخطوطات العربية بإحساس تراثي راقٍ.', colors: { primary: '#92400e', secondary: '#7c2d12', accent: '#eab308' }, darkBase: ['#120904', '#231208', '#3c1d0d'], lightBase: ['#fffdf7', '#fbf4e4', '#f5e6bf'] },
  { key: 'storm-slate', name: 'العاصفة الرمادية', family: 'احترافي', mood: 'عملي', description: 'ألوان هادئة عملية تمنح الواجهة شكلًا متزنًا ومهنيًا.', colors: { primary: '#334155', secondary: '#64748b', accent: '#38bdf8' }, darkBase: ['#020617', '#0b1220', '#172235'], lightBase: ['#fafcff', '#f2f6fa', '#e6edf5'] },
  { key: 'orchid-soft', name: 'الأوركيد الناعم', family: 'هادئ', mood: 'رومانسي', description: 'ألوان ناعمة متناسقة تحفظ القراءة وتضيف أناقة واضحة.', colors: { primary: '#a855f7', secondary: '#ec4899', accent: '#f9a8d4' }, darkBase: ['#100618', '#1e0b2c', '#301248'], lightBase: ['#fffaff', '#f7edff', '#efdcff'] },
  { key: 'cyber-lime', name: 'السايبر الليموني', family: 'شبابي', mood: 'جريء', description: 'إحساس شبابي تقني بلمسات ليمونية وسيانية جريئة.', colors: { primary: '#65a30d', secondary: '#06b6d4', accent: '#bef264' }, darkBase: ['#081104', '#101e08', '#1f3811'], lightBase: ['#fbfff3', '#f2fde1', '#e6f7c4'] },
  { key: 'moonlight-silver', name: 'فضة القمر', family: 'فاتح', mood: 'راقي', description: 'ثيم راقٍ بنبرة فضية نظيفة مع تباين ممتاز للوحة التحكم.', colors: { primary: '#475569', secondary: '#94a3b8', accent: '#cbd5e1' }, darkBase: ['#050814', '#0e1525', '#1d2a42'], lightBase: ['#ffffff', '#f8fafc', '#eef2f7'] },
  { key: 'crimson-board', name: 'اللوح القرمزي', family: 'أكاديمي', mood: 'رسمي', description: 'يشبه لوحات القاعات الدراسية الرسمية بلمسة معاصرة.', colors: { primary: '#b91c1c', secondary: '#991b1b', accent: '#fb7185' }, darkBase: ['#150405', '#260809', '#401214'], lightBase: ['#fff8f8', '#ffeded', '#ffdede'] },
  { key: 'sapphire-dusk', name: 'غسق السفير', family: 'تقني', mood: 'داكن', description: 'ثيم داكن غني مناسب للاستخدام الليلي الطويل.', colors: { primary: '#1d4ed8', secondary: '#6366f1', accent: '#60a5fa' }, darkBase: ['#030716', '#08112b', '#12295f'], lightBase: ['#f7f9ff', '#ecf1ff', '#dee6ff'] },
  { key: 'garden-classroom', name: 'فصل الحديقة', family: 'شبابي', mood: 'مبهج', description: 'واجهة مبهجة ومتوازنة تساعد على إبراز المحتوى التعليمي.', colors: { primary: '#16a34a', secondary: '#84cc16', accent: '#22c55e' }, darkBase: ['#041005', '#0a1f0b', '#143915'], lightBase: ['#f6fff6', '#ebfaeb', '#dcf3dc'] },
  { key: 'bronze-script', name: 'النقش البرونزي', family: 'فاخر', mood: 'تراثي', description: 'فخامة دافئة مستوحاة من النقوش البرونزية العربية.', colors: { primary: '#92400e', secondary: '#b45309', accent: '#fb923c' }, darkBase: ['#130803', '#241006', '#3d1c0b'], lightBase: ['#fff9f5', '#fcefe6', '#f8dfcb'] },
  { key: 'ice-glow', name: 'التوهج الجليدي', family: 'فاتح', mood: 'منعش', description: 'مظهر جليدي نظيف مع لمعات باردة مناسبة للواجهات الحديثة.', colors: { primary: '#0ea5e9', secondary: '#38bdf8', accent: '#bae6fd' }, darkBase: ['#02101a', '#052131', '#0b4461'], lightBase: ['#f6fcff', '#e9f8ff', '#d9f0fb'] },
  { key: 'charcoal-mint', name: 'الفحم والنعناع', family: 'احترافي', mood: 'حديث', description: 'مزيج حديث من الداكن والنعناع يبرز العناصر المهمة بوضوح.', colors: { primary: '#1f2937', secondary: '#10b981', accent: '#5eead4' }, darkBase: ['#020617', '#0c1320', '#172738'], lightBase: ['#f8fbfb', '#eff8f6', '#e1f2ee'] },
  { key: 'majestic-amethyst', name: 'الأماثيست المهيب', family: 'ملكي', mood: 'فخم', description: 'ثيم ملكي فاخر يوازن بين البنفسجي العميق والوردي الناعم.', colors: { primary: '#7e22ce', secondary: '#c026d3', accent: '#e879f9' }, darkBase: ['#0b0415', '#170826', '#2a0f43'], lightBase: ['#fcf8ff', '#f4eaff', '#eadbff'] },
  { key: 'scholar-navy', name: 'الباحث الكحلي', family: 'أكاديمي', mood: 'رصين', description: 'خيار أكاديمي قوي للقاعات الافتراضية واللوحات التعليمية.', colors: { primary: '#1e3a8a', secondary: '#0f766e', accent: '#38bdf8' }, darkBase: ['#03081a', '#08122d', '#102754'], lightBase: ['#f7faff', '#eef4ff', '#dee8fa'] },
  { key: 'youth-pop', name: 'النبض الشبابي', family: 'شبابي', mood: 'مرح', description: 'ألوان مرحّة متناسقة دون التضحية بالوضوح أو الاحترافية.', colors: { primary: '#ec4899', secondary: '#8b5cf6', accent: '#fb7185' }, darkBase: ['#150610', '#260b1c', '#411332'], lightBase: ['#fff9fd', '#ffeff8', '#ffdff0'] },
  { key: 'quiet-sand', name: 'الرمل الهادئ', family: 'هادئ', mood: 'دافئ', description: 'مظهر دافئ وهادئ مناسب للقراءة الطويلة والمحتوى النصي.', colors: { primary: '#b45309', secondary: '#78716c', accent: '#fbbf24' }, darkBase: ['#110b05', '#1f160d', '#362617'], lightBase: ['#fffcf8', '#f8f1e7', '#efdfc9'] },
  { key: 'deep-space', name: 'الفضاء العميق', family: 'داكن', mood: 'غامر', description: 'ثيم داكن جدًا بإحساس فضائي مع ألوان تقنية مشرقة.', colors: { primary: '#2563eb', secondary: '#06b6d4', accent: '#a78bfa' }, darkBase: ['#01030a', '#040915', '#0a1530'], lightBase: ['#f7f9ff', '#edf2ff', '#e0e7ff'] },
  { key: 'linen-paper', name: 'ورق الكتان', family: 'فاتح', mood: 'هادئ', description: 'مظهر فاتح شبيه بالورق الفاخر مريح للعين في النهار.', colors: { primary: '#64748b', secondary: '#2563eb', accent: '#94a3b8' }, darkBase: ['#06101b', '#0e1728', '#1a2740'], lightBase: ['#fffdfa', '#faf7f0', '#f1ece2'] },
];

export const themePresets: ThemePreset[] = presetSeeds.map((seed) => ({
  key: seed.key,
  name: seed.name,
  family: seed.family,
  mood: seed.mood,
  description: seed.description,
  preview: {
    primary: seed.colors.primary,
    secondary: seed.colors.secondary,
    accent: seed.colors.accent,
    background: buildBackground(seed.colors.primary, seed.colors.secondary, seed.colors.accent, seed.darkBase, 'dark'),
    surface: withAlpha('#ffffff', 0.08),
  },
  light: buildThemeTokens(seed, 'light'),
  dark: buildThemeTokens(seed, 'dark'),
}));

export const DEFAULT_THEME_PRESET_KEY = 'royal-sapphire';

export const findThemePreset = (key?: string | null) => themePresets.find((preset) => preset.key === key) || themePresets[0];

export const buildCustomThemeOverrides = ({
  presetKey,
  mode,
  primary,
  secondary,
  accent,
}: {
  presetKey?: string | null;
  mode: ThemeMode;
  primary: string;
  secondary: string;
  accent: string;
}): ThemeCssVariables => {
  const presetIndex = Math.max(0, themePresets.findIndex((preset) => preset.key === presetKey));
  const seed = presetSeeds[presetIndex] || presetSeeds[0];
  const dynamicSeed: PaletteSeed = {
    ...seed,
    colors: { primary, secondary, accent },
  };

  return buildThemeTokens(dynamicSeed, mode).vars;
};
