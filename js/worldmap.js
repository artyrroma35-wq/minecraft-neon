import { BIOME, BIOME_COLORS, BLOCK, SEA_LEVEL } from './constants.js';

const WP_PREFIX = 'minecraft_neon_wp_v1_';

export class WorldMapSystem {
  constructor() {
    this.zoom = 1; // 1 | 2 | 4 blocks per pixel
    this.waypoints = [];
    this.worldId = 'default';
  }

  setWorld(worldId) {
    this.worldId = String(worldId || 'default');
    try {
      const saved = JSON.parse(localStorage.getItem(WP_PREFIX + this.worldId) || '[]');
      this.waypoints = Array.isArray(saved) ? saved : [];
    } catch {
      this.waypoints = [];
    }
  }

  _save() {
    try {
      localStorage.setItem(WP_PREFIX + this.worldId, JSON.stringify(this.waypoints.slice(0, 12)));
    } catch {}
  }

  addWaypoint(name, x, z, color = '#4be6df') {
    const clean = String(name || 'Pin').trim().slice(0, 20) || 'Pin';
    this.waypoints.push({ name: clean, x: Math.round(x), z: Math.round(z), color });
    if (this.waypoints.length > 12) this.waypoints.shift();
    this._save();
  }

  removeWaypoint(idx) {
    if (idx >= 0 && idx < this.waypoints.length) {
      this.waypoints.splice(idx, 1);
      this._save();
    }
  }

  clearWaypoints() {
    this.waypoints = [];
    this._save();
  }

  getNearestWaypoint(px, pz) {
    let best = null;
    let bestD = Infinity;
    for (const wp of this.waypoints) {
      const d = Math.hypot(wp.x - px, wp.z - pz);
      if (d < bestD) { bestD = d; best = { ...wp, dist: d }; }
    }
    return best;
  }

  render(canvas, world, player, remotePlayers = []) {
    if (!canvas || !world || !player) return;
    const size = 240;
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    let ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size / 2;
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);

    let prevH = 0;
    for (let sy = 0; sy < size; sy++) {
      const wz = pz + (sy - half) * this.zoom;
      prevH = world.worldType === 'superflat' ? 5 : world.noise.getHeight(px - half * this.zoom, wz);
      for (let sx = 0; sx < size; sx++) {
        const wx = px + (sx - half) * this.zoom;
        let r, g, b;
        if (world.dimension === 'nether') {
          const nb = world.noise.getNetherBiome?.(wx, wz) || 'nether_wastes';
          if (world.getBlock(wx, 34, wz) === BLOCK.NETHER_BRICKS) { r = 108; g = 42; b = 46; }
          else if (nb === BIOME.CRIMSON_FOREST) { r = 158; g = 28; b = 38; }
          else if (nb === BIOME.WARPED_FOREST) { r = 24; g = 132; b = 122; }
          else if (nb === BIOME.SOUL_SAND_VALLEY) { r = 74; g = 98; b = 112; }
          else if (nb === BIOME.BASALT_DELTAS) { r = 82; g = 80; b = 88; }
          else { r = 136; g = 34; b = 26; }
        } else if (world.dimension === 'end') {
          const dist = Math.hypot(wx, wz);
          if (dist <= 36) { r = 218; g = 222; b = 172; }
          else { r = 20; g = 10; b = 32; }
        } else if (world.worldType === 'skyblock') {
          const onIsland = wx >= 1 && wx <= 6 && wz >= 1 && wz <= 6;
          if (onIsland) { r = 112; g = 178; b = 72; }
          else { r = 18; g = 24; b = 36; }
        } else if (world.worldType === 'superflat') {
          r = ((Math.floor(wx / 16) + Math.floor(wz / 16)) & 1) ? 114 : 104;
          g = 176; b = 74;
        } else {
          const biome = world.noise.getBiome(wx, wz);
          const h = world.noise.getHeight(wx, wz, biome);
          const slope = Math.max(-0.22, Math.min(0.22, (h - prevH) * 0.06));
          prevH = h;
          if (h < SEA_LEVEL) {
            const depth = Math.min(1, (SEA_LEVEL - h) / 16);
            r = Math.round(52 - depth * 28);
            g = Math.round(134 - depth * 56);
            b = Math.round(224 - depth * 42);
          } else if (biome === BIOME.DESERT || biome === BIOME.BEACH) {
            r = 212; g = 194; b = 132;
          } else if (biome === BIOME.BADLANDS) {
            r = 198; g = 108; b = 62;
          } else if (biome === BIOME.CHERRY_GROVE) {
            r = 232; g = 166; b = 196;
          } else if (biome === BIOME.SAVANNA) {
            r = 174; g = 164; b = 82;
          } else if (biome === BIOME.JUNGLE) {
            r = 72; g = 178; b = 52;
          } else if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 26) {
            r = 236; g = 242; b = 250;
          } else if (biome === BIOME.MOUNTAINS && h >= SEA_LEVEL + 18) {
            r = 128; g = 132; b = 138;
          } else {
            const bc = BIOME_COLORS[biome] || BIOME_COLORS.plains;
            r = Math.round(bc.grass[0] * 218);
            g = Math.round(bc.grass[1] * 218);
            b = Math.round(bc.grass[2] * 218);
          }
          const shade = 1 + slope;
          r = Math.max(0, Math.min(255, Math.round(r * shade)));
          g = Math.max(0, Math.min(255, Math.round(g * shade)));
          b = Math.max(0, Math.min(255, Math.round(b * shade)));
        }
        const i = (sy * size + sx) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const toScreen = (wx, wz) => [
      half + (wx - px) / this.zoom,
      half + (wz - pz) / this.zoom,
    ];

    // Draw saved waypoints
    ctx.font = 'bold 10px monospace';
    for (const wp of this.waypoints) {
      const [sx, sy] = toScreen(wp.x, wp.z);
      if (sx < -6 || sx > size + 6 || sy < -6 || sy > size + 6) continue;
      ctx.fillStyle = wp.color || '#ffe873';
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(wp.name, sx + 6, sy + 3);
    }

    // Draw remote players
    for (const rp of remotePlayers) {
      const [sx, sy] = toScreen(rp.pos.x, rp.pos.z);
      if (sx < 0 || sx > size || sy < 0 || sy > size) continue;
      ctx.fillStyle = '#4be6df';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }

    // Draw local player directional arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#ffdf42';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  screenToWorld(canvas, clientX, clientY, player) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 240;
    const ny = ((clientY - rect.top) / rect.height) * 240;
    return {
      x: Math.round(player.pos.x + (nx - 120) * this.zoom),
      z: Math.round(player.pos.z + (ny - 120) * this.zoom),
    };
  }
}
