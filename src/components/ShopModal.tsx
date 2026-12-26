import { useState } from 'react';
import { Check, Gift, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  SHOP_ACCESSORIES,
  SHOP_OUTFITS,
  WardrobeState,
  isAccessoryOwned,
  isOutfitOwned,
} from '../game/wardrobeStore';
import { CharacterAccessory, CharacterOutfitStyle } from '../game/types';

interface ShopModalProps {
  wardrobe: WardrobeState;
  onBuyOutfit: (id: CharacterOutfitStyle) => void;
  onBuyAccessory: (id: CharacterAccessory) => void;
  onClose: () => void;
}

export function ShopModal({
  wardrobe,
  onBuyOutfit,
  onBuyAccessory,
  onClose,
}: ShopModalProps) {
  const [tab, setTab] = useState<'outfits' | 'accessories'>('outfits');
  const [notice, setNotice] = useState<string | null>(null);

  const handleBuyOutfit = (id: CharacterOutfitStyle, label: string) => {
    onBuyOutfit(id);
    setNotice(`Đã mua miễn phí "${label}"! Vào mục Đổi nhân vật bên cạnh nhân vật để mặc nhé.`);
  };

  const handleBuyAccessory = (id: CharacterAccessory, label: string) => {
    onBuyAccessory(id);
    setNotice(`Đã mua miễn phí "${label}"! Vào mục Đổi nhân vật bên cạnh nhân vật để đeo nhé.`);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-black/65">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cửa hàng trang phục"
        data-testid="shop-modal"
        className="mc-panel w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#757068] bg-[#e9e0cf]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#c2410c]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#1f1c17] leading-tight">
                Cửa hàng trang phục
              </h2>
              <p className="text-[11px] text-[#574f43]">
                Mua quần áo &amp; phụ kiện siêu đáng yêu miễn phí (0đ) — vào nút Đổi nhân vật để mặc đồ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa hàng"
            className="mc-btn w-9 h-9 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-4 pt-3 pb-2 bg-[#dfd6c5] border-b border-[#9e9483]">
          <button
            type="button"
            onClick={() => setTab('outfits')}
            className={`px-3.5 py-1.5 text-xs font-display font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === 'outfits' ? 'mc-btn-green' : 'mc-btn'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trang phục ({wardrobe.ownedOutfits.length}/{SHOP_OUTFITS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('accessories')}
            className={`px-3.5 py-1.5 text-xs font-display font-bold cursor-pointer flex items-center gap-1.5 ${
              tab === 'accessories' ? 'mc-btn-green' : 'mc-btn'
            }`}
          >
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Phụ kiện ({wardrobe.ownedAccessories.length}/{SHOP_ACCESSORIES.length})</span>
          </button>
        </div>

        {notice && (
          <div className="mx-4 mt-2.5 px-3 py-2 bg-[#ecfdf5] border-2 border-[#059669] text-[#065f46] text-xs font-bold">
            {notice}
          </div>
        )}

        {/* Catalog Grid */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {tab === 'outfits' &&
            SHOP_OUTFITS.map((item) => {
              const owned = isOutfitOwned(wardrobe, item.id);
              return (
                <div
                  key={item.id}
                  className="bg-[#f4efe4] border-2 border-[#757068] p-2.5 flex flex-col items-center gap-2 text-center"
                >
                  <div className="w-12 h-14 flex flex-col items-center justify-center border-2 border-[#2a2621] bg-white/80">
                    <div
                      className="w-7 h-6 border border-[#1f1c17]"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <div
                      className="w-6 h-5 border border-t-0 border-[#1f1c17]"
                      style={{ backgroundColor: item.secondary ?? '#334155' }}
                    />
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="font-display text-xs font-bold text-[#1f1c17] truncate">
                      {item.label}
                    </div>
                    <div className="text-[10px] font-bold text-[#059669]">
                      {owned ? 'Đã sở hữu' : 'Miễn phí · 0đ'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`shop-buy-outfit-${item.id}`}
                    disabled={owned}
                    onClick={() => handleBuyOutfit(item.id, item.label)}
                    className={`w-full py-1.5 text-[11px] font-display font-bold flex items-center justify-center gap-1 ${
                      owned ? 'mc-btn opacity-70 cursor-default' : 'mc-btn-amber cursor-pointer'
                    }`}
                  >
                    {owned ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803d]" aria-hidden="true" />
                        <span>Đã có</span>
                      </>
                    ) : (
                      <span>Mua miễn phí</span>
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'accessories' &&
            SHOP_ACCESSORIES.map((item) => {
              const owned = isAccessoryOwned(wardrobe, item.id);
              return (
                <div
                  key={item.id}
                  className="bg-[#f4efe4] border-2 border-[#757068] p-2.5 flex flex-col items-center gap-2 text-center"
                >
                  <div className="w-12 h-12 flex items-center justify-center border-2 border-[#2a2621] bg-white/80">
                    <div
                      className="w-7 h-7 rounded-sm border-2 border-[#1f1c17]"
                      style={{ backgroundColor: item.swatch }}
                    />
                  </div>
                  <div className="min-w-0 w-full">
                    <div className="font-display text-xs font-bold text-[#1f1c17] truncate">
                      {item.label}
                    </div>
                    <div className="text-[10px] font-bold text-[#059669]">
                      {owned ? 'Đã sở hữu' : 'Miễn phí · 0đ'}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`shop-buy-acc-${item.id}`}
                    disabled={owned}
                    onClick={() => handleBuyAccessory(item.id, item.label)}
                    className={`w-full py-1.5 text-[11px] font-display font-bold flex items-center justify-center gap-1 ${
                      owned ? 'mc-btn opacity-70 cursor-default' : 'mc-btn-amber cursor-pointer'
                    }`}
                  >
                    {owned ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803d]" aria-hidden="true" />
                        <span>Đã có</span>
                      </>
                    ) : (
                      <span>Mua miễn phí</span>
                    )}
                  </button>
                </div>
              );
            })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t-2 border-[#757068] bg-[#d9d3c7]">
          <span className="text-[11px] font-semibold text-[#4a443b]">
            Cửa hàng chỉ để mua quần áo — không đổi trực tiếp nhân vật tại đây
          </span>
          <button
            type="button"
            onClick={onClose}
            className="mc-btn-green px-4 py-1.5 text-xs font-display font-bold cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}
