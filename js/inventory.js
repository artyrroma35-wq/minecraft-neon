import { ITEM } from './constants.js';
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
    this.offhand = null;
    this.selectedSlot = 0;
  }

  getSelected() {
    return this.slots[this.selectedSlot];
  }

  getOffhand() {
    return this.offhand;
  }

  setOffhand(stack) {
    this.offhand = stack ? this.cloneStack(stack) : null;
  }

  swapMainAndOffhand() {
    const tmp = this.slots[this.selectedSlot];
    this.slots[this.selectedSlot] = this.offhand;
    this.offhand = tmp;
  }

  consumeOffhand(count = 1) {
    const s = this.offhand;
    if (!s || s.count < count) return false;
    s.count -= count;
    if (s.count <= 0) this.offhand = null;
    return true;
  }

  damageOffhandTool(amount = 1) {
    const s = this.offhand;
    if (!s || s.durability == null) return false;
    const unb = s.enchants?.unbreaking || 0;
    if (unb > 0 && Math.random() < unb / (unb + 1)) return false;
    s.durability -= amount;
    if (s.durability <= 0) {
      this.offhand = null;
      return true;
    }
    return false;
  }

  hasWorkingElytra() {
    const chest = this.armor.chestplate;
    return Boolean(chest && chest.id === ITEM.ELYTRA && (chest.durability == null || chest.durability > 1));
  }

  isWearingGoldArmor() {
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (s && getDef(s.id)?.isGoldArmor) return true;
    }
    return false;
  }

  damageElytra(amount = 1) {
    const chest = this.armor.chestplate;
    if (!chest || chest.id !== ITEM.ELYTRA || chest.durability == null) return false;
    const unb = chest.enchants?.unbreaking || 0;
    if (unb > 0 && Math.random() < unb / (unb + 1)) return false;
    chest.durability = Math.max(1, chest.durability - amount);
    return chest.durability <= 1;
  }

  getKnockbackResistance() {
    let total = 0;
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (!s) continue;
      total += getDef(s.id)?.knockbackRes || 0;
    }
    return Math.min(0.8, total);
  }

  getArmorToughness() {
    let total = 0;
    for (const key of Object.keys(this.armor)) {
      const s = this.armor[key];
      if (!s) continue;
      total += getDef(s.id)?.toughness || 0;
    }
    return total;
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
    if (Array.isArray(stack.shulkerItems)) {
      out.shulkerItems = stack.shulkerItems.map((it) => (it ? this.cloneStack(it) : null));
    }
    return out;
  }

  addItem(id, count = 1, durability = null, enchants = null, customName = null, shulkerItems = null) {
    if (!id || count <= 0) return count;
    const def = getDef(id);
    if (!def) return count;
    const maxStack = getMaxStack(id);
    const hasShulker = Array.isArray(shulkerItems) && shulkerItems.some(Boolean);
    const hasMeta = Boolean((enchants && Object.keys(enchants).length > 0) || customName || hasShulker);
    let remaining = count;

    // 1. Merge into existing matching plain stacks
    if (maxStack > 1 && !hasMeta) {
      for (let i = 0; i < this.slots.length && remaining > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === id && s.count < maxStack && !s.enchants && !s.customName && !s.shulkerItems) {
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
        if (hasShulker) {
          item.shulkerItems = shulkerItems.map((it) => (it ? this.cloneStack(it) : null));
        }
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
    if (this.offhand && this.offhand.id === id) total += this.offhand.count;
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
    if (needed > 0 && this.offhand && this.offhand.id === id) {
      const take = Math.min(needed, this.offhand.count);
      this.offhand.count -= take;
      needed -= take;
      if (this.offhand.count <= 0) this.offhand = null;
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
      if (!s || s.durability == null || s.id === ITEM.ELYTRA) continue;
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
    if (src && dst && src.id === dst.id && getMaxStack(src.id) > 1 && !src.enchants && !dst.enchants && !src.customName && !dst.customName && !src.shulkerItems && !dst.shulkerItems) {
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
    const copy = this.cloneStack(s);
    copy.count = half;
    return copy;
  }

  clear() {
    this.slots.fill(null);
    this.armor = { helmet: null, chestplate: null, leggings: null, boots: null };
    this.offhand = null;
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
      offhand: this.cloneStack(this.offhand),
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
    this.offhand = this.cloneStack(data.offhand || null);
    if (typeof data.selectedSlot === 'number') {
      this.setSelectedSlot(data.selectedSlot);
    }
  }
}
