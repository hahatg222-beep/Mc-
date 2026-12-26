export interface FriendProfile {
  friendCode: string;
  name: string;
  bio: string;
  avatarUrl: string;
  updatedAt: number;
}

export interface FriendEntry {
  id: string;
  friendCode: string;
  name: string;
  bio: string;
  avatarUrl: string;
  addedAt: number;
  lastGreetedAt?: number;
}

export interface PresetAvatarDef {
  id: string;
  label: string;
  url: string;
}

const FRIEND_PROFILE_STORAGE_KEY = 'mc2d_friend_profile_v1';
const FRIENDS_LIST_STORAGE_KEY = 'mc2d_friends_list_v1';
const MP_NAME_STORAGE_KEY = 'khoi_mp_name';

function makeAvatarSvg(bg: string, inner: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect width="64" height="64" rx="12" fill="${bg}"/>${inner}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const PRESET_AVATARS: PresetAvatarDef[] = [
  {
    id: 'steve',
    label: 'Steve',
    url: makeAvatarSvg(
      '#5b9bd5',
      '<rect x="14" y="14" width="36" height="36" rx="4" fill="#e6b08a"/><rect x="14" y="14" width="36" height="10" fill="#4e3222"/><rect x="20" y="30" width="6" height="6" fill="#2d4fa8"/><rect x="38" y="30" width="6" height="6" fill="#2d4fa8"/><rect x="25" y="40" width="14" height="5" fill="#7c4b36"/>'
    ),
  },
  {
    id: 'alex',
    label: 'Alex',
    url: makeAvatarSvg(
      '#78b856',
      '<rect x="14" y="14" width="36" height="36" rx="4" fill="#f3c5a2"/><rect x="12" y="12" width="40" height="12" fill="#d9752b"/><rect x="12" y="22" width="6" height="18" fill="#d9752b"/><rect x="46" y="22" width="6" height="18" fill="#d9752b"/><rect x="20" y="30" width="6" height="6" fill="#3c8a36"/><rect x="38" y="30" width="6" height="6" fill="#3c8a36"/><rect x="26" y="41" width="12" height="4" rx="2" fill="#df7b7b"/>'
    ),
  },
  {
    id: 'panda',
    label: 'Gấu trúc',
    url: makeAvatarSvg(
      '#a8e070',
      '<circle cx="17" cy="18" r="8" fill="#26242b"/><circle cx="47" cy="18" r="8" fill="#26242b"/><rect x="13" y="17" width="38" height="34" rx="14" fill="#faf8f2"/><circle cx="24" cy="32" r="6" fill="#26242b"/><circle cx="40" cy="32" r="6" fill="#26242b"/><circle cx="24" cy="31" r="2" fill="#fff"/><circle cx="40" cy="31" r="2" fill="#fff"/><ellipse cx="18" cy="39" rx="4" ry="2.5" fill="#ff9bb5"/><ellipse cx="46" cy="39" rx="4" ry="2.5" fill="#ff9bb5"/><rect x="29" y="38" width="6" height="4" rx="2" fill="#26242b"/>'
    ),
  },
  {
    id: 'cat',
    label: 'Mèo cam',
    url: makeAvatarSvg(
      '#ffd38a',
      '<polygon points="15,24 20,10 29,20" fill="#ef8e38"/><polygon points="49,24 44,10 35,20" fill="#ef8e38"/><rect x="14" y="18" width="36" height="32" rx="14" fill="#f7a44c"/><circle cx="24" cy="32" r="3.2" fill="#241e1b"/><circle cx="40" cy="32" r="3.2" fill="#241e1b"/><ellipse cx="18" cy="38" rx="4" ry="2.2" fill="#ff9ebb"/><ellipse cx="46" cy="38" rx="4" ry="2.2" fill="#ff9ebb"/><polygon points="32,37 29,40 35,40" fill="#f47286"/>'
    ),
  },
  {
    id: 'polar_bear',
    label: 'Gấu Bắc cực',
    url: makeAvatarSvg(
      '#9adbf5',
      '<circle cx="18" cy="18" r="7" fill="#ffffff"/><circle cx="46" cy="18" r="7" fill="#ffffff"/><rect x="14" y="16" width="36" height="34" rx="14" fill="#ffffff"/><circle cx="24" cy="31" r="3" fill="#1f2329"/><circle cx="40" cy="31" r="3" fill="#1f2329"/><ellipse cx="18" cy="38" rx="4" ry="2.2" fill="#ffa8c0"/><ellipse cx="46" cy="38" rx="4" ry="2.2" fill="#ffa8c0"/><rect x="28" y="36" width="8" height="5" rx="2.5" fill="#2b303a"/>'
    ),
  },
  {
    id: 'wolf',
    label: 'Sói con',
    url: makeAvatarSvg(
      '#c2a8ff',
      '<polygon points="14,24 18,9 28,20" fill="#9ea3ad"/><polygon points="50,24 46,9 36,20" fill="#9ea3ad"/><rect x="14" y="18" width="36" height="32" rx="12" fill="#e6e9ef"/><circle cx="24" cy="31" r="3" fill="#1f2329"/><circle cx="40" cy="31" r="3" fill="#1f2329"/><rect x="25" y="37" width="14" height="8" rx="4" fill="#ffffff"/><rect x="29" y="37" width="6" height="4" rx="2" fill="#23272e"/>'
    ),
  },
];

export function generateFriendCode(seedStr?: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = 2166136261;
  const src = seedStr || `${Date.now()}-${Math.random()}`;
  for (let i = 0; i < src.length; i++) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let code = '';
  let v = hash >>> 0;
  for (let i = 0; i < 6; i++) {
    code += chars[v % chars.length];
    v = Math.floor(v / chars.length) || ((v + i * 31 + 17) >>> 0);
  }
  return `MC-${code}`;
}

export function normalizeFriendCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('MC-')) return cleaned.slice(0, 9);
  const body = cleaned.replace(/^MC/, '').slice(0, 6);
  return body ? `MC-${body}` : '';
}

