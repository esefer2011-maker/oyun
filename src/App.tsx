import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EndMatchModal } from './components/EndMatchModal';
import { GameHud } from './components/GameHud';
import { TitleOverlay } from './components/TitleOverlay';
import { WebPanelHub } from './components/WebPanelHub';
import { PixelFpsCanvas, type HudSnapshot } from './game/PixelFpsCanvas';
import { soundEngine } from './game/sound';
import {
  DEFAULT_SERVER_SETTINGS,
  GAME_MODES,
  INITIAL_ACHIEVEMENTS,
  INITIAL_QUESTS,
  MAPS,
  SEED_CUSTOM_MODES,
  SEED_GUILDS,
  SEED_GUILD_WARS,
  SEED_LEADERBOARD,
  SEED_MARKET_LISTINGS,
  WEAPON_SKINS,
} from './shared/catalog';
import {
  applyServerSettingsUpdate,
  evaluateAchievements,
  getBestFeaturedModes,
  updateQuestProgress,
  validateCheatAction,
} from './shared/rules';
import type {
  AchievementBadge,
  ChatMessage,
  CustomGameMode,
  FriendEntry,
  FriendRequest,
  GameModeId,
  Guild,
  GuildWar,
  KillFeedItem,
  MarketListing,
  MatchRecord,
  PlayerProfile,
  QuestItem,
  RoomState,
  ServerSettings,
} from './shared/types';

const PROFILE_STORAGE_KEY = 'piksel_vurus_profile_v1';

const DEFAULT_PROFILE: PlayerProfile = {
  name: 'KomutanEfe',
  level: 4,
  xp: 340,
  credits: 2200,
  equippedSkinId: 'skin_standard',
  ownedSkins: ['skin_standard', 'skin_desert_camo'],
  stats: {
    kills: 12,
    deaths: 5,
    headshots: 6,
    shotsFired: 180,
    shotsHit: 74,
    matchesPlayed: 2,
    wins: 1,
    grenadeKills: 1,
  },
  guildId: 'guild_anadolu',
};

const INITIAL_FRIENDS: FriendEntry[] = [
  { id: 'fr_1', name: 'KaptanBora', status: 'oyunda', roomCode: 'TR1001', inParty: true },
  { id: 'fr_2', name: 'ValkyrieTR', status: 'çevrimiçi', roomCode: 'EGLNC2', inParty: false },
  { id: 'fr_3', name: 'DemirPençe', status: 'çevrimdışı', inParty: false },
];

const INITIAL_REQUESTS: FriendRequest[] = [
  { id: 'req_1', fromName: 'BuzKralı', createdAt: Date.now() - 120000 },
];

const FALLBACK_ROOM: RoomState = {
  id: 'room_1',
  code: 'TR1001',
  name: 'Anadolu Taktik Sunucusu #1',
  hostName: 'KaptanBora',
  mapId: 'dust_fort',
  modeId: 'classic',
  settings: { ...DEFAULT_SERVER_SETTINGS },
  status: 'oyunda',
  timeRemainingSec: 180,
  players: [],
  antiCheatBlocks: 0,
  exeBridgeConnected: true,
  createdAt: Date.now(),
  votes: {},
};

function loadStoredState(): {
  profile: PlayerProfile;
  quests: QuestItem[];
  achievements: AchievementBadge[];
  friends: FriendEntry[];
  friendRequests: FriendRequest[];
  customModesCreated: number;
  guildWarsParticipated: number;
} {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        profile: { ...DEFAULT_PROFILE, ...parsed.profile },
        quests: Array.isArray(parsed.quests) ? parsed.quests : INITIAL_QUESTS,
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : INITIAL_ACHIEVEMENTS,
        friends: Array.isArray(parsed.friends) ? parsed.friends : INITIAL_FRIENDS,
        friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : INITIAL_REQUESTS,
        customModesCreated: Number(parsed.customModesCreated) || 0,
        guildWarsParticipated: Number(parsed.guildWarsParticipated) || 0,
      };
    }
  } catch {
    // ignore
  }
  return {
    profile: DEFAULT_PROFILE,
    quests: INITIAL_QUESTS,
    achievements: INITIAL_ACHIEVEMENTS,
    friends: INITIAL_FRIENDS,
    friendRequests: INITIAL_REQUESTS,
    customModesCreated: 0,
    guildWarsParticipated: 0,
  };
}

