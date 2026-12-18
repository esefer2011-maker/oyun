import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DEFAULT_SERVER_SETTINGS,
  MAPS,
  SEED_CUSTOM_MODES,
  SEED_GUILDS,
  SEED_GUILD_WARS,
  SEED_LEADERBOARD,
  SEED_MARKET_LISTINGS,
} from './src/shared/catalog';
import {
  applyServerSettingsUpdate,
  calculateRatingAverage,
  cancelEscrowOrder,
  confirmEscrowDelivery,
  startEscrowPurchase,
  validateCheatAction,
} from './src/shared/rules';
import type {
  ChatMessage,
  CustomGameMode,
  GameModeId,
  Guild,
  GuildWar,
  MarketListing,
  MatchRecord,
  RoomPlayer,
  RoomState,
  ServerSettings,
} from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '.data');
const STATE_FILE = path.join(DATA_DIR, 'server_state.json');

interface PersistedServerData {
  customModes: CustomGameMode[];
  marketListings: MarketListing[];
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
  chats: ChatMessage[];
}

function loadInitialData(): PersistedServerData {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedServerData;
      if (parsed && Array.isArray(parsed.customModes)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt state and recreate
  }
  return {
    customModes: SEED_CUSTOM_MODES,
    marketListings: SEED_MARKET_LISTINGS,
    guilds: SEED_GUILDS,
    guildWars: SEED_GUILD_WARS,
    leaderboard: SEED_LEADERBOARD,
    matchHistory: [
      {
        id: 'm_seed_1',
        mapName: 'Tozlu Kale',
        modeName: 'Klasik Karışık',
        kills: 18,
        deaths: 7,
        headshots: 9,
        score: 2450,
        won: true,
        svCheatsUsed: false,
        playedAt: Date.now() - 7200000,
      },
      {
        id: 'm_seed_2',
        mapName: 'Neon Metro',
        modeName: 'Bigger Head Modu',
        kills: 24,
        deaths: 9,
        headshots: 19,
        score: 3120,
        won: true,
        svCheatsUsed: false,
        playedAt: Date.now() - 3600000,
      },
    ],
    chats: [
      {
        id: 'chat_1',
        channel: 'genel',
        sender: 'KaptanBora',
        text: 'Selam beyler, Tozlu Kale odası açık! Only Deagle atacak var mı?',
        timestamp: Date.now() - 300000,
      },
      {
        id: 'chat_2',
        channel: 'genel',
        sender: 'ValkyrieTR',
        text: 'Geliyorum, Bigger Head modu da açalım sonra.',
        timestamp: Date.now() - 180000,
      },
    ],
  };
}

const serverData = loadInitialData();

function saveData() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(serverData, null, 2), 'utf-8');
  } catch {
    // non-fatal
  }
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const rooms = new Map<string, RoomState>();

function createDefaultRooms() {
  const r1: RoomState = {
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
    createdAt: Date.now() - 600000,
    votes: {},
  };
  const r2: RoomState = {
    id: 'room_2',
    code: 'EGLNC2',
    name: 'Eğlence: Koca Kafa & Hile Serbest',
    hostName: 'ValkyrieTR',
    mapId: 'neon_metro',
    modeId: 'fun_bigger_head',
    settings: applyServerSettingsUpdate(DEFAULT_SERVER_SETTINGS, {
      sv_cheats: 1,
      cheat_esp: true,
      mp_bot_count: 5,
    }),
    status: 'oyunda',
    timeRemainingSec: 180,
    players: [],
    antiCheatBlocks: 0,
    exeBridgeConnected: false,
    createdAt: Date.now() - 300000,
    votes: {},
  };
  rooms.set(r1.code, r1);
  rooms.set(r2.code, r2);
}

createDefaultRooms();

interface ClientMeta {
  ws: WebSocket;
  clientId: string;
  playerName: string;
  roomCode: string | null;
  isPanelOnly: boolean;
}

const clients = new Map<WebSocket, ClientMeta>();

