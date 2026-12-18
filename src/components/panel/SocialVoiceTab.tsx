import React, { useState } from 'react';
import { Check, MessageSquare, Mic, MicOff, Send, UserPlus, Users, X } from 'lucide-react';
import type { ChatMessage, FriendEntry, FriendRequest } from '../../shared/types';

interface SocialVoiceTabProps {
  playerName: string;
  roomCode: string;
  friends: FriendEntry[];
  friendRequests: FriendRequest[];
  chats: ChatMessage[];
  micEnabled: boolean;
  voiceSpeaking: boolean;
  onAddFriend: (name: string) => void;
  onRespondRequest: (reqId: string, accept: boolean) => void;
  onInviteToParty: (friendId: string) => void;
  onJoinFriendRoom: (roomCode: string) => void;
  onSendChat: (channel: string, text: string) => void;
  onToggleMic: () => void;
}

export const SocialVoiceTab: React.FC<SocialVoiceTabProps> = ({
  roomCode,
  friends,
  friendRequests,
  chats,
  micEnabled,
  voiceSpeaking,
  onAddFriend,
  onRespondRequest,
  onInviteToParty,
  onJoinFriendRoom,
  onSendChat,
  onToggleMic,
}) => {
  const [newFriendName, setNewFriendName] = useState('');
  const [activeChannel, setActiveChannel] = useState<'genel' | 'parti' | string>('genel');
  const [chatText, setChatText] = useState('');

  const partyMembers = friends.filter((f) => f.inParty);
  const visibleMessages = chats.filter((c) => c.channel === activeChannel);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(activeChannel, chatText.trim());
    setChatText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Friends, Requests, Party & Voice Chat Controls */}
      <div className="space-y-4">
        {/* Voice Chat Card */}
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-slate-100">
              Oyun İçi &amp; Lobi Sesli Sohbet
            </h3>
            <span className="font-mono-num text-xs text-sky-400">Oda {roomCode}</span>
          </div>
          <p className="text-xs text-slate-400">
            Mikrofonu etkinleştirin veya oyun içinde <kbd className="px-1.5 py-0.5 bg-slate-800 rounded">V</kbd> tuşuyla bas-konuş yapın. Ses paketleri WebSocket üzerinden odadaki arkadaşlarınıza aktarılır.
          </p>
          <button
            type="button"
            onClick={onToggleMic}
            className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold cursor-pointer ${
              micEnabled
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>
              {micEnabled
                ? voiceSpeaking
                  ? 'Mikrofon Açık (Ses İletiliyor)'
                  : 'Mikrofon Açık (Kapatmak için Tıkla)'
                : 'Sesli Sohbeti / Mikrofonu Aç'}
            </span>
          </button>
        </div>

        {/* Add Friend & Requests */}
        <div className="bg-[#141923] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-display font-bold text-slate-100 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-amber-400" />
            <span>Arkadaş Ekle &amp; İstekler</span>
          </h3>

          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Arkadaş Kullanıcı Adı"
              placeholder="Kullanıcı adı yaz..."
              value={newFriendName}
              onChange={(e) => setNewFriendName(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#0d1017] border border-slate-700 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                if (newFriendName.trim()) {
                  onAddFriend(newFriendName.trim());
                  setNewFriendName('');
                }
              }}
              className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
            >
              Ekle
            </button>
          </div>

          {friendRequests.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-xs text-slate-400">Gelen Arkadaşlık İstekleri</div>
              {friendRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between p-2.5 rounded bg-[#0d1017] border border-slate-800 text-xs"
                >
                  <span className="font-semibold text-slate-200">{req.fromName}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`${req.fromName} isteğini kabul et`}
                      onClick={() => onRespondRequest(req.id, true)}
                      className="p-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`${req.fromName} isteğini reddet`}
                      onClick={() => onRespondRequest(req.id, false)}
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Friends & Party List */}
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Arkadaşlar ({friends.length})</span>
              <span className="text-sky-400">Parti: {partyMembers.length + 1} Oyuncu</span>
            </div>
            {friends.map((fr) => (
              <div
                key={fr.id}
                className="p-2.5 rounded-lg bg-[#0d1017] border border-slate-800 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-100">{fr.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {fr.status}
                    {fr.roomCode ? ` · Oda ${fr.roomCode}` : ''}
                    {fr.inParty ? ' · Partide' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveChannel(`dm_${fr.name}`)}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    Mesaj
                  </button>
                  <button
                    type="button"
                    onClick={() => onInviteToParty(fr.id)}
                    className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                  >
                    {fr.inParty ? 'Partide' : 'Partiye Davet Et'}
                  </button>
                  {fr.roomCode && (
                    <button
                      type="button"
                      onClick={() => onJoinFriendRoom(fr.roomCode!)}
                      className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold cursor-pointer"
                    >
                      Katıl
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Dedicated Chat Tab (Genel, Parti, Özel DM) */}
      <div className="lg:col-span-2 bg-[#141923] border border-slate-800 rounded-xl p-5 flex flex-col min-h-[460px]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
          <h3 className="text-base font-display font-bold text-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-400" />
            <span>Özel Sohbet &amp; Parti Mesajlaşması</span>
          </h3>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveChannel('genel')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeChannel === 'genel'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0d1017] text-slate-300'
              }`}
            >
              Genel Sohbet
            </button>
            <button
              type="button"
              onClick={() => setActiveChannel('parti')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                activeChannel === 'parti'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0d1017] text-slate-300'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Parti ({partyMembers.length + 1})</span>
            </button>
            {friends.map((fr) => {
              const ch = `dm_${fr.name}`;
              return (
                <button
                  key={fr.id}
                  type="button"
                  onClick={() => setActiveChannel(ch)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    activeChannel === ch
                      ? 'bg-sky-600 text-white'
                      : 'bg-[#0d1017] text-slate-400'
                  }`}
                >
                  @{fr.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 bg-[#0d1017] border border-slate-800 rounded-lg p-4 overflow-y-auto space-y-2.5 mb-4">
          {visibleMessages.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-12">
              Bu kanalda henüz mesaj yok. İlk mesajı gönderin!
            </div>
          ) : (
            visibleMessages.map((msg) => (
              <div key={msg.id} className="text-sm">
                <span className="font-semibold text-amber-400">{msg.sender}</span>
                <span className="text-slate-500 text-xs mx-2">
                  {new Date(msg.timestamp).toLocaleTimeString('tr-TR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span className="text-slate-200">{msg.text}</span>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            aria-label="Mesaj yaz"
            placeholder={`${activeChannel.startsWith('dm_') ? activeChannel.slice(3) + ' kişisine' : activeChannel} mesaj yaz...`}
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0d1017] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Gönder</span>
          </button>
        </form>
      </div>
    </div>
  );
};