export default function App() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const isStandalonePanel = urlParams.get('panel') === '1';
  const initialRoomParam = (urlParams.get('room') || 'TR1001').toUpperCase();
  const autostart = urlParams.get('autostart') === '1';

  const initialLocal = useMemo(() => loadStoredState(), []);

  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused' | 'gameover'>(
    isStandalonePanel ? 'paused' : autostart ? 'playing' : 'title',
  );
  const [showPanel, setShowPanel] = useState<boolean>(isStandalonePanel);
  const [profile, setProfile] = useState<PlayerProfile>(initialLocal.profile);
  const [quests, setQuests] = useState<QuestItem[]>(initialLocal.quests);
  const [achievements, setAchievements] = useState<AchievementBadge[]>(initialLocal.achievements);
  const [friends, setFriends] = useState<FriendEntry[]>(initialLocal.friends);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>(initialLocal.friendRequests);
  const [customModesCreated, setCustomModesCreated] = useState(initialLocal.customModesCreated);
  const [guildWarsParticipated, setGuildWarsParticipated] = useState(initialLocal.guildWarsParticipated);

  // Server-synced state
  const [rooms, setRooms] = useState<RoomState[]>([FALLBACK_ROOM]);
  const [activeRoomCode, setActiveRoomCode] = useState<string>(initialRoomParam);
  const [customModes, setCustomModes] = useState<CustomGameMode[]>(SEED_CUSTOM_MODES);
  const [marketListings, setMarketListings] = useState<MarketListing[]>(SEED_MARKET_LISTINGS);
  const [guilds, setGuilds] = useState<Guild[]>(SEED_GUILDS);
  const [guildWars, setGuildWars] = useState<GuildWar[]>(SEED_GUILD_WARS);
  const [leaderboard, setLeaderboard] = useState(SEED_LEADERBOARD);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>([]);
  const [chats, setChats] = useState<ChatMessage[]>([]);

  // Live HUD & Audio states
  const [hud, setHud] = useState<HudSnapshot>({
    hp: 100,
    maxHp: 100,
    ammo: 30,
    reserve: 90,
    reloading: false,
    weaponId: 'ak47',
    allowedWeapons: ['ak47', 'm4a1', 'deagle', 'ssg08', 'awp', 'he_grenade'],
    kills: 0,
    deaths: 0,
    headshots: 0,
    score: 0,
    scoped: false,
    hitMarker: 'none',
    damageFlash: false,
    playerX: -18,
    playerZ: -16,
    playerYaw: 0,
    radarEnemies: [],
    espBoxes: [],
  });
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);
  const [antiCheatAlert, setAntiCheatAlert] = useState<string | null>(null);
  const [hasVotedEnd, setHasVotedEnd] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const matchResetRef = useRef<(() => void) | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.code === activeRoomCode) ?? rooms[0] ?? FALLBACK_ROOM,
    [rooms, activeRoomCode],
  );

  // Persist local player progression
  useEffect(() => {
    try {
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
          profile,
          quests,
          achievements,
          friends,
          friendRequests,
          customModesCreated,
          guildWarsParticipated,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [profile, quests, achievements, friends, friendRequests, customModesCreated, guildWarsParticipated]);

  // Re-evaluate achievements whenever profile or milestones change
  useEffect(() => {
    setAchievements((prev) =>
      evaluateAchievements(prev, profile, {
        customModesCreated,
        guildWarsParticipated,
      }),
    );
  }, [profile, customModesCreated, guildWarsParticipated]);

  // Sync document.body.dataset.state for deterministic game state tracking
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Title Screen Enter/Space start handshake
  useEffect(() => {
    if (gameState !== 'title' || showPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        setGameState('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, showPanel]);

  const sendWs = useCallback((type: string, payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type, payload }));
    }
  }, []);

  // WebSocket Multiplayer & Web Panel Real-Time Bridge
  useEffect(() => {
    let closed = false;
    let reconnectTimer = 0;

    function connect() {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            payload: {
              roomCode: activeRoomCode,
              playerName: profile.name,
              skinId: profile.equippedSkinId,
              isPanelOnly: isStandalonePanel,
            },
          }),
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string; payload: any };
          switch (msg.type) {
            case 'init':
              if (Array.isArray(msg.payload.rooms) && msg.payload.rooms.length > 0) {
                setRooms(msg.payload.rooms);
              }
              if (msg.payload.customModes) setCustomModes(msg.payload.customModes);
              if (msg.payload.marketListings) setMarketListings(msg.payload.marketListings);
              if (msg.payload.guilds) setGuilds(msg.payload.guilds);
              if (msg.payload.guildWars) setGuildWars(msg.payload.guildWars);
              if (msg.payload.leaderboard) setLeaderboard(msg.payload.leaderboard);
              if (msg.payload.matchHistory) setMatchHistory(msg.payload.matchHistory);
              if (msg.payload.chats) setChats(msg.payload.chats);
              break;
            case 'rooms:update':
              setRooms(msg.payload);
              break;
            case 'room:state':
              setRooms((prev) => {
                const exists = prev.some((r) => r.code === msg.payload.code);
                return exists
                  ? prev.map((r) => (r.code === msg.payload.code ? msg.payload : r))
                  : [msg.payload, ...prev];
              });
              break;
            case 'player:moved':
              setRooms((prev) =>
                prev.map((r) =>
                  r.code === activeRoomCode
                    ? {
                        ...r,
                        players: r.players.map((pl) =>
                          pl.id === msg.payload.id ? { ...pl, ...msg.payload } : pl,
                        ),
                      }
                    : r,
                ),
              );
              break;
            case 'anticheat:blocked':
              soundEngine.playAntiCheatAlert();
              setAntiCheatAlert(msg.payload.reason);
              setTimeout(() => setAntiCheatAlert(null), 3500);
              break;
            case 'custom_modes:update':
              setCustomModes(msg.payload);
              break;
            case 'market:update':
              setMarketListings(msg.payload);
              break;
            case 'guilds:update':
              setGuilds(msg.payload);
              break;
            case 'guild_wars:update':
              setGuildWars(msg.payload);
              break;
            case 'leaderboard:update':
              setLeaderboard(msg.payload);
              break;
            case 'chat:message':
              setChats((prev) => [...prev.slice(-90), msg.payload]);
              break;
            case 'voice:audio':
              if (msg.payload?.audioBase64 && !muted) {
                try {
                  const audio = new Audio(`data:${msg.payload.mimeType || 'audio/webm'};base64,${msg.payload.audioBase64}`);
                  audio.volume = 0.85;
                  audio.play().catch(() => {});
                } catch {
                  // ignore audio decode error
                }
              }
              break;
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };
    }

    connect();
    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [activeRoomCode, isStandalonePanel, muted, profile.equippedSkinId, profile.name]);

  // Match Round Countdown Timer
  useEffect(() => {
    if (gameState !== 'playing' || isStandalonePanel) return;
    const timer = window.setInterval(() => {
      setRooms((prev) =>
        prev.map((r) => {
          if (r.code !== activeRoomCode) return r;
          if (r.timeRemainingSec <= 1) {
            return { ...r, timeRemainingSec: 0 };
          }
          return { ...r, timeRemainingSec: r.timeRemainingSec - 1 };
        }),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [gameState, activeRoomCode, isStandalonePanel]);

  const finishMatch = useCallback(async () => {
    document.exitPointerLock?.();
    setGameState('gameover');
    setShowPanel(false);
    setHasVotedEnd(false);

    const won = hud.kills >= hud.deaths;
    const mapName = MAPS.find((m) => m.id === activeRoom.mapId)?.name ?? activeRoom.mapId;
    const modeName =
      GAME_MODES.find((g) => g.id === activeRoom.modeId)?.name ??
      customModes.find((c) => c.id === activeRoom.modeId)?.name ??
      activeRoom.modeId;

    setProfile((prev) => ({
      ...prev,
      credits: prev.credits + (won ? 280 : 140),
      xp: prev.xp + 120,
      level: prev.level + (prev.xp + 120 >= 500 ? 1 : 0),
      stats: {
        ...prev.stats,
        matchesPlayed: prev.stats.matchesPlayed + 1,
        wins: prev.stats.wins + (won ? 1 : 0),
      },
    }));

    setQuests((prev) =>
      updateQuestProgress(prev, {
        matches: 1,
        wins: won ? 1 : 0,
      }),
    );

    try {
      const res = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: profile.name,
          mapName,
          modeName,
          kills: hud.kills,
          deaths: hud.deaths,
          headshots: hud.headshots,
          score: hud.score,
          won,
          svCheatsUsed: activeRoom.settings.sv_cheats === 1,
        }),
      });
      if (res.ok) {
        const rec = (await res.json()) as MatchRecord;
        setMatchHistory((prev) => [rec, ...prev]);
      }
    } catch {
      // ignore network error
    }
  }, [activeRoom, customModes, hud, profile.name]);

  // Trigger match end when timer reaches 0
  useEffect(() => {
    if (gameState === 'playing' && activeRoom.timeRemainingSec <= 0) {
      finishMatch();
    }
  }, [gameState, activeRoom.timeRemainingSec, finishMatch]);

  // Microphone Capture for Voice Chat
  const toggleMic = useCallback(async () => {
    if (micEnabled) {
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
      setMicEnabled(false);
      setVoiceSpeaking(false);
      return;
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMicEnabled(true);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      setMicEnabled(true);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = String(reader.result || '').split(',')[1];
            if (base64) {
              sendWs('voice:audio', { audioBase64: base64, mimeType: ev.data.type });
            }
          };
          reader.readAsDataURL(ev.data);
        }
      };
      recorder.start(700);
    } catch {
      // Fallback logical PTT state if container has no hardware mic
      setMicEnabled(true);
    }
  }, [micEnabled, sendWs]);

  // Room & Settings Actions
  const handleCreateRoom = async (payload: { name: string; mapId: string; modeId: GameModeId }) => {
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          hostName: profile.name,
          settings: activeRoom.settings,
        }),
      });
      if (res.ok) {
        const room = (await res.json()) as RoomState;
        setRooms((prev) => [room, ...prev]);
        setActiveRoomCode(room.code);
        sendWs('room:join', {
          roomCode: room.code,
          playerName: profile.name,
          skinId: profile.equippedSkinId,
          isPanelOnly: isStandalonePanel,
        });
      }
    } catch {
      // ignore
    }
  };

  const handleJoinRoom = (code: string) => {
    const clean = code.trim().toUpperCase();
    setActiveRoomCode(clean);
    sendWs('room:join', {
      roomCode: clean,
      playerName: profile.name,
      skinId: profile.equippedSkinId,
      isPanelOnly: isStandalonePanel,
    });
  };

  const handleUpdateRoom = async (patch: {
    mapId?: string;
    modeId?: GameModeId;
    settings?: Partial<ServerSettings>;
  }) => {
    // Optimistic update with strict sv_cheats/anti_cheat rule enforcement
    setRooms((prev) =>
      prev.map((r) => {
        if (r.code !== activeRoomCode) return r;
        const nextSettings = patch.settings
          ? applyServerSettingsUpdate(r.settings, patch.settings)
          : r.settings;
        const nextMode = patch.modeId ?? r.modeId;
        const nextCustom = customModes.find((cm) => cm.id === nextMode);
        return {
          ...r,
          mapId: patch.mapId ?? r.mapId,
          modeId: nextMode,
          customMode: nextCustom,
          settings: nextSettings,
        };
      }),
    );

    sendWs('room:update_settings', {
      roomCode: activeRoomCode,
      ...patch,
    });

    fetch(`/api/rooms/${activeRoomCode}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).catch(() => {});
  };

  const handleCheatAttempt = (cheat: 'aimbot' | 'esp' | 'triggerbot') => {
    const check = validateCheatAction(activeRoom.settings, cheat);
    if (check.blockedByAntiCheat) {
      soundEngine.playAntiCheatAlert();
      setAntiCheatAlert(check.reason);
      setTimeout(() => setAntiCheatAlert(null), 3500);
      sendWs('player:cheat_attempt', { roomCode: activeRoomCode, cheat });
      return;
    }
    if (activeRoom.settings.sv_cheats === 1) {
      const key =
        cheat === 'aimbot'
          ? 'cheat_aimbot'
          : cheat === 'esp'
            ? 'cheat_esp'
            : 'cheat_triggerbot';
      handleUpdateRoom({
        settings: { [key]: !activeRoom.settings[key] },
      });
    } else {
      setAntiCheatAlert('Hile kullanmak için Web Panelinden sv_cheats 1 açmalısınız.');
      setTimeout(() => setAntiCheatAlert(null), 3000);
    }
  };

  const handleKillEvent = useCallback(
    (
      item: KillFeedItem,
      statsDelta: {
        kills?: number;
        deaths?: number;
        headshots?: number;
        grenadeKills?: number;
        shotsFired?: number;
        shotsHit?: number;
      },
    ) => {
      if (item) {
        setKillFeed((prev) => [item, ...prev].slice(0, 6));
      }
      setProfile((prev) => ({
        ...prev,
        credits: prev.credits + (statsDelta.kills ? 25 : 0),
        stats: {
          ...prev.stats,
          kills: prev.stats.kills + (statsDelta.kills ?? 0),
          deaths: prev.stats.deaths + (statsDelta.deaths ?? 0),
          headshots: prev.stats.headshots + (statsDelta.headshots ?? 0),
          grenadeKills: prev.stats.grenadeKills + (statsDelta.grenadeKills ?? 0),
          shotsFired: prev.stats.shotsFired + (statsDelta.shotsFired ?? 0),
          shotsHit: prev.stats.shotsHit + (statsDelta.shotsHit ?? 0),
        },
      }));
      if (statsDelta.kills || statsDelta.headshots) {
        setQuests((prev) =>
          updateQuestProgress(prev, {
            kills: statsDelta.kills ?? 0,
            headshots: statsDelta.headshots ?? 0,
          }),
        );
      }
    },
    [],
  );

  // Shop & Escrow Marketplace
  const handleBuySkin = (skinId: string) => {
    const skin = WEAPON_SKINS.find((s) => s.id === skinId);
    if (!skin || profile.ownedSkins.includes(skinId) || profile.credits < skin.price) return;
    setProfile((prev) => ({
      ...prev,
      credits: prev.credits - skin.price,
      ownedSkins: [...prev.ownedSkins, skinId],
      equippedSkinId: skinId,
    }));
  };

  const handleEquipSkin = (skinId: string) => {
    if (!profile.ownedSkins.includes(skinId)) return;
    setProfile((prev) => ({ ...prev, equippedSkinId: skinId }));
  };

  const handleListSkinOnMarket = async (skinId: string, price: number) => {
    const res = await fetch('/api/market/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skinId, sellerName: profile.name, price }),
    });
    if (res.ok) {
      const listing = (await res.json()) as MarketListing;
      setMarketListings((prev) => [listing, ...prev]);
    }
  };

  const handleEscrowBuy = async (listingId: string) => {
    const res = await fetch(`/api/market/${listingId}/escrow-buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ buyerName: profile.name, buyerCredits: profile.credits }),
    });
    if (res.ok) {
      const data = await res.json();
      setProfile((prev) => ({ ...prev, credits: data.nextBuyerCredits }));
      setMarketListings((prev) => prev.map((l) => (l.id === listingId ? data.listing : l)));
    }
  };

  const handleEscrowConfirm = async (listingId: string) => {
    const res = await fetch(`/api/market/${listingId}/escrow-confirm`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setMarketListings((prev) => prev.map((l) => (l.id === listingId ? data.listing : l)));
      if (data.listing.buyerName === profile.name && !profile.ownedSkins.includes(data.listing.skinId)) {
        setProfile((prev) => ({
          ...prev,
          ownedSkins: [...prev.ownedSkins, data.listing.skinId],
          equippedSkinId: data.listing.skinId,
        }));
      }
    }
  };

  const handleEscrowCancel = async (listingId: string) => {
    const res = await fetch(`/api/market/${listingId}/escrow-cancel`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setMarketListings((prev) => prev.map((l) => (l.id === listingId ? data.listing : l)));
      setProfile((prev) => ({ ...prev, credits: prev.credits + (data.refundToBuyer ?? 0) }));
    }
  };

  // Custom Mode Editor & Community
  const handleCreateCustomMode = async (
    payload: Omit<CustomGameMode, 'id' | 'ratings' | 'avgRating' | 'plays' | 'createdAt'>,
  ) => {
    const res = await fetch('/api/custom-modes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const mode = (await res.json()) as CustomGameMode;
      setCustomModes((prev) => [mode, ...prev]);
      setCustomModesCreated((c) => c + 1);
    }
  };

  const handleRateCustomMode = async (modeId: string, stars: number) => {
    const res = await fetch(`/api/custom-modes/${modeId}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars }),
    });
    if (res.ok) {
      const updated = (await res.json()) as CustomGameMode;
      setCustomModes((prev) => prev.map((m) => (m.id === modeId ? updated : m)));
    }
  };

  const handlePlayCustomMode = (mode: CustomGameMode) => {
    handleUpdateRoom({ modeId: mode.id as GameModeId });
    setShowPanel(false);
    setGameState('playing');
  };

  // Quests & Events
  const handleClaimQuest = (questId: string) => {
    const q = quests.find((item) => item.id === questId);
    if (!q || q.claimed || q.progress < q.target) return;
    setQuests((prev) => prev.map((item) => (item.id === questId ? { ...item, claimed: true } : item)));
    setProfile((prev) => ({ ...prev, credits: prev.credits + q.rewardCredits }));
  };

  // Guilds & Guild Wars
  const handleCreateGuild = async (payload: { name: string; tag: string; description: string }) => {
    const res = await fetch('/api/guilds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, leaderName: profile.name }),
    });
    if (res.ok) {
      const g = (await res.json()) as Guild;
      setGuilds((prev) => [g, ...prev]);
      setProfile((prev) => ({ ...prev, guildId: g.id }));
    }
  };

  const handleJoinGuild = async (guildId: string) => {
    const res = await fetch(`/api/guilds/${guildId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: profile.name }),
    });
    if (res.ok) {
      const g = (await res.json()) as Guild;
      setGuilds((prev) => prev.map((item) => (item.id === guildId ? g : item)));
      setProfile((prev) => ({ ...prev, guildId }));
    }
  };

  const handleStartGuildWar = async (challengerGuild: string, defenderGuild: string, mapId: string) => {
    const res = await fetch('/api/guild-wars', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengerGuild, defenderGuild, mapId }),
    });
    if (res.ok) {
      const war = (await res.json()) as GuildWar;
      setGuildWars((prev) => [war, ...prev]);
      setGuildWarsParticipated((c) => c + 1);
    }
  };

  // Social
  const handleAddFriend = (name: string) => {
    if (friends.some((f) => f.name.toLowerCase() === name.toLowerCase())) return;
    setFriends((prev) => [
      { id: `fr_${Date.now()}`, name, status: 'çevrimiçi', inParty: false },
      ...prev,
    ]);
  };

  const handleRespondFriendRequest = (reqId: string, accept: boolean) => {
    const req = friendRequests.find((r) => r.id === reqId);
    setFriendRequests((prev) => prev.filter((r) => r.id !== reqId));
    if (accept && req) {
      handleAddFriend(req.fromName);
    }
  };

  const handleInviteToParty = (friendId: string) => {
    setFriends((prev) =>
      prev.map((f) => (f.id === friendId ? { ...f, inParty: !f.inParty } : f)),
    );
  };

  const featuredTopMode = useMemo(() => getBestFeaturedModes(customModes, 1)[0], [customModes]);
  const activeMapSpec = MAPS.find((m) => m.id === activeRoom.mapId) ?? MAPS[0];
  const activeModeName =
    GAME_MODES.find((gm) => gm.id === activeRoom.modeId)?.name ??
    customModes.find((cm) => cm.id === activeRoom.modeId)?.name ??
    activeRoom.modeId;

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* 3D Pixel FPS Viewport (Hidden only when launched strictly as standalone Web Panel) */}
      {!isStandalonePanel && (
        <PixelFpsCanvas
          gameState={gameState}
          mapId={activeRoom.mapId}
          modeId={activeRoom.modeId}
          customMode={activeRoom.customMode}
          settings={activeRoom.settings}
          equippedSkinId={profile.equippedSkinId}
          playerName={profile.name}
          remotePlayers={activeRoom.players}
          onHudUpdate={setHud}
          onKillEvent={handleKillEvent}
          onPlayerMoveSync={(pos) => sendWs('player:move', pos)}
          onCheatAttempt={handleCheatAttempt}
          onTogglePause={() => {
            setGameState('paused');
            setShowPanel(true);
          }}
          onToggleVoicePtt={(speaking) => {
            setVoiceSpeaking(speaking);
            sendWs('voice:speaking', { speaking });
          }}
          onMatchResetRef={matchResetRef}
        />
      )}

      {/* Title Screen */}
      {gameState === 'title' && !showPanel && !isStandalonePanel && (
        <TitleOverlay
          playerName={profile.name}
          roomCode={activeRoom.code}
          mapName={activeMapSpec.name}
          modeName={activeModeName}
          featuredMode={featuredTopMode}
          onStartPlay={() => setGameState('playing')}
          onOpenPanel={() => {
            setGameState('paused');
            setShowPanel(true);
          }}
          onPlayFeatured={handlePlayCustomMode}
        />
      )}

      {/* Playing HUD */}
      {gameState === 'playing' && !showPanel && !isStandalonePanel && (
        <GameHud
          hud={hud}
          room={activeRoom}
          equippedSkinId={profile.equippedSkinId}
          killFeed={killFeed}
          antiCheatAlert={antiCheatAlert}
          voiceSpeaking={voiceSpeaking}
          micEnabled={micEnabled}
          muted={muted}
          onToggleMute={() => {
            soundEngine.muted = !muted;
            setMuted(!muted);
          }}
          onToggleMic={toggleMic}
          onOpenPanel={() => {
            document.exitPointerLock?.();
            setGameState('paused');
            setShowPanel(true);
          }}
          onPause={() => {
            document.exitPointerLock?.();
            setGameState('paused');
            setShowPanel(true);
          }}
        />
      )}

      {/* Web Panel & Social/Economy Hub */}
      {showPanel && (
        <WebPanelHub
          isStandalonePanel={isStandalonePanel}
          rooms={rooms}
          activeRoom={activeRoom}
          profile={profile}
          customModes={customModes}
          marketListings={marketListings}
          quests={quests}
          achievements={achievements}
          guilds={guilds}
          guildWars={guildWars}
          leaderboard={leaderboard}
          matchHistory={matchHistory}
          friends={friends}
          friendRequests={friendRequests}
          chats={chats}
          micEnabled={micEnabled}
          voiceSpeaking={voiceSpeaking}
          onReturnToGame={() => {
            if (isStandalonePanel) {
              window.location.href = `/?autostart=1&room=${activeRoom.code}`;
              return;
            }
            setShowPanel(false);
            setGameState('playing');
          }}
          onReturnToTitle={() => {
            setShowPanel(false);
            setGameState('title');
          }}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onUpdateRoom={handleUpdateRoom}
          onFinishMatchEarly={finishMatch}
          onBuySkin={handleBuySkin}
          onEquipSkin={handleEquipSkin}
          onListSkinOnMarket={handleListSkinOnMarket}
          onEscrowBuy={handleEscrowBuy}
          onEscrowConfirm={handleEscrowConfirm}
          onEscrowCancel={handleEscrowCancel}
          onCreateCustomMode={handleCreateCustomMode}
          onRateCustomMode={handleRateCustomMode}
          onPlayCustomMode={(mode) => {
            if (isStandalonePanel) {
              handleUpdateRoom({ modeId: mode.id as GameModeId });
              window.location.href = `/?autostart=1&room=${activeRoom.code}`;
              return;
            }
            handlePlayCustomMode(mode);
          }}
          onClaimQuest={handleClaimQuest}
          onJoinEvent={(mapId, modeId) => {
            handleUpdateRoom({ mapId, modeId });
            if (isStandalonePanel) {
              window.location.href = `/?autostart=1&room=${activeRoom.code}`;
              return;
            }
            setShowPanel(false);
            setGameState('playing');
          }}
          onCreateGuild={handleCreateGuild}
          onJoinGuild={handleJoinGuild}
          onStartGuildWar={handleStartGuildWar}
          onAddFriend={handleAddFriend}
          onRespondFriendRequest={handleRespondFriendRequest}
          onInviteToParty={handleInviteToParty}
          onSendChat={(channel, text) =>
            sendWs('chat:send', { channel, sender: profile.name, text })
          }
          onToggleMic={toggleMic}
          onUpdatePlayerName={(name) => setProfile((prev) => ({ ...prev, name }))}
        />
      )}

      {/* End-of-Match Replay & Map/Mode Voting Modal */}
      {gameState === 'gameover' && !showPanel && !isStandalonePanel && (
        <EndMatchModal
          room={activeRoom}
          kills={hud.kills}
          deaths={hud.deaths}
          headshots={hud.headshots}
          score={hud.score}
          won={hud.kills >= hud.deaths}
          hasVoted={hasVotedEnd}
          onVoteOption={(key, mapId, modeId) => {
            setHasVotedEnd(true);
            sendWs('room:vote', { roomCode: activeRoom.code, optionKey: key });
            handleUpdateRoom({ mapId, modeId });
          }}
          onReplay={() => {
            matchResetRef.current?.();
            setRooms((prev) =>
              prev.map((r) =>
                r.code === activeRoomCode
                  ? { ...r, timeRemainingSec: r.settings.mp_roundtime }
                  : r,
              ),
            );
            setGameState('playing');
          }}
          onOpenPanel={() => setShowPanel(true)}
        />
      )}
    </div>
  );
}
