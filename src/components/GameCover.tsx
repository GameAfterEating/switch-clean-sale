import React, { useEffect, useState } from 'react';
import { SaleGame } from '../types/game';

interface GameCoverProps {
  game: SaleGame;
}

interface CoverTheme {
  bgFrom: string;
  bgTo: string;
  accent: string;
  ink: string;
  motif: 'adventure' | 'rpg' | 'roguelike' | 'strategy' | 'platform' | 'sim' | 'puzzle' | 'generic';
}

function getGameTheme(game: SaleGame): CoverTheme {
  const g = game.genres[0] || '';
  const id = game.id;

  // Bespoke palettes for featured hits so the grid feels vibrant and authentic
  if (id === 'zelda-totk') {
    return { bgFrom: '#0F3B3E', bgTo: '#1F6F5B', accent: '#E9C46A', ink: '#F8FAFC', motif: 'adventure' };
  }
  if (id === 'mario-odyssey') {
    return { bgFrom: '#991B1B', bgTo: '#DC2626', accent: '#FDE047', ink: '#FFFFFF', motif: 'platform' };
  }
  if (id === 'persona-5-royal') {
    return { bgFrom: '#18181B', bgTo: '#9F1239', accent: '#F43F5E', ink: '#FFFFFF', motif: 'rpg' };
  }
  if (id === 'mhr-sunbreak-set') {
    return { bgFrom: '#1C1917', bgTo: '#44403C', accent: '#EA580C', ink: '#FAFAF9', motif: 'adventure' };
  }
  if (id === 'octopath-traveler-2') {
    return { bgFrom: '#1E293B', bgTo: '#475569', accent: '#F59E0B', ink: '#F8FAFC', motif: 'rpg' };
  }
  if (id === 'kirby-forgotten-land') {
    return { bgFrom: '#9D174D', bgTo: '#EC4899', accent: '#FDE68A', ink: '#FFFFFF', motif: 'platform' };
  }
  if (id === 'disco-elysium') {
    return { bgFrom: '#312E81', bgTo: '#7C2D12', accent: '#FDBA74', ink: '#F8FAFC', motif: 'rpg' };
  }
  if (id === 'slay-the-spire') {
    return { bgFrom: '#0F172A', bgTo: '#1D4ED8', accent: '#38BDF8', ink: '#F8FAFC', motif: 'strategy' };
  }
  if (id === 'dead-cells') {
    return { bgFrom: '#1E1B4B', bgTo: '#4C1D95', accent: '#FB7185', ink: '#F8FAFC', motif: 'roguelike' };
  }
  if (id === 'hades') {
    return { bgFrom: '#450A0A', bgTo: '#7F1D1D', accent: '#F59E0B', ink: '#FEF2F2', motif: 'roguelike' };
  }
  if (id === 'dave-the-diver') {
    return { bgFrom: '#0C4A6E', bgTo: '#0284C7', accent: '#FACC15', ink: '#F0F9FF', motif: 'sim' };
  }
  if (id === 'citizen-sleeper') {
    return { bgFrom: '#172554', bgTo: '#334155', accent: '#67E8F9', ink: '#F8FAFC', motif: 'rpg' };
  }
  if (id === 'skul-hero-slayer') {
    return { bgFrom: '#27272A', bgTo: '#581C87', accent: '#A855F7', ink: '#FAF5FF', motif: 'roguelike' };
  }
  if (id === 'hollow-knight') {
    return { bgFrom: '#090D16', bgTo: '#1E293B', accent: '#93C5FD', ink: '#F1F5F9', motif: 'platform' };
  }
  if (id === 'balatro') {
    return { bgFrom: '#111827', bgTo: '#065F46', accent: '#EF4444', ink: '#FFFFFF', motif: 'strategy' };
  }
  if (id === 'stardew-valley') {
    return { bgFrom: '#14532D', bgTo: '#15803D', accent: '#FDE047', ink: '#F0FDF4', motif: 'sim' };
  }
  if (id === 'vampire-survivors') {
    return { bgFrom: '#1E1B4B', bgTo: '#701A75', accent: '#F472B6', ink: '#FDF4FF', motif: 'roguelike' };
  }
  if (id === 'unicorn-overlord') {
    return { bgFrom: '#172554', bgTo: '#1E40AF', accent: '#FBBF24', ink: '#F8FAFC', motif: 'strategy' };
  }
  if (id === 'smtv-vengeance') {
    return { bgFrom: '#1E1B4B', bgTo: '#312E81', accent: '#38BDF8', ink: '#F8FAFC', motif: 'rpg' };
  }
  if (id === '13-sentinels') {
    return { bgFrom: '#0F172A', bgTo: '#7C2D12', accent: '#FB923C', ink: '#FFF7ED', motif: 'adventure' };
  }
  if (id === 'witcher-3') {
    return { bgFrom: '#1C1917', bgTo: '#7F1D1D', accent: '#FCA5A5', ink: '#FAFAF9', motif: 'adventure' };
  }
  if (id === 'nier-automata') {
    return { bgFrom: '#27272A', bgTo: '#52525B', accent: '#E4E4E7', ink: '#FAFAFA', motif: 'rpg' };
  }
  if (id === 'sonic-frontiers') {
    return { bgFrom: '#0C4A6E', bgTo: '#2563EB', accent: '#67E8F9', ink: '#F0F9FF', motif: 'platform' };
  }
  if (id === 'overcooked-ayce') {
    return { bgFrom: '#9A3412', bgTo: '#EA580C', accent: '#FDE047', ink: '#FFF7ED', motif: 'sim' };
  }
  if (id === 'ace-attorney-123') {
    return { bgFrom: '#1E3A8A', bgTo: '#1D4ED8', accent: '#FACC15', ink: '#EFF6FF', motif: 'adventure' };
  }
  if (id === 'persona-4-golden') {
    return { bgFrom: '#854D0E', bgTo: '#CA8A04', accent: '#FEF08A', ink: '#FFFFFF', motif: 'rpg' };
  }
  if (id === 'persona-3-portable') {
    return { bgFrom: '#0C4A6E', bgTo: '#0369A1', accent: '#7DD3FC', ink: '#F0F9FF', motif: 'rpg' };
  }
  if (id === 'sanabi') {
    return { bgFrom: '#18181B', bgTo: '#831843', accent: '#F472B6', ink: '#FDF2F8', motif: 'platform' };
  }
  if (id === 'monster-hunter-rise') {
    return { bgFrom: '#1C1917', bgTo: '#44403C', accent: '#EA580C', ink: '#FAFAF9', motif: 'adventure' };
  }

  // Fallback by primary genre
  if (g.includes('퍼즐') || g.includes('보드')) {
    return { bgFrom: '#3F3F46', bgTo: '#52525B', accent: '#A1A1AA', ink: '#F4F4F5', motif: 'puzzle' };
  }
  if (g.includes('RPG')) {
    return { bgFrom: '#1E293B', bgTo: '#3730A3', accent: '#FBBF24', ink: '#F8FAFC', motif: 'rpg' };
  }
  if (g.includes('액션') || g.includes('어드벤처')) {
    return { bgFrom: '#1F2937', bgTo: '#374151', accent: '#F87171', ink: '#F9FAFB', motif: 'adventure' };
  }
  if (g.includes('로그라이크')) {
    return { bgFrom: '#27272A', bgTo: '#4C1D95', accent: '#C084FC', ink: '#FAF5FF', motif: 'roguelike' };
  }
  if (g.includes('전략') || g.includes('카드')) {
    return { bgFrom: '#0F172A', bgTo: '#0F766E', accent: '#5EEAD4', ink: '#F0FDFA', motif: 'strategy' };
  }
  if (g.includes('시뮬레이션')) {
    return { bgFrom: '#164E63', bgTo: '#155E75', accent: '#FCD34D', ink: '#ECFEFF', motif: 'sim' };
  }
  return { bgFrom: '#27272A', bgTo: '#3F3F46', accent: '#94A3B8', ink: '#F8FAFC', motif: 'generic' };
}

