import { CharacterAccessory, CharacterHairStyle, CharacterOutfitStyle } from './types';

export interface WardrobeState {
  ownedOutfits: CharacterOutfitStyle[];
  ownedAccessories: CharacterAccessory[];
  ownedHairStyles: CharacterHairStyle[];
}

export interface ShopCatalogItem<T extends string> {
  id: T;
  label: string;
  tag: string;
  swatch: string;
  secondary?: string;
}

export const SHOP_OUTFITS: ShopCatalogItem<CharacterOutfitStyle>[] = [
  { id: 'classic', label: 'Áo phông', tag: 'Mặc định', swatch: '#2ab7ca', secondary: '#3b4cca' },
  { id: 'tunic', label: 'Tunic thắt đai', tag: 'Mặc định', swatch: '#22c55e', secondary: '#6b4423' },
  { id: 'hoodie', label: 'Hoodie dễ thương', tag: 'Miễn phí', swatch: '#f472b6', secondary: '#334155' },
  { id: 'overall', label: 'Yếm thợ mỏ', tag: 'Miễn phí', swatch: '#f59e0b', secondary: '#1e293b' },
  { id: 'royal', label: 'Áo hoàng gia', tag: 'Miễn phí', swatch: '#7e22ce', secondary: '#facc15' },
  { id: 'dress', label: 'Váy công chúa', tag: 'Miễn phí', swatch: '#ec4899', secondary: '#fde68a' },
  { id: 'knight', label: 'Giáp hiệp sĩ', tag: 'Miễn phí', swatch: '#cbd5e1', secondary: '#475569' },
  { id: 'kimono', label: 'Kimono hoa anh đào', tag: 'Miễn phí', swatch: '#fda4af', secondary: '#fb7185' },
  { id: 'adventurer', label: 'Đồ thám hiểm', tag: 'Miễn phí', swatch: '#10b981', secondary: '#92400e' },
  { id: 'sweater', label: 'Áo len mùa đông', tag: 'Miễn phí', swatch: '#ef4444', secondary: '#fef2f2' },
  { id: 'sailor', label: 'Đồ thủy thủ', tag: 'Miễn phí', swatch: '#38bdf8', secondary: '#f8fafc' },
  { id: 'witch_robe', label: 'Áo choàng phù thủy', tag: 'Miễn phí', swatch: '#6d28d9', secondary: '#1e1b4b' },
];

export const SHOP_ACCESSORIES: ShopCatalogItem<CharacterAccessory>[] = [
  { id: 'none', label: 'Không phụ kiện', tag: 'Mặc định', swatch: '#94a3b8' },
  { id: 'ribbon', label: 'Nơ cài tóc', tag: 'Mặc định', swatch: '#f472b6' },
  { id: 'scarf', label: 'Khăn choàng ấm', tag: 'Miễn phí', swatch: '#ef4444' },
  { id: 'glasses', label: 'Kính tròn học sinh', tag: 'Miễn phí', swatch: '#38bdf8' },
  { id: 'headband', label: 'Băng đô năng động', tag: 'Miễn phí', swatch: '#f59e0b' },
  { id: 'crown', label: 'Vương miện vàng', tag: 'Miễn phí', swatch: '#facc15' },
  { id: 'cat_ears', label: 'Tai mèo siêu cưng', tag: 'Miễn phí', swatch: '#fda4af' },
  { id: 'bunny_ears', label: 'Tai thỏ trắng', tag: 'Miễn phí', swatch: '#f8fafc' },
  { id: 'flower_crown', label: 'Vòng hoa xuân', tag: 'Miễn phí', swatch: '#86efac' },
  { id: 'headphones', label: 'Tai nghe âm nhạc', tag: 'Miễn phí', swatch: '#8b5cf6' },
  { id: 'witch_hat', label: 'Mũ phù thủy nhỏ', tag: 'Miễn phí', swatch: '#581c87' },
  { id: 'halo', label: 'Vòng thiên thần', tag: 'Miễn phí', swatch: '#fef08a' },
];

const WARDROBE_STORAGE_KEY = 'khoi_the_gioi_2d_wardrobe_v1';

const STARTER_OUTFITS: CharacterOutfitStyle[] = ['classic', 'tunic'];
const STARTER_ACCESSORIES: CharacterAccessory[] = ['none', 'ribbon'];
const STARTER_HAIR: CharacterHairStyle[] = ['classic', 'ponytail', 'spiky', 'long', 'bob', 'twintails', 'wavy', 'braid'];

export function createDefaultWardrobe(): WardrobeState {
  return {
    ownedOutfits: [...STARTER_OUTFITS],
    ownedAccessories: [...STARTER_ACCESSORIES],
    ownedHairStyles: [...STARTER_HAIR],
  };
}

export function isOutfitOwned(wardrobe: WardrobeState, id: CharacterOutfitStyle): boolean {
  return wardrobe.ownedOutfits.includes(id);
}

export function isAccessoryOwned(wardrobe: WardrobeState, id: CharacterAccessory): boolean {
  return wardrobe.ownedAccessories.includes(id);
}

export function buyWardrobeOutfit(wardrobe: WardrobeState, id: CharacterOutfitStyle): WardrobeState {
  if (wardrobe.ownedOutfits.includes(id)) return wardrobe;
  return {
    ...wardrobe,
    ownedOutfits: [...wardrobe.ownedOutfits, id],
  };
}

export function buyWardrobeAccessory(wardrobe: WardrobeState, id: CharacterAccessory): WardrobeState {
  if (wardrobe.ownedAccessories.includes(id)) return wardrobe;
  return {
    ...wardrobe,
    ownedAccessories: [...wardrobe.ownedAccessories, id],
  };
}

export function loadWardrobe(): WardrobeState {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(WARDROBE_STORAGE_KEY) : null;
    if (!raw) return createDefaultWardrobe();
    const parsed = JSON.parse(raw) as Partial<WardrobeState>;
    const outfits = new Set<CharacterOutfitStyle>([
      ...STARTER_OUTFITS,
      ...(Array.isArray(parsed.ownedOutfits) ? parsed.ownedOutfits : []),
    ]);
    const accessories = new Set<CharacterAccessory>([
      ...STARTER_ACCESSORIES,
      ...(Array.isArray(parsed.ownedAccessories) ? parsed.ownedAccessories : []),
    ]);
    const hair = new Set<CharacterHairStyle>([
      ...STARTER_HAIR,
      ...(Array.isArray(parsed.ownedHairStyles) ? parsed.ownedHairStyles : []),
    ]);
    return {
      ownedOutfits: Array.from(outfits),
      ownedAccessories: Array.from(accessories),
      ownedHairStyles: Array.from(hair),
    };
  } catch {
    return createDefaultWardrobe();
  }
}

export function saveWardrobe(wardrobe: WardrobeState): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WARDROBE_STORAGE_KEY, JSON.stringify(wardrobe));
    }
  } catch {
    // Ignore storage quota issues
  }
}
