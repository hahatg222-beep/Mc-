import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Globe2,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { loadFriendProfile } from '../game/friendsStore';
import { GameMode, RoomInfoSnapshot } from '../game/types';
import { FriendsSection } from './FriendsSection';

interface RoomModalProps {
  room: RoomInfoSnapshot;
  defaultMode: GameMode;
  pendingJoinCode?: string | null;
  onCreateRoom: (playerName: string, mode: GameMode) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string, targetId?: string | null) => void;
  onToggleMic: () => void;
  onToggleMicMute: () => void;
  onClose: () => void;
}

const NAME_STORAGE_KEY = 'khoi_mp_name';

function loadSavedName(fallback: string): string {
  try {
    const raw = localStorage.getItem(NAME_STORAGE_KEY)?.trim();
    if (raw) return raw.slice(0, 18);
  } catch {
    // ignore storage errors
  }
  return fallback || 'Steve';
}

export function RoomModal({
  room,
  defaultMode,
  pendingJoinCode,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendChat,
  onToggleMic,
  onToggleMicMute,
  onClose,
}: RoomModalProps) {
  const [modalTab, setModalTab] = useState<'room' | 'friends'>('room');
  const [playerName, setPlayerName] = useState(() => loadFriendProfile(room.playerName || 'Steve').name || loadSavedName(room.playerName || 'Steve'));
  const [selectedMode, setSelectedMode] = useState<GameMode>(defaultMode);
  const [joinCode, setJoinCode] = useState(() => (pendingJoinCode || '').toUpperCase().slice(0, 8));
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [chatText, setChatText] = useState('');
  const [chatTargetId, setChatTargetId] = useState<string>('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (pendingJoinCode && !room.connected) {
      setJoinCode(pendingJoinCode.toUpperCase().slice(0, 8));
    }
  }, [pendingJoinCode, room.connected]);

  useEffect(() => {
    if (chatTargetId && !room.peers.some((p) => p.id === chatTargetId && p.id !== room.playerId)) {
      setChatTargetId('');
    }
  }, [chatTargetId, room.peers, room.playerId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [room.chatMessages.length]);

  const persistName = (val: string) => {
    const clean = val.slice(0, 18);
    setPlayerName(clean);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, clean.trim() || 'Steve');
    } catch {
      // ignore storage errors
    }
  };

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedType(kind);
        setTimeout(() => setCopiedType(null), 1800);
      }
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  const inviteUrl =
    typeof window !== 'undefined' && room.roomCode
      ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room.roomCode)}`
      : '';

  const effectiveName = playerName.trim() || 'Steve';
  const otherPeers = room.peers.filter((p) => p.id !== room.playerId);
  const visibleMessages = (room.chatMessages ?? []).filter(
    (msg) => !msg.isPrivate || msg.senderId === room.playerId || msg.targetId === room.playerId
  );

  const handleSubmitChat = () => {
    const clean = chatText.trim();
    if (!clean || room.reconnecting) return;
    onSendChat(clean, chatTargetId || null);
    setChatText('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-black/60">
      <div
        className="mc-panel w-full max-w-md p-4 sm:p-5 flex flex-col gap-3 max-h-[94dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Phòng chơi cùng bạn bè"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#2d5a1c]" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#1f1c17]">
              Chơi cùng bạn bè
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="mc-btn w-8 h-8 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#4b4439] leading-relaxed">
          Tạo phòng hoặc nhập mã phòng để chơi chung thế giới qua bất kỳ mạng Internet nào (Wi-Fi, 4G/5G).
        </p>

        {room.error && (
          <div
            role="alert"
            className="px-3 py-2 bg-[#5a1c1c] border-2 border-[#a83228] text-xs font-semibold text-[#ffe8e6]"
          >
            {room.error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="room-modal-tab-room"
            onClick={() => setModalTab('room')}
            className={`py-1.5 text-xs font-bold cursor-pointer ${
              modalTab === 'room' ? 'mc-btn-pe-green' : 'mc-btn-pe'
            }`}
          >
            Phòng chơi ({room.peers.length})
          </button>
          <button
            type="button"
            data-testid="room-modal-tab-friends"
            onClick={() => setModalTab('friends')}
            className={`py-1.5 text-xs font-bold cursor-pointer ${
              modalTab === 'friends' ? 'mc-btn-pe-green' : 'mc-btn-pe'
            }`}
          >
            Kết bạn &amp; Hồ sơ
          </button>
        </div>

        {modalTab === 'friends' ? (
          <FriendsSection
            currentPlayerName={effectiveName}
            currentPlayerId={room.playerId}
            peers={room.peers}
            roomConnected={room.connected}
            onProfileUpdated={(p) => persistName(p.name)}
            onGreetPeer={(fr) => {
              if (room.connected) {
                const targetPeer = room.peers.find((p) => p.name.toLowerCase() === fr.name.toLowerCase());
                onSendChat(`👋 Chào ${fr.name} nha!`, targetPeer?.id ?? null);
              }
            }}
          />
        ) : room.connected && room.roomCode ? (
          <div className="flex flex-col gap-3">
            {/* Active room code card */}
            <div className="mc-panel-dark p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#cfc6b4]">
                  Mã phòng trực tuyến
                </span>
                <span className={`text-[11px] font-bold flex items-center gap-1 ${room.reconnecting ? 'text-[#ffd966]' : 'text-[#9be870]'}`}>
                  <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {room.reconnecting ? 'Đang kết nối lại...' : 'Đang kết nối'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid="room-code-display"
                  className="font-display text-2xl font-bold tracking-[0.22em] text-[#ffe27a] select-all"
                >
                  {room.roomCode}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyText(room.roomCode || '', 'code')}
                    className="mc-btn px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-[#7be06b]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedType === 'code' ? 'Đã chép' : 'Chép mã'}
                  </button>
                  {inviteUrl && (
                    <button
                      type="button"
                      onClick={() => void copyText(inviteUrl, 'link')}
                      className="mc-btn-amber px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedType === 'link' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                      {copiedType === 'link' ? 'Đã chép' : 'Link mời'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Peers list */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#3b342b]">
                Người chơi trong phòng ({room.peers.length})
              </span>
              <div className="flex flex-col gap-1 max-h-36 overflow-y-auto">
                {room.peers.map((peer) => {
                  const isMe = peer.id === room.playerId;
                  const voiceState = room.voicePeers?.[peer.id];
                  const isSpeaking = Boolean(voiceState?.enabled && !voiceState.muted && voiceState.speaking);
                  const isMicOn = Boolean(voiceState?.enabled);
                  return (
                    <div
                      key={peer.id}
                      className={`mc-panel-dark px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs text-[#f7f0e2] ${
                        isSpeaking ? 'ring-1 ring-[#7be06b]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {peer.isHost && (
                          <Crown className="w-3.5 h-3.5 text-[#ffd952] shrink-0" aria-label="Chủ phòng" />
                        )}
                        <span className="font-semibold truncate">
                          {peer.name}
                          {isMe ? ' (Bạn)' : ''}
                        </span>
                        {isMicOn && (
                          <span
                            title={voiceState?.muted ? 'Đang tắt tiếng micro' : isSpeaking ? 'Đang nói' : 'Micro đang bật'}
                            className={`shrink-0 ${
                              voiceState?.muted
                                ? 'text-[#d98880]'
                                : isSpeaking
                                  ? 'text-[#7be06b]'
                                  : 'text-[#cfc6b4]'
                            }`}
                          >
                            {voiceState?.muted ? (
                              <MicOff className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <Mic className="w-3 h-3" aria-hidden="true" />
                            )}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => setChatTargetId(peer.id)}
                            title={`Nhắn riêng cho ${peer.name}`}
                            className={`px-1.5 py-0.5 text-[10px] font-bold border flex items-center gap-0.5 cursor-pointer ${
                              chatTargetId === peer.id
                                ? 'bg-[#6b4d1b] border-[#ffd966] text-[#ffe27a]'
                                : 'bg-[#342f28] border-[#756a58] text-[#e8dec8]'
                            }`}
                          >
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            Riêng
                          </button>
                        )}
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 border ${
                            peer.dimension === 'nether'
                              ? 'bg-[#5c1c1c] border-[#b03c2c] text-[#ffb8a8]'
                              : 'bg-[#2a4a24] border-[#528c44] text-[#c7f5b8]'
                          }`}
                        >
                          {peer.dimension === 'nether' ? 'Địa ngục' : 'Thế giới'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Voice Mic controls */}
            <div className="mc-panel-dark p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#f7f0e2]">
                  {room.micEnabled ? (
                    <Mic className={`w-3.5 h-3.5 ${room.micMuted ? 'text-[#e5989b]' : 'text-[#9be870]'}`} aria-hidden="true" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5 text-[#a89f8d]" aria-hidden="true" />
                  )}
                  <span>
                    Trò chuyện giọng nói
                    {room.micEnabled ? (room.micMuted ? ' · Đã tắt tiếng' : ' · Đang bật') : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {room.micEnabled && (
                    <button
                      type="button"
                      data-testid="voice-mute-btn"
                      onClick={onToggleMicMute}
                      className="mc-btn px-2 py-1 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {room.micMuted ? <VolumeX className="w-3.5 h-3.5 text-[#f2a29c]" /> : <Volume2 className="w-3.5 h-3.5 text-[#9be870]" />}
                      {room.micMuted ? 'Mở tiếng' : 'Tắt tiếng'}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="voice-toggle-btn"
                    onClick={onToggleMic}
                    disabled={Boolean(room.reconnecting)}
                    className={`px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      room.micEnabled ? 'mc-btn bg-[#8c2c24] text-white' : 'mc-btn-green'
                    }`}
                  >
                    {room.micEnabled ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {room.micEnabled ? 'Tắt mic' : 'Bật mic'}
                  </button>
                </div>
              </div>
              {room.voiceError && (
                <p role="alert" className="text-[11px] text-[#ffc2bc] bg-[#4a1c1c] border border-[#a83228] px-2 py-1">
                  {room.voiceError}
                </p>
              )}
            </div>

            {/* Room chat & private DM */}
            <div className="mc-panel-dark p-2.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#f7f0e2]">
                  <MessageSquare className="w-3.5 h-3.5 text-[#ffd966]" aria-hidden="true" />
                  <span>Nhắn tin trong phòng</span>
                </div>
                <select
                  data-testid="chat-target-select"
                  aria-label="Chọn người nhận tin nhắn"
                  value={chatTargetId}
                  onChange={(e) => setChatTargetId(e.target.value)}
                  className="bg-[#181512] border border-[#756a58] text-[11px] font-semibold text-[#ffe27a] px-2 py-0.5 max-w-[160px] focus:outline-none focus:border-[#ffd966]"
                >
                  <option value="">Cả phòng</option>
                  {otherPeers.map((peer) => (
                    <option key={peer.id} value={peer.id}>
                      Riêng: {peer.name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                ref={chatScrollRef}
                data-testid="room-chat-list"
                className="bg-[#181512] border border-[#4e463a] p-2 h-32 overflow-y-auto flex flex-col gap-1.5 text-xs"
              >
                {visibleMessages.length === 0 ? (
                  <p className="text-[11px] text-[#8f8678] italic">
                    Chưa có tin nhắn nào. Chọn &ldquo;Riêng&rdquo; để nhắn tin mật với một bạn.
                  </p>
                ) : (
                  visibleMessages.map((msg) => {
                    const isMine = msg.senderId === room.playerId;
                    const peerLabel = msg.isPrivate
                      ? isMine
                        ? `Riêng → ${msg.targetName || 'Bạn bè'}`
                        : `Riêng từ ${msg.senderName}`
                      : isMine
                        ? 'Bạn'
                        : msg.senderName;
                    return (
                      <div
                        key={msg.id}
                        className={`px-2 py-1 border ${
                          msg.isPrivate
                            ? 'bg-[#362614] border-[#b0863a] text-[#ffe9b5]'
                            : isMine
                              ? 'bg-[#22321e] border-[#4e7a40] text-[#e8f7e3]'
                              : 'bg-[#26221c] border-[#52493d] text-[#f2ebdc]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] opacity-85 mb-0.5">
                          <span className="font-bold flex items-center gap-1 truncate">
                            {msg.isPrivate && <Lock className="w-2.5 h-2.5 shrink-0 text-[#ffd966]" aria-hidden="true" />}
                            {peerLabel}
                          </span>
                          <span className="shrink-0">
                            {new Date(msg.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="break-words leading-snug">{msg.text}</p>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  data-testid="room-chat-input"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value.slice(0, 300))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSubmitChat();
                    }
                  }}
                  maxLength={300}
                  disabled={Boolean(room.reconnecting)}
                  placeholder={
                    chatTargetId
                      ? `Nhắn riêng cho ${otherPeers.find((p) => p.id === chatTargetId)?.name || 'bạn'}...`
                      : 'Nhập tin nhắn cho cả phòng...'
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#181512] border border-[#756a58] text-[#faf5e8] placeholder:text-[#8f8678] focus:outline-none focus:border-[#ffd966] disabled:opacity-50"
                />
                <button
                  type="button"
                  data-testid="room-chat-send-btn"
                  onClick={handleSubmitChat}
                  disabled={Boolean(room.reconnecting) || !chatText.trim()}
                  className="mc-btn-amber px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Gửi
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="mc-btn bg-[#8c2c24] text-white font-semibold py-2 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Rời phòng
              </button>
              <button
                type="button"
                onClick={onClose}
                className="mc-btn-green font-display font-bold py-2 text-sm cursor-pointer"
              >
                Tiếp tục chơi
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Player display name */}
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[#3b342b]">Tên hiển thị của bạn</span>
              <input
                type="text"
                value={playerName}
                onChange={(e) => persistName(e.target.value)}
                maxLength={18}
                placeholder="Steve"
                className="px-3 py-1.5 text-sm font-semibold bg-[#1f1c18] border-2 border-[#756a58] text-[#faf5e8] placeholder:text-[#9c9282] focus:outline-none focus:border-[#ffd966]"
              />
            </label>

            {/* Create room */}
            <div className="mc-panel-dark p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#f7f0e2]">Tạo phòng mới</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedMode('survival')}
                    className={`px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                      selectedMode === 'survival' ? 'bg-[#4f7d32] text-white' : 'bg-[#342f28] text-[#cfc6b4]'
                    }`}
                  >
                    Sinh tồn
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMode('creative')}
                    className={`px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                      selectedMode === 'creative' ? 'bg-[#9b6b21] text-white' : 'bg-[#342f28] text-[#cfc6b4]'
                    }`}
                  >
                    Sáng tạo
                  </button>
                </div>
              </div>
              <button
                type="button"
                data-testid="create-room-btn"
                onClick={() => onCreateRoom(effectiveName, selectedMode)}
                className="mc-btn-green font-display font-bold py-2 text-sm cursor-pointer"
              >
                Tạo phòng & Lấy mã mời
              </button>
            </div>

            {/* Join room */}
            <div className="mc-panel-dark p-3 flex flex-col gap-2">
              <span className="text-xs font-bold text-[#f7f0e2]">Vào phòng của bạn bè</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="join-room-input"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                  placeholder="Nhập mã phòng (VD: AB12CD)"
                  maxLength={8}
                  className="flex-1 min-w-0 px-3 py-1.5 text-sm font-display font-bold tracking-widest uppercase bg-[#181512] border-2 border-[#756a58] text-[#ffe27a] placeholder:text-[#8f8678] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-[#ffd966]"
                />
                <button
                  type="button"
                  data-testid="join-room-btn"
                  disabled={joinCode.trim().length < 4}
                  onClick={() => onJoinRoom(joinCode.trim(), effectiveName)}
                  className="mc-btn-amber font-display font-bold px-4 py-1.5 text-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Vào phòng
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
