import { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Edit3,
  HeartHandshake,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addFriendEntry,
  FriendEntry,
  FriendProfile,
  loadFriendProfile,
  loadFriendsList,
  markFriendGreeted,
  PRESET_AVATARS,
  removeFriendEntry,
  resizeAvatarImageFile,
  saveFriendProfile,
} from '../game/friendsStore';
import { RoomPeerInfo } from '../game/types';

interface FriendsSectionProps {
  currentPlayerName: string;
  currentPlayerId?: string | null;
  peers?: RoomPeerInfo[];
  roomConnected?: boolean;
  onProfileUpdated?: (profile: FriendProfile) => void;
  onGreetPeer?: (friend: FriendEntry) => void;
}

export function FriendsSection({
  currentPlayerName,
  currentPlayerId,
  peers = [],
  roomConnected = false,
  onProfileUpdated,
  onGreetPeer,
}: FriendsSectionProps) {
  const [profile, setProfile] = useState<FriendProfile>(() => loadFriendProfile(currentPlayerName));
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatarUrl);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriendsList());
  const [friendNameInput, setFriendNameInput] = useState('');
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendNotice, setFriendNotice] = useState<string | null>(null);

  const showTempFriendNotice = (msg: string) => {
    setFriendNotice(msg);
    setTimeout(() => setFriendNotice(null), 2600);
  };

  const handleSaveProfile = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const saved = saveFriendProfile(
      {
        name: draftName.trim() || 'Steve',
        bio: draftBio.trim() || 'Thích khám phá thế giới & chăm sóc thú cưng!',
        avatarUrl: draftAvatar,
      },
      currentPlayerName
    );
    setProfile(saved);
    setDraftName(saved.name);
    setDraftBio(saved.bio);
    setDraftAvatar(saved.avatarUrl);
    setEditingProfile(false);
    setProfileNotice('Đã lưu hồ sơ kết bạn!');
    setTimeout(() => setProfileNotice(null), 2200);
    onProfileUpdated?.(saved);
  };

  const handleUploadAvatar = async (file: File) => {
    try {
      const resized = await resizeAvatarImageFile(file, 128);
      setDraftAvatar(resized);
      if (!editingProfile) {
        const saved = saveFriendProfile({ avatarUrl: resized }, currentPlayerName);
        setProfile(saved);
        onProfileUpdated?.(saved);
      }
    } catch {
      setProfileNotice('Không thể đọc ảnh này, vui lòng chọn ảnh khác.');
      setTimeout(() => setProfileNotice(null), 2500);
    }
  };

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendNameInput.trim() && !friendCodeInput.trim()) return;
    const res = addFriendEntry({
      name: friendNameInput.trim(),
      friendCode: friendCodeInput.trim() || undefined,
    });
    if (res.duplicate) {
      showTempFriendNotice('Người bạn này đã có trong danh sách!');
      return;
    }
    setFriends(res.list);
    setFriendNameInput('');
    setFriendCodeInput('');
    if (res.added) {
      showTempFriendNotice(`Đã kết bạn với ${res.added.name}!`);
    }
  };

  const handleAddRoomPeer = (peer: RoomPeerInfo) => {
    const res = addFriendEntry({
      name: peer.name,
      bio: `Gặp trong phòng chơi (${peer.dimension === 'nether' ? 'Địa ngục' : 'Thế giới'})`,
    });
    if (res.duplicate) {
      showTempFriendNotice(`${peer.name} đã là bạn bè!`);
      return;
    }
    setFriends(res.list);
    showTempFriendNotice(`Đã kết bạn với ${peer.name}!`);
  };

  const handleRemoveFriend = (id: string) => {
    setFriends(removeFriendEntry(id));
  };

  const handleCopyFriendCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profile.friendCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1600);
      }
    } catch {
      // ignore restricted clipboard
    }
  };

  const otherPeers = peers.filter((p) => p.id !== currentPlayerId);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Personal Friend Profile Card (customizable name + avatar photo + bio) */}
      <div className="bg-[#383838] border-2 border-[#1b1b1b] p-2.5 flex flex-col gap-2 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={editingProfile ? draftAvatar : profile.avatarUrl}
              alt={profile.name}
              data-testid="friend-profile-avatar"
              className="w-12 h-12 rounded-md border-2 border-[#ffd966] object-cover bg-[#232323] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  data-testid="friend-profile-name"
                  className="font-display text-sm font-bold text-[#ffe27a] truncate"
                >
                  {profile.name}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyFriendCode()}
                  title="Sao chép mã kết bạn"
                  className="px-1.5 py-0.5 bg-[#222222] border border-[#5e5e5e] text-[10px] font-bold text-[#a9f090] flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                  <span>{profile.friendCode}</span>
                </button>
              </div>
              <p className="text-[11px] text-[#d6d6d6] truncate mt-0.5">{profile.bio}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="edit-friend-profile-btn"
            onClick={() => {
              if (editingProfile) {
                setEditingProfile(false);
              } else {
                setDraftName(profile.name);
                setDraftBio(profile.bio);
                setDraftAvatar(profile.avatarUrl);
                setEditingProfile(true);
              }
            }}
            className="mc-btn-pe px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editingProfile ? 'Đóng' : 'Đổi tên & ảnh'}</span>
          </button>
        </div>

        {profileNotice && (
          <div className="px-2 py-1 bg-[#2b5424] border border-[#6cc349] text-[11px] font-bold text-[#dcffd1]">
            {profileNotice}
          </div>
        )}

        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-2 mt-1 border-t border-white/15 flex flex-col gap-2"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-[#e5e5e5]">Tên hồ sơ kết bạn</span>
                <input
                  type="text"
                  data-testid="friend-profile-name-input"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value.slice(0, 18))}
                  maxLength={18}
                  placeholder="Nhập tên của bạn..."
                  className="px-2.5 py-1.5 text-xs font-bold bg-[#1d1d1d] border border-[#666666] text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold text-[#e5e5e5]">Giới thiệu ngắn</span>
                <input
                  type="text"
                  data-testid="friend-profile-bio-input"
                  value={draftBio}
                  onChange={(e) => setDraftBio(e.target.value.slice(0, 60))}
                  maxLength={60}
                  placeholder="VD: Thích nuôi gấu trúc & câu cá"
                  className="px-2.5 py-1.5 text-xs bg-[#1d1d1d] border border-[#666666] text-white"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#e5e5e5]">Chọn ảnh đại diện hoặc tải ảnh lên</span>
                <label className="mc-btn-pe-purple px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Tải ảnh</span>
                  <input
                    type="file"
                    accept="image/*"
                    data-testid="friend-profile-avatar-upload"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAvatar(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {PRESET_AVATARS.map((av) => {
                  const selected = draftAvatar === av.url;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setDraftAvatar(av.url)}
                      title={av.label}
                      className={`p-0.5 rounded border-2 cursor-pointer transition-transform ${
                        selected ? 'border-[#72cf4d] scale-105 bg-[#2a4a24]' : 'border-[#555555] bg-[#222222]'
                      }`}
                    >
                      <img src={av.url} alt={av.label} className="w-8 h-8 rounded-sm object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                data-testid="save-friend-profile-btn"
                className="mc-btn-pe-green px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                Lưu hồ sơ kết bạn
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Add Friend & Friend List */}
      <div className="bg-[#383838] border-2 border-[#1b1b1b] p-2.5 flex flex-col gap-2 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Users className="w-4 h-4 text-[#9de0ff]" />
            <span>Kết bạn &amp; Danh sách bạn bè ({friends.length})</span>
          </div>
          {friendNotice && (
            <span className="text-[11px] font-bold text-[#ffe27a]">{friendNotice}</span>
          )}
        </div>

        <form onSubmit={handleAddFriend} className="flex flex-col sm:flex-row gap-1.5">
          <input
            type="text"
            data-testid="add-friend-name-input"
            value={friendNameInput}
            onChange={(e) => setFriendNameInput(e.target.value.slice(0, 18))}
            placeholder="Tên bạn bè (VD: Minh)"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#1c1c1c] border border-[#666666] text-white"
          />
          <input
            type="text"
            data-testid="add-friend-code-input"
            value={friendCodeInput}
            onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase().slice(0, 9))}
            placeholder="Mã MC-..."
            className="sm:w-28 px-2.5 py-1.5 text-xs uppercase bg-[#1c1c1c] border border-[#666666] text-[#ffe27a]"
          />
          <button
            type="submit"
            data-testid="add-friend-submit-btn"
            className="mc-btn-pe-green px-3 py-1.5 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Kết bạn</span>
          </button>
        </form>

        {/* Live peers in current room that can be friended in 1 click */}
        {otherPeers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
            <span className="text-[10px] font-bold text-[#c7c7c7]">Trong phòng:</span>
            {otherPeers.map((peer) => {
              const already = friends.some((f) => f.name.toLowerCase() === peer.name.toLowerCase());
              return (
                <button
                  key={peer.id}
                  type="button"
                  disabled={already}
                  onClick={() => handleAddRoomPeer(peer)}
                  className={`px-2 py-0.5 text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                    already
                      ? 'bg-[#2a3b26] border-[#5d8f4f] text-[#b4e8a5] cursor-default'
                      : 'bg-[#222222] border-[#666666] hover:bg-[#3c8527] text-[#ffe27a]'
                  }`}
                >
                  <UserPlus className="w-2.5 h-2.5" />
                  <span>{already ? `${peer.name} ✓` : `+ Kết bạn ${peer.name}`}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
          {friends.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-[#bdbdbd] bg-[#262626] border border-dashed border-[#555555]">
              Chưa có bạn bè. Nhập tên hoặc mã kết bạn ở trên để thêm bạn!
            </div>
          ) : (
            friends.map((fr) => {
              const isOnline = otherPeers.some((p) => p.name.toLowerCase() === fr.name.toLowerCase());
              return (
                <div
                  key={fr.id}
                  data-testid="friend-list-item"
                  className="flex items-center justify-between gap-2 p-2 bg-[#262626] border border-[#1a1a1a]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={fr.avatarUrl}
                      alt={fr.name}
                      className="w-8 h-8 rounded border border-[#666666] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isOnline ? 'bg-[#66ff66]' : 'bg-[#8f8f8f]'
                          }`}
                        />
                        <span className="text-xs font-bold text-white truncate">{fr.name}</span>
                        <span className="text-[10px] text-[#ffe27a]">{fr.friendCode}</span>
                      </div>
                      <p className="text-[10px] text-[#c2c2c2] truncate">{fr.bio}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setFriends(markFriendGreeted(fr.id));
                        onGreetPeer?.(fr);
                        showTempFriendNotice(
                          roomConnected
                            ? `Đã gửi lời chào tới ${fr.name}!`
                            : `Đã vẫy tay chào ${fr.name} 👋`
                        );
                      }}
                      title="Gửi lời chào"
                      className="mc-btn-pe px-2 py-1 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <HeartHandshake className="w-3 h-3 text-[#d9487b]" />
                      <span>Chào</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFriend(fr.id)}
                      aria-label={`Xóa bạn ${fr.name}`}
                      className="mc-btn-pe w-7 h-7 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3 text-[#a12622]" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
