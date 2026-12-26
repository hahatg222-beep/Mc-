import { useState } from 'react';
import { ChevronLeft, Globe2, Server, Sliders, Users } from 'lucide-react';
import { GameMode, GameServerEntry } from '../game/types';

interface CreateWorldModalProps {
  defaultMode: GameMode;
  servers: GameServerEntry[];
  activeServerUrl: string;
  onSelectServer: (wsUrl: string) => void;
  onBack: () => void;
  onCreateLocal: (opts: { name: string; mode: GameMode; seed: string; peaceful: boolean }) => void;
  onCreateOnServer247: (opts: {
    name: string;
    playerName: string;
    mode: GameMode;
    seed: string;
    peaceful: boolean;
    serverUrl: string;
  }) => void;
}

type TabId = 'general' | 'advanced' | 'multiplayer';
type DifficultyId = 'peaceful' | 'easy' | 'normal' | 'hard';

export function CreateWorldModal({
  defaultMode,
  servers,
  activeServerUrl,
  onSelectServer,
  onBack,
  onCreateLocal,
  onCreateOnServer247,
}: CreateWorldModalProps) {
  const [tab, setTab] = useState<TabId>('general');
  const [worldName, setWorldName] = useState('Thế giới của tôi');
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('khoi_mp_name')?.trim() || 'Steve';
    } catch {
      return 'Steve';
    }
  });
  const [mode, setMode] = useState<GameMode>(defaultMode);
  const [difficulty, setDifficulty] = useState<DifficultyId>('normal');
  const [seed, setSeed] = useState('');
  const [selectedServerUrl, setSelectedServerUrl] = useState(activeServerUrl);

  const handleSelectDifficulty = (d: DifficultyId) => {
    setDifficulty(d);
  };

  const isPeaceful = difficulty === 'peaceful';

  const handleCreateLocal = () => {
    onCreateLocal({
      name: worldName.trim() || 'Thế giới mới',
      mode,
      seed: seed.trim(),
      peaceful: isPeaceful,
    });
  };

  const handleCreateServer = () => {
    const cleanPlayer = playerName.trim().slice(0, 18) || 'Steve';
    try {
      localStorage.setItem('khoi_mp_name', cleanPlayer);
    } catch {
      // ignore
    }
    onSelectServer(selectedServerUrl);
    onCreateOnServer247({
      name: worldName.trim() || 'Server 24/7',
      playerName: cleanPlayer,
      mode,
      seed: seed.trim(),
      peaceful: isPeaceful,
      serverUrl: selectedServerUrl,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tạo thế giới mới"
        className="w-full max-w-3xl h-[92dvh] max-h-[540px] flex flex-col bg-[#2b2b2b] border-2 border-[#111111] shadow-2xl overflow-hidden"
      >
        {/* Top Bedrock light header bar (matches Screenshot 3) */}
        <div className="flex items-center justify-between px-3 py-2 bg-[#e6e6e6] border-b-2 border-[#111111] shrink-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-sm font-bold text-[#1e1e1e] hover:text-black cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>Quay lại</span>
          </button>
          <h2 className="font-display text-sm sm:text-base font-bold tracking-wider uppercase text-[#1e1e1e]">
            Tạo thế giới mới
          </h2>
          <div className="w-16" aria-hidden="true" />
        </div>

        {/* 2-column Bedrock landscape body */}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          {/* Left sidebar: preview + TẠO + Tạo trên Server 24/7 + section tabs */}
          <div className="w-[150px] sm:w-[220px] shrink-0 bg-[#3a3a3a] border-r-2 border-[#181818] p-2 sm:p-3 flex flex-col gap-2 overflow-y-auto">
            {/* Compact scenic biome preview card */}
            <div className="hidden sm:block relative h-20 w-full border-2 border-[#111111] overflow-hidden bg-gradient-to-b from-[#6ab5ff] via-[#a3dcff] to-[#68a84b]">
              <div className="absolute inset-x-0 bottom-0 h-7 bg-[#548d3a] border-t-2 border-[#75bd52]" />
              <div className="absolute left-4 bottom-6 w-3 h-7 bg-[#6a4427]" />
              <div className="absolute left-1 bottom-11 w-9 h-5 bg-[#3d7c2b]" />
              <div className="absolute right-6 bottom-4 w-12 h-3 bg-[#3689c7]" />
              <span className="absolute top-1 left-1.5 text-[9px] font-bold text-white hud-text-shadow">
                Vô hạn · Overworld + Nether
              </span>
            </div>

            <button
              type="button"
              data-testid="create-world-submit"
              onClick={handleCreateLocal}
              className="mc-btn-pe-green font-display text-sm sm:text-base font-bold py-2 sm:py-2.5 w-full uppercase cursor-pointer"
            >
              Tạo
            </button>
            <button
              type="button"
              data-testid="create-world-server-submit"
              onClick={handleCreateServer}
              className="mc-btn-pe-purple font-display text-[11px] sm:text-xs font-bold py-2 w-full flex items-center justify-center gap-1 cursor-pointer leading-tight"
            >
              <Server className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tạo Server 24/7</span>
            </button>

            <div className="h-px bg-[#555555] my-0.5" />

            <nav className="flex flex-col gap-1" aria-label="Cài đặt tạo thế giới">
              <button
                type="button"
                onClick={() => setTab('general')}
                className={`px-2 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer text-left ${
                  tab === 'general' ? 'bg-[#5a5a5a] text-white border-l-4 border-[#5ec43a]' : 'text-[#cfcfcf] hover:bg-[#4a4a4a]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Chung</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('advanced')}
                className={`px-2 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer text-left ${
                  tab === 'advanced' ? 'bg-[#5a5a5a] text-white border-l-4 border-[#5ec43a]' : 'text-[#cfcfcf] hover:bg-[#4a4a4a]'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Nâng cao</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('multiplayer')}
                className={`px-2 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer text-left ${
                  tab === 'multiplayer' ? 'bg-[#5a5a5a] text-white border-l-4 border-[#5ec43a]' : 'text-[#cfcfcf] hover:bg-[#4a4a4a]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Nhiều người</span>
              </button>
            </nav>
          </div>

          {/* Right settings panel */}
          <div className="flex-1 min-w-0 bg-[#484848] p-3 sm:p-4 overflow-y-auto flex flex-col gap-3 text-white">
            {tab === 'general' && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-[#e6e6e6]">Tên thế giới</span>
                  <input
                    type="text"
                    maxLength={28}
                    value={worldName}
                    onChange={(e) => setWorldName(e.target.value)}
                    placeholder="Thế giới của tôi"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-[#2b2b2b] border-2 border-[#1b1b1b] text-white placeholder:text-[#9a9a9a] focus:outline-none focus:border-white"
                  />
                </label>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#e6e6e6]">Chế độ chơi</span>
                  <div className="grid grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setMode('survival')}
                      className={`py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                        mode === 'survival' ? 'mc-btn-pe-green' : 'mc-btn-pe'
                      }`}
                    >
                      Sinh tồn
                      {mode === 'survival' && (
                        <span className="block mx-auto mt-0.5 w-6 h-0.5 bg-white" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('creative')}
                      className={`py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                        mode === 'creative' ? 'mc-btn-pe-green' : 'mc-btn-pe'
                      }`}
                    >
                      Sáng tạo
                      {mode === 'creative' && (
                        <span className="block mx-auto mt-0.5 w-6 h-0.5 bg-white" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#d4d4d4]">
                    {mode === 'survival'
                      ? 'Thu thập tài nguyên, xây nhà, trồng cây 2 ngày lớn, chiến đấu quái vật và khám phá Địa ngục vô hạn.'
                      : 'Tài nguyên vô hạn, bay tự do và lấy mọi vật phẩm trong tủ đồ sáng tạo.'}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#e6e6e6]">Độ khó</span>
                  <div className="grid grid-cols-4">
                    {(
                      [
                        { id: 'peaceful', label: 'Bình yên' },
                        { id: 'easy', label: 'Dễ' },
                        { id: 'normal', label: 'Thường' },
                        { id: 'hard', label: 'Khó' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDifficulty(opt.id)}
                        className={`py-2 text-[11px] sm:text-xs font-bold cursor-pointer ${
                          difficulty === opt.id ? 'mc-btn-pe-green' : 'mc-btn-pe'
                        }`}
                      >
                        {opt.label}
                        {difficulty === opt.id && (
                          <span className="block mx-auto mt-0.5 w-4 h-0.5 bg-white" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#d4d4d4]">
                    {difficulty === 'peaceful'
                      ? 'Không sinh quái vật thù địch, phù hợp xây dựng thư giãn.'
                      : 'Quái vật xuất hiện ban đêm và dưới hang sâu, không bao giờ sinh quá gần người chơi.'}
                  </p>
                </div>
              </>
            )}

            {tab === 'advanced' && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-[#e6e6e6]">Hạt giống thế giới (Seed)</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={seed}
                    onChange={(e) => setSeed(e.target.value)}
                    placeholder="Bỏ trống = ngẫu nhiên"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-[#2b2b2b] border-2 border-[#1b1b1b] text-white placeholder:text-[#9a9a9a] focus:outline-none focus:border-white"
                  />
                </label>

                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between px-3 py-2 bg-[#383838] border border-[#222222]">
                    <span>Bản đồ không giới hạn</span>
                    <span className="font-bold text-[#8ef06e]">BẬT</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-[#383838] border border-[#222222]">
                    <span>Địa ngục không giới hạn</span>
                    <span className="font-bold text-[#8ef06e]">BẬT</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-[#383838] border border-[#222222]">
                    <span>Cây trồng lớn trong 2 ngày</span>
                    <span className="font-bold text-[#ffe27a]">Mầm → Trung → Lớn</span>
                  </div>
                </div>
              </>
            )}

            {tab === 'multiplayer' && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-[#e6e6e6]">Tên hiển thị</span>
                  <input
                    type="text"
                    maxLength={18}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-[#2b2b2b] border-2 border-[#1b1b1b] text-white focus:outline-none focus:border-white"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-[#e6e6e6]">Chọn Server 24/7</span>
                  <select
                    value={selectedServerUrl}
                    onChange={(e) => setSelectedServerUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#2b2b2b] border-2 border-[#1b1b1b] text-white focus:outline-none focus:border-white"
                  >
                    {servers.map((srv) => (
                      <option key={srv.id} value={srv.wsUrl}>
                        {srv.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="px-3 py-2 bg-[#3a2f56] border border-[#7c58d8] text-xs text-[#efe8ff] leading-relaxed">
                  Bấm nút màu tím <strong>Tạo Server 24/7</strong> bên trái để mở phòng trực tuyến giữ liên tục ngay cả khi chưa có người vào. Bạn bè chỉ cần nhập mã phòng để chơi cùng, bật micro và nhắn tin!
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
