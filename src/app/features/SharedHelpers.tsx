import { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';

export const SurfaceCard = ({ children, className = '' }: any) => (
  <div className={`fresh-card rounded-[2rem] text-slate-100 soft-animated-border ${className}`.trim()}>{children}</div>
);

export const SectionHeader = ({ eyebrow, title, description, action }: any) => (
  <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
    <div>
      {eyebrow ? <p className="text-sky-300 font-black mb-2 tracking-wide">{eyebrow}</p> : null}
      <h2 className="text-2xl md:text-4xl font-black text-white leading-tight">{title}</h2>
      {description ? <p className="text-slate-300 leading-7 mt-3 max-w-3xl">{description}</p> : null}
    </div>
    {action ? <div className="lg:text-left">{action}</div> : null}
  </div>
);

export const StatCard = ({ label, value, hint, tone = 'slate' }: any) => {
  const tones: any = {
    slate: 'bg-slate-950/60 border-white/10 text-white',
    primary: 'bg-blue-500/15 border-blue-400/20 text-sky-200',
    secondary: 'bg-emerald-500/15 border-emerald-400/20 text-emerald-200',
    violet: 'bg-violet-500/15 border-violet-400/20 text-violet-200'
  };

  return (
    <div className={`rounded-[1.5rem] border p-4 md:p-5 ${tones[tone] || tones.slate}`}>
      <div className="text-xs font-black opacity-80 mb-1">{label}</div>
      <div className="text-2xl md:text-3xl font-black">{value}</div>
      {hint ? <div className="text-xs font-bold opacity-70 mt-2 leading-6">{hint}</div> : null}
    </div>
  );
};

export const ProgressBar = ({ value = 0, label }: { value?: number; label?: string }) => {
  const safeValue = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div>
      {label ? (
        <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
          <span>{label}</span>
          <span>{safeValue}%</span>
        </div>
      ) : null}
      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
};

export const FilterChip = ({ active, children, ...props }: any) => (
  <button
    {...props}
    className={`px-4 py-3 rounded-2xl font-black transition-all ${active ? 'bg-gradient-to-l from-blue-500 to-sky-400 text-white shadow-lg shadow-blue-500/25' : 'bg-slate-900/60 border border-white/10 text-slate-200 hover:bg-slate-800/80'}`}
  >
    {children}
  </button>
);

export const InfoBadge = ({ children, tone = 'slate', icon: Icon }: any) => {
  const tones: any = {
    slate: 'bg-slate-900/60 text-slate-200 border-white/10',
    primary: 'bg-blue-500/15 text-sky-200 border-blue-400/15',
    success: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/20',
    warning: 'bg-amber-500/15 text-amber-200 border-amber-400/20',
    danger: 'bg-rose-500/15 text-rose-200 border-rose-400/20',
    violet: 'bg-violet-500/15 text-violet-200 border-violet-400/20'
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-black ${tones[tone] || tones.slate}`}>
      {Icon ? <Icon size={13} /> : null}
      {children}
    </span>
  );
};

export const EmptyState = ({ icon: Icon = Search, title, description, action }: any) => (
  <SurfaceCard className="py-16 md:py-20 px-6 text-center border-dashed">
    <div className="w-16 h-16 mx-auto rounded-[1.5rem] bg-white/10 text-slate-300 flex items-center justify-center mb-5">
      <Icon size={30} />
    </div>
    <p className="text-white font-black text-lg mb-2">{title}</p>
    <p className="text-slate-300 font-bold text-sm leading-7 max-w-md mx-auto">{description}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </SurfaceCard>
);

interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const normalizeDropdownToken = (value: unknown) => String(value ?? '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLowerCase();

const dedupeCollectionByKey = <T,>(items: T[], getKey: (item: T) => string) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeDropdownToken(getKey(item));
    if (!key) return false;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const buildUniqueDropdownOptions = (options: any[]): DropdownOption[] => {
  if (!Array.isArray(options)) return [];

  const mapped = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null) {
      return {
        value: opt.value !== undefined && opt.value !== null ? String(opt.value) : '',
        label: opt.label !== undefined && opt.label !== null ? String(opt.label) : '',
        disabled: Boolean(opt.disabled)
      };
    }
    return { value: '', label: '', disabled: false };
  }).filter((opt) => opt.value !== undefined && opt.value !== null && opt.label !== undefined && opt.label !== null);

  return dedupeCollectionByKey(mapped, (opt) => {
    const valueKey = normalizeDropdownToken(opt.value);
    const labelKey = normalizeDropdownToken(opt.label);
    return valueKey || `label:${labelKey}`;
  });
};

export const normalizeDropdownOptions = (options: any[]): DropdownOption[] => buildUniqueDropdownOptions(options);

export const CustomDropdown = ({ value, onChange, options, placeholder = 'اختر...', disabled = false, className = '' }: any) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<any>({ top: 0, left: 0, width: 0 });
  const normalizedOptions = normalizeDropdownOptions(options);
  const selectedOption = normalizedOptions.find(option => option.value === String(value || ''));

  const updateMenuPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedHeight = Math.min(280, Math.max(140, normalizedOptions.length * 44));
    const openUpwards = rect.bottom + estimatedHeight > viewportHeight - 16 && rect.top > estimatedHeight;
    const left = Math.min(Math.max(16, rect.left), viewportWidth - rect.width - 16);
    setMenuStyle({
      top: openUpwards ? rect.top - estimatedHeight - 8 : rect.bottom + 8,
      left,
      width: rect.width
    });
  }, [normalizedOptions.length]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!buttonRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleClick);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) updateMenuPosition();
  }, [isOpen, updateMenuPosition]);

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleToggle();
    }
    if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelect = (option: DropdownOption) => {
    setIsOpen(false);
    onChange(option.value);
  };

  const menu = isOpen ? createPortal(
    <div ref={menuRef} style={menuStyle} className="fixed z-[150] bg-slate-950/95 border border-white/10 rounded-3xl shadow-2xl overflow-hidden backdrop-blur-2xl"> 
      {normalizedOptions.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={option.disabled}
          onClick={() => handleSelect(option)}
          className={`w-full text-right px-4 py-3 text-sm font-bold ${option.disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white/5'}`}
        >
          {option.label}
        </button>
      ))}
    </div>,
    document.body
  ) : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={`w-full p-4 bg-slate-800 border border-slate-600 rounded-2xl text-white font-bold text-right flex items-center justify-between gap-3 transition-all duration-200 ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-700'}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={selectedOption ? 'text-white' : 'text-slate-400'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={20} className={`text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {menu}
    </div>
  );
};
