import { memo, useMemo } from 'react';
import { ITEM_DEFS } from '../game/data';
import { textures } from '../game/textures';

interface ItemIconProps {
  itemId: string;
  size?: number;
  className?: string;
}

const ICON_DATA_URL_CACHE = new Map<string, string>();
let scratchCanvas: HTMLCanvasElement | null = null;

function getItemIconUrl(itemId: string): string {
  const cached = ICON_DATA_URL_CACHE.get(itemId);
  if (cached !== undefined) return cached;

  textures.init();
  if (!scratchCanvas && typeof document !== 'undefined') {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 16;
    scratchCanvas.height = 16;
  }
  const canvas = scratchCanvas;
  if (!canvas) return '';
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 16, 16);
  ctx.imageSmoothingEnabled = false;
  const def = ITEM_DEFS[itemId];
  const src =
    textures.getItemCanvas(itemId, def?.blockId) ??
    (def?.wallId !== undefined ? textures.getWall(def.wallId) : undefined);
  if (src) {
    ctx.drawImage(src, 0, 0, 16, 16);
  }
  const url = canvas.toDataURL();
  ICON_DATA_URL_CACHE.set(itemId, url);
  return url;
}

export const ItemIcon = memo(function ItemIcon({ itemId, size = 32, className = '' }: ItemIconProps) {
  const url = useMemo(() => getItemIconUrl(itemId), [itemId]);

  if (!url) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-block shrink-0 pointer-events-none ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={url}
      width={size}
      height={size}
      alt=""
      draggable={false}
      style={{ width: size, height: size }}
      className={`pixelated pointer-events-none select-none shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
});