function broadcastAll(type: string, payload: unknown) {
  const msg = JSON.stringify({ type, payload });
  for (const [ws] of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function broadcastToRoom(roomCode: string, type: string, payload: unknown, excludeWs?: WebSocket) {
  const msg = JSON.stringify({ type, payload });
  for (const [ws, meta] of clients) {
    if (ws !== excludeWs && meta.roomCode === roomCode && ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function getRoomList() {
  return Array.from(rooms.values());
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `cli_${Math.random().toString(36).slice(2, 10)}`;
    const meta: ClientMeta = {
      ws,
      clientId,
      playerName: 'Oyuncu',
      roomCode: null,
      isPanelOnly: false,
    };
    clients.set(ws, meta);

    ws.send(
      JSON.stringify({
        type: 'init',
        payload: {
          clientId,
          rooms: getRoomList(),
          customModes: serverData.customModes,
          marketListings: serverData.marketListings,
          guilds: serverData.guilds,
          guildWars: serverData.guildWars,
          leaderboard: serverData.leaderboard,
          matchHistory: serverData.matchHistory,
          chats: serverData.chats.slice(-60),
        },
      }),
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type: string; payload?: any };
        const p = msg.payload ?? {};

        switch (msg.type) {
          case 'client:identify': {
            meta.playerName = String(p.playerName || 'Oyuncu').slice(0, 24);
            meta.isPanelOnly = Boolean(p.isPanelOnly);
            if (p.roomCode && rooms.has(p.roomCode)) {
              meta.roomCode = p.roomCode;
            }
            break;
          }

          case 'room:join': {
            const code = String(p.roomCode || '').toUpperCase();
            const room = rooms.get(code);
            if (!room) {
              ws.send(JSON.stringify({ type: 'error', payload: { message: 'Oda bulunamadı.' } }));
              return;
            }
            meta.roomCode = code;
            meta.playerName = String(p.playerName || meta.playerName).slice(0, 24);
            meta.isPanelOnly = Boolean(p.isPanelOnly);

            if (!meta.isPanelOnly) {
              const existing = room.players.find((pl) => pl.id === meta.clientId);
              if (!existing) {
                const mapSpec = MAPS.find((m) => m.id === room.mapId) ?? MAPS[0];
                const spawn = mapSpec.spawnPoints[room.players.length % mapSpec.spawnPoints.length];
                const newPlayer: RoomPlayer = {
                  id: meta.clientId,
                  name: meta.playerName,
                  team: room.players.length % 2 === 0 ? 'alfa' : 'beta',
                  kills: 0,
                  deaths: 0,
                  headshots: 0,
                  score: 0,
                  isBot: false,
                  isHost: room.players.length === 0 || room.hostName === meta.playerName,
                  skinId: String(p.skinId || 'skin_standard'),
                  x: spawn.x,
                  y: spawn.y,
                  z: spawn.z,
                  yaw: spawn.yaw,
                  hp: room.customMode?.playerHp ?? 100,
                  alive: true,
                };
                room.players.push(newPlayer);
              }
            } else {
              room.exeBridgeConnected = true;
            }

            broadcastAll('rooms:update', getRoomList());
            broadcastToRoom(code, 'room:state', room);
            break;
          }

          case 'room:leave': {
            if (meta.roomCode && rooms.has(meta.roomCode)) {
              const room = rooms.get(meta.roomCode)!;
              room.players = room.players.filter((pl) => pl.id !== meta.clientId);
              broadcastToRoom(meta.roomCode, 'room:state', room);
              broadcastAll('rooms:update', getRoomList());
              meta.roomCode = null;
            }
            break;
          }

          case 'room:update_settings': {
            const code = String(p.roomCode || meta.roomCode || '').toUpperCase();
            const room = rooms.get(code);
            if (!room) return;
            if (p.mapId) room.mapId = String(p.mapId);
            if (p.modeId) {
              room.modeId = p.modeId as GameModeId;
              room.customMode = serverData.customModes.find((cm) => cm.id === p.modeId);
            }
            if (p.settings) {
              room.settings = applyServerSettingsUpdate(room.settings, p.settings as Partial<ServerSettings>);
            }
            if (p.status) {
              room.status = p.status;
            }
            broadcastToRoom(code, 'room:state', room);
            broadcastAll('rooms:update', getRoomList());
            break;
          }

          case 'player:move': {
            const code = meta.roomCode;
            if (!code || !rooms.has(code)) return;
            const room = rooms.get(code)!;
            const player = room.players.find((pl) => pl.id === meta.clientId);
            if (player) {
              player.x = Number(p.x) || 0;
              player.y = Number(p.y) || 0;
              player.z = Number(p.z) || 0;
              player.yaw = Number(p.yaw) || 0;
              if (typeof p.hp === 'number') player.hp = p.hp;
              if (typeof p.alive === 'boolean') player.alive = p.alive;
            }
            broadcastToRoom(
              code,
              'player:moved',
              {
                id: meta.clientId,
                name: meta.playerName,
                x: p.x,
                y: p.y,
                z: p.z,
                yaw: p.yaw,
                hp: p.hp,
                alive: p.alive,
              },
              ws,
            );
            break;
          }

          case 'player:shoot': {
            if (!meta.roomCode) return;
            broadcastToRoom(
              meta.roomCode,
              'player:shot',
              {
                id: meta.clientId,
                name: meta.playerName,
                weaponId: p.weaponId,
                origin: p.origin,
                dir: p.dir,
              },
              ws,
            );
            break;
          }

          case 'player:cheat_attempt': {
            const code = String(p.roomCode || meta.roomCode || '').toUpperCase();
            const room = rooms.get(code);
            if (!room) return;
            const check = validateCheatAction(room.settings, p.cheat);
            if (check.blockedByAntiCheat) {
              room.antiCheatBlocks += 1;
              broadcastToRoom(code, 'anticheat:blocked', {
                playerName: meta.playerName,
                cheat: p.cheat,
                reason: check.reason,
                blocks: room.antiCheatBlocks,
              });
              broadcastToRoom(code, 'room:state', room);
            }
            break;
          }

          case 'room:vote': {
            const code = String(p.roomCode || meta.roomCode || '').toUpperCase();
            const room = rooms.get(code);
            if (!room || !p.optionKey) return;
            const key = String(p.optionKey);
            room.votes[key] = (room.votes[key] ?? 0) + 1;
            broadcastToRoom(code, 'room:state', room);
            break;
          }

          case 'chat:send': {
            const message: ChatMessage = {
              id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              channel: String(p.channel || 'genel'),
              sender: String(p.sender || meta.playerName).slice(0, 24),
              text: String(p.text || '').slice(0, 240),
              timestamp: Date.now(),
            };
            if (!message.text.trim()) return;
            serverData.chats.push(message);
            if (serverData.chats.length > 200) {
              serverData.chats = serverData.chats.slice(-200);
            }
            saveData();
            broadcastAll('chat:message', message);
            break;
          }

          case 'voice:speaking': {
            if (!meta.roomCode) return;
            broadcastToRoom(
              meta.roomCode,
              'voice:speaking',
              {
                clientId: meta.clientId,
                playerName: meta.playerName,
                speaking: Boolean(p.speaking),
              },
              ws,
            );
            break;
          }

          case 'voice:audio': {
            if (!meta.roomCode || !p.audioBase64) return;
            broadcastToRoom(
              meta.roomCode,
              'voice:audio',
              {
                clientId: meta.clientId,
                playerName: meta.playerName,
                audioBase64: p.audioBase64,
                mimeType: p.mimeType || 'audio/webm',
              },
              ws,
            );
            break;
          }
        }
      } catch {
        // ignore malformed packets
      }
    });

    ws.on('close', () => {
      if (meta.roomCode && rooms.has(meta.roomCode)) {
        const room = rooms.get(meta.roomCode)!;
        room.players = room.players.filter((pl) => pl.id !== meta.clientId);
        broadcastToRoom(meta.roomCode, 'room:state', room);
        broadcastAll('rooms:update', getRoomList());
      }
      clients.delete(ws);
    });
  });

  // REST Endpoints
  app.get('/api/state', (_req, res) => {
    res.json({
      rooms: getRoomList(),
      customModes: serverData.customModes,
      marketListings: serverData.marketListings,
      guilds: serverData.guilds,
      guildWars: serverData.guildWars,
      leaderboard: serverData.leaderboard,
      matchHistory: serverData.matchHistory,
      chats: serverData.chats.slice(-60),
    });
  });

  app.post('/api/rooms', (req, res) => {
    const body = req.body ?? {};
    const code = makeRoomCode();
    const modeId: GameModeId = body.modeId || 'classic';
    const customMode = serverData.customModes.find((cm) => cm.id === modeId);
    const settings = applyServerSettingsUpdate(DEFAULT_SERVER_SETTINGS, body.settings || {});
    const room: RoomState = {
      id: `room_${Date.now()}`,
      code,
      name: String(body.name || `${body.hostName || 'Oyuncu'} Odası`).slice(0, 48),
      hostName: String(body.hostName || 'Oyuncu').slice(0, 24),
      mapId: String(body.mapId || 'dust_fort'),
      modeId,
      customMode,
      settings,
      status: 'oyunda',
      timeRemainingSec: settings.mp_roundtime,
      players: [],
      antiCheatBlocks: 0,
      exeBridgeConnected: true,
      createdAt: Date.now(),
      votes: {},
    };
    rooms.set(code, room);
    broadcastAll('rooms:update', getRoomList());
    res.json(room);
  });

  app.post('/api/rooms/:code/settings', (req, res) => {
    const code = String(req.params.code || '').toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Oda bulunamadı.' });
      return;
    }
    const body = req.body ?? {};
    if (body.mapId) room.mapId = String(body.mapId);
    if (body.modeId) {
      room.modeId = body.modeId;
      room.customMode = serverData.customModes.find((cm) => cm.id === body.modeId);
    }
    if (body.settings) {
      room.settings = applyServerSettingsUpdate(room.settings, body.settings);
    }
    broadcastToRoom(code, 'room:state', room);
    broadcastAll('rooms:update', getRoomList());
    res.json(room);
  });

  app.post('/api/custom-modes', (req, res) => {
    const b = req.body ?? {};
    const name = String(b.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Mod adı boş olamaz.' });
      return;
    }
    const mode: CustomGameMode = {
      id: `custom_${Date.now()}`,
      name: name.slice(0, 48),
      author: String(b.author || 'Oyuncu').slice(0, 24),
      description: String(b.description || 'Topluluk yapımı özel oyun modu.').slice(0, 180),
      allowedWeapons: Array.isArray(b.allowedWeapons) && b.allowedWeapons.length > 0 ? b.allowedWeapons : ['ak47', 'deagle'],
      headScale: Math.max(0.8, Math.min(3.5, Number(b.headScale) || 1)),
      wallhackEnabled: Boolean(b.wallhackEnabled),
      gravity: Math.max(250, Math.min(1200, Number(b.gravity) || 800)),
      moveSpeedMult: Math.max(0.6, Math.min(2.0, Number(b.moveSpeedMult) || 1.0)),
      playerHp: Math.max(25, Math.min(300, Number(b.playerHp) || 100)),
      infiniteAmmo: Boolean(b.infiniteAmmo),
      ratings: [5],
      avgRating: 5.0,
      plays: 1,
      createdAt: Date.now(),
    };
    serverData.customModes.unshift(mode);
    saveData();
    broadcastAll('custom_modes:update', serverData.customModes);
    res.json(mode);
  });

  app.post('/api/custom-modes/:id/rate', (req, res) => {
    const mode = serverData.customModes.find((m) => m.id === req.params.id);
    if (!mode) {
      res.status(404).json({ error: 'Mod bulunamadı.' });
      return;
    }
    const stars = Math.max(1, Math.min(5, Math.round(Number(req.body?.stars) || 5)));
    mode.ratings.push(stars);
    mode.avgRating = calculateRatingAverage(mode.ratings);
    saveData();
    broadcastAll('custom_modes:update', serverData.customModes);
    res.json(mode);
  });

  app.post('/api/market/list', (req, res) => {
    const b = req.body ?? {};
    const price = Math.max(50, Math.round(Number(b.price) || 0));
    if (!b.skinId || !b.sellerName || price < 50) {
      res.status(400).json({ error: 'Geçersiz ilan bilgisi.' });
      return;
    }
    const listing: MarketListing = {
      id: `mkt_${Date.now()}`,
      skinId: String(b.skinId),
      sellerName: String(b.sellerName).slice(0, 24),
      price,
      status: 'satista',
      createdAt: Date.now(),
    };
    serverData.marketListings.unshift(listing);
    saveData();
    broadcastAll('market:update', serverData.marketListings);
    res.json(listing);
  });

  app.post('/api/market/:id/escrow-buy', (req, res) => {
    const idx = serverData.marketListings.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'İlan bulunamadı.' });
      return;
    }
    const result = startEscrowPurchase(
      serverData.marketListings[idx],
      String(req.body?.buyerName || 'Oyuncu'),
      Number(req.body?.buyerCredits ?? 0),
    );
    if (!result.ok || !result.updatedListing) {
      res.status(400).json({ error: result.error });
      return;
    }
    serverData.marketListings[idx] = result.updatedListing;
    saveData();
    broadcastAll('market:update', serverData.marketListings);
    res.json({ listing: result.updatedListing, nextBuyerCredits: result.nextBuyerCredits });
  });

  app.post('/api/market/:id/escrow-confirm', (req, res) => {
    const idx = serverData.marketListings.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'İlan bulunamadı.' });
      return;
    }
    const result = confirmEscrowDelivery(serverData.marketListings[idx]);
    if (!result.ok || !result.updatedListing) {
      res.status(400).json({ error: result.error });
      return;
    }
    serverData.marketListings[idx] = result.updatedListing;
    saveData();
    broadcastAll('market:update', serverData.marketListings);
    res.json({ listing: result.updatedListing, payoutToSeller: result.payoutToSeller });
  });

  app.post('/api/market/:id/escrow-cancel', (req, res) => {
    const idx = serverData.marketListings.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'İlan bulunamadı.' });
      return;
    }
    const result = cancelEscrowOrder(serverData.marketListings[idx]);
    if (!result.ok || !result.updatedListing) {
      res.status(400).json({ error: result.error });
      return;
    }
    serverData.marketListings[idx] = result.updatedListing;
    saveData();
    broadcastAll('market:update', serverData.marketListings);
    res.json({ listing: result.updatedListing, refundToBuyer: result.refundToBuyer });
  });

  app.post('/api/guilds', (req, res) => {
    const b = req.body ?? {};
    const name = String(b.name || '').trim();
    const tag = String(b.tag || '').trim().toUpperCase().slice(0, 4);
    if (!name || !tag) {
      res.status(400).json({ error: 'Klan adı ve etiketi zorunludur.' });
      return;
    }
    const guild: Guild = {
      id: `guild_${Date.now()}`,
      name: name.slice(0, 32),
      tag,
      description: String(b.description || 'Yeni rekabetçi klan.').slice(0, 140),
      wins: 0,
      losses: 0,
      elo: 1200,
      members: [{ name: String(b.leaderName || 'Oyuncu'), role: 'Lider', contribution: 0 }],
    };
    serverData.guilds.unshift(guild);
    saveData();
    broadcastAll('guilds:update', serverData.guilds);
    res.json(guild);
  });

  app.post('/api/guilds/:id/join', (req, res) => {
    const guild = serverData.guilds.find((g) => g.id === req.params.id);
    if (!guild) {
      res.status(404).json({ error: 'Klan bulunamadı.' });
      return;
    }
    const memberName = String(req.body?.playerName || 'Oyuncu');
    if (!guild.members.some((m) => m.name === memberName)) {
      guild.members.push({ name: memberName, role: 'Üye', contribution: 0 });
      saveData();
      broadcastAll('guilds:update', serverData.guilds);
    }
    res.json(guild);
  });

  app.post('/api/guild-wars', (req, res) => {
    const b = req.body ?? {};
    const challenger = String(b.challengerGuild || '');
    const defender = String(b.defenderGuild || '');
    if (!challenger || !defender || challenger === defender) {
      res.status(400).json({ error: 'İki farklı klan seçilmelidir.' });
      return;
    }
    const scoreA = Math.floor(Math.random() * 6) + 11;
    const scoreB = Math.floor(Math.random() * 6) + 11;
    const winner = scoreA >= scoreB ? challenger : defender;
    const war: GuildWar = {
      id: `war_${Date.now()}`,
      challengerGuild: challenger,
      defenderGuild: defender,
      mapId: String(b.mapId || 'dust_fort'),
      scoreA,
      scoreB,
      status: 'tamamlandı',
      winner,
      createdAt: Date.now(),
    };
    serverData.guildWars.unshift(war);
    const gA = serverData.guilds.find((g) => g.name === challenger);
    const gB = serverData.guilds.find((g) => g.name === defender);
    if (gA && gB) {
      if (winner === challenger) {
        gA.wins += 1;
        gA.elo += 25;
        gB.losses += 1;
        gB.elo = Math.max(800, gB.elo - 15);
      } else {
        gB.wins += 1;
        gB.elo += 25;
        gA.losses += 1;
        gA.elo = Math.max(800, gA.elo - 15);
      }
    }
    saveData();
    broadcastAll('guilds:update', serverData.guilds);
    broadcastAll('guild_wars:update', serverData.guildWars);
    res.json(war);
  });

  app.post('/api/matches', (req, res) => {
    const b = req.body ?? {};
    const record: MatchRecord = {
      id: `match_${Date.now()}`,
      mapName: String(b.mapName || 'Tozlu Kale'),
      modeName: String(b.modeName || 'Klasik Karışık'),
      kills: Number(b.kills) || 0,
      deaths: Number(b.deaths) || 0,
      headshots: Number(b.headshots) || 0,
      score: Number(b.score) || 0,
      won: Boolean(b.won),
      svCheatsUsed: Boolean(b.svCheatsUsed),
      playedAt: Date.now(),
    };
    serverData.matchHistory.unshift(record);
    if (serverData.matchHistory.length > 50) {
      serverData.matchHistory = serverData.matchHistory.slice(0, 50);
    }

    const playerName = String(b.playerName || 'Oyuncu');
    const lbEntry = serverData.leaderboard.find((e) => e.name === playerName);
    if (lbEntry) {
      lbEntry.kills += record.kills;
      lbEntry.deaths += record.deaths;
      lbEntry.headshots += record.headshots;
      if (record.won) lbEntry.wins += 1;
      lbEntry.rating += record.won ? 24 : -8;
    } else {
      serverData.leaderboard.push({
        name: playerName,
        kills: record.kills,
        deaths: record.deaths,
        headshots: record.headshots,
        wins: record.won ? 1 : 0,
        rating: 1200 + (record.won ? 35 : 5),
      });
    }
    serverData.leaderboard.sort((a, b) => b.rating - a.rating);
    saveData();
    broadcastAll('leaderboard:update', serverData.leaderboard);
    res.json(record);
  });

  // Downloadable Windows .EXE Launcher & Web Panel Bridge Generator
  app.get('/api/launcher/download', (req, res) => {
    const roomCode = String(req.query.room || 'TR1001').toUpperCase();
    const hostUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;

    const launcherBat = `@echo off
title Piksel Vurus - Masaustu Baslatici & Web Panel Koprusu
color 0E
echo ============================================================
echo   PIKSEL VURUS - 3D PIKSEL COK OYUNCULU FPS BASLATICI
echo ============================================================
echo.
echo [1/3] Sunucu Adresi: ${hostUrl}
echo [2/3] Bagli Oda Kodu: ${roomCode}
echo [3/3] Web Kontrol Paneli ve 3D Oyun Istemcisi aciliyor...
echo.
start "" "${hostUrl}/?panel=1&room=${roomCode}"
timeout /t 1 /nobreak >nul
start "" msedge --app="${hostUrl}/?autostart=1&room=${roomCode}&exe=1" 2>nul || start "" chrome --app="${hostUrl}/?autostart=1&room=${roomCode}&exe=1" 2>nul || start "" "${hostUrl}/?autostart=1&room=${roomCode}&exe=1"
echo.
echo Kopru aktif! Pencereyi kapatabilirsiniz.
pause
`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="PikselVurus_Baslatici_${roomCode}.bat"`);
    res.send(launcherBat);
  });

  app.get('/api/launcher/electron-kit', (req, res) => {
    const roomCode = String(req.query.room || 'TR1001').toUpperCase();
    const hostUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;

    const electronMain = `// Piksel Vurus - Electron Windows .EXE Paketi (main.js)
// Kurulum: npm init -y && npm install electron electron-builder
// Derleme (.exe): npx electron-builder --win portable
const { app, BrowserWindow } = require('electron');

const SERVER_URL = '${hostUrl}';
const ROOM_CODE = '${roomCode}';

function createWindows() {
  // 1. Web Kontrol Paneli Penceresi
  const panelWin = new BrowserWindow({
    width: 1180,
    height: 780,
    title: 'Piksel Vurus — Web Kontrol Paneli',
    backgroundColor: '#0b0e14',
  });
  panelWin.loadURL(\`\${SERVER_URL}/?panel=1&room=\${ROOM_CODE}&exe=1\`);

  // 2. 3D Pixel FPS Oyun Penceresi
  const gameWin = new BrowserWindow({
    width: 1440,
    height: 900,
    title: 'Piksel Vurus 3D FPS',
    backgroundColor: '#0b0e14',
  });
  gameWin.loadURL(\`\${SERVER_URL}/?autostart=1&room=\${ROOM_CODE}&exe=1\`);
}

app.whenReady().then(createWindows);
`;
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Content-Disposition', `attachment; filename="piksel_vurus_exe_main_${roomCode}.js"`);
    res.send(electronMain);
  });

  const distDir = path.join(__dirname, 'dist');
  const useProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (useProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Piksel Vurus sunucusu http://0.0.0.0:${PORT} uzerinde calisiyor`);
  });
}

startServer();
