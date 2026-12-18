import React from 'react';
import { Sliders, Play, Star } from 'lucide-react';
import type { CustomGameMode } from '../shared/types';

interface TitleOverlayProps {
  playerName: string;
  roomCode: string;
  mapName: string;
  modeName: string;
  featuredMode?: CustomGameMode;
  onStartPlay: () => void;
  onOpenPanel: () => void;
  onPlayFeatured: (mode: CustomGameMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  playerName,
  roomCode,
  mapName,
  modeName,
  featuredMode,
  onStartPlay,
  onOpenPanel,
  onPlayFeatured,
}) => {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-8 md:p-12">
      {/* Top Calm Header Strip (No website navbar) */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto bg-[#0b0e14]/88 border border-slate-800 rounded-lg px-3 sm:px-4 py-2 text-xs text-slate-300 flex flex-wrap items-center gap-2 sm:gap-3 max-w-full">
          <span className="font-semibold text-amber-400">{playerName}</span>
          <span aria-hidden="true">·</span>
          <span>Oda: <strong className="font-mono-num text-slate-100">{roomCode}</strong></span>
          <span aria-hidden="true">·</span>
          <span>{mapName}</span>
          <span aria-hidden="true">·</span>
          <span>{modeName}</span>
        </div>

        {featuredMode && (
          <div className="pointer-events-auto hidden md:flex items-center gap-4 bg-[#0b0e14]/88 border border-slate-800 rounded-lg px-4 py-2.5 max-w-md">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-400 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>Öne Çıkan Topluluk Modu · {featuredMode.avgRating.toFixed(1)}/5</span>
              </div>
              <div className="text-sm font-semibold text-slate-100 truncate">{featuredMode.name}</div>
            </div>
            <button
              type="button"
              onClick={() => onPlayFeatured(featuredMode)}
              className="shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer"
            >
              Modu Oyna
            </button>
          </div>
        )}
      </div>

      {/* Left-Anchored Title Lockup & Primary Start CTA over calm negative space */}
      <div className="my-auto max-w-xl bg-[#0b0e14]/82 border border-slate-800/90 rounded-xl p-5 sm:p-7 pointer-events-auto shadow-2xl">
        <svg
          viewBox="0 0 420 76"
          className="w-full max-w-[360px] h-auto mb-3"
          role="img"
          aria-label="Piksel Vuruş"
        >
          <rect x="2" y="10" width="12" height="54" fill="#f59e0b" />
          <rect x="18" y="10" width="6" height="24" fill="#38bdf8" />
          <rect x="18" y="40" width="6" height="24" fill="#475569" />
          <text
            x="38"
            y="45"
            fill="#f8fafc"
            fontFamily="Chakra Petch, sans-serif"
            fontWeight="700"
            fontSize="38"
            letterSpacing="2"
          >
            PİKSEL VURUŞ
          </text>
          <text
            x="40"
            y="66"
            fill="#94a3b8"
            fontFamily="Plus Jakarta Sans, sans-serif"
            fontWeight="600"
            fontSize="12"
            letterSpacing="3"
          >
            3D ÇOK OYUNCULU TAKTİK ARENA
          </text>
        </svg>

        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          10 taktik piksel harita, 12 silah kaplaması, eğlence modları ve canlı Web Sunucu Paneli ile arkadaşlarınla hemen çatışmaya katıl.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartPlay}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Hemen Oyna</span>
          </button>

          <button
            type="button"
            onClick={onOpenPanel}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-sky-400" />
            <span>Web Kontrol Paneli &amp; Odalar</span>
          </button>
        </div>
      </div>

      {/* Bottom Single-Line Control Hint */}
      <div className="flex items-center justify-between text-xs text-slate-300 bg-[#0b0e14]/82 border border-slate-800/80 rounded-lg px-3 sm:px-4 py-2 self-start max-w-full">
        <span className="truncate">
          WASD Hareket · Sol Tık Ateş · Sağ Tık Dürbün · Boşluk Zıpla · R Şarjör · 1-6 Silah · V Sesli Sohbet · Esc Panel
        </span>
      </div>
    </div>
  );
};
