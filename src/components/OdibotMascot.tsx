import React, { useId } from 'react';
import { EquippedShopItems, RobotSkinId } from '../types/game';
import { ROBOT_SKINS } from '../data/skins';

export type OdibotMood =
  | 'idle'
  | 'happy'
  | 'excited'
  | 'shocked'
  | 'sleepy'
  | 'thinking'
  | 'moving'
  | 'jumping'
  | 'celebrating'
  | 'processing';

interface OdibotMascotProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showBadge?: boolean;
  alt?: string;
  skinId?: RobotSkinId;
  equippedItems?: EquippedShopItems;
  mood?: OdibotMood;
  animated?: boolean;
}

export const OdibotMascot: React.FC<OdibotMascotProps> = React.memo(({
  className = '',
  size = 'md',
  showBadge = false,
  alt = 'Odibot 3D Robot',
  skinId = 'CYAN',
  equippedItems,
  mood = 'idle',
  animated: animatedProp,
}) => {
  const uid = useId().replace(/:/g, '');
  const skin = ROBOT_SKINS.find((s) => s.id === skinId) || ROBOT_SKINS[0];
  const shape = skin.shape;
  const headgear = equippedItems?.headgear;
  const trail = equippedItems?.trail;
  const companion = equippedItems?.companion;

  const sizeClasses = {
    sm: 'w-11 h-11',
    md: 'w-20 h-20',
    lg: 'w-32 h-32 sm:w-36 sm:h-36',
    xl: 'w-44 h-44 sm:w-52 sm:h-52',
    hero: 'w-28 h-28 sm:w-36 sm:h-36',
  }[size];

  const isCompact = size === 'sm';
  const animated = animatedProp ?? !isCompact;

  const isHappy = mood === 'happy';
  const isExcited = mood === 'excited';
  const isShocked = mood === 'shocked';
  const isSleepy = mood === 'sleepy';
  const isThinking = mood === 'thinking';
  const isMoving = mood === 'moving';
  const isCelebrating = mood === 'celebrating' || mood === 'jumping';
  const isProcessing = mood === 'processing';

  const eyeColor = isThinking
    ? '#38BDF8'
    : isShocked
    ? '#38BDF8'
    : skin.visorColor;
  const ringColor = trail === 'TRAIL_PLASMA' ? '#38BDF8' : skin.thrusterColor;
  const blushColor =
    shape === 'HOLODRONE_JET' || shape === 'NEKO_BOT' ? '#F472B6' : '#FB7185';

  const floatClass = !animated
    ? ''
    : isCelebrating
    ? 'odibot-jump-joy'
    : isMoving
    ? 'odibot-fly-tilt'
    : isProcessing
    ? 'odibot-process-float'
    : 'odibot-float';

  return (
    <div
      className={`relative inline-block select-none transform-gpu [contain:layout_style_paint] ${className}`}
      role="img"
      aria-label={alt}
    >
      <div
        className={`relative ${sizeClasses} rounded-2xl overflow-hidden border-2 bg-slate-950 flex items-center justify-center`}
        style={{
          borderColor: isShocked ? '#FACC15' : isProcessing ? skin.accentColor : skin.visorColor,
          boxShadow: isCompact
            ? `0 0 12px ${skin.glowColor}`
            : `0 6px 26px ${skin.glowColor}`,
        }}
      >
        <svg
          viewBox="0 0 140 140"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={`sky-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.52" />
              <stop offset="52%" stopColor="#0F172A" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#050B1D" stopOpacity="1" />
            </linearGradient>
            <radialGradient id={`halo-${uid}`} cx="50%" cy="46%" r="54%">
              <stop offset="0%" stopColor={skin.accentColor} stopOpacity="0.34" />
              <stop offset="55%" stopColor={skin.secondaryColor} stopOpacity="0.16" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>
            {/* 3D Porcelain Glossy Shell Shading */}
            <radialGradient id={`chassis-${uid}`} cx="32%" cy="20%" r="78%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="38%" stopColor={skin.shellLightColor} />
              <stop offset="76%" stopColor={skin.primaryColor} />
              <stop offset="100%" stopColor={skin.secondaryColor} />
            </radialGradient>
            <radialGradient id={`torso-${uid}`} cx="32%" cy="18%" r="82%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor={skin.shellLightColor} />
              <stop offset="74%" stopColor={skin.primaryColor} />
              <stop offset="100%" stopColor={skin.secondaryColor} />
            </radialGradient>
            <linearGradient id={`visor-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="48%" stopColor="#050A18" />
              <stop offset="100%" stopColor="#01030A" />
            </linearGradient>
            <linearGradient id={`goldmetal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`rainbow-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="25%" stopColor="#FACC15" />
              <stop offset="55%" stopColor="#34D399" />
              <stop offset="80%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
            <clipPath id={`visor-clip-${uid}`}>
              <path d="M31 53 C31 37, 45 31.5, 70 31.5 C95 31.5, 109 37, 109 53 C109 67, 94 73.5, 70 73.5 C46 73.5, 31 67, 31 53 Z" />
            </clipPath>
          </defs>

          {/* 3D Studio Sky Backdrop */}
          <rect width="140" height="140" fill={`url(#sky-${uid})`} />
          <circle cx="70" cy="64" r="64" fill={`url(#halo-${uid})`} />
          <circle cx="17" cy="24" r="1.4" fill="#FFFFFF" opacity="0.6" />
          <circle cx="122" cy="20" r="1.7" fill={skin.visorColor} opacity="0.7" />
          <circle cx="20" cy="112" r="1.3" fill={skin.accentColor} opacity="0.55" />

          {/* Companion Back Layer: Galaxy Aura / Prism Shield */}
          {companion === 'AURA_GALAXY' && (
            <g opacity="0.86">
              <ellipse
                cx="70"
                cy="90"
                rx="52"
                ry="16"
                transform="rotate(-14 70 90)"
                stroke="#818CF8"
                strokeWidth="2.4"
                strokeDasharray="10 4"
              />
              <ellipse
                cx="70"
                cy="90"
                rx="44"
                ry="12.5"
                transform="rotate(11 70 90)"
                stroke="#22D3EE"
                strokeWidth="1.6"
                opacity="0.85"
              />
              <circle cx="23" cy="80" r="2.4" fill="#FDE047" />
              <circle cx="116" cy="96" r="2.4" fill="#38BDF8" />
            </g>
          )}

          {companion === 'SHIELD_PRISM' && (
            <g opacity="0.56">
              <polygon
                points="70,11 118,39 118,103 70,129 22,103 22,39"
                fill="#2DD4BF"
                fillOpacity="0.1"
                stroke="#2DD4BF"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <polygon
                points="70,18 111,42 111,100 70,122 29,100 29,42"
                stroke="#C084FC"
                strokeWidth="1.2"
                strokeDasharray="5 4"
              />
            </g>
          )}

          {/* Soft Ground Reflection */}
          <ellipse
            cx="70"
            cy="132.5"
            rx="21"
            ry="3.6"
            fill={isProcessing ? skin.accentColor : skin.visorColor}
            className={animated ? 'odibot-shadow' : ''}
            opacity="0.32"
          />

          {/* Floating 3D Hover-Pod Robot */}
          <g className={floatClass}>
            {/* Flying Speed Wake Streaks behind Robot when Moving */}
            {isMoving && (
              <g opacity="0.85">
                <path d="M10 78 Q25 84 39 87" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" opacity="0.5" />
                <path d="M7 92 Q24 98 43 99" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" opacity="0.65" />
                <path d="M16 106 Q32 110 49 108" stroke="#7DD3FC" strokeWidth="2.8" strokeLinecap="round" opacity="0.55" />
              </g>
            )}

            {/* === 3 STACKED LUMINOUS ANTI-GRAVITY LEVITATION RINGS (Signature Reference Silhouette!) === */}
            <g>
              {trail === 'TRAIL_RAINBOW' && (
                <path
                  d="M41 122 Q70 113 99 122"
                  stroke={`url(#rainbow-${uid})`}
                  strokeWidth="4.4"
                  strokeLinecap="round"
                  opacity="0.92"
                />
              )}

              {trail === 'TRAIL_HEART_BUBBLES' && (
                <g opacity="0.92">
                  <circle cx="44" cy="117" r="3.4" fill="#F9A8D4" stroke="#FFFFFF" strokeWidth="0.9" />
                  <circle cx="54" cy="124" r="2.3" fill="#FB7185" />
                  <circle cx="87" cy="122" r="3" fill="#F472B6" stroke="#FFFFFF" strokeWidth="0.9" />
                  <circle cx="96" cy="115" r="2.2" fill="#FDE047" />
                </g>
              )}

              <ellipse
                cx="70"
                cy="115.5"
                rx={trail === 'TRAIL_PLASMA' ? '18' : '15.5'}
                ry="3.2"
                stroke={ringColor}
                strokeWidth="2.4"
                fill={ringColor}
                fillOpacity="0.16"
                className={animated ? 'odibot-ring-1' : ''}
              />
              <ellipse
                cx="70"
                cy="121.5"
                rx={trail === 'TRAIL_PLASMA' ? '13.5' : '11.5'}
                ry="2.5"
                stroke={ringColor}
                strokeWidth="2"
                fill={ringColor}
                fillOpacity="0.14"
                className={animated ? 'odibot-ring-2' : ''}
              />
              <ellipse
                cx="70"
                cy="126.8"
                rx={trail === 'TRAIL_PLASMA' ? '9' : '7.5'}
                ry="1.8"
                stroke="#FFFFFF"
                strokeOpacity="0.85"
                strokeWidth="1.6"
                fill={ringColor}
                fillOpacity="0.28"
                className={animated ? 'odibot-ring-3' : ''}
              />
            </g>

            {/* === CUTE BACK TAILS FOR CHARACTER VARIETY === */}
            {shape === 'NEKO_BOT' && (
              <g className={animated ? 'odibot-tail-wag' : ''}>
                <path
                  d="M90 100 C106 101, 114 89, 108 78 C104 71, 98 75, 101 81 C104 87, 99 94, 90 94"
                  stroke={skin.primaryColor}
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M90 100 C106 101, 114 89, 108 78 C104 71, 98 75, 101 81"
                  stroke={skin.secondaryColor}
                  strokeWidth="6.2"
                  strokeDasharray="3.5 4.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.72"
                />
                <circle cx="107" cy="77" r="3.2" fill="#F472B6" />
              </g>
            )}

            {shape === 'DINO_MECHA' && (
              <g className={animated ? 'odibot-tail-wag' : ''}>
                <path
                  d="M87 92 C104 95, 115 97, 116 104 C117 110, 100 109, 86 104 Z"
                  fill={`url(#torso-${uid})`}
                  stroke={skin.shellLightColor}
                  strokeWidth="1.2"
                />
                <path d="M98 92 L102 86 L105 93 Z" fill="#84CC16" stroke="#ECFCCB" strokeWidth="0.9" strokeLinejoin="round" />
                <path d="M107 94 L112 89 L113 97 Z" fill="#84CC16" stroke="#ECFCCB" strokeWidth="0.9" strokeLinejoin="round" />
              </g>
            )}

            {(shape === 'HOLODRONE_JET' || shape === 'GALAXY_BUNNY') && (
              <circle
                cx="96"
                cy="101"
                r="5.8"
                fill={shape === 'GALAXY_BUNNY' ? '#FEF08A' : '#FFFFFF'}
                stroke={skin.accentColor}
                strokeWidth="1.3"
              />
            )}

            {/* === BACK WINGS / ROYAL HERO CAPE === */}
            {trail === 'TRAIL_HYPER_WINGS' && (
              <g>
                <path
                  d="M47 84 C32 76, 16 66, 14 77 C13 86, 29 94, 46 94 Z"
                  fill="#1E293B"
                  stroke="#38BDF8"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M93 84 C108 76, 124 66, 126 77 C127 86, 111 94, 94 94 Z"
                  fill="#1E293B"
                  stroke="#38BDF8"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path d="M21 76 L42 87" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M119 76 L98 87" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            )}

            {shape === 'HOLODRONE_JET' && trail !== 'TRAIL_HYPER_WINGS' && (
              <g>
                <path
                  d="M47 84 C32 72, 18 74, 21 86 C23 93, 35 96, 46 93 Z"
                  fill="#FDF2F8"
                  stroke="#F472B6"
                  strokeWidth="1.4"
                />
                <path
                  d="M93 84 C108 72, 122 74, 119 86 C117 93, 105 96, 94 93 Z"
                  fill="#FDF2F8"
                  stroke="#F472B6"
                  strokeWidth="1.4"
                />
              </g>
            )}

            {shape === 'QUANTUM_PRIME' && (
              <g>
                <path
                  d="M49 80 L32 109 Q70 115 108 109 L91 80 Z"
                  fill="#DC2626"
                  stroke="#FDE047"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Plasma Booster Pods when TRAIL_PLASMA equipped */}
            {trail === 'TRAIL_PLASMA' && (
              <g>
                <rect x="38" y="83" width="6" height="11" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
                <rect x="96" y="83" width="6" height="11" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
                <path d="M38.5 94 L44 94 L41.2 103 Z" fill="#38BDF8" />
                <path d="M96 94 L101.5 94 L98.8 103 Z" fill="#38BDF8" />
              </g>
            )}

            {/* === FLOATING DARK SHOULDER SOCKETS + SLEEK TAPERED 3D AERO-FLIPPER ARMS === */}
            {/* Left Floating Arm */}
            <g className={animated && !isCelebrating ? 'odibot-arm-left' : ''}>
              <circle cx="45" cy="83" r="4.2" fill="#0F172A" stroke={skin.secondaryColor} strokeWidth="0.9" />
              {isCelebrating ? (
                <g>
                  <path
                    d="M42 82 C33 78, 22 65, 25 56 C28 49, 39 59, 44 74 C45 78, 44 81, 42 82 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M29 61 Q33 67 38 72" stroke={skin.visorColor} strokeWidth="1.6" strokeLinecap="round" />
                </g>
              ) : isMoving ? (
                <g>
                  <path
                    d="M42 82 C30 81, 20 87, 23 95 C26 101, 38 96, 44 88 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M27 91 Q34 89 39 86" stroke={skin.visorColor} strokeWidth="1.5" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <path
                    d="M43 81 C35 81, 27 92, 31 102 C34 107, 41 101, 44 89 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M33 95 Q36 99 39 95" stroke={skin.visorColor} strokeWidth="1.5" strokeLinecap="round" />
                </g>
              )}
            </g>

            {/* Right Floating Arm (Waving / Celebrating / Thinking!) */}
            <g className={animated && !isCelebrating && !isThinking ? 'odibot-arm-wave' : ''}>
              <circle cx="95" cy="83" r="4.2" fill="#0F172A" stroke={skin.secondaryColor} strokeWidth="0.9" />
              {isCelebrating || isHappy || size === 'hero' ? (
                <g>
                  <path
                    d="M98 82 C107 78, 118 65, 115 56 C112 49, 101 59, 96 74 C95 78, 96 81, 98 82 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M111 61 Q107 67 102 72" stroke={skin.visorColor} strokeWidth="1.6" strokeLinecap="round" />
                </g>
              ) : isThinking ? (
                <g>
                  <path
                    d="M96 82 C104 79, 107 70, 100 66 C94 63, 91 71, 94 79 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                </g>
              ) : isMoving ? (
                <g>
                  <path
                    d="M98 82 C110 81, 118 75, 114 68 C111 62, 101 69, 96 78 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M110 71 Q105 75 101 77" stroke={skin.visorColor} strokeWidth="1.5" strokeLinecap="round" />
                </g>
              ) : (
                <g>
                  <path
                    d="M97 81 C105 81, 113 92, 109 102 C106 107, 99 101, 96 89 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.3"
                  />
                  <path d="M107 95 Q104 99 101 95" stroke={skin.visorColor} strokeWidth="1.5" strokeLinecap="round" />
                </g>
              )}
            </g>

            {/* === LEGLESS TAPERED 3D HOVER-POD TORSO === */}
            {/* Dark Glossy Thruster Bowl at Bottom Tip */}
            <ellipse cx="70" cy="107.5" rx="12" ry="4.5" fill="#091124" stroke={skin.visorColor} strokeWidth="1.2" />
            <ellipse cx="70" cy="108.5" rx="7.5" ry="2" fill={skin.visorColor} opacity="0.65" />

            {/* Sleek Ovoid Hover Capsule Body */}
            <path
              d="M48 77 C45 84, 48 100, 60 106.5 C66 109.5, 74 109.5, 80 106.5 C92 100, 95 84, 92 77 Z"
              fill={`url(#torso-${uid})`}
              stroke={skin.shellLightColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />

            {/* Subtle 3D Side Panel Seam & Gloss Highlight */}
            <path
              d="M52.5 83 C51 90, 52.5 98, 58 103"
              stroke="#FFFFFF"
              strokeOpacity="0.82"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M49 87 Q56 91 58 103"
              stroke={skin.secondaryColor}
              strokeOpacity="0.25"
              strokeWidth="1.1"
              fill="none"
            />
            <path
              d="M91 87 Q84 91 82 103"
              stroke={skin.secondaryColor}
              strokeOpacity="0.25"
              strokeWidth="1.1"
              fill="none"
            />

            {/* Dino Pastel Cream Belly Patch */}
            {shape === 'DINO_MECHA' && (
              <g>
                <ellipse cx="70" cy="95" rx="12.5" ry="9.5" fill="#FEF3C7" stroke="#FB923C" strokeWidth="1" />
                <path d="M61 93 L79 93 M62 98.5 L78 98.5" stroke="#FDBA74" strokeWidth="1.6" strokeLinecap="round" />
              </g>
            )}

            {/* Recessed Shadow Collar */}
            {shape === 'NEKO_BOT' ? (
              <g>
                <rect x="55" y="75" width="30" height="4.8" rx="2.4" fill="#EC4899" stroke="#FDF2F8" strokeWidth="0.9" />
                <circle cx="70" cy="81" r="3.8" fill={`url(#goldmetal-${uid})`} stroke="#FEF08A" strokeWidth="0.9" />
              </g>
            ) : (
              <rect x="57" y="74.5" width="26" height="4.5" rx="2.25" fill="#0F172A" stroke={skin.secondaryColor} strokeWidth="0.8" />
            )}

            {/* Signature Glowing Circular Ring Emblem on Chest (Matches Reference Sheet!) */}
            {isProcessing ? (
              <g>
                <rect x="59" y="88" width="22" height="7.5" rx="3.75" fill="#091124" stroke={skin.accentColor} strokeWidth="1.1" />
                <circle cx="64.5" cy="91.75" r="1.7" fill={skin.visorColor} className={animated ? 'odibot-led-1' : ''} />
                <circle cx="70" cy="91.75" r="1.7" fill="#FDE047" className={animated ? 'odibot-led-2' : ''} />
                <circle cx="75.5" cy="91.75" r="1.7" fill="#34D399" className={animated ? 'odibot-led-3' : ''} />
              </g>
            ) : shape === 'PULSE_AUDIO' ? (
              <g>
                <circle cx="70" cy="91" r="6" fill="#091124" stroke={skin.accentColor} strokeWidth="1.5" />
                <rect x="66.5" y="89" width="2" height="4" rx="1" fill={skin.visorColor} />
                <rect x="69.2" y="87.8" width="2" height="5.2" rx="1" fill={skin.accentColor} />
                <rect x="71.9" y="89.5" width="2" height="3.5" rx="1" fill="#34D399" />
              </g>
            ) : shape === 'HOLODRONE_JET' ? (
              <path
                d="M70 88 C67 84.5, 62.5 87, 65 91.5 C67 94.5, 70 96.5, 70 96.5 C70 96.5, 73 94.5, 75 91.5 C77.5 87, 73 84.5, 70 88 Z"
                fill="#EC4899"
                stroke="#FFFFFF"
                strokeWidth="1.1"
              />
            ) : shape === 'QUANTUM_PRIME' ? (
              <polygon
                points="70,85.5 72.1,90 77,90.5 73.3,93.7 74.4,98.5 70,95.8 65.6,98.5 66.7,93.7 63,90.5 67.9,90"
                fill={`url(#goldmetal-${uid})`}
                stroke="#FFFFFF"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
            ) : shape === 'DINO_MECHA' ? null : (
              <g>
                {/* Exact reference Glowing Ring Core on Chest */}
                <circle cx="70" cy="91" r="5.6" fill="#091124" stroke={skin.visorColor} strokeWidth="2.1" />
                <circle cx="70" cy="91" r="2.1" fill={skin.accentColor} opacity="0.88" />
              </g>
            )}

            {/* === FLOATING MOOD INDICATORS (! / Zzz / ?) FROM REFERENCE SHEET === */}
            {(isShocked || (isCelebrating && animated)) && (
              <g className={animated ? 'odibot-wake-float' : ''}>
                <path d="M98 20 L102 11" stroke="#FACC15" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M104 23 L112 16" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M107 29 L116 26" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            )}

            {isSleepy && (
              <g className={animated ? 'odibot-wake-float' : ''} fill="#38BDF8" fontFamily="Outfit, sans-serif" fontWeight="900">
                <text x="103" y="25" fontSize="13">Z</text>
                <text x="112" y="17" fontSize="10" opacity="0.85">z</text>
                <text x="118" y="11" fontSize="7.5" opacity="0.7">z</text>
              </g>
            )}

            {isThinking && (
              <g className={animated ? 'odibot-wake-float' : ''}>
                <text x="108" y="29" fill="#38BDF8" fontFamily="Outfit, sans-serif" fontWeight="900" fontSize="22">
                  ?
                </text>
              </g>
            )}

            {/* Signal Waves when Processing */}
            {isProcessing && animated && (
              <g>
                <path
                  d="M58 10 Q70 3 82 10"
                  stroke={skin.accentColor}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  fill="none"
                  className="odibot-signal-wave"
                />
              </g>
            )}

            {/* === 3D MODERN CAPSULE HEAD, CIRCULAR EAR RINGS & PANORAMIC VISOR === */}
            <g className={animated ? 'odibot-head-tilt' : ''}>
              {/* Back-of-head Character Ears / Spikes / Frog Optics */}
              {shape === 'ORBITAL_SAT' && (
                <path
                  d="M25 27 C37 12, 103 12, 115 27"
                  stroke={skin.accentColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.55"
                />
              )}

              {shape === 'HOLODRONE_JET' && (
                <g className={animated ? 'odibot-ear-wiggle' : ''}>
                  <path
                    d="M46 31 C37 10, 24 6, 28 22 C30 31, 39 36, 47 33 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.4"
                  />
                  <path d="M41 28 C35 17, 30 14, 32 23 C34 28, 38 30, 42 29 Z" fill="#F472B6" opacity="0.7" />
                  <path
                    d="M94 31 C103 10, 116 6, 112 22 C110 31, 101 36, 93 33 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.4"
                  />
                  <path d="M99 28 C105 17, 110 14, 108 23 C106 28, 102 30, 98 29 Z" fill="#F472B6" opacity="0.7" />
                </g>
              )}

              {shape === 'GALAXY_BUNNY' && (
                <g className={animated ? 'odibot-ear-wiggle' : ''}>
                  <path
                    d="M52 27 C44 6, 52 2, 59 15 C62 22, 60 27, 56 27 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke="#A5B4FC"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M88 27 C96 6, 88 2, 81 15 C78 22, 80 27, 84 27 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke="#A5B4FC"
                    strokeWidth="1.4"
                  />
                  <circle cx="51" cy="7.5" r="3" fill="#FDE047" />
                  <circle cx="89" cy="7.5" r="3" fill="#FDE047" />
                </g>
              )}

              {shape === 'NEKO_BOT' && (
                <g className={animated ? 'odibot-ear-wiggle' : ''}>
                  <path
                    d="M36 37 C31 17, 41 11, 54 25 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                  <path d="M39 32 C36 21, 42 18, 49 25 Z" fill="#F472B6" opacity="0.85" />
                  <path
                    d="M104 37 C109 17, 99 11, 86 25 Z"
                    fill={`url(#chassis-${uid})`}
                    stroke={skin.shellLightColor}
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                  <path d="M101 32 C104 21, 98 18, 91 25 Z" fill="#F472B6" opacity="0.85" />
                </g>
              )}

              {shape === 'DINO_MECHA' && (
                <g>
                  <path d="M55 26 C53 13, 63 11, 65 24 Z" fill="#84CC16" stroke="#ECFCCB" strokeWidth="1.2" strokeLinejoin="round" />
                  <path d="M66 24 C66 10, 76 10, 75 24 Z" fill="#A3E635" stroke="#ECFCCB" strokeWidth="1.2" strokeLinejoin="round" />
                  <path d="M77 25 C79 13, 89 14, 86 27 Z" fill="#84CC16" stroke="#ECFCCB" strokeWidth="1.2" strokeLinejoin="round" />
                </g>
              )}

              {shape === 'PULSE_AUDIO' && (
                <g>
                  <path d="M24 53 C24 16, 116 16, 116 53" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <path d="M34 29 C52 19, 88 19, 106 29" stroke={skin.accentColor} strokeWidth="2" strokeLinecap="round" fill="none" />
                  <path d="M38 27 L36 12 L50 21 Z" fill="#1E293B" stroke={skin.accentColor} strokeWidth="1.4" strokeLinejoin="round" />
                  <path d="M102 27 L104 12 L90 21 Z" fill="#1E293B" stroke={skin.accentColor} strokeWidth="1.4" strokeLinejoin="round" />
                  <circle cx="40" cy="20" r="2" fill={skin.visorColor} />
                  <circle cx="100" cy="20" r="2" fill={skin.visorColor} />
                </g>
              )}

              {shape === 'ORBITAL_SAT' && (
                <g>
                  <circle cx="48" cy="25" r="10" fill={`url(#chassis-${uid})`} stroke={skin.shellLightColor} strokeWidth="1.4" />
                  <circle cx="48" cy="24" r="5.6" fill="#064E3B" />
                  <circle cx="48" cy="24" r="3.2" fill="#A3E635" />
                  <circle cx="46.5" cy="22.5" r="1.3" fill="#FFFFFF" />

                  <circle cx="92" cy="25" r="10" fill={`url(#chassis-${uid})`} stroke={skin.shellLightColor} strokeWidth="1.4" />
                  <circle cx="92" cy="24" r="5.6" fill="#064E3B" />
                  <circle cx="92" cy="24" r="3.2" fill="#A3E635" />
                  <circle cx="90.5" cy="22.5" r="1.3" fill="#FFFFFF" />

                  <path d="M70 24 Q70 16 75 12" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
                  <ellipse cx="77" cy="11" rx="4.5" ry="2.6" transform="rotate(-22 77 11)" fill="#84CC16" stroke="#ECFCCB" strokeWidth="0.9" />
                </g>
              )}

              {/* === RECESSED CIRCULAR GLOWING EAR DISCS (Signature Reference Head Silhouette!) === */}
              {shape === 'PULSE_AUDIO' ? (
                <g>
                  <rect x="20" y="42" width="9" height="22" rx="4.5" fill="#0F172A" stroke={skin.accentColor} strokeWidth="1.6" />
                  <circle cx="24.5" cy="53" r="3" fill={skin.accentColor} />
                  <rect x="111" y="42" width="9" height="22" rx="4.5" fill="#0F172A" stroke={skin.accentColor} strokeWidth="1.6" />
                  <circle cx="115.5" cy="53" r="3" fill={skin.accentColor} />
                </g>
              ) : (
                <g>
                  {/* Left Glowing Disc Ear */}
                  <ellipse cx="26" cy="52.5" rx="6" ry="11" fill="#091124" stroke={skin.shellLightColor} strokeWidth="1.5" />
                  <ellipse cx="25.5" cy="52.5" rx="3.4" ry="7.4" stroke={skin.visorColor} strokeWidth="2" fill={skin.secondaryColor} fillOpacity="0.45" />
                  {/* Right Glowing Disc Ear */}
                  <ellipse cx="114" cy="52.5" rx="6" ry="11" fill="#091124" stroke={skin.shellLightColor} strokeWidth="1.5" />
                  <ellipse cx="114.5" cy="52.5" rx="3.4" ry="7.4" stroke={skin.visorColor} strokeWidth="2" fill={skin.secondaryColor} fillOpacity="0.45" />
                </g>
              )}

              {/* Smooth Wide 3D Capsule Head Shell */}
              <path
                d="M25.5 53 C25.5 29, 44 22.5, 70 22.5 C96 22.5, 114.5 29, 114.5 53 C114.5 70, 96 77.5, 70 77.5 C44 77.5, 25.5 70, 25.5 53 Z"
                fill={`url(#chassis-${uid})`}
                stroke={skin.shellLightColor}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />

              {/* Glossy Top Dome Specular Highlight */}
              <path
                d="M42 29 C53 25.5, 65 25, 82 26"
                stroke="#FFFFFF"
                strokeOpacity="0.92"
                strokeWidth="2.8"
                strokeLinecap="round"
                fill="none"
              />

              {shape === 'ORBITAL_SAT' && (
                <g>
                  <path d="M25 24 C37 36, 103 36, 115 24" stroke={skin.accentColor} strokeWidth="2.4" strokeLinecap="round" fill="none" />
                  <circle cx="112" cy="26" r="3.2" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1" />
                </g>
              )}

              {shape === 'QUANTUM_PRIME' && !headgear && (
                <g>
                  <path
                    d="M52 24 L49 11 L60 18 L70 7 L80 18 L91 11 L88 24 Z"
                    fill={`url(#goldmetal-${uid})`}
                    stroke="#FEF08A"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="70" cy="17" r="2.8" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.9" />
                </g>
              )}

              {/* === ALL 6 EQUIPPED SHOP HEADGEAR ITEMS === */}
              {headgear === 'HEAD_PROPELLER_CAP' && (
                <g>
                  <path d="M47 26 C47 14, 93 14, 93 26 Z" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.3" />
                  <path d="M57 26 C57 14, 83 14, 83 26 Z" fill="#F43F5E" />
                  <path d="M64 26 C64 14, 76 14, 76 26 Z" fill="#FACC15" />
                  <path d="M70 16 L70 9" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
                  <g className={animated ? 'odibot-propeller-spin' : ''}>
                    <ellipse cx="70" cy="9" rx="15" ry="2.6" fill="#FDE047" stroke="#EA580C" strokeWidth="1.1" />
                    <circle cx="70" cy="9" r="2.4" fill="#EF4444" />
                  </g>
                </g>
              )}

              {headgear === 'HEAD_WIZARD_HAT' && (
                <g>
                  <ellipse cx="70" cy="24.5" rx="26" ry="5" fill="#312E81" stroke="#818CF8" strokeWidth="1.3" />
                  <path
                    d="M52 24 L67 2 C70 0, 74 3, 76 9 L88 24 Z"
                    fill="#4338CA"
                    stroke="#A5B4FC"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <path d="M55 21 Q70 24 85 21" stroke="#FDE047" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                  <polygon points="75,2 77,6 81,6.5 78,9 79,13 75,11 71,13 72,9 69,6.5 73,6" fill="#FDE047" />
                </g>
              )}

              {headgear === 'HEAD_NEKO_TECH' && (
                <g>
                  <path d="M35 34 L31 10 L54 24 Z" fill="#0F172A" stroke="#F472B6" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M38 29 L36 16 L48 24 Z" fill="#F472B6" opacity="0.9" />
                  <path d="M105 34 L109 10 L86 24 Z" fill="#0F172A" stroke="#F472B6" strokeWidth="1.6" strokeLinejoin="round" />
                  <path d="M102 29 L104 16 L92 24 Z" fill="#F472B6" opacity="0.9" />
                </g>
              )}

              {headgear === 'HEAD_CROWN_GOLD' && (
                <g>
                  <path
                    d="M50 24 L47 8 L59 16 L70 4 L81 16 L93 8 L90 24 Z"
                    fill={`url(#goldmetal-${uid})`}
                    stroke="#FEF08A"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <circle cx="70" cy="17" r="2.8" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="0.9" />
                  <circle cx="55" cy="18" r="1.7" fill="#F472B6" />
                  <circle cx="85" cy="18" r="1.7" fill="#F472B6" />
                </g>
              )}

              {headgear === 'HEAD_MECHA_HORNS' && (
                <g>
                  <path d="M68 26 L34 5 L49 22 L67 29 Z" fill="#DC2626" stroke="#FDE047" strokeWidth="1.2" strokeLinejoin="round" />
                  <path d="M72 26 L106 5 L91 22 L73 29 Z" fill="#DC2626" stroke="#FDE047" strokeWidth="1.2" strokeLinejoin="round" />
                  <polygon points="70,18 74,25 70,31 66,25" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.9" />
                </g>
              )}

              {headgear === 'HEAD_HALO_QUANTUM' && (
                <g>
                  <ellipse cx="70" cy="11.5" rx="24" ry="5.2" stroke="#A855F7" strokeWidth="2.8" />
                  <ellipse cx="70" cy="11.5" rx="24" ry="5.2" stroke="#38BDF8" strokeWidth="1.2" strokeDasharray="8 6" />
                  <circle cx="46" cy="11.5" r="2.4" fill="#38BDF8" />
                  <circle cx="94" cy="11.5" r="2.4" fill="#FDE047" />
                </g>
              )}

              {/* === WIDE PANORAMIC BLACK GLASS VISOR === */}
              <path
                d="M31 53 C31 37, 45 31.5, 70 31.5 C95 31.5, 109 37, 109 53 C109 67, 94 73.5, 70 73.5 C46 73.5, 31 67, 31 53 Z"
                fill={`url(#visor-${uid})`}
                stroke={skin.secondaryColor}
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />

              {/* Scanline Beam while Processing */}
              {isProcessing && animated && (
                <g clipPath={`url(#visor-clip-${uid})`}>
                  <rect
                    x="64"
                    y="31"
                    width="12"
                    height="44"
                    fill={skin.visorColor}
                    opacity="0.22"
                    className="odibot-scanline"
                  />
                </g>
              )}

              {/* Glossy Glass Visor Reflection */}
              <path d="M38 39 Q49 35 58 37 L46 66 L36 60 Z" fill="#FFFFFF" opacity="0.1" />

              {/* Subtle Cheeks & Whiskers */}
              <g clipPath={`url(#visor-clip-${uid})`}>
                {(isHappy || isCelebrating || shape === 'NEKO_BOT' || shape === 'HOLODRONE_JET') && (
                  <>
                    <ellipse cx="43" cy="60.5" rx="5.5" ry="2.6" fill={blushColor} opacity="0.55" />
                    <ellipse cx="97" cy="60.5" rx="5.5" ry="2.6" fill={blushColor} opacity="0.55" />
                  </>
                )}
                {shape === 'NEKO_BOT' && (
                  <g stroke="#F9A8D4" strokeWidth="1.2" strokeLinecap="round" opacity="0.82">
                    <line x1="34" y1="54" x2="40" y2="55.5" />
                    <line x1="34" y1="58" x2="40" y2="58" />
                    <line x1="106" y1="54" x2="100" y2="55.5" />
                    <line x1="106" y1="58" x2="100" y2="58" />
                  </g>
                )}
              </g>

              {/* === LUMINOUS 3D DIGITAL EXPRESSIONS (Matches All 8 Reference Expressions!) === */}
              <g className={animated && !isHappy && !isSleepy && !isExcited ? 'odibot-eye-blink' : ''}>
                {isHappy || isCelebrating || isMoving ? (
                  <>
                    {/* Big Luminous Curved Happy Eyes (Senang / Merayakan / Terbang) */}
                    <path
                      d="M44 54 C46.5 42.5, 60.5 42.5, 63 54"
                      stroke={eyeColor}
                      strokeWidth="4.6"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M77 54 C79.5 42.5, 93.5 42.5, 96 54"
                      stroke={eyeColor}
                      strokeWidth="4.6"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M46 52.5 C48.5 44, 58.5 44, 61 52.5"
                      stroke="#E0F2FE"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      fill="none"
                      opacity="0.7"
                    />
                    <path
                      d="M79 52.5 C81.5 44, 91.5 44, 94 52.5"
                      stroke="#E0F2FE"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      fill="none"
                      opacity="0.7"
                    />
                    {(isCelebrating || isMoving) && (
                      <path
                        d="M63.5 60.5 Q70 67.5 76.5 60.5"
                        stroke={eyeColor}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        fill="none"
                      />
                    )}
                  </>
                ) : isExcited ? (
                  <>
                    {/* Excited > < Eyes (Semangat) */}
                    <path
                      d="M46 44 L59 51.5 L46 59"
                      stroke={eyeColor}
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                    <path
                      d="M94 44 L81 51.5 L94 59"
                      stroke={eyeColor}
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </>
                ) : isShocked ? (
                  <>
                    {/* Shocked Wide Round Eyes + Surprised Mouth (Kaget) */}
                    <ellipse cx="52" cy="51.5" rx="7.6" ry="8.2" fill={eyeColor} />
                    <ellipse cx="88" cy="51.5" rx="7.6" ry="8.2" fill={eyeColor} />
                    <circle cx="49.5" cy="48.5" r="2.4" fill="#FFFFFF" opacity="0.85" />
                    <circle cx="85.5" cy="48.5" r="2.4" fill="#FFFFFF" opacity="0.85" />
                    <path
                      d="M66.5 63.5 Q70 60 73.5 63.5"
                      stroke={eyeColor}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </>
                ) : isSleepy ? (
                  <>
                    {/* Sleepy Downward Arcs (Mengantuk) */}
                    <path
                      d="M44 52 C47 59.5, 59 59.5, 62 52"
                      stroke={eyeColor}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M78 52 C81 59.5, 93 59.5, 96 52"
                      stroke={eyeColor}
                      strokeWidth="3.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </>
                ) : isThinking ? (
                  <>
                    {/* Thinking / Confused Eyes (Bingung) */}
                    <ellipse cx="52.5" cy="51.5" rx="7.2" ry="5.4" fill={eyeColor} />
                    <ellipse cx="87.5" cy="51" rx="7.8" ry="7.8" fill={eyeColor} />
                    <circle cx="50" cy="49" r="2.3" fill="#FFFFFF" opacity="0.85" />
                    <circle cx="84.8" cy="48" r="2.6" fill="#FFFFFF" opacity="0.85" />
                    <path d="M66 63.5 Q70 62 74 63.5" stroke={eyeColor} strokeWidth="2" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    {/* Normal Friendly Sleek Glowing Pill Eyes */}
                    <rect x="44.5" y="43.5" width="15.5" height="16.5" rx="7.75" fill={eyeColor} />
                    <rect x="80" y="43.5" width="15.5" height="16.5" rx="7.75" fill={eyeColor} />

                    <circle cx="49.5" cy="48.5" r="2.7" fill="#FFFFFF" opacity="0.92" />
                    <circle cx="85" cy="48.5" r="2.7" fill="#FFFFFF" opacity="0.92" />
                    <circle cx="55.5" cy="55" r="1.2" fill="#FFFFFF" opacity="0.8" />
                    <circle cx="91" cy="55" r="1.2" fill="#FFFFFF" opacity="0.8" />
                  </>
                )}
              </g>
            </g>

            {/* Equipped Pet Companions hovering beside Odibot */}
            {companion === 'PET_STARBOT' && (
              <g className={animated ? 'odibot-process-float' : ''}>
                <circle cx="120" cy="39" r="10" fill="#1E293B" stroke="#FDE047" strokeWidth="1.6" />
                <rect x="113" y="34.5" width="14" height="7.5" rx="3.75" fill="#050914" />
                <circle cx="117" cy="38.2" r="1.7" fill="#38BDF8" />
                <circle cx="123" cy="38.2" r="1.7" fill="#38BDF8" />
                <path d="M120 29 L120 24" stroke="#FDE047" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="120" cy="23" r="2" fill="#FDE047" />
                <path d="M116 49 L124 49 L120 54.5 Z" fill="#38BDF8" opacity="0.85" />
              </g>
            )}

            {companion === 'PET_MINI_CAT' && (
              <g className={animated ? 'odibot-process-float' : ''}>
                <path d="M112 35 L110 24 L119 31 Z" fill="#DDD6FE" stroke="#F472B6" strokeWidth="1.2" strokeLinejoin="round" />
                <path d="M128 35 L130 24 L121 31 Z" fill="#DDD6FE" stroke="#F472B6" strokeWidth="1.2" strokeLinejoin="round" />
                <ellipse cx="120" cy="40" rx="10.5" ry="9" fill="#FAF5FF" stroke="#F472B6" strokeWidth="1.5" />
                <rect x="112" y="35" width="16" height="9" rx="4.5" fill="#0F172A" />
                <circle cx="116.8" cy="39" r="1.7" fill="#F472B6" />
                <circle cx="123.2" cy="39" r="1.7" fill="#F472B6" />
                <path d="M118 41.8 Q119 43.3 120 42 Q121 43.3 122 41.8" stroke="#F9A8D4" strokeWidth="1.1" strokeLinecap="round" fill="none" />
              </g>
            )}
          </g>
        </svg>
      </div>

      {showBadge && (
        <div
          className="absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-full bg-slate-950 border text-[10px] font-black shadow-md"
          style={{ borderColor: skin.visorColor, color: skin.visorColor }}
        >
          Odibot
        </div>
      )}
    </div>
  );
});
