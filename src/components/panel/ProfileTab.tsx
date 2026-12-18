import React, { useState } from 'react';
import { Award, Crosshair, User } from 'lucide-react';
import { WEAPON_SKINS } from '../../shared/catalog';
import type { AchievementBadge, Guild, PlayerProfile } from '../../shared/types';

interface ProfileTabProps {
  profile: PlayerProfile;
  achievements: AchievementBadge[];
  guilds: Guild[];
  onUpdateName: (name: string) => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  profile,
  achievements,
  guilds,
  onUpdateName,
}) => {
  const [nameInput, setNameInput] = useState(profile.name);
  const kd =
    profile.stats.deaths > 0
      ? (profile.stats.kills / profile.stats.deaths).toFixed(2)
      : profile.stats.kills.toFixed(2);
  const accuracy =
    profile.stats.shotsFired > 0
      ? Math.round((profile.stats.shotsHit / profile.stats.shotsFired) * 100)
      : 0;
  const hsRate =
    profile.stats.kills > 0
      ? Math.round((profile.stats.headshots / profile.stats.kills) * 100)
      : 0;

  const equippedSkin = WEAPON_SKINS.find((s) => s.id === profile.equippedSkinId) ?? WEAPON_SKINS[0];
  const myGuild = guilds.find((g) => g.id === profile.guildId);

  return (
    <div className="space-y-6">
      {/* Player Identity & Key Combat Metrics */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5 mb-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-amber-500/15 border border-amber-500/50 flex items-center justify-center">
              <User className="w-7 h-7 text-amber-400" />
            </div>
            <div>
              <div className="text-xs text-sky-400 font-semibold">
                Seviye {profile.level} Operatör {myGuild ? `· [${myGuild.tag}] ${myGuild.name}` : ''}
              </div>
              <h2 className="text-2xl font-display font-bold text-slate-100">{profile.name}</h2>
              <div className="text-xs text-slate-400 mt-0.5">
                Kuşanılan Kaplama: <strong className="text-amber-400">{equippedSkin.name}</strong> ·{' '}
                <span className="font-mono-num">{profile.ownedSkins.length} Kaplama</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Oyuncu Adını Güncelle"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                if (nameInput.trim()) onUpdateName(nameInput.trim());
              }}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
            >
              Adı Kaydet
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">Öldürme</div>
            <div className="font-mono-num text-xl font-bold text-slate-100 mt-0.5">
              {profile.stats.kills}
            </div>
          </div>
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">K/D Oranı</div>
            <div className="font-mono-num text-xl font-bold text-amber-400 mt-0.5">{kd}</div>
          </div>
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">Kafadan Vuruş</div>
            <div className="font-mono-num text-xl font-bold text-slate-100 mt-0.5">
              {profile.stats.headshots} ({hsRate}%)
            </div>
          </div>
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">İsabet Oranı</div>
            <div className="font-mono-num text-xl font-bold text-sky-400 mt-0.5">{accuracy}%</div>
          </div>
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">Zafer / Maç</div>
            <div className="font-mono-num text-xl font-bold text-emerald-400 mt-0.5">
              {profile.stats.wins} / {profile.stats.matchesPlayed}
            </div>
          </div>
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-3.5">
            <div className="text-xs text-slate-400">Kredi Bakiyesi</div>
            <div className="font-mono-num text-xl font-bold text-amber-400 mt-0.5">
              {profile.credits}
            </div>
          </div>
        </div>
      </div>

      {/* Achievements & Badges */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-6">
        <h3 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2 mb-4">
          <Award className="w-5 h-5 text-amber-400" />
          <span>Başarımlar ve Rozet Koleksiyonu</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`p-4 rounded-xl border flex items-start gap-3 ${
                ach.unlocked
                  ? 'bg-[#1a2232] border-amber-500/60'
                  : 'bg-[#0d1017] border-slate-800 opacity-70'
              }`}
            >
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: ach.unlocked ? `${ach.badgeColor}25` : '#1e293b',
                  border: `1px solid ${ach.unlocked ? ach.badgeColor : '#334155'}`,
                }}
              >
                <Crosshair
                  className="w-5 h-5"
                  style={{ color: ach.unlocked ? ach.badgeColor : '#64748b' }}
                />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-100">{ach.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">{ach.description}</div>
                <div
                  className={`text-[11px] font-semibold mt-1.5 ${
                    ach.unlocked ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {ach.unlocked ? 'Kazanıldı (Rozet Açık)' : `Hedef: ${ach.target}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
