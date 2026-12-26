import { ShoppingBag, UserRoundCog, Users } from 'lucide-react';
import { FriendProfile } from '../game/friendsStore';
import { CharacterAppearance } from '../game/types';

interface TitleScreenProps {
  hasSave: boolean;
  savedCount: number;
  appearance: CharacterAppearance;
  friendProfile: FriendProfile;
  onOpenPlayMenu: () => void;
  onOpenFriends: () => void;
  onQuickContinue: () => void;
  onOpenShop: () => void;
  onOpenCharacter: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  hasSave,
  savedCount,
  appearance,
  friendProfile,
  onOpenPlayMenu,
  onOpenFriends,
  onQuickContinue,
  onOpenShop,
  onOpenCharacter,
  onOpenSettings,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 sm:px-8 py-3 sm:py-6 pointer-events-none overflow-hidden bg-gradient-to-b from-black/10 via-transparent to-black/40">
      {/* Top-left compact Friend Profile pill opening Kết bạn & Hồ sơ */}
      <div className="w-full flex items-center justify-between pointer-events-auto">
        <button
          type="button"
          data-testid="title-friends-btn"
          onClick={onOpenFriends}
          className="mc-btn-pe px-2.5 py-1.5 flex items-center gap-2 cursor-pointer"
        >
          <img
            src={friendProfile.avatarUrl}
            alt={friendProfile.name}
            className="w-7 h-7 rounded border border-[#1b1b1b] object-cover bg-[#232323]"
          />
          <div className="text-left leading-tight">
            <div className="text-xs font-bold text-[#1f1c17] flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#2d6e1d]" aria-hidden="true" />
              <span>{friendProfile.name}</span>
            </div>
            <div className="text-[10px] font-semibold text-[#4b4439]">
              Kết bạn &amp; Hồ sơ · {friendProfile.friendCode}
            </div>
          </div>
        </button>
      </div>
      {/* Main layout: matches MCPE 1.21 start screen — Logo on top, 3 centered gray beveled buttons, character preview + Đổi nhân vật beside it */}
      <div className="w-full max-w-5xl flex flex-col items-center justify-center gap-3 sm:gap-5 my-auto relative pointer-events-auto">
        {/* Classic Minecraft 3D stone logo + tilted yellow splash */}
        <div className="relative flex flex-col items-center">
          <svg
            viewBox="0 0 540 124"
            className="w-[270px] sm:w-[440px] md:w-[510px] landscape-title-svg h-auto"
            role="img"
            aria-label="Minecraft cibi"
          >
            <text
              x="273"
              y="84"
              textAnchor="middle"
              fill="#333333"
              stroke="#141414"
              strokeWidth="12"
              paintOrder="stroke fill"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="60"
              letterSpacing="4"
            >
              MINECRAFT
            </text>
            <text
              x="270"
              y="78"
              textAnchor="middle"
              fill="#d6d6d6"
              stroke="#1c1c1c"
              strokeWidth="8"
              paintOrder="stroke fill"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="60"
              letterSpacing="4"
            >
              MINECRAFT
            </text>
            <rect x="120" y="92" width="300" height="21" fill="#181818" />
            <rect x="123" y="95" width="294" height="15" fill="#7a5638" />
            <rect x="123" y="95" width="294" height="6" fill="#5aa038" />
            <rect x="123" y="95" width="294" height="3" fill="#7dd152" />
            <text
              x="270"
              y="107"
              textAnchor="middle"
              fill="#fff7d6"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="11"
              letterSpacing="5"
            >
              CIBI EDITION
            </text>
          </svg>
          <span
            className="mc-splash absolute -right-2 sm:-right-8 bottom-3 sm:bottom-5 font-display text-[11px] sm:text-sm font-bold text-[#ffff00] whitespace-nowrap pointer-events-none select-none"
            aria-hidden="true"
          >
            Không giới hạn!
          </span>
        </div>

        {/* Center 3-button column + Right-side Character preview with Đổi nhân vật right beside it */}
        <div className="w-full flex items-center justify-center relative gap-4">
          <div className="w-full max-w-[260px] sm:max-w-[300px] flex flex-col gap-2 sm:gap-2.5">
            <button
              type="button"
              data-start="true"
              data-testid="title-play-btn"
              onClick={onOpenPlayMenu}
              className="mc-btn-pe font-display text-base sm:text-lg font-bold py-2.5 sm:py-3 w-full cursor-pointer tracking-wide"
            >
              Chơi
            </button>
            <button
              type="button"
              data-testid="title-settings-btn"
              onClick={onOpenSettings}
              className="mc-btn-pe font-display text-base sm:text-lg font-bold py-2.5 sm:py-3 w-full cursor-pointer tracking-wide"
            >
              Cài đặt
            </button>
            <button
              type="button"
              data-testid="title-shop-btn"
              onClick={onOpenShop}
              className="mc-btn-pe font-display text-base sm:text-lg font-bold py-2.5 sm:py-3 w-full cursor-pointer tracking-wide flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-[#b8860b]" aria-hidden="true" />
              <span>Cửa hàng trang phục</span>
            </button>

