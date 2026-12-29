import assert from 'node:assert/strict';
import {
  MP_PROTOCOL_VERSION,
  SKIN_PRESETS,
  SlidingRateLimiter,
  buildInviteUrl,
  chunkDeltaEntries,
  decodeArmorMask,
  electNextHost,
  encodeArmorMask,
  generatePeerId,
  generateQrMatrix,
  generateRoomCode,
  isValidBlockCoord,
  isValidPacket,
  isValidRoomCode,
  lerpAngle,
  makeUniqueName,
  normalizeRoomCode,
  packMove,
  readRoomParamFromUrl,
  sanitizeChatText,
  sanitizeName,
  sanitizeRoomName,
  sanitizeSkinPayload,
  sha256Hex,
  unpackMove,
} from '../js/net-protocol.js';
import { World } from '../js/world.js';
import { BLOCK, ITEM } from '../js/constants.js';

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('=== Minecraft Neon Multiplayer Unit Tests ===');

await test('Room code generation, normalization, and validation', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(normalizeRoomCode(' ab-12_cd99 '), 'AB12CD');
  assert.equal(isValidRoomCode('AB12'), false);
  assert.equal(isValidRoomCode('ab12cd'), false);
  assert.equal(isValidRoomCode('AB12CD'), true);
});

await test('Name, room name, and chat sanitization + unique names', () => {
  assert.equal(sanitizeName('  <Alice>\n\t  '), 'Alice');
  assert.equal(sanitizeName('   ', 'Guest'), 'Guest');
  assert.ok(sanitizeName('A'.repeat(40)).length <= 18);
  assert.equal(sanitizeRoomName('My\x00Cool <Room>'), 'MyCool Room');
  assert.ok(sanitizeChatText('x'.repeat(300)).length <= 200);

  assert.equal(makeUniqueName('Alex', ['Steve']), 'Alex');
  assert.equal(makeUniqueName('Alex', ['alex', 'Alex_2']), 'Alex_3');
});

await test('Peer ID, skin presets, and SHA-256 room password hashing', async () => {
  const p1 = generatePeerId();
  const p2 = generatePeerId();
  assert.match(p1, /^p_[a-z0-9]{12}$/);
  assert.notEqual(p1, p2);
  assert.equal(SKIN_PRESETS.length, 8);

  const h1 = await sha256Hex('secret123');
  const h2 = await sha256Hex('secret123');
  const h3 = await sha256Hex('other');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(await sha256Hex(''), '');
  assert.ok(h1.length >= 16);
});

await test('Move pack/unpack, bounds rejection, and shortest angle lerp', () => {
  const raw = {
    x: 12.3456, y: 40.987, z: -5.123,
    yaw: 1.2345, pitch: -0.5,
    sneaking: true, sprinting: false, flying: true,
    heldId: ITEM.DIAMOND_SWORD, armorMask: 0xAA, health: 17, swing: true,
  };
  const packed = packMove(raw);
  const unpacked = unpackMove(packed);
  assert.equal(unpacked.x, 12.35);
  assert.equal(unpacked.y, 40.99);
  assert.equal(unpacked.sneaking, true);
  assert.equal(unpacked.flying, true);
  assert.equal(unpacked.heldId, ITEM.DIAMOND_SWORD);
  assert.equal(unpacked.health, 17);
  assert.equal(unpacked.swing, true);

  assert.equal(unpackMove({ x: Infinity, y: 1, z: 1, yaw: 0, pitch: 0 }), null);
  assert.equal(unpackMove({ x: 0, y: 999, z: 0, yaw: 0, pitch: 0 }), null);

  const wrapped = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  assert.ok(Math.abs(Math.abs(wrapped) - Math.PI) < 0.05, `Expected near PI, got ${wrapped}`);
});

await test('Armor mask encode/decode round-trip', () => {
  const armor = {
    helmet: { id: ITEM.IRON_HELMET, count: 1 },
    chestplate: { id: ITEM.DIAMOND_CHESTPLATE, count: 1 },
    leggings: null,
    boots: { id: ITEM.DIAMOND_BOOTS, count: 1 },
  };
  const mask = encodeArmorMask(armor);
  assert.deepEqual(decodeArmorMask(mask), { helmet: 1, chestplate: 2, leggings: 0, boots: 2 });
});

