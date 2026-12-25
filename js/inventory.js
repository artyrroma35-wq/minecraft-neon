import { getArmorInfo, getDef, getMaxStack } from './blocks.js';

export class Inventory {
  constructor() {
    this.slots = new Array(36).fill(null); // 0..8 hotbar, 9..35 main
    this.armor = {
      helmet: null,
      chestplate: null,
      leggings: null,
      boots: null,
    };
    this.selectedSlot = 0;
  }

  getSelected() {
    return this.slots[this.selectedSlot];
  }

  setSelectedSlot(idx) {
    const n = Math.max(0, Math.min(8, idx | 0));
    this.selectedSlot = n;
  }

  cloneStack(stack) {
    if (!stack) return null;
    const out = { id: stack.id, count: stack.count };
    if (stack.durability != null) out.durability = stack.durability;
    if (stack.enchants && Object.keys(stack.enchants).length > 0) out.enchants = { ...stack.enchants };
    if (stack.customName) out.customName = stack.customName;
    return out;
  }

  addItem(id, count = 1, durability = null, enchants = null, customName = null) {
    if (!id || count <= 0) return count;
    const def = getDef(id);
    if (!def) return count;
    const maxStack = getMaxStack(id);
    const hasMeta = Boolean((enchants && Object.keys(enchants).length > 0) || customName);
    let remaining = count;

    // 1. Merge into existing matching plain stacks
    if (maxStack > 1 && !hasMeta) {
      for (let i = 0; i < this.slots.length && remaining > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < maxStack && !s.enchants && !s.customName) {
          const take = Math.min(remaining, maxStack - s.count);
          s.count += take;
          remaining -= take;
        }
      }
    }

    // 2. Fill empty slots
    for (let i = 0; i < this.slots.length && remaining > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(remaining, maxStack);
        const item = { id, count: take };
        if (def.maxDurability != null) {
          item.durability = durability != null ? durability : def.maxDurability;
        }
        if (enchants && Object.keys(enchants).length > 0) item.enchants = { ...enchants };
        if (customName) item.customName = customName;
        this.slots[i] = item;
        remaining -= take;
      }
    }

    return remaining; // leftover that couldn't fit
  }

  countItem(id) {
    let total = 0;
    for (const s of this.slots) {
      if (s && s.id === id) total += s.count;
    }
    return total;
  }

  removeItem(id, count = 1) {
    let needed = count;
    for (let i = 0; i < this.slots.length && needed > 0; i++) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(needed, s.count);
      s.count -= take;
      needed -= take;
      if (s.count <= 0) this.slots[i] = null;
    }
    return count - needed;
  }

  consumeSelected(count = 1) {
    const s = this.slots[this.selectedSlot];
    if (!s || s.count < count) return false;
    s.count -= count;
    if (s.count <= 0) this.slots[this.selectedSlot] = null;
    return true;
  }

  damageSelectedTool(amount = 1) {
    const s = this.slots[this.selectedSlot];
    if (!s || s.durability == null) return false;
    const unb = s.enchants?.unbreaking || 0;
    if (unb > 0 && Math.random() < unb / (unb + 1)) return false;
    s.durability -= amount;
    if (s.durability <= 0) {
      this.slots[this.selectedSlot] = null;
      return true; // broke
    }
    return false;
  }

  damageArmor(amount = 1) {
    let brokeAny = false;
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (!s || s.durability == null) continue;
      const unb = s.enchants?.unbreaking || 0;
      if (unb > 0 && Math.random() < unb / (unb + 1)) continue;
      s.durability -= amount;
      if (s.durability <= 0) {
        this.armor[key] = null;
        brokeAny = true;
      }
    }
    return brokeAny;
  }

  getArmorEnchantLevel(enchantId) {
    let sum = 0;
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (s?.enchants?.[enchantId]) sum += s.enchants[enchantId];
    }
    return sum;
  }

  getArmorDefense() {
    let total = 0;
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (!s) continue;
      const info = getArmorInfo(s.id);
      if (info) total += info.defense;
    }
    return Math.min(20, total);
  }

  swapOrMergeSlots(fromArr, fromIdx, toArr, toIdx) {
    if (fromArr === toArr && fromIdx === toIdx) return;
    const src = fromArr[fromIdx];
    const dst = toArr[toIdx];
    if (!src && !dst) return;
    if (src && dst && src.id === dst.id && getMaxStack(src.id) > 1 && !src.enchants && !dst.enchants && !src.customName && !dst.customName) {
      const space = getMaxStack(dst.id) - dst.count;
      if (space > 0) {
        const move = Math.min(space, src.count);
        dst.count += move;
        src.count -= move;
        if (src.count <= 0) fromArr[fromIdx] = null;
        return;
      }
    }
    fromArr[fromIdx] = dst;
    toArr[toIdx] = src;
  }

  splitSlot(arr, idx) {
    const s = arr[idx];
    if (!s || s.count <= 1) return null;
    const half = Math.ceil(s.count / 2);
    s.count -= half;
    return { id: s.id, count: half };
  }

  clear() {
    this.slots.fill(null);
    this.armor = { helmet: null, chestplate: null, leggings: null, boots: null };
  }

  serialize() {
    return {
      slots: this.slots.map((s) => this.cloneStack(s)),
      armor: {
        helmet: this.cloneStack(this.armor.helmet),
        chestplate: this.cloneStack(this.armor.chestplate),
        leggings: this.cloneStack(this.armor.leggings),
        boots: this.cloneStack(this.armor.boots),
      },
      selectedSlot: this.selectedSlot,
    };
  }

  deserialize(data) {
    if (!data) return;
    if (Array.isArray(data.slots)) {
      for (let i = 0; i < 36; i++) {
        this.slots[i] = this.cloneStack(data.slots[i] || null);
      }
    }
    if (data.armor) {
      for (const k of ['helmet', 'chestplate', 'leggings', 'boots']) {
        this.armor[k] = this.cloneStack(data.armor[k] || null);
      }
    }
    if (typeof data.selectedSlot === 'number') {
      this.setSelectedSlot(data.selectedSlot);
    }
  }
}