export function createDefaultFriendProfile(fallbackName = 'Steve'): FriendProfile {
  let savedName = fallbackName;
  try {
    const mpName = localStorage.getItem(MP_NAME_STORAGE_KEY)?.trim();
    if (mpName) savedName = mpName.slice(0, 18);
  } catch {
    // ignore storage restriction
  }
  return {
    friendCode: generateFriendCode(),
    name: savedName || 'Steve',
    bio: 'Thích khám phá thế giới & chăm sóc thú cưng!',
    avatarUrl: PRESET_AVATARS[2].url,
    updatedAt: Date.now(),
  };
}

export function loadFriendProfile(fallbackName = 'Steve'): FriendProfile {
  try {
    const raw = localStorage.getItem(FRIEND_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FriendProfile>;
      const base = createDefaultFriendProfile(fallbackName);
      return {
        friendCode: parsed.friendCode && /^MC-[A-Z0-9]{4,8}$/.test(parsed.friendCode) ? parsed.friendCode : base.friendCode,
        name: (parsed.name ?? base.name).trim().slice(0, 18) || 'Steve',
        bio: (parsed.bio ?? base.bio).trim().slice(0, 60) || base.bio,
        avatarUrl: typeof parsed.avatarUrl === 'string' && parsed.avatarUrl.length > 0 ? parsed.avatarUrl : base.avatarUrl,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // ignore parse/storage error
  }
  return createDefaultFriendProfile(fallbackName);
}

export function saveFriendProfile(profile: Partial<FriendProfile>, fallbackName = 'Steve'): FriendProfile {
  const cur = loadFriendProfile(fallbackName);
  const cleanName = (profile.name ?? cur.name).trim().slice(0, 18) || 'Steve';
  const next: FriendProfile = {
    friendCode: profile.friendCode ? normalizeFriendCode(profile.friendCode) || cur.friendCode : cur.friendCode,
    name: cleanName,
    bio: (profile.bio ?? cur.bio).slice(0, 60),
    avatarUrl:
      typeof profile.avatarUrl === 'string' && profile.avatarUrl.trim().length > 0
        ? profile.avatarUrl
        : cur.avatarUrl,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(FRIEND_PROFILE_STORAGE_KEY, JSON.stringify(next));
    localStorage.setItem(MP_NAME_STORAGE_KEY, cleanName);
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function loadFriendsList(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(FRIENDS_LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((f): f is FriendEntry => Boolean(f && typeof f.name === 'string' && typeof f.id === 'string'))
      .slice(0, 48);
  } catch {
    return [];
  }
}

export function saveFriendsList(list: FriendEntry[]): FriendEntry[] {
  const trimmed = list.slice(0, 48);
  try {
    localStorage.setItem(FRIENDS_LIST_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
  return trimmed;
}

export function addFriendEntry(input: {
  name: string;
  friendCode?: string;
  bio?: string;
  avatarUrl?: string;
}): { list: FriendEntry[]; added: FriendEntry | null; duplicate: boolean } {
  const cleanName = input.name.trim().slice(0, 18);
  const normCode = normalizeFriendCode(input.friendCode ?? '') || generateFriendCode(cleanName || `${Date.now()}`);
  const finalName = cleanName || `Bạn ${normCode.slice(3, 7)}`;
  const existing = loadFriendsList();
  const duplicate = existing.some(
    (f) =>
      (input.friendCode && f.friendCode.toUpperCase() === normCode.toUpperCase()) ||
      f.name.toLowerCase() === finalName.toLowerCase()
  );
  if (duplicate) {
    return { list: existing, added: null, duplicate: true };
  }
  const avatarIdx = Math.abs(finalName.charCodeAt(0) + finalName.length) % PRESET_AVATARS.length;
  const entry: FriendEntry = {
    id: `fr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    friendCode: normCode,
    name: finalName,
    bio: (input.bio ?? 'Bạn đồng hành cùng xây thế giới!').trim().slice(0, 60),
    avatarUrl: input.avatarUrl || PRESET_AVATARS[avatarIdx].url,
    addedAt: Date.now(),
  };
  const next = saveFriendsList([entry, ...existing]);
  return { list: next, added: entry, duplicate: false };
}

export function removeFriendEntry(friendId: string): FriendEntry[] {
  const next = loadFriendsList().filter((f) => f.id !== friendId);
  return saveFriendsList(next);
}

export function markFriendGreeted(friendId: string): FriendEntry[] {
  const next = loadFriendsList().map((f) => (f.id === friendId ? { ...f, lastGreetedAt: Date.now() } : f));
  return saveFriendsList(next);
}

/** Downscales a user-uploaded image File to a square 128x128 Data URL so it fits safely in localStorage. */
export async function resizeAvatarImageFile(file: File, size = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Ảnh không hợp lệ'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Không thể tải ảnh'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          const minSide = Math.min(img.width, img.height) || size;
          const sx = Math.max(0, (img.width - minSide) / 2);
          const sy = Math.max(0, (img.height - minSide) / 2);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
