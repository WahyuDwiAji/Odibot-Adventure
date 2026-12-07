import React from 'react';
import { CommandType } from '../types/game';

export type IconTone =
  | 'cyan'
  | 'rose'
  | 'teal'
  | 'pink'
  | 'fuchsia'
  | 'amber'
  | 'emerald'
  | 'indigo'
  | 'blue'
  | 'purple';

const TONE_BADGE_CLASSES: Record<IconTone, { neon: string; classic: string }> = {
  cyan: {
    neon: 'bg-gradient-to-br from-cyan-400/25 via-cyan-500/15 to-blue-600/20 border-cyan-300/65 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-cyan-500/20 to-blue-600/15 border-cyan-400/45 text-cyan-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  rose: {
    neon: 'bg-gradient-to-br from-rose-400/25 via-rose-500/15 to-red-600/20 border-rose-300/65 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-rose-500/20 to-red-600/15 border-rose-400/45 text-rose-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  teal: {
    neon: 'bg-gradient-to-br from-teal-300/25 via-teal-500/15 to-emerald-600/20 border-teal-300/65 text-teal-200 shadow-[0_0_16px_rgba(45,212,191,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-teal-500/20 to-emerald-600/15 border-teal-400/45 text-teal-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  pink: {
    neon: 'bg-gradient-to-br from-pink-400/25 via-pink-500/15 to-rose-600/20 border-pink-300/65 text-pink-200 shadow-[0_0_16px_rgba(236,72,153,0.3),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-pink-500/20 to-rose-600/15 border-pink-400/45 text-pink-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  fuchsia: {
    neon: 'bg-gradient-to-br from-fuchsia-400/25 via-purple-500/15 to-violet-600/20 border-fuchsia-300/65 text-fuchsia-200 shadow-[0_0_16px_rgba(217,70,239,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-fuchsia-500/20 to-purple-600/15 border-fuchsia-400/45 text-fuchsia-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  amber: {
    neon: 'bg-gradient-to-br from-amber-300/25 via-amber-500/15 to-orange-600/20 border-amber-300/65 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-amber-500/20 to-orange-600/15 border-amber-400/45 text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  emerald: {
    neon: 'bg-gradient-to-br from-emerald-300/25 via-emerald-500/15 to-teal-600/20 border-emerald-300/65 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-emerald-500/20 to-teal-600/15 border-emerald-400/45 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  indigo: {
    neon: 'bg-gradient-to-br from-indigo-400/25 via-indigo-500/15 to-blue-600/20 border-indigo-300/65 text-indigo-200 shadow-[0_0_16px_rgba(99,102,241,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-indigo-500/20 to-blue-600/15 border-indigo-400/45 text-indigo-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  blue: {
    neon: 'bg-gradient-to-br from-sky-400/25 via-blue-500/15 to-indigo-600/20 border-sky-300/65 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-sky-500/20 to-blue-600/15 border-sky-400/45 text-sky-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
  purple: {
    neon: 'bg-gradient-to-br from-purple-400/25 via-violet-500/15 to-fuchsia-600/20 border-purple-300/65 text-purple-200 shadow-[0_0_16px_rgba(168,85,247,0.28),inset_0_1px_0_rgba(255,255,255,0.28)]',
    classic: 'bg-gradient-to-br from-purple-500/20 to-violet-600/15 border-purple-400/45 text-purple-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]',
  },
};

export const ModeIconBadge: React.FC<{
  tone: IconTone;
  isNeon?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children: React.ReactNode;
}> = ({ tone, isNeon = true, size = 'md', className = '', children }) => {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : 'w-11 h-11 rounded-xl';
  const palette = isNeon ? TONE_BADGE_CLASSES[tone].neon : TONE_BADGE_CLASSES[tone].classic;

  return (
    <div
      className={`relative overflow-hidden border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${sizeClass} ${palette} ${className}`}
    >
      {/* Subtle diagonal corner sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-3 -left-3 w-7 h-7 rounded-full bg-white/15 blur-[2px]"
      />
      <span className="relative z-10 flex items-center justify-center">{children}</span>
    </div>
  );
};

export type OdibotModeIconName =
  | 'CONCEPT'
  | 'DEBUG'
  | 'QUIZ'
  | 'LIVE_QUIZ'
  | 'AI_LAB'
  | 'SANDBOX'
  | 'MISSIONS'
  | 'DAILY'
  | 'CURRICULUM'
  | 'TROPHY'
  | 'MEDAL'
  | 'PALETTE'
  | 'GUIDE'
  | 'SETTINGS'
  | 'CODE';

export const OdibotModeIcon: React.FC<{
  name: OdibotModeIconName;
  className?: string;
}> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'CONCEPT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3.5 6.2C3.5 5 4.4 4.2 5.6 4.2H10.5C11.3 4.2 12 4.9 12 5.7V18.8C11.1 18.1 9.9 17.8 8.7 17.8H4.9C4.1 17.8 3.5 17.2 3.5 16.4V6.2Z"
            fill="currentColor"
            fillOpacity={0.22}
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <path
            d="M20.5 6.2C20.5 5 19.6 4.2 18.4 4.2H13.5C12.7 4.2 12 4.9 12 5.7V18.8C12.9 18.1 14.1 17.8 15.3 17.8H19.1C19.9 17.8 20.5 17.2 20.5 16.4V6.2Z"
            fill="currentColor"
            fillOpacity={0.12}
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <path d="M6.8 9.2L8.4 10.6L6.8 12" stroke="#FFFFFF" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.2 9.4H17.6M15.2 12.2H17" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="12" cy="3.2" r="1.3" fill="#67E8F9" />
        </svg>
      );

    case 'DEBUG':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeOpacity={0.38} strokeWidth={1.3} strokeDasharray="3 2.5" />
          <ellipse cx="12" cy="13.4" rx="4.4" ry="5.1" fill="currentColor" fillOpacity={0.25} stroke="currentColor" strokeWidth={1.8} />
          <path d="M9.6 9.3C9.9 7.8 10.8 7 12 7C13.2 7 14.1 7.8 14.4 9.3" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
          <path d="M12 9.5V18.3M8.2 12.2H15.8" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" />
          <path d="M6 10.2L8 11.4M5.4 13.8H7.6M6.3 17.2L8.2 16M18 10.2L16 11.4M18.6 13.8H16.4M17.7 17.2L15.8 16" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <path d="M9.2 5.2L10.6 7.3M14.8 5.2L13.4 7.3" stroke="#FDA4AF" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      );

    case 'QUIZ':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.8" y="4.5" width="14.4" height="16.2" rx="3" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeWidth={1.8} />
          <rect x="8.6" y="2.6" width="6.8" height="3.4" rx="1.4" fill="#0F172A" stroke="currentColor" strokeWidth={1.7} />
          <path d="M8.7 12.2L11 14.5L15.6 9.8" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 17.2H15.5" stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.6} strokeLinecap="round" />
          <circle cx="18.2" cy="6.2" r="2.2" fill="#5EEAD4" />
        </svg>
      );

    case 'LIVE_QUIZ':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5.2 17.8C3.2 15.2 3.2 8.8 5.2 6.2M18.8 17.8C20.8 15.2 20.8 8.8 18.8 6.2" stroke="currentColor" strokeOpacity={0.55} strokeWidth={1.7} strokeLinecap="round" />
          <path d="M7.9 15.4C6.6 13.7 6.6 10.3 7.9 8.6M16.1 15.4C17.4 13.7 17.4 10.3 16.1 8.6" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.7" fill="#FFFFFF" fillOpacity={0.95} stroke="currentColor" strokeWidth={1.6} />
          <path d="M12 14.8L9.6 20.2H14.4L12 14.8Z" fill="currentColor" fillOpacity={0.3} stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
        </svg>
      );

    case 'AI_LAB':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3 19.5,7.4 19.5,16.6 12,21 4.5,16.6 4.5,7.4" fill="currentColor" fillOpacity={0.18} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M7.8 9.4L12 12L16.2 9.4M12 12V17.2M7.8 14.6L12 12L16.2 14.6" stroke="#FFFFFF" strokeOpacity={0.88} strokeWidth={1.5} strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="#F0ABFC" stroke="#FFFFFF" strokeWidth={1.2} />
          <circle cx="7.8" cy="9.4" r="1.5" fill="currentColor" />
          <circle cx="16.2" cy="9.4" r="1.5" fill="currentColor" />
          <circle cx="12" cy="17.2" r="1.5" fill="currentColor" />
        </svg>
      );

    case 'SANDBOX':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3.2 20,7.7 12,12.2 4,7.7" fill="#FFFFFF" fillOpacity={0.28} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <polygon points="4,7.7 12,12.2 12,20.8 4,16.3" fill="currentColor" fillOpacity={0.26} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <polygon points="20,7.7 12,12.2 12,20.8 20,16.3" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M17.5 3L18.2 4.6L19.8 5.2L18.2 5.8L17.5 7.4L16.8 5.8L15.2 5.2L16.8 4.6L17.5 3Z" fill="#FDE047" />
        </svg>
      );

    case 'MISSIONS':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity={0.16} stroke="currentColor" strokeWidth={1.8} />
          <circle cx="12" cy="12" r="5" stroke="currentColor" strokeOpacity={0.4} strokeWidth={1.2} strokeDasharray="2.5 2.5" />
          <polygon points="15.8,8.2 13.4,13.4 8.2,15.8 10.6,10.6" fill="#FFFFFF" fillOpacity={0.92} stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
          <circle cx="12" cy="12" r="1.2" fill="#0F172A" />
        </svg>
      );

    case 'DAILY':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12.6 2.8C12.6 2.8 17.8 6.8 17.8 12.2C17.8 16.2 15.2 19.6 12 20.6C8.8 19.6 6.2 16.4 6.2 12.6C6.2 9.8 7.8 7.4 9.2 6.2C9.2 6.2 9.1 8.8 10.7 9.6C10.5 7 11.4 4.6 12.6 2.8Z"
            fill="currentColor"
            fillOpacity={0.28}
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <polygon points="12,11.5 14.2,14.6 12,17.8 9.8,14.6" fill="#FEF08A" />
        </svg>
      );

    case 'CURRICULUM':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,4 21.5,8.8 12,13.6 2.5,8.8" fill="currentColor" fillOpacity={0.25} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M6.4 11V16.1C6.4 17.6 8.9 19.2 12 19.2C15.1 19.2 17.6 17.6 17.6 16.1V11" fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20.2 9.8V16.2" stroke="#FFFFFF" strokeWidth={1.7} strokeLinecap="round" />
          <circle cx="20.2" cy="17.2" r="1.2" fill="#6EE7B7" />
        </svg>
      );

    case 'TROPHY':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 4.2H17V10.2C17 13 14.8 15.2 12 15.2C9.2 15.2 7 13 7 10.2V4.2Z" fill="currentColor" fillOpacity={0.28} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M7 5.8H4.2C3.8 8.8 5 10.8 7 11.4M17 5.8H19.8C20.2 8.8 19 10.8 17 11.4" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
          <path d="M12 15.2V19M8.5 19.8H15.5" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
          <polygon points="12,7 12.9,8.9 15,9.2 13.5,10.6 13.9,12.7 12,11.7 10.1,12.7 10.5,10.6 9,9.2 11.1,8.9" fill="#FEF08A" />
        </svg>
      );

    case 'MEDAL':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M8.5 3.2L10.4 7.8M15.5 3.2L13.6 7.8" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
          <polygon points="12,7.2 17.8,10.5 17.8,17 12,20.4 6.2,17 6.2,10.5" fill="currentColor" fillOpacity={0.24} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
          <polygon points="12,10.1 13.1,12.4 15.6,12.7 13.8,14.4 14.2,16.9 12,15.7 9.8,16.9 10.2,14.4 8.4,12.7 10.9,12.4" fill="#FEF08A" />
        </svg>
      );

    case 'PALETTE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5C7 3.5 3.2 7.2 3.2 12C3.2 16.5 6.8 20.2 11.3 20.2C12.7 20.2 13.6 19.2 13.4 17.9C13.2 16.9 14 16 15 16H17.3C19.5 16 20.8 14.5 20.8 12.1C20.8 7.3 17 3.5 12 3.5Z"
            fill="currentColor"
            fillOpacity={0.22}
            stroke="currentColor"
            strokeWidth={1.8}
          />
          <circle cx="8.2" cy="10.2" r="1.35" fill="#22D3EE" />
          <circle cx="11.8" cy="7.8" r="1.35" fill="#FDE047" />
          <circle cx="15.6" cy="9.8" r="1.35" fill="#F472B6" />
          <circle cx="8.5" cy="14.2" r="1.35" fill="#34D399" />
        </svg>
      );

    case 'GUIDE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.6" y="3.5" width="14.8" height="17" rx="2.6" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeWidth={1.8} />
          <path d="M9.4 3.5V11L12 9.1L14.6 11V3.5" fill="#FFFFFF" fillOpacity={0.85} stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M8.5 15.2H15.5" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" />
        </svg>
      );

    case 'SETTINGS':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4.5 7.5H19.5M4.5 12H19.5M4.5 16.5H19.5" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.8} strokeLinecap="round" />
          <circle cx="9" cy="7.5" r="2.3" fill="#0F172A" stroke="currentColor" strokeWidth={1.8} />
          <circle cx="15.5" cy="12" r="2.3" fill="#22D3EE" stroke="#FFFFFF" strokeWidth={1.4} />
          <circle cx="10.5" cy="16.5" r="2.3" fill="#0F172A" stroke="currentColor" strokeWidth={1.8} />
        </svg>
      );

    case 'CODE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3.2" fill="currentColor" fillOpacity={0.18} stroke="currentColor" strokeWidth={1.7} />
          <path d="M9 9.5L6.2 12L9 14.5M15 9.5L17.8 12L15 14.5M13 8.5L11 15.5" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

export const CommandBlockIcon: React.FC<{
  type: CommandType;
  className?: string;
}> = ({ type, className = 'w-4 h-4' }) => {
  switch (type) {
    case 'MOVE_FORWARD':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.4} />
          <path d="M12 6L17.2 12.2H13.8V18H10.2V12.2H6.8L12 6Z" fill="#FFFFFF" fillOpacity={0.95} />
        </svg>
      );

    case 'TURN_LEFT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.4} />
          <path d="M9.5 8.5H14C16.2 8.5 17.8 10.1 17.8 12.3C17.8 14.5 16.2 16.2 14 16.2H10.5" stroke="#FFFFFF" strokeWidth={2.1} strokeLinecap="round" />
          <polygon points="6.2,8.5 10.6,5.4 10.6,11.6" fill="#FFFFFF" />
        </svg>
      );

    case 'TURN_RIGHT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.4} />
          <path d="M14.5 8.5H10C7.8 8.5 6.2 10.1 6.2 12.3C6.2 14.5 7.8 16.2 10 16.2H13.5" stroke="#FFFFFF" strokeWidth={2.1} strokeLinecap="round" />
          <polygon points="17.8,8.5 13.4,5.4 13.4,11.6" fill="#FFFFFF" />
        </svg>
      );

    case 'JUMP':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="13" y="13.5" width="7" height="6" rx="1.2" fill="currentColor" fillOpacity={0.35} stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.4} />
          <path d="M4.5 17.5C5.2 10 9.6 6.2 15.8 7.6" stroke="#FFFFFF" strokeWidth={2.1} strokeLinecap="round" />
          <polygon points="18.6,8.4 13.7,5.2 14.5,10.7" fill="#FFFFFF" />
        </svg>
      );

    case 'COLLECT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3 19.5,9.5 12,21 4.5,9.5" fill="#FEF08A" fillOpacity={0.3} stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M4.5 9.5H19.5M8.5 9.5L12 3L15.5 9.5M12 21L8.5 9.5M12 21L15.5 9.5" stroke="#FEF08A" strokeWidth={1.3} strokeLinejoin="round" />
        </svg>
      );

    case 'TOGGLE_SWITCH':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="7.5" width="17" height="9" rx="4.5" fill="currentColor" fillOpacity={0.25} stroke="#FFFFFF" strokeWidth={1.7} />
          <circle cx="15.6" cy="12" r="2.8" fill="#6EE7B7" stroke="#FFFFFF" strokeWidth={1.2} />
          <path d="M7.5 12H9.5" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      );

    case 'REPEAT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6.2 9.5C6.8 6.8 9.2 5 12 5C14.7 5 17 6.5 17.9 8.9" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
          <polygon points="19.2,10.8 19.5,6 15.2,8.4" fill="#FFFFFF" />
          <path d="M17.8 14.5C17.2 17.2 14.8 19 12 19C9.3 19 7 17.5 6.1 15.1" stroke="#E9D5FF" strokeWidth={2} strokeLinecap="round" />
          <polygon points="4.8,13.2 4.5,18 8.8,15.6" fill="#E9D5FF" />
        </svg>
      );

    case 'WHILE_VAR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7.5 9.5C5 9.5 3.5 11 3.5 12.8C3.5 14.8 5.2 16 7.5 16C10.5 16 13.5 9.5 16.5 9.5C18.8 9.5 20.5 10.9 20.5 12.8C20.5 14.7 18.8 16 16.5 16C14.8 16 13.5 15 12.3 13.5" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
          <circle cx="16.5" cy="12.8" r="1.4" fill="#FDE047" />
        </svg>
      );

    case 'READ_LIST':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4.5" width="16" height="15" rx="2.6" fill="currentColor" fillOpacity={0.22} stroke="#FFFFFF" strokeWidth={1.6} />
          <path d="M7.5 9H16.5M7.5 12.5H16.5M7.5 16H13" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
          <circle cx="16.2" cy="16" r="1.3" fill="#67E8F9" />
        </svg>
      );

    case 'SET_VAR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" fillOpacity={0.24} stroke="#FFFFFF" strokeWidth={1.7} />
          <path d="M8.5 10.2H15.5M8.5 13.8H15.5" stroke="#99F6E4" strokeWidth={2} strokeLinecap="round" />
        </svg>
      );

    case 'CHANGE_VAR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="4.5" width="15" height="15" rx="3" fill="currentColor" fillOpacity={0.24} stroke="#FFFFFF" strokeWidth={1.7} />
          <path d="M9.5 7.6V12.4M7.1 10H11.9" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
          <path d="M12.5 15.2H16.9" stroke="#FDE047" strokeWidth={2} strokeLinecap="round" />
        </svg>
      );

    case 'IF_VAR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3.4 20.6,12 12,20.6 3.4,12" fill="currentColor" fillOpacity={0.25} stroke="#FFFFFF" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M9.8 10.1C9.8 8.9 10.8 8.1 12 8.1C13.2 8.1 14.1 8.8 14.1 9.9C14.1 10.9 13.2 11.4 12.3 12C11.9 12.3 11.9 12.7 11.9 13.4" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
          <circle cx="12" cy="15.8" r="1.1" fill="#FEF08A" />
        </svg>
      );

    case 'IF_COLOR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3.2 12C5.2 8.2 8.4 6.2 12 6.2C15.6 6.2 18.8 8.2 20.8 12C18.8 15.8 15.6 17.8 12 17.8C8.4 17.8 5.2 15.8 3.2 12Z" fill="currentColor" fillOpacity={0.22} stroke="#FFFFFF" strokeWidth={1.7} />
          <circle cx="12" cy="12" r="3" fill="#38BDF8" stroke="#FDE047" strokeWidth={1.5} />
        </svg>
      );

    case 'IF_OBSTACLE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="6.2" cy="12" r="2.2" fill="#FFFFFF" />
          <path d="M10.2 8.8C11.5 10.4 11.5 13.6 10.2 15.2M13.5 6.8C15.6 9.5 15.6 14.5 13.5 17.2" stroke="#FEF08A" strokeWidth={1.8} strokeLinecap="round" />
          <rect x="17.2" y="6.2" width="3" height="11.6" rx="1" fill="#FDA4AF" stroke="#FFFFFF" strokeWidth={1.2} />
        </svg>
      );

    case 'CALL_F1':
    case 'CALL_F2':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5" fill="currentColor" fillOpacity={0.25} stroke="#FFFFFF" strokeWidth={1.7} strokeLinejoin="round" />
          <text
            x="12"
            y="14.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            {type === 'CALL_F1' ? 'F1' : 'F2'}
          </text>
        </svg>
      );
  }
};

export type SandboxBrushId =
  | 'START_ROBOT'
  | 'PATH'
  | 'ELEVATED_1'
  | 'ELEVATED_2'
  | 'CRYSTAL'
  | 'CRATE'
  | 'PORTAL'
  | 'CHARGER'
  | 'GOAL'
  | 'SWITCH'
  | 'HAZARD'
  | 'LINK_SWITCH'
  | 'BLUE_SENSOR'
  | 'YELLOW_SENSOR'
  | 'ERASE';

export const SandboxTileIcon: React.FC<{
  kind: SandboxBrushId;
  className?: string;
}> = ({ kind, className = 'w-4 h-4' }) => {
  switch (kind) {
    case 'START_ROBOT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6" width="14" height="12" rx="3.5" fill="currentColor" fillOpacity={0.25} stroke="#FFFFFF" strokeWidth={1.7} />
          <rect x="7.5" y="9.2" width="9" height="4.2" rx="1.6" fill="#0F172A" />
          <circle cx="10" cy="11.3" r="1" fill="#67E8F9" />
          <circle cx="14" cy="11.3" r="1" fill="#67E8F9" />
          <path d="M12 3V6" stroke="#67E8F9" strokeWidth={1.7} strokeLinecap="round" />
        </svg>
      );

    case 'PATH':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,5 20.5,10 12,15 3.5,10" fill="currentColor" fillOpacity={0.28} stroke="#FFFFFF" strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M3.5 13L12 18L20.5 13" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} strokeLinejoin="round" />
        </svg>
      );

    case 'ELEVATED_1':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,4 20,8.5 12,13 4,8.5" fill="#FFFFFF" fillOpacity={0.28} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
          <polygon points="4,8.5 12,13 12,19 4,14.5" fill="currentColor" fillOpacity={0.35} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
          <polygon points="20,8.5 12,13 12,19 20,14.5" fill="currentColor" fillOpacity={0.2} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
        </svg>
      );

    case 'ELEVATED_2':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,2.5 19.5,6.5 12,10.5 4.5,6.5" fill="#FFFFFF" fillOpacity={0.32} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
          <polygon points="4.5,6.5 12,10.5 12,21 4.5,17" fill="currentColor" fillOpacity={0.38} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
          <polygon points="19.5,6.5 12,10.5 12,21 19.5,17" fill="currentColor" fillOpacity={0.22} stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
          <path d="M4.5 12L12 16L19.5 12" stroke="#C7D2FE" strokeWidth={1.3} />
        </svg>
      );

    case 'CRYSTAL':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,2.8 19.5,9.5 12,21.2 4.5,9.5" fill="#FDE047" fillOpacity={0.35} stroke="#FEF08A" strokeWidth={1.7} strokeLinejoin="round" />
          <path d="M4.5 9.5H19.5M9 9.5L12 2.8L15 9.5M12 21.2L9 9.5M12 21.2L15 9.5" stroke="#FFFFFF" strokeWidth={1.2} />
        </svg>
      );

    case 'CRATE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" fill="currentColor" fillOpacity={0.28} stroke="#FED7AA" strokeWidth={1.7} />
          <path d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5" stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={1.5} strokeLinecap="round" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="#FDBA74" />
        </svg>
      );

    case 'PORTAL':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <ellipse cx="12" cy="12" rx="7.5" ry="9" fill="currentColor" fillOpacity={0.25} stroke="#DDD6FE" strokeWidth={1.8} />
          <ellipse cx="12" cy="12" rx="4" ry="5.5" fill="#C4B5FD" fillOpacity={0.35} stroke="#FFFFFF" strokeWidth={1.4} strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="1.6" fill="#FFFFFF" />
        </svg>
      );

    case 'CHARGER':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="5" width="15" height="14" rx="3" fill="currentColor" fillOpacity={0.28} stroke="#ECFCCB" strokeWidth={1.6} />
          <polygon points="13,6.8 8.5,12.8 12,12.8 11,17.2 15.5,11.2 12,11.2" fill="#FEF08A" stroke="#0F172A" strokeWidth={0.8} strokeLinejoin="round" />
        </svg>
      );

    case 'GOAL':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,3.2 14.7,8.7 20.8,9.6 16.4,13.9 17.4,20 12,17.1 6.6,20 7.6,13.9 3.2,9.6 9.3,8.7" fill="#FEF08A" fillOpacity={0.85} stroke="#0F172A" strokeWidth={1.3} strokeLinejoin="round" />
        </svg>
      );

    case 'SWITCH':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="13.5" width="16" height="5.5" rx="2" fill="currentColor" fillOpacity={0.3} stroke="#FFFFFF" strokeWidth={1.6} />
          <rect x="7" y="7.5" width="10" height="6" rx="2.5" fill="#6EE7B7" stroke="#FFFFFF" strokeWidth={1.5} />
        </svg>
      );

    case 'HAZARD':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="8" width="3.5" height="8" rx="1" fill="#FFFFFF" />
          <rect x="17" y="8" width="3.5" height="8" rx="1" fill="#FFFFFF" />
          <path d="M7 10H17M7 14H17" stroke="#FDA4AF" strokeWidth={2.2} strokeLinecap="round" />
          <path d="M7 12H17" stroke="#FFFFFF" strokeWidth={1.2} />
        </svg>
      );

    case 'LINK_SWITCH':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M10 13.8L14 10.2" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" />
          <path d="M8.5 15.5L6.8 17.2C5.4 18.6 3.5 16.7 4.9 15.3L7.8 12.4C9.2 11 11.1 12.9 9.7 14.3" stroke="#99F6E4" strokeWidth={1.8} strokeLinecap="round" />
          <path d="M15.5 8.5L17.2 6.8C18.6 5.4 20.5 7.3 19.1 8.7L16.2 11.6C14.8 13 12.9 11.1 14.3 9.7" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      );

    case 'BLUE_SENSOR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,4.5 20.5,10 12,15.5 3.5,10" fill="#38BDF8" fillOpacity={0.55} stroke="#E0F2FE" strokeWidth={1.7} strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.2" fill="#FFFFFF" />
        </svg>
      );

    case 'YELLOW_SENSOR':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <polygon points="12,4.5 20.5,10 12,15.5 3.5,10" fill="#FACC15" fillOpacity={0.7} stroke="#0F172A" strokeWidth={1.6} strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.2" fill="#0F172A" />
        </svg>
      );

    case 'ERASE':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" stroke="currentColor" strokeOpacity={0.65} strokeWidth={1.6} strokeDasharray="3 2" />
          <path d="M9 9L15 15M15 9L9 15" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      );
  }
};

export const ZoneEmblemIcon: React.FC<{
  iconName: string;
  className?: string;
}> = ({ iconName, className = 'w-4 h-4' }) => {
  switch (iconName) {
    case 'Repeat':
      return <CommandBlockIcon type="REPEAT" className={className} />;
    case 'ListOrdered':
      return <CommandBlockIcon type="READ_LIST" className={className} />;
    case 'Boxes':
      return <OdibotModeIcon name="SANDBOX" className={className} />;
    case 'GitBranch':
      return <CommandBlockIcon type="IF_VAR" className={className} />;
    case 'Bug':
      return <OdibotModeIcon name="DEBUG" className={className} />;
    case 'Sparkles':
      return <OdibotModeIcon name="AI_LAB" className={className} />;
    case 'Globe':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" fill="currentColor" fillOpacity={0.2} stroke="currentColor" strokeWidth={1.7} />
          <ellipse cx="12" cy="12" rx="4.2" ry="8.8" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={1.4} />
          <path d="M3.5 12H20.5M5.2 7.8H18.8M5.2 16.2H18.8" stroke="currentColor" strokeWidth={1.3} />
        </svg>
      );
    case 'Compass':
    default:
      return <OdibotModeIcon name="MISSIONS" className={className} />;
  }
};
