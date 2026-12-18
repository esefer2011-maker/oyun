export type WeaponId =
  | 'deagle'
  | 'ak47'
  | 'ssg08'
  | 'awp'
  | 'm4a1'
  | 'he_grenade';

export type StandardModeId =
  | 'classic'
  | 'only_deagle'
  | 'only_ak47'
  | 'only_ssg08'
  | 'only_awp'
  | 'only_m4a1';

export type FunModeId =
  | 'fun_bigger_head'
  | 'fun_wallhack'
  | 'fun_he_grenade';

export type GameModeId = StandardModeId | FunModeId | `custom_${string}`;

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: 'tabanca' | 'tüfek' | 'keskin' | 'bomba';
  damage: number;
  headshotMult: number;
  fireIntervalMs: number;
  magSize: number;
  reserveAmmo: number;
  reloadMs: number;
  spread: number;
  range: number;
  zoomFov?: number;
  isExplosive?: boolean;
  explosionRadius?: number;
  description: string;
}

export interface WeaponSkin {
  id: string;
  name: string;
  rarity: 'Sıradan' | 'Nadir' | 'Destansı' | 'Efsanevi';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  roughness: number;
  metalness: number;
  emissive?: string;
  price: number;
  description: string;
}

export interface MapObstacle {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: 'wall' | 'crate' | 'pillar' | 'platform' | 'ramp' | 'accent';
}

export interface GameMapSpec {
  id: string;
  name: string;
  subtitle: string;
  theme: string;
  skyColor: string;
  fogColor: string;
  groundColor: string;
  groundGridColor: string;
  wallColor: string;
  crateColor: string;
  accentColor: string;
  sunColor: string;
  hemiSky: string;
  hemiGround: string;
  arenaRadius: number;
  spawnPoints: Array<{ x: number; y: number; z: number; yaw: number }>;
  obstacles: MapObstacle[];
}

export interface ServerSettings {
  sv_cheats: 0 | 1;
  cheat_aimbot: boolean;
  cheat_esp: boolean;
  cheat_triggerbot: boolean;
  anti_cheat: boolean;
  mp_maxplayers: number;
  mp_roundtime: number;
  mp_friendlyfire: boolean;
  sv_gravity: number;
  mp_respawn_delay: number;
  mp_headshot_multiplier: number;
  mp_infinite_ammo: boolean;
  mp_bot_count: number;
  sv_tickrate: 64 | 128;
}

export interface CustomGameMode {
  id: string;
  name: string;
  author: string;
  description: string;
  allowedWeapons: WeaponId[];
  headScale: number;
  wallhackEnabled: boolean;
  gravity: number;
  moveSpeedMult: number;
  playerHp: number;
  infiniteAmmo: boolean;
  ratings: number[];
  avgRating: number;
  plays: number;
  createdAt: number;
}

export interface RoomPlayer {
  id: string;
  name: string;
  team: 'alfa' | 'beta';
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  isBot: boolean;
  isHost: boolean;
  skinId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  voiceSpeaking?: boolean;
}

export interface RoomState {
  id: string;
  code: string;
  name: string;
  hostName: string;
  mapId: string;
  modeId: GameModeId;
  customMode?: CustomGameMode;
  settings: ServerSettings;
  status: 'lobide' | 'oyunda' | 'bitti';
  timeRemainingSec: number;
  players: RoomPlayer[];
  antiCheatBlocks: number;
  exeBridgeConnected: boolean;
  createdAt: number;
  votes: Record<string, number>;
}

export interface MarketListing {
  id: string;
  skinId: string;
  sellerName: string;
  price: number;
  status: 'satista' | 'emanette' | 'tamamlandi' | 'iptal';
  buyerName?: string;
  escrowLockedAmount?: number;
  createdAt: number;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  period: 'günlük' | 'haftalık';
  metric: 'kills' | 'headshots' | 'matches' | 'grenadeKills' | 'wins';
  target: number;
  progress: number;
  rewardCredits: number;
  claimed: boolean;
}

export interface AchievementBadge {
  id: string;
  name: string;
  description: string;
  badgeColor: string;
  metric: 'kills' | 'headshots' | 'wins' | 'skins' | 'customModes' | 'guildWars';
  target: number;
  unlocked: boolean;
}

export interface GuildMember {
  name: string;
  role: 'Lider' | 'Subay' | 'Üye';
  contribution: number;
}

export interface GuildWar {
  id: string;
  challengerGuild: string;
  defenderGuild: string;
  mapId: string;
  scoreA: number;
  scoreB: number;
  status: 'aktif' | 'tamamlandı';
  winner?: string;
  createdAt: number;
}

export interface Guild {
  id: string;
  name: string;
  tag: string;
  description: string;
  wins: number;
  losses: number;
  elo: number;
  members: GuildMember[];
}

export interface FriendEntry {
  id: string;
  name: string;
  status: 'çevrimiçi' | 'oyunda' | 'çevrimdışı';
  roomCode?: string;
  inParty: boolean;
}

export interface FriendRequest {
  id: string;
  fromName: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  channel: string; // 'genel' | 'parti' | `dm_${name}` | `oda_${code}`
  sender: string;
  text: string;
  timestamp: number;
}

export interface MatchRecord {
  id: string;
  mapName: string;
  modeName: string;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  won: boolean;
  svCheatsUsed: boolean;
  playedAt: number;
}

export interface EventCalendarItem {
  id: string;
  title: string;
  dayLabel: string;
  timeRange: string;
  modeId: GameModeId;
  mapId: string;
  rewardText: string;
  type: 'günlük' | 'haftalık';
}

export interface PlayerProfile {
  name: string;
  level: number;
  xp: number;
  credits: number;
  equippedSkinId: string;
  ownedSkins: string[];
  stats: {
    kills: number;
    deaths: number;
    headshots: number;
    shotsFired: number;
    shotsHit: number;
    matchesPlayed: number;
    wins: number;
    grenadeKills: number;
  };
  guildId: string | null;
}

export interface KillFeedItem {
  id: string;
  killer: string;
  victim: string;
  weaponName: string;
  headshot: boolean;
  timestamp: number;
}
