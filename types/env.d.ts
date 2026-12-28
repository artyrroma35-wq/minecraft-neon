// Ambient workspace types for Minecraft Neon Edition (0.4.5 pre-release).

export interface MCWorldCoord {
  x: number;
  y: number;
  z: number;
}

export interface MCBlockDef {
  name: string;
  solid?: boolean;
  transparent?: boolean;
  waterlogged?: boolean;
  hardness?: number;
  tool?: string;
  minTier?: number;
  drop?: number;
  light?: number;
  lightRgb?: [number, number, number];
  gravity?: boolean;
  redstone?: boolean;
  textures?: Record<string, string>;
}

export interface MCItemDef {
  name: string;
  stack?: number;
  tool?: string;
  tier?: number;
  damage?: number;
  durability?: number;
  armorSlot?: 'helmet' | 'chestplate' | 'leggings' | 'boots';
  armorDefense?: number;
  food?: number;
  saturation?: number;
}

export interface MCPerfStats {
  fps?: number;
  frameMs?: number;
  calls?: number;
  triangles?: number;
  chunksLoaded?: number;
  workersActive?: number;
  meshQueue?: number;
  heapMB?: number;
  [key: string]: unknown;
}

export interface MCGameState {
  running: boolean;
  mode: 'survival' | 'creative' | string;
  dimension: 'overworld' | 'nether' | 'end' | string;
  seed: number | string;
  biome?: string;
  caveBiome?: string;
  pos: MCWorldCoord;
  yaw?: number;
  pitch?: number;
  hp?: number;
  maxHp?: number;
  hunger?: number;
  time?: number;
  hotbarIndex?: number;
  [key: string]: unknown;
}

export interface MCDebugAPI {
  // State & Telemetry
  getState(): MCGameState;
  getPerfStats(): MCPerfStats;
  getDimension(): string;
  getBiomeAt(x: number, z: number): string;
  getBlock(x: number, y: number, z: number): number;
  getEffects(): Record<string, unknown>;
  getBossState(): Record<string, unknown> | null;
  getWitherState(): Record<string, unknown> | null;
  getWardenState(): Record<string, unknown> | null;
  getBeacons(): Array<Record<string, unknown>>;
  getElytraState(): Record<string, unknown>;
  getVehicles(): Array<Record<string, unknown>>;
  getProjectiles(): Array<Record<string, unknown>>;
  getRemoteDebug(): Record<string, unknown>;
  modelsReady(): boolean;

  // World & Camera
  startQuickWorld(mode?: 'survival' | 'creative'): void;
  enterDimension(dim: 'overworld' | 'nether' | 'end'): void;
  enterOuterEnd(): void;
  teleport(x: number, y: number, z: number): void;
  setLook(yaw: number, pitch: number): void;
  setTime(ticks: number): void;
  setCameraMode(flying: boolean): void;
  setHandVisible(val: boolean): void;
  placeTestBlock(x: number, y: number, z: number, numericId: number): void;
  locate(query: string): MCWorldCoord | null;

  // Gameplay & Mobs
  runCommand(cmd: string): unknown;
  spawnMob(type: string, x: number, y: number, z: number, opts?: Record<string, unknown>): unknown;
  clearMobs(): void;
  freezeMobs(val: boolean): void;
  summonWither(x: number, y: number, z: number): unknown;
  summonWarden(x: number, y: number, z: number): unknown;
  emitVibration(x: number, y: number, z: number, strength?: number, fromPlayer?: boolean): void;
  selectSlot(i: number): void;
  setHotbarItem(i: number, id: number, count?: number): void;
  swapOffhand(): void;
  setOffhand(id: number, count?: number, dur?: number): void;
  giveTrident(enchants?: Record<string, number>): void;
  triggerPiglinBarter(): unknown;

  // Modals & Multiplayer
  openInventory(): void;
  openMap(): void;
  openPalette(): void;
  openEnchant(): void;
  openAnvil(): void;
  openBrewing(): void;
  openModal(name: string, payload?: unknown): void;
  closeModals(): void;
  hostOnline(opts?: Record<string, unknown>): Promise<unknown>;
  joinOnline(code: string, pass?: string): Promise<unknown>;
  leaveOnline(): void;
  listServers(): Promise<unknown>;
  setMpProfile(name: string, skin?: string): void;
  spawnRemotePreview(id: string, info?: Record<string, unknown>): void;
  clearRemotePreviews(): void;
}

declare global {
  interface Window {
    __MC_GAME__?: MCDebugAPI;
  }
}

export {};
