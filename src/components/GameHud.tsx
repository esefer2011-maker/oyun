import React from 'react';
import { Mic, MicOff, Pause, ShieldAlert, ShieldCheck, Sliders, Volume2, VolumeX } from 'lucide-react';
import { MAPS, WEAPONS, WEAPON_SKINS } from '../shared/catalog';
import type { HudSnapshot } from '../game/PixelFpsCanvas';
import type { KillFeedItem, RoomState } from '../shared/types';

interface GameHudProps {
  hud: HudSnapshot;
  room: RoomState;
  equippedSkinId: string;
  killFeed: KillFeedItem[];
  antiCheatAlert: string | null;
  voiceSpeaking: boolean;
  micEnabled: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onToggleMic: () => void;
  onOpenPanel: () => void;
  onPause: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  room,
  equippedSkinId,
  killFeed,
  antiCheatAlert,
  voiceSpeaking,
  micEnabled,
  muted,
  onToggleMute,
  onToggleMic,
  onOpenPanel,
  onPause,
}) => {
  const mapSpec = MAPS.find((m) => m.id === room.mapId) ?? MAPS[0];
  const weaponSpec = WEAPONS[hud.weaponId];
  const skinSpec = WEAPON_SKINS.find((s) => s.id === equippedSkinId) ?? WEAPON_SKINS[0];

  const activeCheatsList: string[] = [];
  if (room.settings.sv_cheats === 1) {
    activeCheatsList.push('sv_cheats 1');
    if (room.settings.cheat_aimbot) activeCheatsList.push('Aimbot');
    if (room.settings.cheat_esp) activeCheatsList.push('ESP');
    if (room.settings.cheat_triggerbot) activeCheatsList.push('Triggerbot');
  }

  const mmSize = 112;
  const scale = mmSize / (mapSpec.arenaRadius * 2);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Damage peripheral flash */}
      {hud.damageFlash && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.65)',
          }}
        />
      )}

      {/* Sniper Scope Vignette */}
      {hud.scoped && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(circle at center, transparent 28%, rgba(5, 8, 14, 0.96) 44%)',
            }}
          />
          <div className="fixed inset-x-0 top-1/2 h-px bg-black/80" />
          <div className="fixed inset-y-0 left-1/2 w-px bg-black/80" />
        </div>
      )}

      {/* ESP / Wallhack 2D Projected Boxes */}
      {hud.espBoxes.map((box) => (
        <div
          key={box.id}
          style={{
            position: 'fixed',
            left: `${box.x}px`,
            top: `${box.y}px`,
            width: `${box.w}px`,
            height: `${box.h}px`,
            border: '2px solid #ef4444',
          }}
          className="pointer-events-none"
        >
          <div className="absolute -top-5 left-0 whitespace-nowrap text-[11px] font-mono-num font-bold text-red-400 bg-[#0b0e14]/85 px-1 rounded">
            {box.name} · {Math.max(0, box.hp)} HP · {box.distance}m
          </div>
          <div className="absolute -left-1.5 bottom-0 w-1 bg-emerald-400" style={{ height: `${Math.max(4, Math.min(100, box.hp))}%` }} />
        </div>
      ))}

      {/* Center Crosshair + Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        {!hud.scoped && (
          <div className="relative w-6 h-6">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-0.5 h-2 bg-emerald-400" />
            <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-0.5 h-2 bg-emerald-400" />
            <div className="absolute top-1/2 left-0 -translate-y-1/2 w-2 h-0.5 bg-emerald-400" />
            <div className="absolute top-1/2 right-0 -translate-y-1/2 w-2 h-0.5 bg-emerald-400" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-white" />
          </div>
        )}
        {hud.hitMarker !== 'none' && (
          <svg
            viewBox="0 0 24 24"
            className={`w-6 h-6 -mt-6 ${hud.hitMarker === 'head' ? 'text-amber-400' : 'text-white'}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <path d="M5 5l4 4M19 5l-4 4M5 19l4-4M19 19l-4-4" />
          </svg>
        )}
      </div>

      {/* Anti-Cheat Live Warning Banner */}
      {antiCheatAlert && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-red-950/95 border border-red-500 text-red-100 px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-lg">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          <span>{antiCheatAlert}</span>
        </div>
      )}

      {/* TOP-LEFT: Tactical Radar Minimap + Room Info */}
      <div className="fixed top-4 left-4 flex items-start gap-3">
        <div
          className="relative bg-[#0b0e14]/90 border border-slate-700 rounded-lg overflow-hidden"
          style={{ width: mmSize, height: mmSize }}
        >
          {/* Real level obstacles projected onto minimap */}
          {mapSpec.obstacles.map((ob, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${(ob.x - ob.w / 2 + mapSpec.arenaRadius) * scale}px`,
                top: `${(ob.z - ob.d / 2 + mapSpec.arenaRadius) * scale}px`,
                width: `${Math.max(2, ob.w * scale)}px`,
                height: `${Math.max(2, ob.d * scale)}px`,
              }}
              className="bg-slate-600/80"
            />
          ))}
          {/* Enemies */}
          {hud.radarEnemies.map((en, i) =>
            en.alive ? (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${(en.x + mapSpec.arenaRadius) * scale - 3}px`,
                  top: `${(en.z + mapSpec.arenaRadius) * scale - 3}px`,
                }}
                className="w-1.5 h-1.5 rounded-full bg-red-500"
              />
            ) : null,
          )}
          {/* Player */}
          <div
            style={{
              position: 'absolute',
              left: `${(hud.playerX + mapSpec.arenaRadius) * scale - 3.5}px`,
              top: `${(hud.playerZ + mapSpec.arenaRadius) * scale - 3.5}px`,
            }}
            className="w-2 h-2 rounded-full bg-amber-400 border border-slate-950"
          />
        </div>

        <div className="bg-[#0b0e14]/88 border border-slate-800 rounded-lg px-3 py-2 text-xs">
          <div className="font-display font-bold text-slate-100">{mapSpec.name}</div>
          <div className="text-slate-400">
            Oda: <span className="font-mono-num text-amber-400">{room.code}</span>
          </div>
          <div className="text-slate-400 font-mono-num mt-0.5">
            Skor: <span className="text-slate-100">{hud.kills}</span> / Ölüm: <span className="text-slate-100">{hud.deaths}</span>
          </div>
        </div>
      </div>

      {/* TOP-CENTER: Match Timer & Server Cheats / Anti-Cheat Sync Status */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        <div className="bg-[#0b0e14]/90 border border-slate-800 rounded-lg px-4 py-1.5 flex items-center gap-4 text-xs">
          <span className="font-mono-num text-lg font-bold text-slate-100">
            {Math.floor(room.timeRemainingSec / 60)}:
            {String(room.timeRemainingSec % 60).padStart(2, '0')}
          </span>
          <span className="text-slate-500">|</span>
          {room.settings.sv_cheats === 1 ? (
            <span className="text-amber-400 font-semibold flex items-center gap-1.5">
              <span>{activeCheatsList.join(' · ')}</span>
              <span className="text-slate-500">(Anti-Cheat Devre Dışı)</span>
            </span>
          ) : (
            <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Anti-Cheat AKTİF ({room.antiCheatBlocks} engel)</span>
            </span>
          )}
        </div>
      </div>

      {/* TOP-RIGHT: Utility Buttons & Kill Feed */}
      <div className="fixed top-4 right-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#0b0e14]/90 border border-slate-800 rounded-lg p-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Sesi Aç' : 'Sesi Kapat'}
            title={muted ? 'Sesi Aç [M]' : 'Sesi Kapat [M]'}
            className="w-8 h-8 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMic();
            }}
            aria-label={micEnabled ? 'Mikrofonu Kapat' : 'Mikrofonu Aç'}
            title="Sesli Sohbet [V]"
            className={`w-8 h-8 flex items-center justify-center rounded cursor-pointer ${
              voiceSpeaking
                ? 'bg-emerald-600 text-white'
                : micEnabled
                  ? 'bg-slate-800 hover:bg-slate-700 text-sky-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-400'
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPanel();
            }}
            className="px-2.5 h-8 flex items-center gap-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-400 cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Web Panel</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Duraklat"
            title="Duraklat [Esc]"
            className="w-8 h-8 flex items-center justify-center rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Kill Feed */}
        <div className="flex flex-col items-end gap-1">
          {killFeed.slice(0, 4).map((kf) => (
            <div
              key={kf.id}
              className="bg-[#0b0e14]/85 border border-slate-800 rounded px-2.5 py-1 text-xs flex items-center gap-1.5"
            >
              <span className="font-semibold text-sky-400">{kf.killer}</span>
              <span className="text-slate-400">[{kf.weaponName}{kf.headshot ? ' · HS' : ''}]</span>
              <span className="font-semibold text-red-400">{kf.victim}</span>
            </div>
          ))}
        </div>
      </div>

      {/* BOTTOM-LEFT: Health & Voice Status */}
      <div className="fixed bottom-4 left-4 bg-[#0b0e14]/90 border border-slate-800 rounded-lg px-4 py-3 min-w-[200px]">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400">SAĞLIK</span>
          <span className="font-mono-num text-2xl font-bold text-slate-100">
            {Math.round(hud.hp)}
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full bg-slate-800 rounded overflow-hidden">
          <div
            className={`h-full transition-all duration-150 ${
              hud.hp > 40 ? 'bg-emerald-500' : 'bg-red-500'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
          />
        </div>
        {voiceSpeaking && (
          <div className="mt-1.5 text-[11px] text-emerald-400 font-medium">
            Sesli Sohbet Aktif (Konuşuluyor)
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: Weapon, Skin, Ammo & Mode Slot Strip */}
      <div className="fixed bottom-4 right-4 bg-[#0b0e14]/90 border border-slate-800 rounded-lg px-4 py-3 min-w-[240px]">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <div className="text-sm font-display font-bold text-slate-100">{weaponSpec.name}</div>
            <div className="text-[11px] text-amber-400">{skinSpec.name}</div>
          </div>
          <div className="text-right font-mono-num">
            {hud.reloading ? (
              <span className="text-sm font-bold text-amber-400">ŞARJÖR...</span>
            ) : (
              <div>
                <span className="text-2xl font-bold text-slate-100">{hud.ammo}</span>
                <span className="text-xs text-slate-400 ml-1">/ {hud.reserve}</span>
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-1.5 flex-wrap">
          {hud.allowedWeapons.map((wid, idx) => (
            <span
              key={wid}
              className={`text-[11px] font-mono-num px-1.5 py-0.5 rounded ${
                hud.weaponId === wid
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {idx + 1}:{WEAPONS[wid].name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
