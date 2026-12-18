import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Hammer,
  Play,
  Server,
  ShoppingBag,
  Swords,
  User,
  Users,
} from 'lucide-react';
import type {
  AchievementBadge,
  ChatMessage,
  CustomGameMode,
  FriendEntry,
  FriendRequest,
  GameModeId,
  Guild,
  GuildWar,
  MarketListing,
  MatchRecord,
  PlayerProfile,
  QuestItem,
  RoomState,
  ServerSettings,
} from '../shared/types';
import { GuildsLeaderboardTab } from './panel/GuildsLeaderboardTab';
import { ModEditorCommunityTab } from './panel/ModEditorCommunityTab';
import { ProfileTab } from './panel/ProfileTab';
import { QuestsEventsTab } from './panel/QuestsEventsTab';
import { ServerPanelTab } from './panel/ServerPanelTab';
import { ShopMarketTab } from './panel/ShopMarketTab';
import { SocialVoiceTab } from './panel/SocialVoiceTab';

export type PanelTabId =
  | 'sunucu'
  | 'magaza'
  | 'modlar'
  | 'gorevler'
  | 'klanlar'
  | 'sosyal'
  | 'profil';

interface WebPanelHubProps {
  isStandalonePanel: boolean;
  rooms: RoomState[];
  activeRoom: RoomState;
  profile: PlayerProfile;
  customModes: CustomGameMode[];
  marketListings: MarketListing[];
  quests: QuestItem[];
  achievements: AchievementBadge[];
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
  friends: FriendEntry[];
  friendRequests: FriendRequest[];
  chats: ChatMessage[];
  micEnabled: boolean;
  voiceSpeaking: boolean;
  onReturnToGame: () => void;
  onReturnToTitle: () => void;
  onCreateRoom: (payload: { name: string; mapId: string; modeId: GameModeId }) => void;
  onJoinRoom: (code: string) => void;
  onUpdateRoom: (patch: { mapId?: string; modeId?: GameModeId; settings?: Partial<ServerSettings> }) => void;
  onFinishMatchEarly: () => void;
  onBuySkin: (skinId: string) => void;
  onEquipSkin: (skinId: string) => void;
  onListSkinOnMarket: (skinId: string, price: number) => void;
  onEscrowBuy: (listingId: string) => void;
  onEscrowConfirm: (listingId: string) => void;
  onEscrowCancel: (listingId: string) => void;
  onCreateCustomMode: (payload: Omit<CustomGameMode, 'id' | 'ratings' | 'avgRating' | 'plays' | 'createdAt'>) => void;
  onRateCustomMode: (modeId: string, stars: number) => void;
  onPlayCustomMode: (mode: CustomGameMode) => void;
  onClaimQuest: (questId: string) => void;
  onJoinEvent: (mapId: string, modeId: GameModeId) => void;
  onCreateGuild: (payload: { name: string; tag: string; description: string }) => void;
  onJoinGuild: (guildId: string) => void;
  onStartGuildWar: (challengerGuild: string, defenderGuild: string, mapId: string) => void;
  onAddFriend: (name: string) => void;
  onRespondFriendRequest: (reqId: string, accept: boolean) => void;
  onInviteToParty: (friendId: string) => void;
  onSendChat: (channel: string, text: string) => void;
  onToggleMic: () => void;
  onUpdatePlayerName: (name: string) => void;
}

const TABS: Array<{ id: PanelTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'sunucu', label: 'Sunucu & Web Paneli', icon: Server },
  { id: 'magaza', label: 'Mağaza & Pazar Yeri', icon: ShoppingBag },
  { id: 'modlar', label: 'Mod Editörü & Topluluk', icon: Hammer },
  { id: 'gorevler', label: 'Görevler & Takvim', icon: Calendar },
  { id: 'klanlar', label: 'Klanlar & Sıralama', icon: Swords },
  { id: 'sosyal', label: 'Sosyal & Sesli Sohbet', icon: Users },
  { id: 'profil', label: 'Profil & Başarımlar', icon: User },
];

