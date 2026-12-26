import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FolderOpen,
  Globe2,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Server,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SEASON_LABELS, WEATHER_LABELS } from '../game/rules';
import {
  loadServerList,
  probeGameServer,
  saveCustomServers,
  ServerStatusSnapshot,
} from '../game/serverRegistry';
import { loadFriendProfile } from '../game/friendsStore';
import { GameMode, GameServerEntry, HudSnapshot } from '../game/types';
import { FriendsSection } from './FriendsSection';

export type PlayModalTab = 'worlds' | 'friends' | 'servers';

interface PlayModalProps {
  snap: HudSnapshot;
  initialTab?: PlayModalTab;
  hasSave: boolean;
  onQuickContinue: () => void;
  onOpenCreateWorld: () => void;
  onLoadMap: (id: string) => void | Promise<boolean>;
  onDeleteMap: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onSelectServer: (wsUrl: string) => void;
  onCreateRoom: (playerName: string, mode: GameMode, opts?: { roomName?: string; persistent247?: boolean }) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string, targetId?: string | null) => void;
  onToggleMic: () => void;
  onToggleMicMute: () => void;
  onClose: () => void;
}

const NAME_STORAGE_KEY = 'khoi_mp_name';

export function PlayModal({
  snap,
  initialTab = 'worlds',
  hasSave,
  onQuickContinue,
  onOpenCreateWorld,
  onLoadMap,
  onDeleteMap,
  onExportJson,
  onImportJson,
  onSelectServer,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendChat,
  onToggleMic,
  onToggleMicMute,
  onClose,
}: PlayModalProps) {
  const [tab, setTab] = useState<PlayModalTab>(initialTab);
  const [servers, setServers] = useState<GameServerEntry[]>(() => loadServerList());
  const [serverStatuses, setServerStatuses] = useState<Record<string, ServerStatusSnapshot>>({});
  const [probing, setProbing] = useState(false);
  const [newSrvName, setNewSrvName] = useState('');
  const [newSrvUrl, setNewSrvUrl] = useState('');
  const [playerName, setPlayerName] = useState(() => {
    try {
      return loadFriendProfile(snap.room.playerName || 'Steve').name || localStorage.getItem(NAME_STORAGE_KEY)?.trim() || 'Steve';
    } catch {
      return snap.room.playerName || 'Steve';
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [roomMode, setRoomMode] = useState<GameMode>(snap.mode || 'survival');
  const [chatText, setChatText] = useState('');
  const [chatTargetId, setChatTargetId] = useState('');

  const activeServerUrl = snap.room.serverUrl || servers[0]?.wsUrl || '';

  const refreshServers = useCallback(async (list: GameServerEntry[]) => {
    setProbing(true);
    const results = await Promise.all(
      list.map(async (s) => [s.wsUrl, await probeGameServer(s.wsUrl)] as const)
    );
    const map: Record<string, ServerStatusSnapshot> = {};
    for (const [url, st] of results) map[url] = st;
    setServerStatuses(map);
    setProbing(false);
  }, []);

  useEffect(() => {
    if (tab === 'servers') {
      void refreshServers(servers);
    }
  }, [tab, servers, refreshServers]);

  const persistName = (val: string) => {
    const clean = val.slice(0, 18);
    setPlayerName(clean);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, clean.trim() || 'Steve');
    } catch {
      // ignore
    }
  };

  const handleAddServer = (e: React.FormEvent) => {
    e.preventDefault();
    const url = newSrvUrl.trim();
    if (!/^wss?:\/\//i.test(url)) return;
    if (servers.some((s) => s.wsUrl === url)) return;
    const entry: GameServerEntry = {
      id: `srv_${Date.now()}`,
      name: newSrvName.trim().slice(0, 28) || 'Server 24/7 tùy chỉnh',
      wsUrl: url,
      description: 'Server riêng đã thêm',
      builtin: false,
    };
    const next = [...servers, entry];
    setServers(next);
    saveCustomServers(next);
    setNewSrvName('');
    setNewSrvUrl('');
    void refreshServers(next);
  };

  const handleRemoveServer = (id: string) => {
    const next = servers.filter((s) => s.id !== id);
    setServers(next);
    saveCustomServers(next);
  };

  const effectiveName = playerName.trim() || 'Steve';
  const otherPeers = snap.room.peers.filter((p) => p.id !== snap.room.playerId);
  const visibleMessages = (snap.room.chatMessages ?? []).filter(
    (msg) => !msg.isPrivate || msg.senderId === snap.room.playerId || msg.targetId === snap.room.playerId
  );

  const handleSendChat = () => {
    const clean = chatText.trim();
    if (!clean || snap.room.reconnecting) return;
    onSendChat(clean, chatTargetId || null);
    setChatText('');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu chơi"
        className="w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Bedrock Top Folder Tabs (matching Screenshot 2: Worlds | Friends | Servers | X) */}
        <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-0.5 shrink-0">
          <button
            type="button"
            data-testid="play-tab-worlds"
            onClick={() => setTab('worlds')}
            className={`py-2 sm:py-2.5 px-2 font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'worlds' ? 'mc-tab-pe-active' : 'mc-tab-pe'
            }`}
          >
            <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Thế giới ({snap.savedMaps.length})</span>
          </button>
          <button
            type="button"
            data-testid="play-tab-friends"
            onClick={() => setTab('friends')}
            className={`py-2 sm:py-2.5 px-2 font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'friends' ? 'mc-tab-pe-active' : 'mc-tab-pe'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Bạn bè ({snap.room.peers.length})</span>
          </button>
          <button
            type="button"
            data-testid="play-tab-servers"
            onClick={() => setTab('servers')}
            className={`py-2 sm:py-2.5 px-2 font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'servers' ? 'mc-tab-pe-active' : 'mc-tab-pe'
            }`}
          >
            <Server className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Server 24/7</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng menu chơi"
            className="mc-btn-pe w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body panel with Bedrock stone border */}
        <div className="bg-[#c6c6c6] border-x-3 border-b-3 border-t-2 border-t-[#72cf4d] border-x-[#555555] border-b-[#555555] p-3 sm:p-4 overflow-y-auto flex-1 min-h-[260px] flex flex-col gap-3">
          {/* TAB 1: Worlds */}
          {tab === 'worlds' && (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  data-testid="play-create-new-btn"
                  onClick={onOpenCreateWorld}
                  className="mc-btn-pe flex-1 py-2.5 font-display text-sm sm:text-base font-bold cursor-pointer"
                >
                  Tạo thế giới mới
                </button>
                {hasSave && (
                  <button
                    type="button"
                    onClick={onQuickContinue}
                    className="mc-btn-pe-green px-5 py-2.5 font-display text-sm sm:text-base font-bold cursor-pointer whitespace-nowrap"
                  >
                    Chơi tiếp
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#383838] border-2 border-[#1b1b1b] text-[11px] text-[#e8ffe0]">
                <span>Bản đồ &amp; Địa ngục không giới hạn · Cây lớn 2 ngày</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onExportJson}
                    title="Xuất JSON"
                    className="text-[#ffe27a] hover:text-white cursor-pointer flex items-center gap-0.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Xuất</span>
                  </button>
                  <label className="text-[#9de0ff] hover:text-white cursor-pointer flex items-center gap-0.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Nhập</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => {
                          if (typeof r.result === 'string') onImportJson(r.result);
                        };
                        r.readAsText(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                {snap.savedMaps.length === 0 ? (
                  <div className="py-6 text-center text-xs font-semibold text-[#3f3f3f] bg-[#b4b4b4] border-2 border-dashed border-[#6e6e6e]">
                    Chưa có thế giới nào được lưu. Bấm &ldquo;Tạo thế giới mới&rdquo; để bắt đầu!
                  </div>
                ) : (
                  snap.savedMaps.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2 bg-[#4a4a4a] border-2 border-[#1f1f1f] text-white"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold truncate">
                          {m.name}
                          {m.id === snap.activeMapId && (
                            <span className="ml-1.5 text-[10px] text-[#8ef06e]">(Đang mở)</span>
                          )}
                        </div>
                        <div className="text-[10px] sm:text-[11px] text-[#d4d4d4] tabular-nums">
                          Ngày {m.day} · {SEASON_LABELS[m.season]} · {WEATHER_LABELS[m.weather]} ·{' '}
                          {m.mode === 'creative' ? 'Sáng tạo' : 'Sinh tồn'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadMap(m.id)}
                          className="mc-btn-pe-green px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Chơi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMap(m.id)}
                          aria-label={`Xóa ${m.name}`}
                          className="mc-btn-pe w-8 h-8 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-[#a12622]" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {/* TAB 2: Friends (Friend Profile + Friend List + Create/Join room + live Mic & Chat!) */}
          {tab === 'friends' && (
            <div className="flex flex-col gap-2.5">
              <FriendsSection
                currentPlayerName={effectiveName}
                currentPlayerId={snap.room.playerId}
                peers={snap.room.peers}
                roomConnected={snap.room.connected}
                onProfileUpdated={(p) => persistName(p.name)}
                onGreetPeer={(fr) => {
                  if (snap.room.connected) {
                    const targetPeer = snap.room.peers.find((p) => p.name.toLowerCase() === fr.name.toLowerCase());
                    onSendChat(`👋 Chào ${fr.name} nha!`, targetPeer?.id ?? null);
                  }
                }}
              />

              {snap.room.error && (
                <div className="px-3 py-1.5 bg-[#631e1e] border-2 border-[#a83228] text-xs font-bold text-[#ffe5e2]">
                  {snap.room.error}
                </div>
              )}

              {snap.room.connected && snap.room.roomCode ? (
                <>
                  <div className="bg-[#3a3a3a] border-2 border-[#1b1b1b] p-2.5 flex items-center justify-between gap-2 text-white">
                    <div>
                      <div className="text-[10px] uppercase text-[#c7c7c7]">Mã phòng đang mở</div>
                      <div className="font-display text-xl font-bold tracking-widest text-[#ffe27a] select-all">
                        {snap.room.roomCode}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {snap.room.micEnabled && (
                        <button
                          type="button"
                          onClick={onToggleMicMute}
                          className="mc-btn-pe px-2 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {snap.room.micMuted ? <VolumeX className="w-3.5 h-3.5 text-[#a82626]" /> : <Volume2 className="w-3.5 h-3.5 text-[#2d6e1d]" />}
                          {snap.room.micMuted ? 'Mở tiếng' : 'Tắt tiếng'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onToggleMic}
                        className={`px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                          snap.room.micEnabled ? 'mc-btn-pe-purple' : 'mc-btn-pe-green'
                        }`}
                      >
                        {snap.room.micEnabled ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {snap.room.micEnabled ? 'Tắt mic' : 'Bật mic'}
                      </button>
                      <button
                        type="button"
                        onClick={onLeaveRoom}
                        className="mc-btn-pe px-2.5 py-1.5 text-xs font-bold text-[#9c1c1c] cursor-pointer"
                      >
                        Rời
                      </button>
                    </div>
                  </div>

                  {/* Quick Chat Box right inside Play -> Friends */}
                  <div className="bg-[#383838] border-2 border-[#1b1b1b] p-2.5 flex flex-col gap-2 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">Nhắn tin ({snap.room.peers.length} người)</span>
                      <select
                        value={chatTargetId}
                        onChange={(e) => setChatTargetId(e.target.value)}
                        className="bg-[#222222] border border-[#666666] text-[11px] text-[#ffe27a] px-2 py-0.5"
                      >
                        <option value="">Cả phòng</option>
                        {otherPeers.map((p) => (
                          <option key={p.id} value={p.id}>
                            Riêng: {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="h-24 overflow-y-auto bg-[#222222] border border-[#525252] p-2 flex flex-col gap-1 text-xs">
                      {visibleMessages.length === 0 ? (
                        <span className="text-[11px] text-[#9c9c9c] italic">Chưa có tin nhắn. Hãy gửi lời chào!</span>
                      ) : (
                        visibleMessages.map((m) => (
                          <div key={m.id} className="leading-snug">
                            <span className="font-bold text-[#ffe27a]">
                              {m.isPrivate ? `[Riêng] ${m.senderName}: ` : `${m.senderName}: `}
                            </span>
                            <span>{m.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value.slice(0, 300))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSendChat();
                          }
                        }}
                        placeholder="Nhập tin nhắn..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#1b1b1b] border border-[#666666] text-white"
                      />
                      <button
                        type="button"
                        onClick={handleSendChat}
                        className="mc-btn-pe-green px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Gửi
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-[#2b2b2b]">Tên của bạn</span>
                    <input
                      type="text"
                      value={playerName}
                      onChange={(e) => persistName(e.target.value)}
                      maxLength={18}
                      className="px-3 py-1.5 text-sm font-bold bg-[#262626] border-2 border-[#111111] text-white"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="bg-[#3d3d3d] border-2 border-[#1b1b1b] p-2.5 flex flex-col gap-2 text-white">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>Tạo phòng mới</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setRoomMode('survival')}
                            className={`px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                              roomMode === 'survival' ? 'bg-[#3c8527]' : 'bg-[#666666]'
                            }`}
                          >
                            Sinh tồn
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoomMode('creative')}
                            className={`px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                              roomMode === 'creative' ? 'bg-[#a66c1a]' : 'bg-[#666666]'
                            }`}
                          >
                            Sáng tạo
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCreateRoom(effectiveName, roomMode)}
                        className="mc-btn-pe-green py-2 text-xs font-bold cursor-pointer"
                      >
                        Tạo phòng thường
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onCreateRoom(effectiveName, roomMode, {
                            roomName: `24/7 của ${effectiveName}`,
                            persistent247: true,
                          })
                        }
                        className="mc-btn-pe-purple py-2 text-xs font-bold cursor-pointer"
                      >
                        Tạo phòng 24/7
                      </button>
                    </div>

                    <div className="bg-[#3d3d3d] border-2 border-[#1b1b1b] p-2.5 flex flex-col gap-2 text-white justify-between">
                      <span className="text-xs font-bold">Vào bằng mã phòng</span>
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                        placeholder="VD: AB12CD"
                        className="px-2.5 py-1.5 text-sm font-display font-bold tracking-widest bg-[#1e1e1e] border border-[#6e6e6e] text-[#ffe27a] uppercase"
                      />
                      <button
                        type="button"
                        disabled={joinCode.trim().length < 4}
                        onClick={() => onJoinRoom(joinCode.trim(), effectiveName)}
                        className="mc-btn-pe py-2 text-xs font-bold cursor-pointer"
                      >
                        Tham gia phòng
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: Multiple 24/7 Servers */}
          {tab === 'servers' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1e1e1e]">
                  Danh sách Server 24/7 ({servers.length})
                </span>
                <button
                  type="button"
                  onClick={() => void refreshServers(servers)}
                  disabled={probing}
                  className="mc-btn-pe px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
                  Làm mới
                </button>
              </div>

              <div className="flex flex-col gap-2">
                {servers.map((srv) => {
                  const st = serverStatuses[srv.wsUrl];
                  const isActive = activeServerUrl === srv.wsUrl;
                  return (
                    <div
                      key={srv.id}
                      className={`p-2.5 border-2 text-white flex flex-col gap-1.5 ${
                        isActive ? 'bg-[#354632] border-[#6cc349]' : 'bg-[#3d3d3d] border-[#1c1c1c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5 truncate">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                st?.online ? 'bg-[#66ff66]' : st === undefined ? 'bg-[#ffd966]' : 'bg-[#ff6666]'
                              }`}
                            />
                            <span className="truncate">{srv.name}</span>
                          </div>
                          <div className="text-[10px] text-[#cfcfcf] truncate">{srv.wsUrl}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {st?.online && (
                            <span className="text-[10px] font-bold text-[#9df084] tabular-nums">
                              {st.latencyMs}ms · {st.totalRooms ?? 0} phòng
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectServer(srv.wsUrl);
                              onCreateRoom(effectiveName, roomMode, {
                                roomName: `${srv.name.slice(0, 14)} 24/7`,
                                persistent247: true,
                              });
                            }}
                            className="mc-btn-pe-purple px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                          >
                            Mở phòng
                          </button>
                          {!srv.builtin && (
                            <button
                              type="button"
                              onClick={() => handleRemoveServer(srv.id)}
                              aria-label={`Xóa server ${srv.name}`}
                              className="mc-btn-pe w-7 h-7 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3 text-[#a12622]" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Live persistent 24/7 rooms reported by this server */}
                      {st?.rooms && st.rooms.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1 border-t border-white/15">
                          {st.rooms.slice(0, 6).map((r) => (
                            <button
                              key={r.code}
                              type="button"
                              onClick={() => {
                                onSelectServer(srv.wsUrl);
                                onJoinRoom(r.code, effectiveName);
                              }}
                              className="px-2 py-0.5 bg-[#222222] hover:bg-[#3c8527] border border-[#6e6e6e] text-[10px] font-bold text-[#ffe27a] cursor-pointer"
                            >
                              {r.name} ({r.playerCount}p) · Vào
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add custom 24/7 server URL */}
              <form
                onSubmit={handleAddServer}
                className="bg-[#424242] border-2 border-[#1f1f1f] p-2.5 flex flex-col sm:flex-row gap-1.5"
              >
                <input
                  type="text"
                  value={newSrvName}
                  onChange={(e) => setNewSrvName(e.target.value)}
                  placeholder="Tên server (VD: Server Nhóm)"
                  className="sm:w-40 px-2 py-1.5 text-xs bg-[#1e1e1e] border border-[#666666] text-white"
                />
                <input
                  type="text"
                  value={newSrvUrl}
                  onChange={(e) => setNewSrvUrl(e.target.value)}
                  placeholder="wss://your-server.example/ws"
                  className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[#1e1e1e] border border-[#666666] text-white"
                />
                <button
                  type="submit"
                  className="mc-btn-pe-green px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