await test('Packet validator, block coordinate bounds, and rate limiter', () => {
  assert.equal(isValidPacket({ t: 'blk' }), true);
  assert.equal(isValidPacket({ foo: 'bar' }), false);
  assert.equal(isValidPacket(null), false);
  assert.equal(isValidBlockCoord(0, 5, -10), true);
  assert.equal(isValidBlockCoord(0, 255, 0), true);
  assert.equal(isValidBlockCoord(0, 256, 0), false);
  assert.equal(isValidBlockCoord(1.5, 5, 0), false);

  const rl = new SlidingRateLimiter(3, 1000);
  assert.equal(rl.allow('u1', 100), true);
  assert.equal(rl.allow('u1', 200), true);
  assert.equal(rl.allow('u1', 300), true);
  assert.equal(rl.allow('u1', 400), false);
  assert.equal(rl.allow('u2', 400), true);
  assert.equal(rl.allow('u1', 1200), true);
});

await test('Chunk delta batching & world merge import (no batch overwrite)', () => {
  const entries = [];
  for (let i = 0; i < 700; i++) entries.push([i, BLOCK.STONE]);
  const batches = chunkDeltaEntries({ deltas: { '0,0': entries } }, 320);
  assert.equal(batches.length, 3);
  assert.equal(batches[0]['0,0'].length, 320);
  assert.equal(batches[1]['0,0'].length, 320);
  assert.equal(batches[2]['0,0'].length, 60);

  const w = new World({ seed: 55, worldType: 'superflat' });
  w.ensureChunk(0, 0);
  for (const b of batches) {
    w.importDeltas({ deltas: b }, true);
  }
  const exported = w.exportDeltas();
  assert.equal(exported.deltas['0,0'].length, 700, 'Merged batches must retain all 700 block deltas');
});

await test('Invite URL builder (?join=CODE + legacy ?room=CODE) and QR generator', () => {
  assert.equal(MP_PROTOCOL_VERSION, 2);
  const url = buildInviteUrl('ab12cd', { href: 'https://minecraft-neon-2026.web.app/' });
  assert.equal(url, 'https://minecraft-neon-2026.web.app/?join=AB12CD');
  assert.equal(readRoomParamFromUrl({ href: url }), 'AB12CD');
  assert.equal(readRoomParamFromUrl({ href: 'https://minecraft-neon-2026.web.app/?room=ZX98KL' }), 'ZX98KL');
  assert.equal(readRoomParamFromUrl({ href: 'https://example.com/?join=bad!' }), '');

  const qr = generateQrMatrix(url);
  assert.ok(qr.size >= 21 && qr.size <= 33);
  assert.equal(qr.modules.length, qr.size);
  assert.equal(qr.modules[0].length, qr.size);
  // Top-left finder pattern corner and center must be dark
  assert.equal(qr.modules[0][0], true);
  assert.equal(qr.modules[3][3], true);
  assert.equal(qr.modules[1][1], false);
});

await test('Deterministic Host Migration election and skin payload validation', () => {
  const roster = [
    { id: 'p_host00000001', name: 'Host', joinedAt: 1000 },
    { id: 'p_peer00000003', name: 'Late', joinedAt: 3000 },
    { id: 'p_peer00000002', name: 'Second', joinedAt: 2000 },
  ];
  const next = electNextHost(roster, 'p_host00000001');
  assert.equal(next?.id, 'p_peer00000002');
  assert.equal(electNextHost([{ id: 'p_host00000001', joinedAt: 1000 }], 'p_host00000001'), null);

  const skin = sanitizeSkinPayload({ id: 'neon<1>', skin: '#112233', shirt: 'bad', accent: '#22d3ee' });
  assert.equal(skin.id, 'neon1');
  assert.equal(skin.skin, '#112233');
  assert.equal(skin.shirt, '#2e9ca8');
  assert.equal(skin.accent, '#22d3ee');
});

console.log(`ALL_MP_TESTS_PASSED: ${passed}/${passed}`);
