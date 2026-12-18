import React from 'react';
import { Calendar, CheckCircle2, Gift } from 'lucide-react';
import { EVENT_CALENDAR, GAME_MODES, MAPS } from '../../shared/catalog';
import type { GameModeId, QuestItem } from '../../shared/types';

interface QuestsEventsTabProps {
  quests: QuestItem[];
  onClaimQuest: (questId: string) => void;
  onJoinEvent: (mapId: string, modeId: GameModeId) => void;
}

export const QuestsEventsTab: React.FC<QuestsEventsTabProps> = ({
  quests,
  onClaimQuest,
  onJoinEvent,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Daily & Weekly Quests */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2">
          <Gift className="w-5 h-5 text-amber-400" />
          <span>Günlük ve Haftalık Görevler</span>
        </h2>

        <div className="space-y-3">
          {quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
            const ready = q.progress >= q.target && !q.claimed;

            return (
              <div
                key={q.id}
                className="p-4 rounded-xl bg-[#0d1017] border border-slate-800 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-sky-400 font-semibold uppercase tracking-wider">
                      {q.period} Görev
                    </div>
                    <div className="text-sm font-bold text-slate-100">{q.title}</div>
                    <div className="text-xs text-slate-400">{q.description}</div>
                  </div>
                  <div className="font-mono-num text-xs font-bold text-amber-400 shrink-0">
                    +{q.rewardCredits} Kredi
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2 bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-xs text-slate-300">
                    {q.progress} / {q.target}
                  </span>

                  {q.claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Alındı</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimQuest(q.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-xs font-bold text-slate-950 cursor-pointer"
                    >
                      Ödülü Al
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily & Weekly Event Calendar */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-sky-400" />
          <span>Günlük &amp; Haftalık Etkinlik Takvimi</span>
        </h2>

        <div className="space-y-3">
          {EVENT_CALENDAR.map((ev) => {
            const mName = MAPS.find((m) => m.id === ev.mapId)?.name ?? ev.mapId;
            const modeName = GAME_MODES.find((gm) => gm.id === ev.modeId)?.name ?? ev.modeId;
            return (
              <div
                key={ev.id}
                className="p-4 rounded-xl bg-[#0d1017] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs text-amber-400 font-semibold">
                    {ev.dayLabel} · {ev.timeRange}
                  </div>
                  <div className="text-sm font-bold text-slate-100 mt-0.5">{ev.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {mName} · {modeName} · Ödül: {ev.rewardText}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onJoinEvent(ev.mapId, ev.modeId)}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 whitespace-nowrap cursor-pointer"
                >
                  Etkinliğe Katıl
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
