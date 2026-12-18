import React from 'react';
import { RotateCcw, Sliders, Trophy } from 'lucide-react';
import { GAME_MODES, MAPS } from '../shared/catalog';
import type { GameModeId, RoomState } from '../shared/types';

interface EndMatchModalProps {
  room: RoomState;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  won: boolean;
  hasVoted: boolean;
  onVoteOption: (key: string, mapId: string, modeId: GameModeId) => void;
  onReplay: () => void;
  onOpenPanel: () => void;
}

const VOTE_CHOICES: Array<{ key: string; mapId: string; modeId: GameModeId }> = [
  { key: 'v1', mapId: 'dust_fort', modeId: 'only_deagle' },
  { key: 'v2', mapId: 'neon_metro', modeId: 'fun_bigger_head' },
  { key: 'v3', mapId: 'red_foundry', modeId: 'fun_he_grenade' },
  { key: 'v4', mapId: 'frost_outpost', modeId: 'fun_wallhack' },
];

export const EndMatchModal: React.FC<EndMatchModalProps> = ({
  room,
  kills,
  deaths,
  headshots,
  score,
  won,
  hasVoted,
  onVoteOption,
  onReplay,
  onOpenPanel,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080d]/92 p-4">
      <div className="w-full max-w-2xl bg-[#111622] border border-slate-800 rounded-xl p-6 md:p-8 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <div>
            <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              <span>MAÇ SONUCU · ODA {room.code}</span>
            </div>
            <h2 className="text-2xl font-display font-bold text-slate-100 mt-1">
              {won ? 'Zafer Kazanıldı!' : 'Karşılaşma Tamamlandı'}
            </h2>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-xs text-slate-400">Kazanılan Ödül</div>
            <div className="text-xl font-bold text-amber-400">+{won ? 280 : 140} Kredi</div>
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-[#0b0e14] border border-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-400">Öldürme</div>
            <div className="font-mono-num text-2xl font-bold text-slate-100">{kills}</div>
          </div>
          <div className="bg-[#0b0e14] border border-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-400">Ölüm</div>
            <div className="font-mono-num text-2xl font-bold text-slate-100">{deaths}</div>
          </div>
          <div className="bg-[#0b0e14] border border-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-400">Kafadan Vuruş</div>
            <div className="font-mono-num text-2xl font-bold text-amber-400">{headshots}</div>
          </div>
          <div className="bg-[#0b0e14] border border-slate-800 rounded-lg p-3">
            <div className="text-xs text-slate-400">Maç Puanı</div>
            <div className="font-mono-num text-2xl font-bold text-sky-400">{score}</div>
          </div>
        </div>

        {/* Next Map & Mode Voting */}
        <div className="mb-6">
          <div className="text-sm font-semibold text-slate-200 mb-2">
            Sonraki Harita ve Mod Oylaması
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {VOTE_CHOICES.map((vc) => {
              const mName = MAPS.find((m) => m.id === vc.mapId)?.name ?? vc.mapId;
              const modeName = GAME_MODES.find((gm) => gm.id === vc.modeId)?.name ?? vc.modeId;
              const votes = room.votes[vc.key] ?? 0;
              return (
                <button
                  key={vc.key}
                  type="button"
                  disabled={hasVoted}
                  onClick={() => onVoteOption(vc.key, vc.mapId, vc.modeId)}
                  className="flex items-center justify-between p-3 rounded-lg bg-[#0b0e14] hover:bg-slate-800/80 border border-slate-800 text-left transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-100">{mName}</div>
                    <div className="text-xs text-slate-400">{modeName}</div>
                  </div>
                  <div className="font-mono-num text-xs font-bold text-amber-400">
                    {votes} Oy
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onOpenPanel}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-slate-100 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-sky-400" />
            <span>Web Paneli</span>
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-sm font-bold text-slate-950 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Tekrar Oyna</span>
          </button>
        </div>
      </div>
    </div>
  );
};
