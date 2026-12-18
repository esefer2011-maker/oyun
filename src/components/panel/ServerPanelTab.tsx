import React, { useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Gamepad2,
  Monitor,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { GAME_MODES, MAPS, SERVER_SETTINGS_META } from '../../shared/catalog';
import type { CustomGameMode, GameModeId, RoomState, ServerSettings } from '../../shared/types';

interface ServerPanelTabProps {
  rooms: RoomState[];
  activeRoom: RoomState;
  customModes: CustomGameMode[];
  playerName: string;
  onCreateRoom: (payload: { name: string; mapId: string; modeId: GameModeId }) => void;
  onJoinRoom: (code: string) => void;
  onUpdateRoom: (patch: {
    mapId?: string;
    modeId?: GameModeId;
    settings?: Partial<ServerSettings>;
  }) => void;
  onLaunchGame: () => void;
  onFinishMatchEarly: () => void;
}

export const ServerPanelTab: React.FC<ServerPanelTabProps> = ({
  rooms,
  activeRoom,
  customModes,
  onCreateRoom,
  onJoinRoom,
  onUpdateRoom,
  onLaunchGame,
  onFinishMatchEarly,
}) => {
  const [newRoomName, setNewRoomName] = useState('Arkadaşlar Özel Odası');
  const [newRoomMap, setNewRoomMap] = useState(activeRoom.mapId);
  const [newRoomMode, setNewRoomMode] = useState<GameModeId>(activeRoom.modeId);
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const cheatsEnabled = activeRoom.settings.sv_cheats === 1;

  const handleCopyInvite = () => {
    const url = `${window.location.origin}/?autostart=1&room=${activeRoom.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleOpenExternalPanel = () => {
    window.open(
      `${window.location.origin}/?panel=1&room=${activeRoom.code}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Bridge & Room Quick Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Active Room & EXE Bridge Card */}
        <div className="lg:col-span-2 bg-[#141923] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
            <div>
              <div className="text-xs font-medium text-amber-400">
                Aktif Sunucu Odası · Canlı WebSocket Köprüsü
              </div>
              <h2 className="text-xl font-display font-bold text-slate-100 mt-0.5">
                {activeRoom.name}{' '}
                <span className="font-mono-num text-amber-400 ml-1">[{activeRoom.code}]</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedCode ? 'Bağlantı Kopyalandı!' : 'Davet Linki Kopyala'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenExternalPanel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-400 whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Ayrı Web Paneli Aç</span>
              </button>
              <button
                type="button"
                data-start="true"
                onClick={onLaunchGame}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 whitespace-nowrap cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>Oyuna Bağlan / Devam Et</span>
              </button>
            </div>
          </div>

          {/* Windows EXE Launcher & Web Panel Connection */}
          <div className="bg-[#0d1017] border border-slate-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-400" />
                <span>Masaüstü (.EXE) Başlatıcı &amp; Web Paneli Bağlantısı</span>
              </div>
              <p className="text-xs text-slate-400">
                Başlatıcıyı indirdiğinizde hem Masaüstü 3D Oyun penceresi hem de bu Web Sunucu Paneli otomatik olarak birbirine bağlı açılır.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`/api/launcher/download?room=${activeRoom.code}`}
                download
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Windows Başlatıcı (.BAT)</span>
              </a>
              <a
                href={`/api/launcher/electron-kit?room=${activeRoom.code}`}
                download
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Electron .EXE Kiti</span>
              </a>
            </div>
          </div>
        </div>

        {/* Create or Join Room */}
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-bold text-slate-100">Oda Kur veya Katıl</h3>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="new-room-name" className="block text-xs text-slate-400 mb-1">
                Yeni Oda Adı
              </label>
              <input
                id="new-room-name"
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="new-room-map" className="block text-xs text-slate-400 mb-1">
                  Harita
                </label>
                <select
                  id="new-room-map"
                  value={newRoomMap}
                  onChange={(e) => setNewRoomMap(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
                >
                  {MAPS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="new-room-mode" className="block text-xs text-slate-400 mb-1">
                  Oyun Modu
                </label>
                <select
                  id="new-room-mode"
                  value={newRoomMode}
                  onChange={(e) => setNewRoomMode(e.target.value as GameModeId)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
                >
                  {GAME_MODES.map((gm) => (
                    <option key={gm.id} value={gm.id}>
                      {gm.name}
                    </option>
                  ))}
                  {customModes.map((cm) => (
                    <option key={cm.id} value={cm.id}>
                      Özel: {cm.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onCreateRoom({ name: newRoomName, mapId: newRoomMap, modeId: newRoomMode })
              }
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni Oda Kur</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
            <input
              type="text"
              aria-label="Oda Kodu ile Katıl"
              placeholder="Oda Kodu (örn. TR1001)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="flex-1 px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs font-mono-num text-slate-100 uppercase"
            />
            <button
              type="button"
              onClick={() => {
                if (joinCode.trim()) onJoinRoom(joinCode.trim());
              }}
              className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 whitespace-nowrap cursor-pointer"
            >
              Odaya Katıl
            </button>
          </div>
        </div>
      </div>

      {/* Active Server List */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-display font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-400" />
            <span>Açık Çok Oyunculu Odalar ({rooms.length})</span>
          </h3>
          <button
            type="button"
            onClick={onFinishMatchEarly}
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
          >
            Aktif Maçı Bitir &amp; Oylamaya Geç
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {rooms.map((rm) => {
            const mName = MAPS.find((m) => m.id === rm.mapId)?.name ?? rm.mapId;
            const modeName =
              GAME_MODES.find((gm) => gm.id === rm.modeId)?.name ??
              customModes.find((cm) => cm.id === rm.modeId)?.name ??
              rm.modeId;
            const isCurrent = rm.code === activeRoom.code;
            return (
              <div
                key={rm.code}
                className={`p-3.5 rounded-lg border transition-colors ${
                  isCurrent
                    ? 'bg-[#1a2232] border-amber-500/60'
                    : 'bg-[#0d1017] border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-100 truncate">{rm.name}</span>
                  <span className="font-mono-num text-xs font-bold text-amber-400">{rm.code}</span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {mName} · {modeName}
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className={rm.settings.sv_cheats === 1 ? 'text-amber-400' : 'text-emerald-400'}>
                    {rm.settings.sv_cheats === 1 ? 'sv_cheats 1 · Anti-Cheat Kapalı' : 'Anti-Cheat Aktif'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(rm.code)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
                  >
                    {isCurrent ? 'Seçili Oda' : 'Katıl'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 10 Maps & Game Modes Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 10 Tactical Maps */}
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-display font-bold text-slate-100 mb-3">
            Harita Seçimi ({MAPS.length} Farklı Piksel 3D Harita)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MAPS.map((m) => {
              const selected = activeRoom.mapId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateRoom({ mapId: m.id })}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1c2436] border-amber-500 text-slate-100'
                      : 'bg-[#0d1017] border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{m.name}</span>
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: m.accentColor }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">{m.theme} · {m.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Standard, Weapon-Only, Fun Games & Custom Modes */}
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-display font-bold text-slate-100 mb-3">
            Oyun Modları &amp; Eğlence Modları (Fun Games)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GAME_MODES.map((gm) => {
              const selected = activeRoom.modeId === gm.id;
              return (
                <button
                  key={gm.id}
                  type="button"
                  onClick={() => onUpdateRoom({ modeId: gm.id })}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#1c2436] border-amber-500 text-slate-100'
                      : 'bg-[#0d1017] border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{gm.name}</span>
                    <span className="text-[11px] text-sky-400 shrink-0">{gm.shortTag}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{gm.category}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 14 Server Settings + sv_cheats / Aimbot / ESP / Triggerbot & Anti-Cheat */}
      <div className="bg-[#141923] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
          <div>
            <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-400" />
              <span>Sunucu Ayarları ({SERVER_SETTINGS_META.length} Ayar) &amp; sv_cheats Kontrolü</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Buradan yapılan tüm değişiklikler WebSocket üzerinden oyuna anında yansır.
            </p>
          </div>

          <div
            className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
              cheatsEnabled
                ? 'bg-amber-950/50 border-amber-500/60 text-amber-300'
                : 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
            }`}
          >
            {cheatsEnabled ? (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span>sv_cheats 1 · Anti-Cheat Bu Sunucuda Devre Dışı</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Anti-Cheat Koruması AKTİF · Engellenen Hile: {activeRoom.antiCheatBlocks}</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SERVER_SETTINGS_META.map((meta) => {
            const val = activeRoom.settings[meta.key];
            const lockedByCheats = Boolean(meta.requiresCheats && !cheatsEnabled);
            const isAntiCheatRow = meta.key === 'anti_cheat';

            return (
              <div
                key={meta.key}
                className={`p-3.5 rounded-lg border flex items-center justify-between gap-4 ${
                  lockedByCheats
                    ? 'bg-[#0b0e14]/70 border-slate-800/70 opacity-65'
                    : 'bg-[#0d1017] border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100">{meta.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{meta.description}</div>
                </div>

                <div className="shrink-0">
                  {meta.type === 'binary' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRoom({
                          settings: { sv_cheats: val === 1 ? 0 : 1 },
                        })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer ${
                        val === 1
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      sv_cheats {val}
                    </button>
                  )}

                  {meta.type === 'boolean' && (
                    <button
                      type="button"
                      disabled={lockedByCheats || (isAntiCheatRow && cheatsEnabled)}
                      onClick={() =>
                        onUpdateRoom({
                          settings: { [meta.key]: !val },
                        })
                      }
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:cursor-not-allowed ${
                        val
                          ? meta.requiresCheats
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      }`}
                    >
                      {lockedByCheats
                        ? 'Kilitli (sv_cheats 0)'
                        : isAntiCheatRow && cheatsEnabled
                          ? 'Devre Dışı'
                          : val
                            ? 'AÇIK'
                            : 'KAPALI'}
                    </button>
                  )}

                  {meta.type === 'number' && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        aria-label={meta.label}
                        min={meta.min}
                        max={meta.max}
                        step={meta.step}
                        value={Number(val)}
                        onChange={(e) =>
                          onUpdateRoom({
                            settings: { [meta.key]: Number(e.target.value) },
                          })
                        }
                        className="w-20 px-2.5 py-1.5 rounded bg-[#141923] border border-slate-700 text-xs font-mono-num text-slate-100 text-right"
                      />
                    </div>
                  )}

                  {meta.type === 'select' && meta.options && (
                    <select
                      aria-label={meta.label}
                      value={Number(val)}
                      onChange={(e) =>
                        onUpdateRoom({
                          settings: { [meta.key]: Number(e.target.value) },
                        })
                      }
                      className="px-2.5 py-1.5 rounded bg-[#141923] border border-slate-700 text-xs font-mono-num text-slate-100"
                    >
                      {meta.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
