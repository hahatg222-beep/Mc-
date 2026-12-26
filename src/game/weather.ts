import {
  doesBlockWeather,
  getWeatherWindVector,
  isPointExposedToWeather,
  isRegionalPrecip,
  stepWeatherDropSubsteps,
} from './rules';
import { BlockId, RegionalWeatherKind } from './types';

type ParticleKind = 'rain' | 'snow' | 'sand' | 'petal' | 'mist' | 'rainbow' | 'meteor' | 'golden' | 'frost';

interface PooledWeatherDrop {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  size: number;
  layer: number;
  phase: number;
  isSnow: boolean;
  pKind: ParticleKind;
}

interface PooledWeatherSplash {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'drop' | 'ripple' | 'snow' | 'dust';
}

const DROP_POOL_SIZE = 320;
const SPLASH_POOL_SIZE = 220;

/**
 * Zero-allocation object-pooled weather system strictly scoped to the active camera viewport.
 * Renders distinct regional weather effects (sandstorm, blizzard, blossom breeze, monsoon,
 * swamp mist, rainbow shower, rain, thunder, snow) while strictly keeping indoors dry.
 */
export class WeatherParticleSystem {
  private drops: PooledWeatherDrop[];
  private splashes: PooledWeatherSplash[];
  private dropCursor = 0;
  private splashCursor = 0;
  private lastWeather: RegionalWeatherKind = 'clear';