export const WebPanelHub: React.FC<WebPanelHubProps> = (props) => {
  const [activeTab, setActiveTab] = useState<PanelTabId>('sunucu');

  return (
    <div className="fixed inset-0 z-20 bg-[#0b0e14]/96 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Control Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="text-xs font-semibold text-amber-400">
              PİKSEL VURUŞ · WEB KONTROL PANELİ {props.isStandalonePanel ? '(BAĞIMSIZ PANEL MODU)' : ''}
            </div>
            <h1 className="text-2xl font-display font-bold text-slate-100">
              Sunucu Yönetimi, Mağaza ve Topluluk Merkezi
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-2 rounded-lg bg-[#141923] border border-slate-800 text-xs font-mono-num text-amber-400 font-bold">
              {props.profile.credits} Kredi
            </div>
            {!props.isStandalonePanel && (
              <>
                <button
                  type="button"
                  onClick={props.onReturnToTitle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Ana Ekran</span>
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={props.onReturnToGame}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>3D Oyuna Dön</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-[#141923] border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Tab View */}
        {activeTab === 'sunucu' && (
          <ServerPanelTab
            rooms={props.rooms}
            activeRoom={props.activeRoom}
            customModes={props.customModes}
            playerName={props.profile.name}
            onCreateRoom={props.onCreateRoom}
            onJoinRoom={props.onJoinRoom}
            onUpdateRoom={props.onUpdateRoom}
            onLaunchGame={props.onReturnToGame}
            onFinishMatchEarly={props.onFinishMatchEarly}
          />
        )}

        {activeTab === 'magaza' && (
          <ShopMarketTab
            profile={props.profile}
            marketListings={props.marketListings}
            onBuySkin={props.onBuySkin}
            onEquipSkin={props.onEquipSkin}
            onListSkinOnMarket={props.onListSkinOnMarket}
            onEscrowBuy={props.onEscrowBuy}
            onEscrowConfirm={props.onEscrowConfirm}
            onEscrowCancel={props.onEscrowCancel}
          />
        )}

        {activeTab === 'modlar' && (
          <ModEditorCommunityTab
            customModes={props.customModes}
            playerName={props.profile.name}
            onCreateMode={props.onCreateCustomMode}
            onRateMode={props.onRateCustomMode}
            onPlayCustomMode={(m) => {
              props.onPlayCustomMode(m);
              if (!props.isStandalonePanel) props.onReturnToGame();
            }}
          />
        )}

        {activeTab === 'gorevler' && (
          <QuestsEventsTab
            quests={props.quests}
            onClaimQuest={props.onClaimQuest}
            onJoinEvent={(mapId, modeId) => {
              props.onJoinEvent(mapId, modeId);
              if (!props.isStandalonePanel) props.onReturnToGame();
            }}
          />
        )}

        {activeTab === 'klanlar' && (
          <GuildsLeaderboardTab
            guilds={props.guilds}
            guildWars={props.guildWars}
            leaderboard={props.leaderboard}
            matchHistory={props.matchHistory}
            playerName={props.profile.name}
            playerGuildId={props.profile.guildId}
            onCreateGuild={props.onCreateGuild}
            onJoinGuild={props.onJoinGuild}
            onStartGuildWar={props.onStartGuildWar}
          />
        )}

        {activeTab === 'sosyal' && (
          <SocialVoiceTab
            playerName={props.profile.name}
            roomCode={props.activeRoom.code}
            friends={props.friends}
            friendRequests={props.friendRequests}
            chats={props.chats}
            micEnabled={props.micEnabled}
            voiceSpeaking={props.voiceSpeaking}
            onAddFriend={props.onAddFriend}
            onRespondRequest={props.onRespondFriendRequest}
            onInviteToParty={props.onInviteToParty}
            onJoinFriendRoom={props.onJoinRoom}
            onSendChat={props.onSendChat}
            onToggleMic={props.onToggleMic}
          />
        )}

        {activeTab === 'profil' && (
          <ProfileTab
            profile={props.profile}
            achievements={props.achievements}
            guilds={props.guilds}
            onUpdateName={props.onUpdatePlayerName}
          />
        )}
      </div>
    </div>
  );
};
