import React, { useState } from 'react';
import { History, Shield, Swords, Trophy } from 'lucide-react';
import { MAPS } from '../../shared/catalog';
import type { Guild, GuildWar, MatchRecord } from '../../shared/types';

interface GuildsLeaderboardTabProps {
  guilds: Guild[];
  guildWars: GuildWar[];
  leaderboard: Array<{
    name: string;
    kills: number;
    deaths: number;
    headshots: number;
    wins: number;
    rating: number;
    guildTag?: string;
  }>;
  matchHistory: MatchRecord[];
  playerName: string;
  playerGuildId: string | null;
  onCreateGuild: (payload: { name: string; tag: string; description: string }) => void;
  onJoinGuild: (guildId: string) => void;
  onStartGuildWar: (challengerGuild: string, defenderGuild: string, mapId: string) => void;
}

export const GuildsLeaderboardTab: React.FC<GuildsLeaderboardTabProps> = ({
  guilds,
  guildWars,
  leaderboard,
  matchHistory,
  playerGuildId,
  onCreateGuild,
  onJoinGuild,
  onStartGuildWar,
}) => {
  const [guildName, setGuildName] = useState('');
  const [guildTag, setGuildTag] = useState('');
  const [guildDesc, setGuildDesc] = useState('');
  const [warTarget, setWarTarget] = useState(guilds[1]?.name ?? '');
  const [warMap, setWarMap] = useState(MAPS[0].id);

  const myGuild = guilds.find((g) => g.id === playerGuildId) ?? guilds[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guildName.trim() || !guildTag.trim()) return;
    onCreateGuild({
      name: guildName.trim(),
      tag: guildTag.trim().toUpperCase(),
      description: guildDesc.trim() || 'Rekabetçi klan ekibi.',
    });
    setGuildName('');
    setGuildTag('');
    setGuildDesc('');
  };

  return (
    <div className="space-y-6">
      {/* Guild Creation & Guild Wars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Guild */}
        <form
          onSubmit={handleCreate}
          className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            <span>Yeni Klan (Guild) Kur</span>
          </h3>
          <div>
            <label htmlFor="g-name" className="block text-xs text-slate-400 mb-1">
              Klan Adı
            </label>
            <input
              id="g-name"
              type="text"
              placeholder="Örn. Yıldırım Timi"
              value={guildName}
              onChange={(e) => setGuildName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="g-tag" className="block text-xs text-slate-400 mb-1">
              Etiket (Max 4 Harf)
            </label>
            <input
              id="g-tag"
              type="text"
              maxLength={4}
              placeholder="YLD"
              value={guildTag}
              onChange={(e) => setGuildTag(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm font-mono-num text-slate-100 uppercase"
            />
          </div>
          <div>
            <label htmlFor="g-desc" className="block text-xs text-slate-400 mb-1">
              Açıklama
            </label>
            <input
              id="g-desc"
              type="text"
              placeholder="Klan hedefi..."
              value={guildDesc}
              onChange={(e) => setGuildDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Klanı Kur
          </button>
        </form>

        {/* Guild Directory & Guild War Launcher */}
        <div className="lg:col-span-2 bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2">
              <Swords className="w-4 h-4 text-red-400" />
              <span>Klanlar &amp; Klan Savaşı Başlat</span>
            </h3>

            {myGuild && guilds.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Rakip Klan"
                  value={warTarget}
                  onChange={(e) => setWarTarget(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
                >
                  {guilds
                    .filter((g) => g.name !== myGuild.name)
                    .map((g) => (
                      <option key={g.id} value={g.name}>
                        Rakip: [{g.tag}] {g.name}
                      </option>
                    ))}
                </select>
                <select
                  aria-label="Savaş Haritası"
                  value={warMap}
                  onChange={(e) => setWarMap(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
                >
                  {MAPS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onStartGuildWar(myGuild.name, warTarget || guilds[1].name, warMap)}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
                >
                  Klan Savaşı Başlat
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {guilds.map((g) => {
              const joined = g.id === playerGuildId;
              return (
                <div
                  key={g.id}
                  className="p-3.5 rounded-lg bg-[#0d1017] border border-slate-800 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-100">
                        [{g.tag}] {g.name}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-amber-400">
                        {g.elo} ELO
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{g.description}</p>
                    <div className="text-[11px] text-slate-500 mt-1 font-mono-num">
                      {g.members.length} Üye · {g.wins}G / {g.losses}M
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={joined}
                    onClick={() => onJoinGuild(g.id)}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:bg-emerald-950/60 disabled:text-emerald-400 text-xs font-semibold text-slate-100 cursor-pointer"
                  >
                    {joined ? 'Mevcut Klanın' : 'Klana Katıl'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Guild War History */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="text-xs font-semibold text-slate-400">Son Klan Savaşları</div>
            {guildWars.slice(0, 4).map((w) => (
              <div
                key={w.id}
                className="px-3 py-2 rounded bg-[#0d1017] border border-slate-800/80 flex items-center justify-between text-xs"
              >
                <span className="text-slate-200">
                  <strong>{w.challengerGuild}</strong> vs <strong>{w.defenderGuild}</strong>
                </span>
                <span className="font-mono-num text-amber-400 font-bold">
                  {w.scoreA} – {w.scoreB} · Kazanan: {w.winner}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Leaderboard & Match History Archive */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
          <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2 mb-3">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>Liderlik Tablosu &amp; Sıralama</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Oyuncu</th>
                  <th className="py-2 pr-2 text-right">K / D</th>
                  <th className="py-2 pr-2 text-right">HS</th>
                  <th className="py-2 pr-2 text-right">Zafer</th>
                  <th className="py-2 text-right">Puan</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row, idx) => (
                  <tr key={row.name} className="border-b border-slate-800/60 text-slate-200">
                    <td className="py-2.5 pr-2 font-mono-num text-amber-400 font-bold">{idx + 1}</td>
                    <td className="py-2.5 pr-2 font-semibold">
                      {row.guildTag ? `[${row.guildTag}] ` : ''}
                      {row.name}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono-num">
                      {row.kills} / {row.deaths}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono-num">{row.headshots}</td>
                    <td className="py-2.5 pr-2 text-right font-mono-num">{row.wins}</td>
                    <td className="py-2.5 text-right font-mono-num font-bold text-sky-400">
                      {row.rating}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
          <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-sky-400" />
            <span>Maç Geçmişi Arşivi ({matchHistory.length})</span>
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {matchHistory.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-[#0d1017] border border-slate-800 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-100">
                    {m.mapName} · {m.modeName}
                  </div>
                  <div className="text-slate-400 mt-0.5 font-mono-num">
                    {m.kills} Öldürme / {m.deaths} Ölüm · {m.headshots} HS
                    {m.svCheatsUsed ? ' · sv_cheats 1' : ''}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  <div className={m.won ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {m.won ? 'ZAFER' : 'TAMAMLANDI'}
                  </div>
                  <div className="text-amber-400 font-bold">{m.score} Puan</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