function MotifArtwork({ motif, accent }: { motif: CoverTheme['motif']; accent: string }) {
  switch (motif) {
    case 'adventure':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <circle cx="248" cy="48" r="38" fill={accent} fillOpacity="0.45" />
          <path d="M0 155 L75 72 L140 130 L215 58 L320 150 L320 180 L0 180 Z" fill="currentColor" fillOpacity="0.35" />
          <path d="M180 180 L250 105 L320 165 L320 180 Z" fill={accent} fillOpacity="0.28" />
        </svg>
      );
    case 'rpg':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <circle cx="255" cy="90" r="68" stroke={accent} strokeWidth="1.5" strokeDasharray="6 6" />
          <circle cx="255" cy="90" r="46" stroke={accent} strokeWidth="1" />
          <polygon points="255,34 275,90 255,146 235,90" fill={accent} fillOpacity="0.35" />
          <path d="M0 150 Q120 110 320 140 L320 180 L0 180 Z" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'roguelike':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <path d="M210 -10 L320 180 L265 180 L165 -10 Z" fill={accent} fillOpacity="0.32" />
          <path d="M250 -10 L320 120 L290 120 L225 -10 Z" fill="currentColor" fillOpacity="0.22" />
          <rect x="220" y="60" width="48" height="48" transform="rotate(45 244 84)" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'strategy':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <rect x="200" y="28" width="58" height="82" rx="6" transform="rotate(-12 229 69)" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.16" />
          <rect x="226" y="42" width="58" height="82" rx="6" transform="rotate(10 255 83)" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.12" />
        </svg>
      );
    case 'platform':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <circle cx="268" cy="54" r="24" fill={accent} fillOpacity="0.4" />
          <rect x="190" y="110" width="110" height="14" rx="7" fill="currentColor" fillOpacity="0.3" />
          <rect x="115" y="138" width="84" height="12" rx="6" fill={accent} fillOpacity="0.35" />
          <rect x="28" y="156" width="60" height="10" rx="5" fill="currentColor" fillOpacity="0.2" />
        </svg>
      );
    case 'sim':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-25" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <path d="M0 116 Q80 96 160 116 T320 116 L320 180 L0 180 Z" fill={accent} fillOpacity="0.28" />
          <path d="M0 138 Q80 122 160 138 T320 138 L320 180 L0 180 Z" fill="currentColor" fillOpacity="0.22" />
          <circle cx="250" cy="56" r="22" fill={accent} fillOpacity="0.45" />
        </svg>
      );
    case 'puzzle':
      return (
        <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <rect x="200" y="24" width="38" height="38" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <rect x="246" y="24" width="38" height="38" rx="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
          <rect x="200" y="70" width="38" height="38" rx="4" fill="currentColor" fillOpacity="0.2" />
          <rect x="246" y="70" width="38" height="38" rx="4" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    default:
      return (
        <svg className="absolute inset-0 h-full w-full opacity-20" viewBox="0 0 320 180" fill="none" aria-hidden="true">
          <circle cx="265" cy="95" r="56" stroke={accent} strokeWidth="2" />
          <circle cx="265" cy="95" r="28" fill={accent} fillOpacity="0.22" />
        </svg>
      );
  }
}

export const GameCover: React.FC<GameCoverProps> = ({ game }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = getGameTheme(game);

  useEffect(() => {
    setImgFailed(false);
  }, [game.thumbnail]);

  const showImage = Boolean(game.thumbnail?.trim()) && !imgFailed;

  if (showImage) {
    return (
      <img
        src={game.thumbnail}
        alt={game.title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    );
  }

  return (
    <div
      className="relative flex h-full w-full flex-col justify-end overflow-hidden p-3.5 text-white transition-transform duration-300 group-hover:scale-[1.02]"
      style={{
        background: `linear-gradient(135deg, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`,
        color: theme.ink,
      }}
    >
      <MotifArtwork motif={theme.motif} accent={theme.accent} />

      {/* Subtle scrim for guaranteed AA legibility */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.18) 45%, rgba(0,0,0,0.58) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col gap-1">
        <span
          className="text-[11px] font-medium tracking-wide opacity-85"
          style={{ color: theme.accent }}
        >
          {game.genres.join(' · ') || 'Nintendo Switch'}
        </span>
        <p className="line-clamp-2 text-[15px] leading-snug font-bold tracking-tight drop-shadow-sm">
          {game.title}
        </p>
      </div>
    </div>
  );
};
