import React, { useState } from 'react';
import { Hammer, Play, Sparkles, Star } from 'lucide-react';
import { WEAPONS } from '../../shared/catalog';
import { getBestFeaturedModes } from '../../shared/rules';
import type { CustomGameMode, WeaponId } from '../../shared/types';

interface ModEditorCommunityTabProps {
  customModes: CustomGameMode[];
  playerName: string;
  onCreateMode: (payload: Omit<CustomGameMode, 'id' | 'ratings' | 'avgRating' | 'plays' | 'createdAt'>) => void;
  onRateMode: (modeId: string, stars: number) => void;
  onPlayCustomMode: (mode: CustomGameMode) => void;
}

const ALL_WEAPON_IDS: WeaponId[] = ['ak47', 'm4a1', 'deagle', 'ssg08', 'awp', 'he_grenade'];

export const ModEditorCommunityTab: React.FC<ModEditorCommunityTabProps> = ({
  customModes,
  playerName,
  onCreateMode,
  onRateMode,
  onPlayCustomMode,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [allowedWeapons, setAllowedWeapons] = useState<WeaponId[]>(['deagle', 'he_grenade']);
  const [headScale, setHeadScale] = useState(1.8);
  const [wallhackEnabled, setWallhackEnabled] = useState(false);
  const [gravity, setGravity] = useState(650);
  const [moveSpeedMult, setMoveSpeedMult] = useState(1.2);
  const [playerHp, setPlayerHp] = useState(100);
  const [infiniteAmmo, setInfiniteAmmo] = useState(true);
  const [formError, setFormError] = useState('');

  const featured = getBestFeaturedModes(customModes, 3);

  const toggleWeapon = (id: WeaponId) => {
    setAllowedWeapons((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((w) => w !== id) : prev) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Lütfen mod için bir isim girin.');
      return;
    }
    setFormError('');
    onCreateMode({
      name: name.trim(),
      author: playerName,
      description: description.trim() || 'Topluluk için özel oluşturulmuş taktik mod.',
      allowedWeapons,
      headScale,
      wallhackEnabled,
      gravity,
      moveSpeedMult,
      playerHp,
      infiniteAmmo,
    });
    setName('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      {/* Featured Best Community Modes */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
        <h2 className="text-lg font-display font-bold text-slate-100 flex items-center gap-2 mb-3">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <span>Topluluk Merkezi · Öne Çıkan En İyi Modlar</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featured.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-xl bg-[#0d1017] border border-amber-500/40 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-100">{m.name}</span>
                  <span className="font-mono-num text-xs font-bold text-amber-400 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {m.avgRating.toFixed(1)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Yapımcı: {m.author} · Kafa: {m.headScale}x · Yerçekimi: {m.gravity}
                </div>
                <p className="text-xs text-slate-300 mt-2">{m.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onPlayCustomMode(m)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>Bu Modda Oyna</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Game Mode Editor + Community List */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2">
            <Hammer className="w-4 h-4 text-sky-400" />
            <span>Özel Oyun Modu Editörü</span>
          </h3>

          <div>
            <label htmlFor="mod-name" className="block text-xs text-slate-400 mb-1">
              Mod Adı
            </label>
            <input
              id="mod-name"
              type="text"
              placeholder="Örn. Süper Zıplama Deagle"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="mod-desc" className="block text-xs text-slate-400 mb-1">
              Açıklama
            </label>
            <input
              id="mod-desc"
              type="text"
              placeholder="Kuralları kısaca anlatın"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100"
            />
          </div>

          <div>
            <div className="text-xs text-slate-400 mb-1.5">İzin Verilen Silahlar</div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_WEAPON_IDS.map((wid) => {
                const active = allowedWeapons.includes(wid);
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => toggleWeapon(wid)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'bg-[#0d1017] border border-slate-700 text-slate-400'
                    }`}
                  >
                    {WEAPONS[wid].name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mod-head" className="block text-xs text-slate-400 mb-1">
                Kafa Boyutu: <strong className="font-mono-num text-slate-200">{headScale}x</strong>
              </label>
              <input
                id="mod-head"
                type="range"
                min={1}
                max={3}
                step={0.2}
                value={headScale}
                onChange={(e) => setHeadScale(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <label htmlFor="mod-grav" className="block text-xs text-slate-400 mb-1">
                Yerçekimi: <strong className="font-mono-num text-slate-200">{gravity}</strong>
              </label>
              <input
                id="mod-grav"
                type="range"
                min={250}
                max={1200}
                step={50}
                value={gravity}
                onChange={(e) => setGravity(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <label htmlFor="mod-speed" className="block text-xs text-slate-400 mb-1">
                Hız Çarpanı: <strong className="font-mono-num text-slate-200">{moveSpeedMult}x</strong>
              </label>
              <input
                id="mod-speed"
                type="range"
                min={0.7}
                max={2.0}
                step={0.1}
                value={moveSpeedMult}
                onChange={(e) => setMoveSpeedMult(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            <div>
              <label htmlFor="mod-hp" className="block text-xs text-slate-400 mb-1">
                Oyuncu Canı: <strong className="font-mono-num text-slate-200">{playerHp} HP</strong>
              </label>
              <input
                id="mod-hp"
                type="range"
                min={50}
                max={250}
                step={25}
                value={playerHp}
                onChange={(e) => setPlayerHp(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={wallhackEnabled}
                onChange={(e) => setWallhackEnabled(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Duvar Arkası Görüş (Wallhack)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={infiniteAmmo}
                onChange={(e) => setInfiniteAmmo(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Sınırsız Mermi</span>
            </label>
          </div>

          {formError && <div className="text-xs text-red-400">{formError}</div>}

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
          >
            Modu Yayınla ve Toplulukla Paylaş
          </button>
        </form>

        {/* All Community Modes + Star Rating */}
        <div className="lg:col-span-3 bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-base font-display font-bold text-slate-100">
            Tüm Topluluk Modları &amp; Değerlendirme ({customModes.length})
          </h3>
          <div className="space-y-3">
            {customModes.map((m) => (
              <div
                key={m.id}
                className="p-4 rounded-lg bg-[#0d1017] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-100">{m.name}</span>
                    <span className="text-xs text-amber-400 font-mono-num">
                      ★ {m.avgRating.toFixed(1)} ({m.ratings.length} oy)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Yapımcı: {m.author} · {m.allowedWeapons.map((w) => WEAPONS[w].name).join(', ')}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <div className="flex items-center gap-1" aria-label={`${m.name} oylama`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => onRateMode(m.id, star)}
                        aria-label={`${star} Yıldız Ver`}
                        className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= Math.round(m.avgRating)
                              ? 'fill-amber-400 text-amber-400'
                              : ''
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayCustomMode(m)}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
                  >
                    Oda Aç ve Oyna
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