  constructor() {
    this.drops = Array.from({ length: DROP_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      len: 0.6,
      size: 1.5,
      layer: 1,
      phase: 0,
      isSnow: false,
      pKind: 'rain',
    }));
    this.splashes = Array.from({ length: SPLASH_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.3,
      size: 2,
      kind: 'drop',
    }));
  }

  clear() {
    for (let i = 0; i < this.drops.length; i++) this.drops[i].active = false;
    for (let i = 0; i < this.splashes.length; i++) this.splashes[i].active = false;
  }

  private allocDrop(): PooledWeatherDrop | null {
    for (let i = 0; i < this.drops.length; i++) {
      const idx = (this.dropCursor + i) % this.drops.length;
      if (!this.drops[idx].active) {
        this.dropCursor = (idx + 1) % this.drops.length;
        return this.drops[idx];
      }
    }
    return null;
  }

  private allocSplash(): PooledWeatherSplash | null {
    for (let i = 0; i < this.splashes.length; i++) {
      const idx = (this.splashCursor + i) % this.splashes.length;
      if (!this.splashes[idx].active) {
        this.splashCursor = (idx + 1) % this.splashes.length;
        return this.splashes[idx];
      }
    }
    return null;
  }

  private spawnImpact(
    x: number,
    y: number,
    pKind: ParticleKind,
    windVx: number,
    hitBlock: BlockId = BlockId.AIR
  ) {
    if (pKind === 'petal' || pKind === 'mist' || pKind === 'golden') return;
    if (pKind === 'meteor') {
      const s = this.allocSplash();
      if (!s) return;
      s.active = true;
      s.x = x;
      s.y = y - 0.05;
      s.vx = (Math.random() - 0.5) * 1.8;
      s.vy = -1.6 - Math.random() * 1.2;
      s.life = 0.45 + Math.random() * 0.25;
      s.maxLife = s.life;
      s.size = 3.2 + Math.random() * 2.0;
      s.kind = 'snow';
      return;
    }
    if (pKind === 'frost') {
      const s = this.allocSplash();
      if (!s) return;
      s.active = true;
      s.x = x;
      s.y = y - 0.04;
      s.vx = (Math.random() - 0.5) * 0.9;
      s.vy = -0.8 - Math.random() * 0.5;
      s.life = 0.65;
      s.maxLife = 0.65;
      s.size = 2.8;
      s.kind = 'snow';
      return;
    }
    if (pKind === 'sand') {
      const s = this.allocSplash();
      if (!s) return;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.25;
      s.y = y - 0.04;
      s.vx = windVx * 0.16 + (Math.random() - 0.5) * 0.9;
      s.vy = -0.5 - Math.random() * 0.6;
      s.life = 0.28 + Math.random() * 0.2;
      s.maxLife = s.life;
      s.size = 2.4 + Math.random() * 1.8;
      s.kind = 'dust';
      return;
    }
    if (pKind === 'snow') {
      const s = this.allocSplash();
      if (!s) return;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.22;
      s.y = y - 0.03;
      s.vx = (Math.random() - 0.5) * 0.7 + windVx * 0.08;
      s.vy = -0.35 - Math.random() * 0.45;
      s.life = 0.55 + Math.random() * 0.35;
      s.maxLife = s.life;
      s.size = 2.6 + Math.random() * 2.1;
      s.kind = 'snow';
      return;
    }

    const ring = this.allocSplash();
    if (ring) {
      ring.active = true;
      ring.x = x;
      ring.y = y - 0.02;
      ring.vx = 0;
      ring.vy = 0;
      ring.life = hitBlock === BlockId.WATER ? 0.38 : 0.24;
      ring.maxLife = ring.life;
      ring.size = hitBlock === BlockId.WATER ? 11 : 7;
      ring.kind = 'ripple';
    }

    const count = hitBlock === BlockId.WATER ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const s = this.allocSplash();
      if (!s) return;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.16;
      s.y = y - 0.04;
      const side = i === 0 ? -1 : i === 1 ? 1 : (Math.random() - 0.5) * 0.6;
      s.vx = side * (0.7 + Math.random() * 1.15) + windVx * 0.05;
      s.vy = -1.75 - Math.random() * 1.65;
      s.life = 0.18 + Math.random() * 0.14;
      s.maxLife = s.life;
      s.size = 1.6 + Math.random() * 1.1;
      s.kind = 'drop';
    }
  }

  private resolveParticleKind(weather: RegionalWeatherKind): ParticleKind {
    if (weather === 'sandstorm') return 'sand';
    if (weather === 'snow' || weather === 'blizzard') return 'snow';
    if (weather === 'blossom_breeze' || weather === 'petal_storm') return 'petal';
    if (weather === 'swamp_mist') return 'mist';
    if (weather === 'rainbow_shower') return 'rainbow';
    if (weather === 'meteor_shower') return 'meteor';
    if (weather === 'golden_mist') return 'golden';
    if (weather === 'diamond_frost') return 'frost';
    return 'rain';
  }

  update(input: {
    weather: RegionalWeatherKind;
    dt: number;
    elapsed: number;
    camMinX: number;
    camMaxX: number;
    camMinY: number;
    camMaxY: number;
    shelterFactor: number;
    getBlock: (tx: number, ty: number) => BlockId;
  }) {
    const dt = Math.max(0, Math.min(0.05, input.dt));
    const { weather, elapsed, camMinX, camMaxX, camMinY, camMaxY, getBlock } = input;

    if (weather !== this.lastWeather) {
      if (!isRegionalPrecip(weather)) this.clear();
      this.lastWeather = weather;
    }

    const activeWeather = isRegionalPrecip(weather);
    const pKind = this.resolveParticleKind(weather);
    const isSnowLike =
      pKind === 'snow' || pKind === 'petal' || pKind === 'mist' || pKind === 'golden' || pKind === 'frost';
    const wind = getWeatherWindVector(weather, elapsed);

    const pad = 6;
    const minX = camMinX - pad;
    const maxX = camMaxX + pad;
    const minY = camMinY - 6;
    const maxY = camMaxY + 2;

    let activeCount = 0;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.active) continue;

      if (d.x < minX - 4 || d.x > maxX + 4 || d.y > maxY + 2 || d.y < minY - 6 || !activeWeather) {
        d.active = false;
        continue;
      }

      const layerParallax = d.layer === 0 ? 0.72 : d.layer === 1 ? 1.0 : 1.24;
      const wobble =
        d.pKind === 'petal'
          ? Math.sin(elapsed * 2.8 + d.phase) * 2.1
          : d.pKind === 'mist'
            ? Math.sin(elapsed * 1.4 + d.phase) * 0.8
            : d.isSnow
              ? Math.sin(elapsed * 2.2 + d.phase) * 1.45
              : 0;
      const vx = wind.vx * layerParallax + wobble;
      const vy = d.vy;

      const res = stepWeatherDropSubsteps({
        x: d.x,
        y: d.y,
        vx,
        vy,
        dt,
        maxSubstepDist: 0.3,
        getBlock,
      });

      if (res.hit) {
        d.active = false;
        this.spawnImpact(res.hitX, res.hitY, d.pKind, wind.vx, res.hitBlock);
        continue;
      }

      d.x = res.x;
      d.y = res.y;
      d.vx = vx;
      activeCount++;
    }

    if (activeWeather) {
      const targetDrops =
        weather === 'thunder' || weather === 'blizzard'
          ? 260
          : weather === 'monsoon' || weather === 'sandstorm'
            ? 235
            : weather === 'rain'
              ? 195
              : weather === 'petal_storm'
                ? 155
                : weather === 'rainbow_shower'
                  ? 135
                  : weather === 'snow' || weather === 'diamond_frost'
                    ? 130
                    : weather === 'golden_mist'
                      ? 88
                      : weather === 'meteor_shower'
                        ? 34
                        : weather === 'blossom_breeze'
                          ? 68
                          : 48;
      const spawnCap = Math.min(targetDrops - activeCount, weather === 'thunder' || weather === 'blizzard' ? 46 : 32);
      const spanX = Math.max(8, maxX - minX + Math.abs(wind.vx) * 0.9);
      const startXOffset = wind.vx < 0 ? 0 : -Math.abs(wind.vx) * 0.9;

      for (let s = 0; s < spawnCap; s++) {
        const d = this.allocDrop();
        if (!d) break;
        const sx = minX + startXOffset + Math.random() * spanX;
        const sy =
          pKind === 'sand' || pKind === 'mist'
            ? camMinY + Math.random() * Math.max(4, camMaxY - camMinY)
            : camMinY - 0.5 - Math.random() * 4.5;

        if (doesBlockWeather(getBlock(Math.floor(sx), Math.floor(sy)))) continue;

        const exposed = isPointExposedToWeather({
          x: sx,
          y: sy,
          windVx: wind.vx,
          windVy: Math.max(2, wind.vy),
          maxDist: 28,
          stepSize: 0.4,
          getBlock,
        }).exposed;
        if (!exposed) continue;

        const rLayer = Math.random();
        const layer = rLayer < 0.36 ? 0 : rLayer < 0.8 ? 1 : 2;
        const speedMul = layer === 0 ? 0.78 : layer === 1 ? 1.0 : 1.28;

        d.active = true;
        d.x = sx;
        d.y = sy;
        d.layer = layer;
        d.isSnow = isSnowLike;
        d.pKind = pKind;
        d.phase = Math.random() * Math.PI * 2;
        d.vx = wind.vx * speedMul;
        d.vy = isSnowLike
          ? wind.vy * (0.68 + Math.random() * 0.5) * speedMul
          : wind.vy * (0.88 + Math.random() * 0.25) * speedMul;
        d.len = isSnowLike
          ? 0
          : pKind === 'meteor'
            ? (layer === 2 ? 3.2 : layer === 1 ? 2.4 : 1.7)
            : pKind === 'sand'
              ? (layer === 2 ? 0.9 : 0.65)
              : weather === 'thunder' || weather === 'monsoon'
                ? (layer === 2 ? 1.05 : layer === 1 ? 0.78 : 0.52)
                : layer === 2
                  ? 0.86
                  : layer === 1
                    ? 0.62
                    : 0.42;
        d.size =
          pKind === 'petal'
            ? (layer === 2 ? 5.2 : layer === 1 ? 4.0 : 3.0)
            : pKind === 'golden'
              ? (layer === 2 ? 4.6 : layer === 1 ? 3.2 : 2.2)
              : pKind === 'frost'
                ? (layer === 2 ? 4.2 : layer === 1 ? 3.1 : 2.2)
                : pKind === 'meteor'
                  ? (layer === 2 ? 4.4 : 3.2)
                  : pKind === 'mist'
                    ? (layer === 2 ? 8.5 : 5.5)
                    : pKind === 'sand'
                      ? (layer === 2 ? 2.6 : 1.8)
                      : isSnowLike
                        ? (layer === 2 ? 3.8 : layer === 1 ? 2.8 : 2.0)
                        : layer === 2
                          ? 2.0
                          : layer === 1
                            ? 1.45
                            : 1.0;
      }

      if (pKind === 'rain' || pKind === 'rainbow' || pKind === 'snow' || pKind === 'sand') {
        const roofPuffs = weather === 'thunder' || weather === 'monsoon' ? 6 : weather === 'rain' ? 4 : 2;
        for (let r = 0; r < roofPuffs; r++) {
          const tx = Math.floor(camMinX + Math.random() * Math.max(1, camMaxX - camMinX));
          const y0 = Math.max(1, Math.floor(camMinY));
          const y1 = Math.floor(camMaxY);
          for (let ty = y0; ty <= y1; ty++) {
            const blk = getBlock(tx, ty);
            if (doesBlockWeather(blk) || blk === BlockId.WATER) {
              if (
                isPointExposedToWeather({
                  x: tx + 0.5,
                  y: ty - 0.15,
                  windVx: wind.vx,
                  windVy: Math.max(2, wind.vy),
                  maxDist: 26,
                  stepSize: 0.4,
                  getBlock,
                }).exposed
              ) {
                this.spawnImpact(tx + Math.random(), ty + 0.02, pKind, wind.vx, blk);
              }
              break;
            }
          }
        }
      }
    }

    for (let i = 0; i < this.splashes.length; i++) {
      const s = this.splashes[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      if (s.kind === 'ripple') continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.kind === 'snow' || s.kind === 'dust') {
        s.vx *= Math.max(0, 1 - dt * 2.5);
        s.vy += 1.5 * dt;
      } else {
        s.vy += 11.8 * dt;
      }
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    ts: number,
    weather: RegionalWeatherKind,
    elapsed: number,
    getBlock: (tx: number, ty: number) => BlockId
  ) {
    const pKind = this.resolveParticleKind(weather);
    const wind = getWeatherWindVector(weather, elapsed);

    if (pKind === 'rain' || pKind === 'rainbow') {
      const isStorm = weather === 'thunder' || weather === 'monsoon';
      const styles =
        pKind === 'rainbow'
          ? [
              { color: 'rgba(182, 224, 255, 0.28)', width: 1.0 },
              { color: 'rgba(218, 238, 255, 0.54)', width: 1.45 },
              { color: 'rgba(255, 240, 215, 0.72)', width: 1.9 },
            ]
          : [
              {
                color: isStorm ? 'rgba(165, 204, 244, 0.28)' : 'rgba(158, 202, 245, 0.24)',
                width: 1.0,
              },
              {
                color: isStorm ? 'rgba(196, 228, 255, 0.56)' : 'rgba(182, 220, 255, 0.48)',
                width: isStorm ? 1.65 : 1.4,
              },
              {
                color: isStorm ? 'rgba(232, 246, 255, 0.78)' : 'rgba(224, 243, 255, 0.7)',
                width: isStorm ? 2.2 : 1.9,
              },
            ];

      ctx.save();
      ctx.lineCap = 'round';
      for (let layer = 0; layer < 3; layer++) {
        ctx.strokeStyle = styles[layer].color;
        ctx.lineWidth = styles[layer].width;
        ctx.beginPath();
        for (let i = 0; i < this.drops.length; i++) {
          const d = this.drops[i];
          if (!d.active || d.isSnow || d.layer !== layer) continue;
          if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
          const speedLen = Math.max(0.01, Math.hypot(d.vx, d.vy));
          const dx = (d.vx / speedLen) * d.len * ts;
          const dy = (d.vy / speedLen) * d.len * ts;
          const sx = ox + d.x * ts;
          const sy = oy + d.y * ts;
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - dx, sy - dy);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (pKind === 'sand') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(232, 186, 108, 0.55)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        const dx = -d.len * ts;
        const dy = d.len * ts * 0.28;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dx, sy - dy);
      }
      ctx.stroke();
      ctx.restore();
    } else if (pKind === 'snow') {
      ctx.save();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        const alpha = d.layer === 0 ? 0.52 : d.layer === 1 ? 0.78 : 0.94;
        const half = d.size * 0.5;
        ctx.fillStyle = `rgba(246, 251, 255, ${alpha})`;
        ctx.fillRect(sx - half, sy - half, d.size, d.size);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
        ctx.fillRect(sx - half - 1, sy - 0.5, d.size + 2, 1);
      }
      ctx.restore();
    } else if (pKind === 'petal') {
      ctx.save();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.sin(elapsed * 3.5 + d.phase) * 0.8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 168, 212, 0.88)' : 'rgba(253, 212, 232, 0.88)';
        ctx.fillRect(-d.size * 0.5, -d.size * 0.3, d.size, d.size * 0.62);
        ctx.restore();
      }
      ctx.restore();
    } else if (pKind === 'mist') {
      ctx.save();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        ctx.fillStyle = i % 4 === 0 ? 'rgba(190, 245, 198, 0.42)' : 'rgba(186, 224, 214, 0.22)';
        ctx.fillRect(sx - d.size, sy - d.size * 0.4, d.size * 2, d.size * 0.8);
      }
      ctx.restore();
    } else if (pKind === 'meteor') {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const speedLen = Math.max(0.01, Math.hypot(d.vx, d.vy));
        const dx = (d.vx / speedLen) * d.len * ts;
        const dy = (d.vy / speedLen) * d.len * ts;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        const grad = ctx.createLinearGradient(sx, sy, sx - dx, sy - dy);
        grad.addColorStop(0, 'rgba(255, 252, 220, 0.96)');
        grad.addColorStop(0.35, 'rgba(251, 191, 36, 0.72)');
        grad.addColorStop(1, 'rgba(129, 140, 248, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.size * 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - dx, sy - dy);
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.arc(sx, sy, d.size * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (pKind === 'golden') {
      ctx.save();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        const twinkle = 0.45 + Math.sin(elapsed * 4.2 + d.phase) * 0.42;
        ctx.fillStyle = `rgba(254, 240, 138, ${(twinkle * 0.35).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, d.size * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 250, 210, ${(twinkle * 0.95).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, d.size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (pKind === 'frost') {
      ctx.save();
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        if (!d.active) continue;
        if (doesBlockWeather(getBlock(Math.floor(d.x), Math.floor(d.y)))) continue;
        const sx = ox + d.x * ts;
        const sy = oy + d.y * ts;
        const glint = 0.55 + Math.sin(elapsed * 6.0 + d.phase) * 0.42;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(elapsed * 0.8 + d.phase);
        ctx.fillStyle = i % 3 === 0 ? `rgba(186, 230, 253, ${glint.toFixed(2)})` : `rgba(224, 242, 254, ${glint.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, -d.size);
        ctx.lineTo(d.size * 0.65, 0);
        ctx.lineTo(0, d.size);
        ctx.lineTo(-d.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.save();
    for (let i = 0; i < this.splashes.length; i++) {
      const s = this.splashes[i];
      if (!s.active) continue;
      const t = 1 - Math.max(0, s.life / s.maxLife);
      const alpha = Math.max(0, 1 - t);
      const sx = ox + s.x * ts;
      const sy = oy + s.y * ts;
      if (s.kind === 'ripple') {
        const rw = 2.5 + t * s.size;
        const rh = Math.max(1.2, rw * 0.28);
        ctx.strokeStyle = `rgba(218, 242, 255, ${(alpha * 0.76).toFixed(2)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rw, rh, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'snow') {
        ctx.fillStyle = `rgba(248, 252, 255, ${(alpha * 0.85).toFixed(2)})`;
        ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size * 0.7);
      } else if (s.kind === 'dust') {
        ctx.fillStyle = `rgba(224, 184, 114, ${(alpha * 0.78).toFixed(2)})`;
        ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size * 0.75);
      } else {
        ctx.fillStyle = `rgba(220, 243, 255, ${(alpha * 0.92).toFixed(2)})`;
        ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size * 1.15);
      }
    }
    ctx.restore();

    void wind;
  }
}
