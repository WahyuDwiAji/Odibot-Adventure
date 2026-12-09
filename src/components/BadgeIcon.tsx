import React from 'react';
import { BadgeColorTheme, BadgeIconName } from '../data/badges';

export const BADGE_THEME_STYLES: Record<
  BadgeColorTheme,
  {
    unlockedCard: string;
    iconBg: string;
    barColor: string;
    pillClass: string;
  }
> = {
  cyan: {
    unlockedCard: 'bg-cyan-950/45 border-cyan-500/60 shadow-cyan-500/10',
    iconBg: 'bg-gradient-to-br from-cyan-400 via-cyan-500 to-blue-600 text-slate-950 ring-1 ring-cyan-200/60 shadow-[0_0_16px_rgba(34,211,238,0.35)]',
    barColor: 'bg-cyan-400',
    pillClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
  },
  indigo: {
    unlockedCard: 'bg-indigo-950/45 border-indigo-500/60 shadow-indigo-500/10',
    iconBg: 'bg-gradient-to-br from-indigo-400 via-indigo-500 to-violet-600 text-white ring-1 ring-indigo-200/50 shadow-[0_0_16px_rgba(99,102,241,0.35)]',
    barColor: 'bg-indigo-400',
    pillClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  purple: {
    unlockedCard: 'bg-purple-950/45 border-purple-500/60 shadow-purple-500/10',
    iconBg: 'bg-gradient-to-br from-purple-400 via-violet-500 to-fuchsia-600 text-white ring-1 ring-purple-200/50 shadow-[0_0_16px_rgba(168,85,247,0.35)]',
    barColor: 'bg-purple-400',
    pillClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  },
  blue: {
    unlockedCard: 'bg-blue-950/45 border-blue-500/60 shadow-blue-500/10',
    iconBg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white ring-1 ring-sky-200/50 shadow-[0_0_16px_rgba(56,189,248,0.35)]',
    barColor: 'bg-sky-400',
    pillClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  emerald: {
    unlockedCard: 'bg-emerald-950/45 border-emerald-500/60 shadow-emerald-500/10',
    iconBg: 'bg-gradient-to-br from-emerald-300 via-emerald-500 to-teal-600 text-slate-950 ring-1 ring-emerald-200/60 shadow-[0_0_16px_rgba(16,185,129,0.35)]',
    barColor: 'bg-emerald-400',
    pillClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  amber: {
    unlockedCard: 'bg-amber-950/40 border-amber-500/60 shadow-amber-500/10',
    iconBg: 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-slate-950 ring-1 ring-amber-200/60 shadow-[0_0_16px_rgba(245,158,11,0.35)]',
    barColor: 'bg-amber-400',
    pillClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  rose: {
    unlockedCard: 'bg-rose-950/45 border-rose-500/60 shadow-rose-500/10',
    iconBg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-red-600 text-white ring-1 ring-rose-200/50 shadow-[0_0_16px_rgba(244,63,94,0.35)]',
    barColor: 'bg-rose-400',
    pillClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  gold: {
    unlockedCard: 'bg-amber-950/50 border-yellow-400/70 shadow-yellow-500/15',
    iconBg: 'bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 text-slate-950 ring-1 ring-yellow-100/80 shadow-[0_0_20px_rgba(250,204,21,0.45)]',
    barColor: 'bg-yellow-400',
    pillClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-400/50',
  },
};

export const BadgeIcon: React.FC<{ name: BadgeIconName; className?: string }> = ({
  name,
  className = 'w-5 h-5',
}) => {
  switch (name) {
    case 'Rocket':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M13.5 3.5C17 3.5 20.5 6.8 20.5 10.5C17 13.5 14 16 10.8 16.8L7.2 13.2C8 10 10.5 7 13.5 3.5Z" fill="currentColor" fillOpacity={0.28} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          <circle cx="14.5" cy="9.5" r="1.8" fill="#FFFFFF" />
          <path d="M7.5 13L4.5 14.5L6.5 17.5M10.8 16.8L9.5 19.5L12.5 18" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 19L7.5 16.5" stroke="#FEF08A" strokeWidth={2.2} strokeLinecap="round" />
        </svg>
      );
    case 'Cpu':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity={0.26} stroke="currentColor" strokeWidth={1.8} />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#FFFFFF" fillOpacity={0.9} />
          <path d="M9.5 3V6M14.5 3V6M9.5 18V21M14.5 18V21M3 9.5H6M3 14.5H6M18 9.5H21M18 14.5H21" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
        </svg>
      );
    case 'Repeat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6.2 9.5C6.8 6.8 9.2 5 12 5C14.7 5 17 6.5 17.9 8.9" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" />
          <polygon points="19.2,10.8 19.5,6 15.2,8.4" fill="currentColor" />
          <path d="M17.8 14.5C17.2 17.2 14.8 19 12 19C9.3 19 7 17.5 6.1 15.1" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={2.1} strokeLinecap="round" />
          <polygon points="4.8,13.2 4.5,18 8.8,15.6" fill="#FFFFFF" fillOpacity={0.9} />
        </svg>
      );
    case 'ListOrdered':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4.5" width="16" height="15" rx="2.6" fill="currentColor" fillOpacity={0.22} stroke="currentColor" strokeWidth={1.7} />
          <path d="M7.5 9H16.5M7.5 12.5H16.5M7.5 16H13" stroke="#FFFFFF" strokeWidth={1.9} strokeLinecap="round" />
          <circle cx="16.2" cy="16" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'Boxes':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3.2 20,7.7 12,12.2 4,7.7" fill="#FFFFFF" fillOpacity={0.35} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <polygon points="4,7.7 12,12.2 12,20.8 4,16.3" fill="currentColor" fillOpacity={0.28} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <polygon points="20,7.7 12,12.2 12,20.8 20,16.3" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
        </svg>
      );
    case 'GitBranch':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="7" cy="6.5" r="2.5" fill="#FFFFFF" stroke="currentColor" strokeWidth={1.6} />
          <circle cx="7" cy="17.5" r="2.5" fill="currentColor" fillOpacity={0.35} stroke="currentColor" strokeWidth={1.6} />
          <circle cx="17" cy="9.5" r="2.5" fill="#FEF08A" stroke="currentColor" strokeWidth={1.6} />
          <path d="M7 9V15M9.5 17.5C14 17.5 17 15 17 12" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
        </svg>
      );
    case 'Zap':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="13.5,3 5.5,13.5 11.5,13.5 10.5,21 18.5,10.5 12.5,10.5" fill="#FFFFFF" fillOpacity={0.9} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
        </svg>
      );
    case 'Bug':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="13.5" rx="4.5" ry="5" fill="currentColor" fillOpacity={0.28} stroke="currentColor" strokeWidth={1.8} />
          <path d="M9.6 9.3C9.9 7.8 10.8 7 12 7C13.2 7 14.1 7.8 14.4 9.3M12 9.5V18.3M8.2 12.2H15.8" stroke="#FFFFFF" strokeWidth={1.5} strokeLinecap="round" />
          <path d="M6 10.2L8 11.4M5.4 13.8H7.6M6.3 17.2L8.2 16M18 10.2L16 11.4M18.6 13.8H16.4M17.7 17.2L15.8 16" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
        </svg>
      );
    case 'Globe':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity={0.22} stroke="currentColor" strokeWidth={1.8} />
          <ellipse cx="12" cy="12" rx="4.2" ry="8.8" stroke="#FFFFFF" strokeWidth={1.4} />
          <path d="M3.5 12H20.5M5.2 7.8H18.8M5.2 16.2H18.8" stroke="currentColor" strokeWidth={1.4} />
        </svg>
      );
    case 'Star':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3 14.8,8.7 21.1,9.6 16.5,14 17.6,20.3 12,17.3 6.4,20.3 7.5,14 2.9,9.6 9.2,8.7" fill="#FFFFFF" fillOpacity={0.85} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
        </svg>
      );
    case 'Crown':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3.8 17.5L5.2 7.5L10.2 11.8L12 5.5L13.8 11.8L18.8 7.5L20.2 17.5H3.8Z" fill="#FFFFFF" fillOpacity={0.88} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
          <rect x="4.5" y="18.2" width="15" height="2.4" rx="1" fill="currentColor" />
        </svg>
      );
    case 'Flame':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12.5 3C14 6.5 18 8.8 18 13.5C18 17.2 15.3 20 12 20C8.7 20 6 17.2 6 13.5C6 10.7 7.6 8.6 9.3 7C9.3 9.2 10.6 10.3 11.6 10.3C10.9 8 11.3 5.2 12.5 3Z" fill="currentColor" fillOpacity={0.32} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M12 19.2C13.7 19.2 14.8 17.9 14.8 16.3C14.8 14.5 13 13.2 12 11.7C11 13.2 9.2 14.5 9.2 16.3C9.2 17.9 10.3 19.2 12 19.2Z" fill="#FEF08A" />
        </svg>
      );
    case 'Target':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeWidth={1.7} />
          <circle cx="12" cy="12" r="4.8" stroke="#FFFFFF" strokeWidth={1.6} />
          <circle cx="12" cy="12" r="1.9" fill="#FEF08A" />
        </svg>
      );
    case 'Shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3.2L19 6.2V11.6C19 16 15.9 19.6 12 20.8C8.1 19.6 5 16 5 11.6V6.2L12 3.2Z" fill="currentColor" fillOpacity={0.26} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M9.2 12L11.2 14L15 10" stroke="#FFFFFF" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'GraduationCap':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,4.5 21,9 12,13.5 3,9" fill="currentColor" fillOpacity={0.3} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M6.5 11.2V16C6.5 17.8 9 19.2 12 19.2C15 19.2 17.5 17.8 17.5 16V11.2" stroke="#FFFFFF" strokeWidth={1.7} strokeLinecap="round" />
          <path d="M20 9.6V15.2" stroke="#FEF08A" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      );
  }
};