            <button
              type="button"
              onClick={onOpenCharacter}
              data-testid="title-character-btn-mobile"
              className="sm:hidden mc-btn-pe font-display text-sm font-bold py-2 w-full cursor-pointer flex items-center justify-center gap-1.5"
            >
              <UserRoundCog className="w-4 h-4 text-[#4a5568]" aria-hidden="true" />
              <span>Đổi nhân vật &amp; đồ</span>
            </button>

            {hasSave && (
              <button
                type="button"
                data-testid="title-quick-continue-btn"
                onClick={onQuickContinue}
                className="mc-btn-pe-green font-display text-xs sm:text-sm font-bold py-1.5 w-full cursor-pointer mt-0.5"
              >
                Chơi tiếp ngay ({savedCount} map)
              </button>
            )}
          </div>

          {/* Right side: live character icon + "Đổi nhân vật" button right beside it */}
          <div className="hidden sm:flex items-end gap-2.5 absolute right-1 md:right-6 bottom-0">
            <button
              type="button"
              data-testid="title-character-btn"
              onClick={onOpenCharacter}
              className="mc-btn-pe font-display text-xs font-bold px-3 py-2 cursor-pointer flex items-center gap-1.5 mb-2"
            >
              <UserRoundCog className="w-4 h-4 text-[#2b6cb0]" aria-hidden="true" />
              <span>Đổi nhân vật</span>
            </button>
            <div className="flex flex-col items-center gap-1">
              <span className="font-display text-xs font-bold text-white hud-text-shadow">
                {appearance.gender === 'female' ? 'Alex' : 'Steve'}
              </span>
              <div className="relative w-16 h-24 md:w-20 md:h-28 flex flex-col items-center justify-end drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]">
                {/* Hair / head */}
                <div className="relative w-9 h-9 md:w-10 md:h-10 border-2 border-[#1b1b1b]" style={{ backgroundColor: appearance.skinTone }}>
                  <div className="absolute inset-x-0 top-0 h-3" style={{ backgroundColor: appearance.hairColor }} />
                  {appearance.gender === 'female' && (
                    <>
                      <div className="absolute left-0 top-2 w-1.5 h-6" style={{ backgroundColor: appearance.hairColor }} />
                      <div className="absolute right-0 top-2 w-1.5 h-6" style={{ backgroundColor: appearance.hairColor }} />
                    </>
                  )}
                  {/* Eyes */}
                  <div className="absolute left-1.5 top-4 w-1.5 h-1.5 bg-[#1e1e1e]" />
                  <div className="absolute right-1.5 top-4 w-1.5 h-1.5 bg-[#1e1e1e]" />
                </div>
                {/* Torso & arms */}
                <div className="flex items-start -mt-px">
                  <div className="w-3 h-9 md:h-10 border-2 border-r-0 border-[#1b1b1b]" style={{ backgroundColor: appearance.shirtColor }} />
                  <div className="w-9 h-9 md:w-10 md:h-10 border-2 border-[#1b1b1b]" style={{ backgroundColor: appearance.shirtColor }} />
                  <div className="w-3 h-9 md:h-10 border-2 border-l-0 border-[#1b1b1b]" style={{ backgroundColor: appearance.shirtColor }} />
                </div>
                {/* Legs */}
                <div className="flex items-start -mt-px">
                  <div className="w-4.5 h-7 md:w-5 md:h-8 border-2 border-r-0 border-[#1b1b1b]" style={{ backgroundColor: appearance.pantsColor }} />
                  <div className="w-4.5 h-7 md:w-5 md:h-8 border-2 border-l-0 border-[#1b1b1b]" style={{ backgroundColor: appearance.pantsColor }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet bottom line */}
      <div className="w-full flex items-center justify-between text-[10px] sm:text-xs font-medium text-[#f2f2f2] hud-text-shadow">
        <span>Minecraft Cibi · Bản đồ &amp; Địa ngục vô hạn</span>
        <span className="hidden sm:inline">A/D Di chuyển (2× chạy) · C/S Ngồi/Nằm/Lặn</span>
      </div>
    </div>
  );
}
