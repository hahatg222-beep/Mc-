/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { ChestModal } from './components/ChestModal';
import { CreateWorldModal } from './components/CreateWorldModal';
import { FurnaceModal } from './components/FurnaceModal';
import { GameOverModal } from './components/GameOverModal';
import { Hud } from './components/Hud';
import { IntroOverlay } from './components/IntroOverlay';
import { InventoryModal } from './components/InventoryModal';
import { MapsModal } from './components/MapsModal';
import { PauseModal } from './components/PauseModal';
import { PlayModal, PlayModalTab } from './components/PlayModal';
import { RoomModal } from './components/RoomModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { TradeModal } from './components/TradeModal';
import { audio } from './game/audio';
import { GameEngine } from './game/engine';
import {
  applyOrientationMode,
  enterImmersive,
  isAndroidOrTouchClient,
} from './game/immersive';
import { loadFriendProfile } from './game/friendsStore';
import { loadServerList } from './game/serverRegistry';
import {
  WardrobeState,
  buyWardrobeAccessory,
  buyWardrobeOutfit,
  loadWardrobe,
  saveWardrobe,
} from './game/wardrobeStore';
import { GameMode, HudSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [playMenuTab, setPlayMenuTab] = useState<PlayModalTab | null>(null);
  const [friendProfile, setFriendProfile] = useState(() => loadFriendProfile('Steve'));
  const [showCreateWorld, setShowCreateWorld] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [wardrobe, setWardrobe] = useState<WardrobeState>(() => loadWardrobe());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const orientationMode = snap?.controlSettings.orientationMode ?? 'auto';
  useEffect(() => {
    void applyOrientationMode(orientationMode);
  }, [orientationMode]);

  // Maintain Android sticky immersive fullscreen only on initial launch / tab resume (never hijack touch HUD taps)
  useEffect(() => {
    if (!isAndroidOrTouchClient()) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void enterImmersive(orientationMode);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [orientationMode]);

  // Prevent accidental pinch-zoom gestures on iOS & keep nav bar hidden from accidental exit
  useEffect(() => {
    const blockGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', blockGesture);
    document.addEventListener('gesturechange', blockGesture);
    return () => {
      document.removeEventListener('gesturestart', blockGesture);
      document.removeEventListener('gesturechange', blockGesture);
    };
  }, []);

  // Guard accidental back button / swipe-back exit while playing
  const isPlaying = snap?.screenState === 'playing';
  useEffect(() => {
    if (!isPlaying) return;
    try {
      window.history.pushState({ khoiGameGuard: true }, '');
    } catch {
      // Ignore sandboxed iframe history restrictions
    }
    const onPopState = () => {
      try {
        window.history.pushState({ khoiGameGuard: true }, '');
      } catch {
        // Ignore
      }
      engineRef.current?.handleAccidentalBack();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isPlaying]);

  const handleBuyOutfit = useCallback((id: Parameters<typeof buyWardrobeOutfit>[1]) => {
    setWardrobe((prev) => {
      const next = buyWardrobeOutfit(prev, id);
      saveWardrobe(next);
      return next;
    });
  }, []);

  const handleBuyAccessory = useCallback((id: Parameters<typeof buyWardrobeAccessory>[1]) => {
    setWardrobe((prev) => {
      const next = buyWardrobeAccessory(prev, id);
      saveWardrobe(next);
      return next;
    });
  }, []);

  const handleMountMinimap = useCallback((el: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(el);
  }, []);

  const handleTouch = useCallback(
    (control: 'left' | 'right' | 'jump' | 'attack' | 'crawl', active: boolean) => {
      engineRef.current?.setTouchControl(control, active);
    },
    []
  );

  const handleSelectSlot = useCallback((idx: number) => {
    engineRef.current?.selectSlot(idx);
  }, []);

  const handleOpenInventory = useCallback(() => {
    engineRef.current?.openInventory();
  }, []);

  const handleOpenMaps = useCallback(() => {
    engineRef.current?.openMapsModal();
  }, []);

  const handleOpenRoom = useCallback(() => {
    engineRef.current?.openRoomModal();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleStart = useCallback(
    (mode: GameMode, continueSave: boolean, seedInput?: string) => {
      if (isAndroidOrTouchClient()) {
        void enterImmersive(orientationMode);
      }
      engineRef.current?.startGame(mode, continueSave, seedInput);
    },
    [orientationMode]
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#1a1816]">
      {/* Isolated Full-Viewport 2D Game Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="block w-full h-full pixelated cursor-crosshair touch-none"
        tabIndex={0}
      />

      {snap?.screenState === 'title' && (
        <TitleScreen
          hasSave={snap.hasSave}
          savedCount={snap.savedMaps.length}
          appearance={snap.appearance}
          friendProfile={friendProfile}
          onOpenPlayMenu={() => setPlayMenuTab('worlds')}
          onOpenFriends={() => setPlayMenuTab('friends')}
          onQuickContinue={() => handleStart(snap.mode, true)}
          onOpenShop={() => setShowShop(true)}
          onOpenCharacter={() => engineRef.current?.openCharacterModal()}
          onOpenSettings={() => engineRef.current?.openSettingsModal()}
        />
      )}

      {snap?.screenState === 'title' && playMenuTab && !showCreateWorld && !snap.modal && (
        <PlayModal
          snap={snap}
          initialTab={playMenuTab}
          hasSave={snap.hasSave}
          onQuickContinue={() => {
            setPlayMenuTab(null);
            handleStart(snap.mode, true);
          }}
          onOpenCreateWorld={() => setShowCreateWorld(true)}
          onLoadMap={async (id) => {
            const ok = await engineRef.current?.loadMapById(id);
            if (ok) setPlayMenuTab(null);
            return Boolean(ok);
          }}
          onDeleteMap={(id) => engineRef.current?.deleteMap(id)}
          onExportJson={() => engineRef.current?.exportCurrentMapJson()}
          onImportJson={(raw) => engineRef.current?.importMapJson(raw)}
          onSelectServer={(wsUrl) => engineRef.current?.setMultiplayerServerUrl(wsUrl)}
          onCreateRoom={(name, mode, opts) => {
            setPlayMenuTab(null);
            engineRef.current?.createMultiplayerRoom(name, mode, opts);
          }}
          onJoinRoom={(code, name) => {
            setPlayMenuTab(null);
            engineRef.current?.joinMultiplayerRoom(code, name);
          }}
          onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
          onSendChat={(text, targetId) => engineRef.current?.sendRoomChat(text, targetId)}
          onToggleMic={() => void engineRef.current?.toggleVoiceMic()}
          onToggleMicMute={() => engineRef.current?.toggleVoiceMute()}
          onClose={() => {
            setFriendProfile(loadFriendProfile('Steve'));
            setPlayMenuTab(null);
          }}
        />
      )}

      {snap?.screenState === 'title' && showCreateWorld && !snap.modal && (
        <CreateWorldModal
          defaultMode={snap.mode}
          servers={loadServerList()}
          activeServerUrl={snap.room.serverUrl || loadServerList()[0]?.wsUrl || ''}
          onSelectServer={(wsUrl) => engineRef.current?.setMultiplayerServerUrl(wsUrl)}
          onBack={() => setShowCreateWorld(false)}
          onCreateLocal={(opts) => {
            setShowCreateWorld(false);
            setPlayMenuTab(null);
            handleStart(opts.mode, false, opts.seed);
          }}
          onCreateOnServer247={(opts) => {
            setShowCreateWorld(false);
            setPlayMenuTab(null);
            engineRef.current?.setMultiplayerServerUrl(opts.serverUrl);
            const numericSeed = opts.seed.trim() ? Number(opts.seed.trim()) : undefined;
            engineRef.current?.createMultiplayerRoom(opts.playerName, opts.mode, {
              roomName: opts.name,
              persistent247: true,
              peaceful: opts.peaceful,
              seed: Number.isFinite(numericSeed) ? numericSeed : undefined,
            });
          }}
        />
      )}

      {snap && (snap.screenState === 'playing' || snap.screenState === 'paused' || snap.screenState === 'gameover') && (
        <Hud
          snap={snap}
          onSelectSlot={handleSelectSlot}
          onOpenInventory={handleOpenInventory}
          onOpenMaps={handleOpenMaps}
          onOpenRoom={handleOpenRoom}
          onTogglePause={handleTogglePause}
          onMountMinimap={handleMountMinimap}
          onTouch={handleTouch}
          onFishingReel={(held) => engineRef.current?.setFishingReelHeld(held)}
          onFishingCancel={() => engineRef.current?.cancelFishing()}
          onAttachBait={() => engineRef.current?.attachBaitToFishingRod()}
          onSendChat={(text, targetId) => engineRef.current?.sendRoomChat(text, targetId)}
          onTriggerEmote={(emote) => engineRef.current?.triggerCharacterEmote(emote)}
          onSetExpression={(expr) => engineRef.current?.setCharacterExpression(expr)}
          onTriggerFriendAction={(actionId, targetPeerId) => engineRef.current?.triggerFriendAction(actionId, targetPeerId)}
        />
      )}

      {snap?.screenState === 'playing' && snap.modal?.kind === 'inventory' && (
        <InventoryModal
          snap={snap}
          nearTable={snap.modal.nearTable}
          onClose={() => engineRef.current?.closeModal()}
          onCraft={(id) => engineRef.current?.craft(id)}
          onCreativeGive={(id, single, targetSlot) => engineRef.current?.giveCreativeItem(id, single, targetSlot)}
          onCreativeClearSlot={(idx) => engineRef.current?.clearInventorySlot(idx)}
          onSlotClick={(idx) => engineRef.current?.equipOrMoveSlot(idx)}
          onMoveSlot={(from, to, split) => engineRef.current?.moveInventorySlot(from, to, split)}
          onSortBackpack={() => engineRef.current?.sortInventoryBackpack()}
          onDropSlot={(idx, single) => engineRef.current?.dropInventorySlot(idx, single)}
          onUnequipArmor={(slot) => engineRef.current?.unequipArmor(slot)}
        />
      )}

      {snap?.screenState === 'playing' && snap.modal?.kind === 'furnace' && snap.activeFurnace && (
        <FurnaceModal
          snap={snap}
          furnace={snap.activeFurnace}
          onClose={() => engineRef.current?.closeModal()}
          onTransfer={(kind, idx) => engineRef.current?.transferFurnace(kind, idx)}
        />
      )}

      {snap?.screenState === 'playing' && snap.modal?.kind === 'chest' && snap.activeChest && (
        <ChestModal
          snap={snap}
          chest={snap.activeChest}
          onClose={() => engineRef.current?.closeModal()}
          onTransfer={(dir, idx) => engineRef.current?.transferChest(dir, idx)}
        />
      )}

      {snap?.screenState === 'playing' && snap.modal?.kind === 'trade' && snap.activeVillager && (
        <TradeModal
          snap={snap}
          villager={snap.activeVillager}
          onClose={() => engineRef.current?.closeModal()}
          onTrade={(id) => engineRef.current?.tradeWithVillager(id)}
        />
      )}

      {snap?.screenState === 'paused' &&
        snap.modal?.kind !== 'maps' &&
        snap.modal?.kind !== 'settings' &&
        snap.modal?.kind !== 'room' &&
        snap.modal?.kind !== 'character' && (
          <PauseModal
            snap={snap}
            onResume={() => engineRef.current?.togglePause()}
            onSave={() => engineRef.current?.saveWorld(true)}
            onOpenMaps={() => engineRef.current?.openMapsModal()}
            onOpenRoom={handleOpenRoom}
            onOpenCharacter={() => engineRef.current?.openCharacterModal()}
            onOpenSettings={() => engineRef.current?.openSettingsModal()}
            onSwitchMode={(m) => engineRef.current?.setMode(m)}
            onTitle={() => engineRef.current?.goToTitle()}
          />
        )}

      {showShop && (
        <ShopModal
          wardrobe={wardrobe}
          onBuyOutfit={handleBuyOutfit}
          onBuyAccessory={handleBuyAccessory}
          onClose={() => setShowShop(false)}
        />
      )}

      {snap?.modal?.kind === 'character' && (
        <CharacterModal
          initialAppearance={snap.appearance}
          wardrobe={wardrobe}
          onSave={(appearance) => {
            engineRef.current?.setCharacterAppearance(appearance);
            engineRef.current?.closeModal();
          }}
          onClose={() => engineRef.current?.closeModal()}
        />
      )}

      {snap?.modal?.kind === 'room' && (
        <RoomModal
          room={snap.room}
          defaultMode={snap.mode}
          pendingJoinCode={engineRef.current?.getPendingRoomCode()}
          onCreateRoom={(name, mode) => engineRef.current?.createMultiplayerRoom(name, mode)}
          onJoinRoom={(code, name) => engineRef.current?.joinMultiplayerRoom(code, name)}
          onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
          onSendChat={(text, targetId) => engineRef.current?.sendRoomChat(text, targetId)}
          onToggleMic={() => void engineRef.current?.toggleVoiceMic()}
          onToggleMicMute={() => engineRef.current?.toggleVoiceMute()}
          onClose={() => engineRef.current?.closeModal()}
        />
      )}

      {snap?.modal?.kind === 'settings' && (
        <SettingsModal
          isInGame={snap.screenState === 'playing' || snap.screenState === 'paused'}
          peaceful={snap.peaceful}
          controlSettings={snap.controlSettings}
          musicState={snap.musicState}
          onSelectMusicDisc={(idx) => audio.playMusicDisc(idx, true)}
          onToggleMusicPlay={() => audio.toggleMusicPlay()}
          onNextMusicDisc={() => audio.nextMusicDisc()}
          onPrevMusicDisc={() => audio.prevMusicDisc()}
          onSetMusicVolume={(v) => audio.setMusicVolume(v)}
          onToggleMusicAutoNext={() => audio.setMusicAutoNext(!snap.musicState.autoNext)}
          onTogglePeaceful={() => engineRef.current?.togglePeaceful()}
          onUpdateControlSettings={(patch) => engineRef.current?.updateControlSettings(patch)}
          onResetControlSettings={() => engineRef.current?.resetControlSettings()}
          onClose={() => engineRef.current?.closeModal()}
        />
      )}

      {snap?.modal?.kind === 'maps' && (
        <MapsModal
          snap={snap}
          canSaveCurrent={snap.screenState === 'playing' || snap.screenState === 'paused'}
          onClose={() => engineRef.current?.closeModal()}
          onSaveAs={(name) => engineRef.current?.saveMapAs(name)}
          onLoadMap={(id) => engineRef.current?.loadMapById(id)}
          onDeleteMap={(id) => engineRef.current?.deleteMap(id)}
          onExportJson={() => engineRef.current?.exportCurrentMapJson()}
          onImportJson={(raw) => engineRef.current?.importMapJson(raw)}
        />
      )}

      {snap?.screenState === 'gameover' && (
        <GameOverModal
          snap={snap}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onNewWorld={() => engineRef.current?.startGame(snap.mode, false)}
        />
      )}

      {showIntro && <IntroOverlay onDone={() => setShowIntro(false)} />}
    </main>
  );
}
