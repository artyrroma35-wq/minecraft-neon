import { FIREBASE_CONFIG, ICE_SERVERS } from './firebase-config.js';
import {
  DEFAULT_MOVE_HZ,
  MAX_PLAYERS_LIMIT,
  MP_PROTOCOL_VERSION,
  RELAY_MOVE_HZ,
  SlidingRateLimiter,
  chunkDeltaEntries,
  electNextHost,
  generatePeerId,
  generateRoomCode,
  isValidPacket,
  isValidRoomCode,
  makeUniqueName,
  normalizeRoomCode,
  packMove,
  sanitizeChatText,
  sanitizeName,
  sanitizeRoomName,
  sanitizeSkinPayload,
  sha256Hex,
  unpackMove,
} from './net-protocol.js';

const FB_APP_URL = 'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js';
const FB_DB_URL = 'https://www.gstatic.com/firebasejs/11.1.0/firebase-database.js';
const FB_AUTH_URL = 'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';

let fbPromise = null;
async function getFirebase() {
  if (!fbPromise) {
    fbPromise = (async () => {
      const [appMod, dbMod] = await Promise.all([
        import(FB_APP_URL),
        import(FB_DB_URL),
      ]);
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
      const db = dbMod.getDatabase(app);
      let authUid = null;
      let authMode = 'compat';
      try {
        const authMod = await import(FB_AUTH_URL);
        const auth = authMod.getAuth(app);
        if (auth.currentUser?.uid) {
          authUid = auth.currentUser.uid;
          authMode = 'anonymous';
        } else {
          const cred = await authMod.signInAnonymously(auth);
          if (cred?.user?.uid) {
            authUid = cred.user.uid;
            authMode = 'anonymous';
          }
        }
      } catch {
        // Anonymous Auth disabled in Firebase Console or offline; safely fall back to compat mode
        authUid = null;
        authMode = 'compat';
      }
      return { app, db, api: dbMod, authUid, authMode };
    })().catch((err) => {
      fbPromise = null;
      throw err;
    });
  }
  return fbPromise;
}

export class MultiplayerManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.active = false;
    this.role = null; // 'host' | 'client' | null
    this.roomCode = '';
    this.roomMeta = null;
    this.peerId = generatePeerId();
    this.playerName = sanitizeName(this._loadPref('mp_name', 'Player'));
    this.skin = this._loadPref('mp_skin', 'neon');
    this.skinData = null;
    this.hostId = null;
    this.hostEpoch = 1;
    this.authMode = 'compat';
    this.authUid = null;
    this._migrating = false;
    this._migrationTimer = null;
    this._lastJoinPassHash = '';

    // 1.0 Opt-In WebRTC 3D Proximity Voice Chat
    this.voiceEnabled = false;
    this.voiceStream = null;
    this.voiceAudioCtx = null;
    this.remoteVoiceNodes = new Map(); // peerId -> { audioEl, source, panner, gain }

    this.db = null;
    this.api = null;
    this.unsubs = [];
    this.peers = new Map(); // peerId -> { id, name, skin, isHost, mode, pc, gameCh, moveCh, transport, ping, joinedAt, connected, pendingIce, p2pTimer }
    this.roster = new Map(); // peerId -> public roster info (for clients & host)
    this.bannedIds = new Set();
    this.pendingTpa = new Map(); // targetPeerId -> fromPeerId

    this.blockLimiter = new SlidingRateLimiter(35, 1000);
    this.chatLimiter = new SlidingRateLimiter(6, 3000);
    this.hitLimiter = new SlidingRateLimiter(12, 1000);

    this.heartbeatTimer = null;
    this.pingTimer = null;
    this.timeSyncTimer = null;
    this.moveAccum = 0;
    this.relayMoveAccum = 0;
    this.mobSyncAccum = 0;
    this.lastSentMoveHash = '';
    this.localPing = 0;
    this.relayMode = false;
    this.statusText = '';
    this.clientConnected = false;
    this.processedSigIds = new Set();
    this.processedRelayIds = new Set();
    this.attachedSigSenders = new Set();
  }

  _loadPref(k, def) {
    try { return localStorage.getItem(`minecraft_neon_${k}`) || def; } catch { return def; }
  }

  setProfile(name, skin, skinData = null) {
    this.playerName = sanitizeName(name, 'Player');
    if (skin) this.skin = skin;
    if (skinData) this.skinData = sanitizeSkinPayload(skinData);
    try {
      localStorage.setItem('minecraft_neon_mp_name', this.playerName);
      localStorage.setItem('minecraft_neon_mp_skin', this.skin);
    } catch {}
    if (this.active && this.skinData) {
      this.sendSkinUpdate(this.skinData);
    }
  }

  getAuthStatus() {
    return { mode: this.authMode, uid: this.authUid };
  }

  sendSkinUpdate(skinData) {
    const clean = sanitizeSkinPayload(skinData);
    if (!clean || !this.active) return;
    this.skinData = clean;
    const msg = { t: 'skin_upd', id: this.peerId, skin: this.skin, data: clean };
    if (this.isHost()) this.broadcast(msg, true);
    else this.sendToHost(msg, true);
  }

  isActive() {
    return this.active;
  }

  isHost() {
    return this.active && this.role === 'host';
  }

  isClient() {
    return this.active && this.role === 'client';
  }

  getPlayerCount() {
    return Math.max(1, this.roster.size);
  }

  getRosterList() {
    return Array.from(this.roster.values()).sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      return String(a.name).localeCompare(String(b.name));
    });
  }

  getSelfTransport() {
    if (this.isHost()) {
      let hasP2P = false;
      for (const p of this.peers.values()) if (p.transport === 'p2p') hasP2P = true;
      return this.peers.size === 0 ? 'host' : (hasP2P ? 'p2p' : 'relay');
    }
    const hostPeer = this.peers.get(this.hostId);
    return hostPeer?.transport || 'relay';
  }

  async listPublicRooms() {
    const { db, api } = await getFirebase();
    const q = api.query(
      api.ref(db, 'mp/public'),
      api.orderByChild('updatedAt'),
      api.limitToLast(40)
    );
    const snap = await api.get(q);
    if (!snap.exists()) return [];
    const now = Date.now();
    const out = [];
    snap.forEach((child) => {
      const v = child.val();
      if (!v || !isValidRoomCode(v.code)) return;
      // Hide stale rooms that haven't heartbeated in >90s
      if (now - (v.updatedAt || 0) > 90000) return;
      out.push(v);
    });
    out.sort((a, b) => (b.players - a.players) || ((b.updatedAt || 0) - (a.updatedAt || 0)));
    return out;
  }

  async hostRoom({ name, worldMeta, maxPlayers = 8, isPublic = true, pvp = true, password = '' }) {
    await this.leave(false);
    const { db, api, authUid, authMode } = await getFirebase();
    this.db = db;
    this.api = api;
    this.authUid = authUid;
    this.authMode = authMode;

    this.peerId = authUid || generatePeerId();
    this.hostId = this.peerId;
    this.hostEpoch = 1;
    this.role = 'host';
    this.active = true;
    this._migrating = false;
    this.bannedIds.clear();
    this.pendingTpa.clear();
    this.processedSigIds.clear();
    this.processedRelayIds.clear();
    this.attachedSigSenders.clear();

    // Pick unique 6-char room code
    let code = generateRoomCode();
    for (let i = 0; i < 6; i++) {
      const existing = await api.get(api.ref(db, `mp/rooms/${code}/meta`));
      if (!existing.exists()) break;
      code = generateRoomCode();
    }
    this.roomCode = code;

    const cleanName = sanitizeRoomName(name || `${this.playerName}'s World`);
    const cleanMax = Math.max(2, Math.min(MAX_PLAYERS_LIMIT, parseInt(maxPlayers, 10) || 8));
    const passHash = password ? await sha256Hex(password, code) : '';
    this._roomPassHash = passHash;
    const now = Date.now();

    this.roomMeta = {
      hostId: this.peerId,
      hostEpoch: this.hostEpoch,
      name: cleanName,
      hostName: this.playerName,
      mode: worldMeta.mode || 'survival',
      worldType: worldMeta.worldType || 'default',
      seed: worldMeta.seed,
      maxPlayers: cleanMax,
      hasPassword: Boolean(passHash),
      pvp: Boolean(pvp),
      isPublic: Boolean(isPublic),
      version: MP_PROTOCOL_VERSION,
      createdAt: now,
      updatedAt: now,
    };

    // Write room metadata + host presence
    await api.set(api.ref(db, `mp/rooms/${code}/meta`), this.roomMeta);
    const memberRef = api.ref(db, `mp/rooms/${code}/members/${this.peerId}`);
    await api.set(memberRef, {
      id: this.peerId,
      name: this.playerName,
      skin: this.skin,
      isHost: true,
      joinedAt: now,
    });
    api.onDisconnect(memberRef).remove().catch(() => {});

    const stateRef = api.ref(db, `mp/rooms/${code}/state/${this.peerId}`);
    api.onDisconnect(stateRef).remove().catch(() => {});

    if (this.roomMeta.isPublic) {
      await this._publishPublicListing();
    }

    this.roster.clear();
    this.roster.set(this.peerId, {
      id: this.peerId,
      name: this.playerName,
      skin: this.skin,
      skinData: this.skinData,
      isHost: true,
      joinedAt: now,
      mode: worldMeta.mode || 'survival',
      health: 20,
      ping: 0,
      transport: 'host',
    });

    this._attachHostListeners();
    this._startHostTimers();

    this.cb.onStatus?.(`Hosting ${code}`);
    this.cb.onRosterChange?.(this.getRosterList());
    return { code, meta: this.roomMeta };
  }

  async _publishPublicListing() {
    if (!this.isHost() || !this.roomMeta?.isPublic || !this.db) return;
    const pubRef = this.api.ref(this.db, `mp/public/${this.roomCode}`);
    const payload = {
      code: this.roomCode,
      name: this.roomMeta.name,
      hostId: this.peerId,
      hostName: this.playerName,
      players: Math.max(1, Math.min(12, this.roster.size)),
      maxPlayers: this.roomMeta.maxPlayers,
      mode: this.roomMeta.mode,
      worldType: this.roomMeta.worldType,
      hasPassword: this.roomMeta.hasPassword,
      pvp: this.roomMeta.pvp,
      version: MP_PROTOCOL_VERSION,
      updatedAt: Date.now(),
    };
    await this.api.set(pubRef, payload);
    this.api.onDisconnect(pubRef).remove().catch(() => {});
  }

  _startHostTimers() {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pingTimer);
    clearInterval(this.timeSyncTimer);

    this.heartbeatTimer = setInterval(() => {
      if (!this.isHost()) return;
      const now = Date.now();
      this.roomMeta.updatedAt = now;
      this.api.update(this.api.ref(this.db, `mp/rooms/${this.roomCode}/meta`), {
        updatedAt: now,
        pvp: this.roomMeta.pvp,
        mode: this.roomMeta.mode,
      }).catch(() => {});
      if (this.roomMeta.isPublic) {
        this._publishPublicListing().catch(() => {});
      }
    }, 20000);

    this.timeSyncTimer = setInterval(() => {
      if (!this.isHost() || this.peers.size === 0) return;
      const env = this.cb.getWorldEnv?.();
      if (!env) return;
      this.broadcast({ t: 'time', dt: Math.round(env.dayTime), w: env.weather, pvp: this.roomMeta.pvp }, false);
    }, 3000);

    this.pingTimer = setInterval(() => {
      if (!this.isHost() || this.peers.size === 0) return;
      const ts = Date.now();
      for (const peer of this.peers.values()) {
        this._sendToPeer(peer, { t: 'ping', ts }, false);
      }
      this._broadcastRoster();
    }, 2500);
  }

  _attachHostListeners() {
    const { db, api } = this;
    const code = this.roomCode;

    // 1. Track joining/leaving members
    const membersRef = api.ref(db, `mp/rooms/${code}/members`);
    const uAdd = api.onChildAdded(membersRef, (snap) => {
      const m = snap.val();
      if (!m || !m.id || m.id === this.peerId) return;
      if (this.bannedIds.has(m.id)) {
        this._sendRelay(m.id, { t: 'kick', r: 'You are banned from this server.' }).catch(() => {});
        return;
      }
      const p = this._ensurePeerRecord(m.id, m.name, m.skin, false);
      if (!p.pc) this._initiateWebRTC(m.id);
    });
    const uRem = api.onChildRemoved(membersRef, (snap) => {
      const m = snap.val();
      if (!m || !m.id || m.id === this.peerId) return;
      this._removePeer(m.id, 'disconnected');
    });
    this.unsubs.push(uAdd, uRem);

    // 2. WebRTC signaling inbox
    this._attachSigListener();

    // 3. RTDB relay inbox (instant join + NAT fallback)
    this._attachRelayListener();

    // 4. RTDB relay movement state slot
    const stateRef = api.ref(db, `mp/rooms/${code}/state`);
    const handleState = (snap) => {
      const pid = snap.key;
      if (!pid || pid === this.peerId) return;
      const peer = this.peers.get(pid);
      if (!peer || peer.transport === 'p2p') return;
      const raw = snap.val();
      const mv = unpackMove(raw);
      if (mv) {
        const r = this.roster.get(pid);
        if (r) r.health = mv.health;
        this.cb.onRemoteMove?.(pid, mv);
        // Forward relayed player movement to any P2P-connected peers
        for (const other of this.peers.values()) {
          if (other.id !== pid && other.transport === 'p2p' && other.welcomed) {
            this._sendToPeer(other, { ...raw, t: 'rmv', id: pid }, false);
          }
        }
      }
    };
    this.unsubs.push(
      api.onChildAdded(stateRef, handleState),
      api.onChildChanged(stateRef, handleState)
    );
  }

  async joinRoom(rawCode, password = '') {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      throw new Error('Room code must be 6 characters (letters/digits).');
    }
    await this.leave(false);
    const { db, api, authUid, authMode } = await getFirebase();
    this.db = db;
    this.api = api;
    this.authUid = authUid;
    this.authMode = authMode;

    this.cb.onStatus?.(`Finding room ${code}...`);
    const metaSnap = await api.get(api.ref(db, `mp/rooms/${code}/meta`));
    if (!metaSnap.exists()) {
      throw new Error(`Room "${code}" not found.`);
    }
    const meta = metaSnap.val();
    if (meta.version !== MP_PROTOCOL_VERSION) {
      throw new Error(`Version mismatch (room v${meta.version}, client v${MP_PROTOCOL_VERSION}).`);
    }
    if (Date.now() - (meta.updatedAt || 0) > 120000) {
      throw new Error('Room host appears offline (stale room).');
    }

    const hostMemberSnap = await api.get(api.ref(db, `mp/rooms/${code}/members/${meta.hostId}`));
    if (!hostMemberSnap.exists()) {
      throw new Error('Room host has disconnected.');
    }

    const membersSnap = await api.get(api.ref(db, `mp/rooms/${code}/members`));
    const memberCount = membersSnap.exists() ? Object.keys(membersSnap.val() || {}).length : 0;
    if (memberCount >= (meta.maxPlayers || 8)) {
      throw new Error(`Room is full (${memberCount}/${meta.maxPlayers}).`);
    }

    const passHash = password ? await sha256Hex(password, code) : '';
    this._lastJoinPassHash = passHash;
    if (meta.hasPassword && !passHash) {
      throw new Error('This room requires a password.');
    }

    this.peerId = this.authUid || generatePeerId();
    this.hostId = meta.hostId;
    this.hostEpoch = meta.hostEpoch || 1;
    this.role = 'client';
    this.active = true;
    this._migrating = false;
    this.roomCode = code;
    this.roomMeta = meta;
    this.clientConnected = false;
    this.processedSigIds.clear();
    this.processedRelayIds.clear();
    this.attachedSigSenders.clear();

    const now = Date.now();
    const memberRef = api.ref(db, `mp/rooms/${code}/members/${this.peerId}`);
    await api.set(memberRef, {
      id: this.peerId,
      name: this.playerName,
      skin: this.skin,
      isHost: false,
      joinedAt: now,
    });
    api.onDisconnect(memberRef).remove().catch(() => {});

    const stateRef = api.ref(db, `mp/rooms/${code}/state/${this.peerId}`);
    api.onDisconnect(stateRef).remove().catch(() => {});

    this._ensurePeerRecord(this.hostId, meta.hostName || 'Host', 'steve', true);

    this._attachClientListeners();

    // Send hello right away over RTDB relay so join completes instantly while WebRTC negotiates
    this.cb.onStatus?.('Joining world...');
    await this._sendRelay(this.hostId, {
      t: 'hello',
      name: this.playerName,
      skin: this.skin,
      skinData: this.skinData,
      version: MP_PROTOCOL_VERSION,
      passHash,
    });

    // Wait up to 10s for host welcome packet
    return await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (!this.clientConnected) {
          this.leave(false).catch(() => {});
          reject(new Error('Host did not respond in time.'));
        }
      }, 10000);
      this._welcomeResolve = (data) => {
        clearTimeout(timeout);
        this.clientConnected = true;
        resolve(data);
      };
      this._welcomeReject = (err) => {
        clearTimeout(timeout);
        this.leave(false).catch(() => {});
        reject(err);
      };
    });
  }

  _attachClientListeners() {
    const { db, api } = this;
    const code = this.roomCode;

    // Watch host disconnect -> trigger v1.0 Automatic Host Migration before falling back to disconnect
    const hostMemRef = api.ref(db, `mp/rooms/${code}/members/${this.hostId}`);
    this.unsubs.push(
      api.onValue(hostMemRef, (snap) => {
        if (!this.active || !this.isClient() || this._migrating) return;
        if (!snap.exists()) {
          this._handleHostDisconnect();
        }
      })
    );

    // Watch room meta for host migration takeover by another peer
    const metaRef = api.ref(db, `mp/rooms/${code}/meta`);
    this.unsubs.push(
      api.onValue(metaRef, (snap) => {
        if (!this.active || !this.isClient()) return;
        const m = snap.val();
        if (!m || !m.hostId) return;
        if (m.hostId !== this.hostId && (m.hostEpoch || 1) >= this.hostEpoch) {
          this._switchToMigratedHost(m);
        }
      })
    );

    // Watch other peer movements via RTDB state slot when we are on relay transport
    const stateRef = api.ref(db, `mp/rooms/${code}/state`);
    const handleState = (snap) => {
      const pid = snap.key;
      if (!pid || pid === this.peerId) return;
      if (this.peers.get(this.hostId)?.transport === 'p2p') return;
      const mv = unpackMove(snap.val());
      if (mv) this.cb.onRemoteMove?.(pid, mv);
    };
    this.unsubs.push(
      api.onChildAdded(stateRef, handleState),
      api.onChildChanged(stateRef, handleState)
    );

    this._attachSigListener();
    this._attachRelayListener();

    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (!this.isClient()) return;
      this.sendToHost({ t: 'ping', ts: Date.now() }, false);
    }, 2500);
  }

  _ensurePeerRecord(id, name, skin, isHost) {
    let p = this.peers.get(id);
    if (!p) {
      p = {
        id,
        name: sanitizeName(name, 'Player'),
        skin: skin || 'steve',
        isHost: Boolean(isHost),
        mode: this.roomMeta?.mode || 'survival',
        pc: null,
        gameCh: null,
        moveCh: null,
        transport: 'relay',
        ping: null,
        joinedAt: Date.now(),
        welcomed: false,
        pendingIce: [],
        remoteDescSet: false,
      };
      this.peers.set(id, p);
    }
    return p;
  }

  async _handleHostDisconnect() {
    if (!this.active || !this.isClient() || this._migrating) return;
    const oldHostId = this.hostId;
    const next = electNextHost(this.getRosterList(), oldHostId);
    if (!next) {
      this.leave(false).catch(() => {});
      this.cb.onDisconnected?.('Host closed the server.');
      return;
    }
    this._migrating = true;
    this.cb.onChatMessage?.('', `Host disconnected — migrating host to ${next.name}...`, 'sys');
    if (next.id === this.peerId) {
      await this._promoteSelfToHost(oldHostId);
      return;
    }
    clearTimeout(this._migrationTimer);
    this._migrationTimer = setTimeout(() => {
      if (this.active && this.isClient() && this._migrating) {
        this._migrating = false;
        this.leave(false).catch(() => {});
        this.cb.onDisconnected?.('Host closed the server (migration timed out).');
      }
    }, 5500);
  }

  async _promoteSelfToHost(oldHostId) {
    if (!this.active || !this.db) return;
    const { db, api } = this;
    const code = this.roomCode;
    const newEpoch = (this.hostEpoch || 1) + 1;

    for (const u of this.unsubs) { try { u(); } catch {} }
    this.unsubs = [];
    this.attachedSigSenders.clear();
    if (oldHostId) this._removePeer(oldHostId, 'migrated');
    this.roster.delete(oldHostId);

    this.role = 'host';
    this.hostId = this.peerId;
    this.hostEpoch = newEpoch;
    this._migrating = false;

    const now = Date.now();
    this.roomMeta = {
      ...this.roomMeta,
      hostId: this.peerId,
      hostName: this.playerName,
      hostEpoch: newEpoch,
      updatedAt: now,
    };

    try {
      await api.set(api.ref(db, `mp/rooms/${code}/meta`), this.roomMeta);
      await api.update(api.ref(db, `mp/rooms/${code}/members/${this.peerId}`), { isHost: true });
      if (this.roomMeta.isPublic) await this._publishPublicListing();
    } catch {}

    const selfR = this.roster.get(this.peerId);
    if (selfR) {
      selfR.isHost = true;
      selfR.transport = 'host';
    }

    this._attachHostListeners();
    this._startHostTimers();
    this._broadcastRoster();
    this.cb.onHostMigrated?.({ isSelf: true, newHostId: this.peerId, newHostName: this.playerName, hostEpoch: newEpoch });
    this.cb.onChatMessage?.('', `You are now the host of room #${code} (epoch ${newEpoch}).`, 'sys');
  }

  async _switchToMigratedHost(newMeta) {
    if (!this.active || !this.isClient()) return;
    clearTimeout(this._migrationTimer);
    this._migrationTimer = null;
    const oldHostId = this.hostId;
    this.hostId = newMeta.hostId;
    this.hostEpoch = newMeta.hostEpoch || (this.hostEpoch + 1);
    this.roomMeta = { ...this.roomMeta, ...newMeta };
    this._migrating = false;

    if (oldHostId && oldHostId !== this.hostId) {
      const oldPeer = this.peers.get(oldHostId);
      if (oldPeer) {
        try { oldPeer.gameCh?.close(); } catch {}
        try { oldPeer.moveCh?.close(); } catch {}
        try { oldPeer.pc?.close(); } catch {}
        this.peers.delete(oldHostId);
      }
      this.roster.delete(oldHostId);
    }

    for (const u of this.unsubs) { try { u(); } catch {} }
    this.unsubs = [];
    this.attachedSigSenders.clear();
    this._ensurePeerRecord(this.hostId, newMeta.hostName || 'Host', 'steve', true);
    this._attachClientListeners();

    await this._sendRelay(this.hostId, {
      t: 'hello',
      migrated: true,
      name: this.playerName,
      skin: this.skin,
      skinData: this.skinData,
      version: MP_PROTOCOL_VERSION,
      passHash: this._lastJoinPassHash || '',
    }).catch(() => {});

    this.cb.onHostMigrated?.({ isSelf: false, newHostId: this.hostId, newHostName: newMeta.hostName || 'Host', hostEpoch: this.hostEpoch });
    this.cb.onChatMessage?.('', `Host migrated to ${newMeta.hostName || 'new host'}.`, 'sys');
  }

  // --- 1.0 Opt-In WebRTC 3D Proximity Voice Chat ---
  async toggleProximityVoice(audioCtx = null) {
    if (audioCtx) this.voiceAudioCtx = audioCtx;
    if (this.voiceEnabled) {
      this._stopLocalVoice();
      return false;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone API is not available in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    });
    this.voiceStream = stream;
    this.voiceEnabled = true;
    for (const peer of this.peers.values()) {
      this._attachLocalVoiceToPeer(peer);
    }
    return true;
  }

  _stopLocalVoice() {
    this.voiceEnabled = false;
    if (this.voiceStream) {
      for (const tr of this.voiceStream.getTracks()) {
        try { tr.stop(); } catch {}
      }
      this.voiceStream = null;
    }
    for (const peer of this.peers.values()) {
      if (peer.pc && peer._voiceSenders) {
        for (const sender of peer._voiceSenders) {
          try { peer.pc.removeTrack(sender); } catch {}
        }
        peer._voiceSenders = [];
      }
    }
  }

  _attachLocalVoiceToPeer(peer) {
    if (!this.voiceEnabled || !this.voiceStream || !peer?.pc) return;
    if (peer._voiceSenders?.length) return;
    peer._voiceSenders = [];
    for (const track of this.voiceStream.getAudioTracks()) {
      try {
        peer._voiceSenders.push(peer.pc.addTrack(track, this.voiceStream));
      } catch {}
    }
    if (peer.pc.signalingState === 'stable') {
      peer.pc.createOffer()
        .then((offer) => peer.pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => this._sendSignal(peer.id, 'offer', { sdp: offer.sdp, type: offer.type }))
        .catch(() => {});
    }
  }

  _attachRemoteVoiceTrack(peerId, stream) {
    this._disposeRemoteVoice(peerId);
    if (typeof document === 'undefined') return;
    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.srcObject = stream;

    let source = null;
    let panner = null;
    let gain = null;
    const ctx = this.voiceAudioCtx;
    if (ctx && typeof ctx.createMediaStreamSource === 'function' && typeof ctx.createPanner === 'function') {
      try {
        audioEl.muted = true;
        source = ctx.createMediaStreamSource(stream);
        panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.refDistance = 4;
        panner.maxDistance = 36;
        panner.rolloffFactor = 1.5;
        gain = ctx.createGain();
        gain.gain.value = 1.0;
        source.connect(panner).connect(gain).connect(ctx.destination);
      } catch {
        audioEl.muted = false;
      }
    }
    audioEl.play?.().catch(() => {});
    this.remoteVoiceNodes.set(peerId, { audioEl, source, panner, gain });
  }

  _disposeRemoteVoice(peerId) {
    const node = this.remoteVoiceNodes.get(peerId);
    if (!node) return;
    try { node.audioEl.srcObject = null; } catch {}
    try { node.source?.disconnect(); } catch {}
    try { node.panner?.disconnect(); } catch {}
    try { node.gain?.disconnect(); } catch {}
    this.remoteVoiceNodes.delete(peerId);
  }

  updateVoiceSpatialPositions(getPosFn) {
    if (this.remoteVoiceNodes.size === 0 || !getPosFn) return;
    const t = this.voiceAudioCtx?.currentTime || 0;
    for (const [peerId, node] of this.remoteVoiceNodes.entries()) {
      if (!node.panner) continue;
      const pos = getPosFn(peerId);
      if (!pos) continue;
      if (node.panner.positionX) {
        node.panner.positionX.setValueAtTime(pos.x, t);
        node.panner.positionY.setValueAtTime(pos.y + 1.6, t);
        node.panner.positionZ.setValueAtTime(pos.z, t);
      } else if (node.panner.setPosition) {
        node.panner.setPosition(pos.x, pos.y + 1.6, pos.z);
      }
    }
  }

  _removePeer(peerId, reason = 'left') {
    this._disposeRemoteVoice(peerId);
    const peer = this.peers.get(peerId);
    if (!peer) return;
    const label = peer.name || 'Player';
    try { peer.gameCh?.close(); } catch {}
    try { peer.moveCh?.close(); } catch {}
    try { peer.pc?.close(); } catch {}
    this.peers.delete(peerId);
    this.roster.delete(peerId);
    this.pendingTpa.delete(peerId);
    this.blockLimiter.clearKey(peerId);
    this.chatLimiter.clearKey(peerId);
    this.hitLimiter.clearKey(peerId);

    this.cb.onPeerLeft?.(peerId, label, reason);
    if (this.isHost()) {
      this._broadcastRoster();
      this.broadcast({ t: 'sys', msg: `${label} left the game.` }, true);
      if (this.roomMeta?.isPublic) this._publishPublicListing().catch(() => {});
    }
    this.cb.onRosterChange?.(this.getRosterList());
  }

  _attachSigListener() {
    const { db, api } = this;
    const inboxRef = api.ref(db, `mp/rooms/${this.roomCode}/sig/${this.peerId}`);
    const unsub = api.onChildAdded(inboxRef, (senderSnap) => {
      const fromId = senderSnap.key;
      if (!fromId || fromId === this.peerId || this.attachedSigSenders.has(fromId)) return;
      this.attachedSigSenders.add(fromId);
      const fromRef = api.ref(db, `mp/rooms/${this.roomCode}/sig/${this.peerId}/${fromId}`);
      const subUnsub = api.onChildAdded(fromRef, async (msgSnap) => {
        const msgId = msgSnap.key;
        const dedupKey = `${fromId}:${msgId}`;
        if (this.processedSigIds.has(dedupKey)) return;
        this.processedSigIds.add(dedupKey);
        const val = msgSnap.val();
        api.remove(msgSnap.ref).catch(() => {});
        if (!val) return;
        try {
          await this._handleSignal(fromId, val.type, val.payload);
        } catch {
          // WebRTC negotiation failed; peer remains cleanly on RTDB relay
        }
      });
      this.unsubs.push(subUnsub);
    });
    this.unsubs.push(unsub);
  }

  _attachRelayListener() {
    const { db, api } = this;
    const inboxRef = api.ref(db, `mp/rooms/${this.roomCode}/relay/${this.peerId}`);
    const unsub = api.onChildAdded(inboxRef, (msgSnap) => {
      const msgId = msgSnap.key;
      if (this.processedRelayIds.has(msgId)) return;
      this.processedRelayIds.add(msgId);
      const val = msgSnap.val();
      api.remove(msgSnap.ref).catch(() => {});
      if (!val || !val.p || !val.from) return;
      try {
        const msg = JSON.parse(val.p);
        this._handlePacket(val.from, msg, 'relay');
      } catch {}
    });
    this.unsubs.push(unsub);
  }

  async _sendSignal(toId, type, payloadObj) {
    if (!this.active || !this.db) return;
    const ref = this.api.ref(this.db, `mp/rooms/${this.roomCode}/sig/${toId}/${this.peerId}`);
    await this.api.push(ref, {
      type,
      payload: JSON.stringify(payloadObj),
      ts: Date.now(),
    });
  }

  async _sendRelay(toId, msgObj) {
    if (!this.active || !this.db) return;
    const str = JSON.stringify(msgObj);
    if (str.length > 48000) {
      console.warn(`[net] relay packet "${msgObj?.t}" dropped (${str.length}B > 48KB limit)`);
      return false;
    }
    const ref = this.api.ref(this.db, `mp/rooms/${this.roomCode}/relay/${toId}`);
    await this.api.push(ref, {
      from: this.peerId,
      p: str,
      ts: Date.now(),
    });
    return true;
  }

  _createPeerConnection(targetId) {
    if (typeof RTCPeerConnection === 'undefined') return null;
    const peer = this.peers.get(targetId);
    if (!peer) return null;
    if (peer.pc) {
      try { peer.pc.close(); } catch {}
    }
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    peer.pc = pc;
    peer.remoteDescSet = false;
    peer.pendingIce = [];

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.active) {
        this._sendSignal(targetId, 'ice', ev.candidate.toJSON()).catch(() => {});
      }
    };

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        this._attachRemoteVoiceTrack(targetId, ev.streams[0]);
      }
    };

    if (this.voiceEnabled && this.voiceStream) {
      peer._voiceSenders = [];
      for (const track of this.voiceStream.getAudioTracks()) {
        try { peer._voiceSenders.push(pc.addTrack(track, this.voiceStream)); } catch {}
      }
    }

    pc.onconnectionstatechange = () => {
      if (!this.active) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected' || pc.connectionState === 'closed') {
        if (peer.transport === 'p2p') {
          peer.transport = 'relay';
          const r = this.roster.get(targetId);
          if (r) r.transport = 'relay';
          this.cb.onRosterChange?.(this.getRosterList());
        }
      }
    };

    return pc;
  }

  _wireDataChannel(peer, ch, kind) {
    if (kind === 'game') peer.gameCh = ch;
    else peer.moveCh = ch;

    ch.onopen = () => {
      if (kind === 'game') {
        peer.transport = 'p2p';
        const r = this.roster.get(peer.id);
        if (r) r.transport = 'p2p';
        if (this.isHost()) this._broadcastRoster();
        this.cb.onRosterChange?.(this.getRosterList());
      }
    };
    ch.onclose = () => {
      if (kind === 'game' && peer.transport === 'p2p') {
        peer.transport = 'relay';
        const r = this.roster.get(peer.id);
        if (r) r.transport = 'relay';
        this.cb.onRosterChange?.(this.getRosterList());
      }
    };
    ch.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        this._handlePacket(peer.id, msg, 'p2p');
      } catch {}
    };
  }

  async _initiateWebRTC(clientId) {
    const peer = this.peers.get(clientId);
    if (!peer) return;
    const pc = this._createPeerConnection(clientId);
    if (!pc) return;

    const gameCh = pc.createDataChannel('game', { ordered: true });
    const moveCh = pc.createDataChannel('move', { ordered: false, maxRetransmits: 0 });
    this._wireDataChannel(peer, gameCh, 'game');
    this._wireDataChannel(peer, moveCh, 'move');

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this._sendSignal(clientId, 'offer', { sdp: offer.sdp, type: offer.type });
    } catch {
      // Stays cleanly on relay transport
    }
  }

  async _handleSignal(fromId, type, rawPayload) {
    const payload = JSON.parse(rawPayload);
    if (type === 'offer' && ((this.isClient() && fromId === this.hostId) || (this.isHost() && this.peers.has(fromId)))) {
      const peer = this._ensurePeerRecord(fromId, this.roomMeta?.hostName || 'Player', 'steve', fromId === this.hostId);
      const pc = peer.pc && peer.pc.signalingState !== 'closed' ? peer.pc : this._createPeerConnection(fromId);
      if (!pc) return;
      if (!peer.gameCh && this.isClient()) {
        pc.ondatachannel = (ev) => {
          this._wireDataChannel(peer, ev.channel, ev.channel.label === 'move' ? 'move' : 'game');
        };
      }
      await pc.setRemoteDescription(new RTCSessionDescription(payload));
      peer.remoteDescSet = true;
      for (const c of peer.pendingIce) await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      peer.pendingIce = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this._sendSignal(fromId, 'answer', { sdp: answer.sdp, type: answer.type });
    } else if (type === 'answer') {
      const peer = this.peers.get(fromId);
      if (!peer?.pc) return;
      await peer.pc.setRemoteDescription(new RTCSessionDescription(payload));
      peer.remoteDescSet = true;
      for (const c of peer.pendingIce) await peer.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
      peer.pendingIce = [];
    } else if (type === 'ice') {
      const peer = this.peers.get(fromId);
      if (!peer?.pc) return;
      if (peer.remoteDescSet) {
        await peer.pc.addIceCandidate(new RTCIceCandidate(payload)).catch(() => {});
      } else {
        peer.pendingIce.push(payload);
      }
    }
  }

  _sendToPeer(peer, msg, reliable = true) {
    if (!peer || !this.active) return;
    const ch = reliable ? peer.gameCh : (peer.moveCh?.readyState === 'open' ? peer.moveCh : peer.gameCh);
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(JSON.stringify(msg));
        return;
      } catch {}
    }
    if (reliable || msg.t === 'ping' || msg.t === 'pong' || msg.t === 'time' || msg.t === 'swing' || msg.t === 'mobs') {
      this._sendRelay(peer.id, msg).catch(() => {});
    }
  }

  sendToHost(msg, reliable = true) {
    if (!this.isClient()) return;
    const hostPeer = this.peers.get(this.hostId);
    if (hostPeer) this._sendToPeer(hostPeer, msg, reliable);
    else if (reliable) this._sendRelay(this.hostId, msg).catch(() => {});
  }

  broadcast(msg, reliable = true, excludeId = null) {
    if (!this.isHost()) return;
    for (const peer of this.peers.values()) {
      if (peer.id === excludeId) continue;
      if (reliable && !peer.welcomed) continue;
      this._sendToPeer(peer, msg, reliable);
    }
  }

  _broadcastRoster() {
    if (!this.isHost()) return;
    const list = this.getRosterList();
    this.broadcast({ t: 'roster', list }, true);
    this.cb.onRosterChange?.(list);
  }

  _handlePacket(fromId, msg, via) {
    if (!isValidPacket(msg) || !this.active) return;

    // Host handling
    if (this.isHost()) {
      let peer = this.peers.get(fromId);
      if (msg.t === 'hello') {
        if (!peer) {
          peer = this._ensurePeerRecord(fromId, msg.name, msg.skin, false);
        }
        if (!peer.pc) this._initiateWebRTC(fromId);
        if (this.bannedIds.has(fromId)) {
          this._sendRelay(fromId, { t: 'kick', r: 'You are banned from this server.' }).catch(() => {});
          return;
        }
        if (msg.version !== MP_PROTOCOL_VERSION) {
          this._sendRelay(fromId, { t: 'kick', r: 'Protocol version mismatch.' }).catch(() => {});
          return;
        }
        if (this.roomMeta.hasPassword && msg.passHash !== this._roomPassHash) {
          this._sendRelay(fromId, { t: 'kick', r: 'Invalid password.' }).catch(() => {});
          return;
        }
        if (this.roster.size >= this.roomMeta.maxPlayers && !peer.welcomed) {
          this._sendRelay(fromId, { t: 'kick', r: 'Server is full.' }).catch(() => {});
          return;
        }
        const existingNames = Array.from(this.roster.values()).filter((r) => r.id !== fromId).map((r) => r.name);
        peer.name = makeUniqueName(msg.name, existingNames);
        peer.skin = msg.skin || 'steve';
        peer.skinData = sanitizeSkinPayload(msg.skinData);
        peer.welcomed = true;
        peer.mode = this.roomMeta.mode;

        this.roster.set(fromId, {
          id: fromId,
          name: peer.name,
          skin: peer.skin,
          skinData: peer.skinData,
          isHost: false,
          joinedAt: peer.joinedAt || Date.now(),
          mode: peer.mode,
          health: 20,
          ping: 0,
          transport: peer.transport,
        });

        if (msg.migrated) {
          this._sendToPeer(peer, {
            t: 'welcome_migrated',
            assignedId: fromId,
            assignedName: peer.name,
            hostId: this.peerId,
            hostEpoch: this.hostEpoch,
            roster: this.getRosterList(),
          }, true);
          this._broadcastRoster();
          return;
        }

        const snap = this.cb.getHostSnapshot?.();
        this._sendToPeer(peer, {
          t: 'welcome',
          assignedId: fromId,
          assignedName: peer.name,
          hostId: this.peerId,
          roomCode: this.roomCode,
          roomName: this.roomMeta.name,
          pvp: this.roomMeta.pvp,
          worldMeta: snap.worldMeta,
          dayTime: snap.dayTime,
          weather: snap.weather,
          spawnPoint: snap.spawnPoint,
          hostPos: snap.hostPos || null,
          roster: this.getRosterList(),
          furnaces: snap.worldData.furnaces,
          chests: snap.worldData.chests,
        }, true);

        // Stream chunk deltas in bounded batches so RTDB/WebRTC UTF-8 limits (<=28KB) are never exceeded
        const batches = chunkDeltaEntries(snap.worldData, 200);
        for (const batch of batches) {
          const pkt = { t: 'deltas', d: batch };
          if (JSON.stringify(pkt).length <= 28000) {
            this._sendToPeer(peer, pkt, true);
          } else {
            for (const [ck, entries] of Object.entries(batch)) {
              for (let i = 0; i < entries.length; i += 64) {
                this._sendToPeer(peer, { t: 'deltas', d: { [ck]: entries.slice(i, i + 64) } }, true);
              }
            }
          }
        }
        this._sendToPeer(peer, { t: 'welcome_done' }, true);

        this.cb.onPeerJoined?.(fromId, { name: peer.name, skin: peer.skin, isHost: false, mode: peer.mode, transport: peer.transport });
        this._broadcastRoster();
        this.broadcast({ t: 'sys', msg: `${peer.name} joined the game.` }, true);
        if (this.roomMeta.isPublic) this._publishPublicListing().catch(() => {});
        return;
      }

      if (!peer || !peer.welcomed) return;

      switch (msg.t) {
        case 'ping':
          this._sendToPeer(peer, { t: 'pong', ts: msg.ts }, false);
          break;
        case 'pong': {
          const rtt = Math.max(1, Date.now() - Number(msg.ts || 0));
          peer.ping = rtt;
          const r = this.roster.get(fromId);
          if (r) r.ping = rtt;
          break;
        }
        case 'mv': {
          const mv = unpackMove(msg);
          if (!mv) return;
          const r = this.roster.get(fromId);
          if (r) r.health = mv.health;
          this.cb.onRemoteMove?.(fromId, mv);
          // Rebroadcast to P2P peers immediately via unreliable move channel
          this.broadcast({ ...msg, t: 'rmv', id: fromId }, false, fromId);
          break;
        }
        case 'blk':
          if (!this.blockLimiter.allow(fromId)) return;
          this.cb.onHostBlockEdit?.(fromId, msg);
          break;
        case 'chat':
          if (!this.chatLimiter.allow(fromId)) return;
          this.cb.onHostChat?.(fromId, sanitizeChatText(msg.msg));
          break;
        case 'fe':
          if (!this.blockLimiter.allow(fromId)) return;
          this.cb.onFurnaceSync?.(msg, fromId);
          this.broadcast(msg, true, fromId);
          break;
        case 'ch':
          if (!this.blockLimiter.allow(fromId)) return;
          this.cb.onChestSync?.(msg, fromId);
          this.broadcast(msg, true, fromId);
          break;
        case 'mob_hit':
          if (!this.hitLimiter.allow(fromId)) return;
          this.cb.onHostMobHit?.(fromId, msg);
          break;
        case 'drop_req':
          this.cb.onHostDropPickup?.(fromId, msg.dropId);
          break;
        case 'pvp_hit':
          if (!this.hitLimiter.allow(fromId)) return;
          this.cb.onHostPvpHit?.(fromId, msg);
          break;
        case 'swing':
          this.cb.onRemoteSwing?.(fromId);
          this.broadcast({ t: 'swing', id: fromId }, false, fromId);
          break;
        case 'tnt':
          if (!this.blockLimiter.allow(fromId)) return;
          this.cb.onHostIgniteTNT?.(fromId, msg.x, msg.y, msg.z, msg.r);
          break;
        case 'death':
          this.broadcast({ t: 'sys', msg: `${peer.name} died.` }, true);
          break;
        case 'whisper': {
          if (!this.chatLimiter.allow(fromId)) return;
          const clean = sanitizeChatText(msg.msg);
          if (!clean) return;
          this._routeWhisper(fromId, peer.name, msg.to, clean);
          break;
        }
        case 'tpa': {
          this._routeTpa(fromId, peer.name, msg.to);
          break;
        }
        case 'tpaccept': {
          this._routeTpAccept(fromId, peer.name);
          break;
        }
        case 'skin_upd': {
          const cleanSkin = sanitizeSkinPayload(msg.data);
          if (!cleanSkin) return;
          peer.skin = msg.skin || peer.skin;
          peer.skinData = cleanSkin;
          const r = this.roster.get(fromId);
          if (r) { r.skin = peer.skin; r.skinData = cleanSkin; }
          this.broadcast({ t: 'skin_upd', id: fromId, skin: peer.skin, data: cleanSkin }, true, fromId);
          this.cb.onRosterChange?.(this.getRosterList());
          break;
        }
      }
      return;
    }

    // Client handling — strictly accept authoritative packets from room host only
    if (fromId !== this.hostId) return;
    switch (msg.t) {
      case 'welcome':
        this.playerName = msg.assignedName || this.playerName;
        this.roomMeta = { ...this.roomMeta, ...msg.worldMeta, name: msg.roomName, pvp: msg.pvp };
        this.roster.clear();
        for (const r of msg.roster || []) this.roster.set(r.id, r);
        this.cb.onClientWelcome?.(msg);
        this._welcomeResolve?.(msg);
        this._welcomeResolve = null;
        this.cb.onRosterChange?.(this.getRosterList());
        break;
      case 'deltas':
        this.cb.onClientDeltas?.(msg.d);
        break;
      case 'welcome_migrated':
        this.hostId = msg.hostId || this.hostId;
        this.hostEpoch = msg.hostEpoch || this.hostEpoch;
        this.roster.clear();
        for (const r of msg.roster || []) this.roster.set(r.id, r);
        this.cb.onRosterChange?.(this.getRosterList());
        break;
      case 'skin_upd': {
        const cleanSkin = sanitizeSkinPayload(msg.data);
        if (cleanSkin && msg.id) {
          const r = this.roster.get(msg.id);
          if (r) { r.skin = msg.skin || r.skin; r.skinData = cleanSkin; }
          this.cb.onRosterChange?.(this.getRosterList());
        }
        break;
      }
      case 'welcome_done':
        this.cb.onClientWelcomeDone?.();
        break;
      case 'kick': {
        const reason = msg.r || 'Kicked from server.';
        if (this._welcomeReject) {
          this._welcomeReject(new Error(reason));
          this._welcomeReject = null;
        } else {
          this.leave(false).catch(() => {});
          this.cb.onDisconnected?.(reason);
        }
        break;
      }
      case 'ping':
        this.sendToHost({ t: 'pong', ts: msg.ts }, false);
        break;
      case 'pong':
        this.localPing = Math.max(1, Date.now() - Number(msg.ts || 0));
        break;
      case 'roster':
        this.roster.clear();
        for (const r of msg.list || []) this.roster.set(r.id, r);
        this.cb.onRosterChange?.(this.getRosterList());
        break;
      case 'rmv': {
        if (msg.id && msg.id !== this.peerId) {
          const mv = unpackMove(msg);
          if (mv) this.cb.onRemoteMove?.(msg.id, mv);
        }
        break;
      }
      case 'blk':
        this.cb.onRemoteBlock?.(msg.x, msg.y, msg.z, msg.id, msg.by);
        break;
      case 'chat':
        this.cb.onChatMessage?.(msg.name, msg.msg, msg.kind || 'msg');
        break;
      case 'sys':
        this.cb.onChatMessage?.('', msg.msg, 'sys');
        break;
      case 'time':
        this.cb.onTimeSync?.(msg.dt, msg.w, msg.pvp);
        break;
      case 'fe':
        this.cb.onFurnaceSync?.(msg, null);
        break;
      case 'ch':
        this.cb.onChestSync?.(msg, null);
        break;
      case 'mobs':
        this.cb.onClientMobSnapshot?.(msg.m);
        break;
      case 'drop_sp':
        this.cb.onClientDropSpawn?.(msg);
        break;
      case 'drop_rm':
        this.cb.onClientDropRemove?.(msg.dropId);
        break;
      case 'drop_give':
        this.cb.onClientDropGive?.(msg.id, msg.count);
        break;
      case 'explode':
        this.cb.onClientExplosion?.(msg.x, msg.y, msg.z, msg.r);
        break;
      case 'dmg':
        this.cb.onLocalDamaged?.(msg.dmg, msg.kx, msg.ky, msg.kz, msg.byName);
        break;
      case 'hurt':
        this.cb.onRemoteHurt?.(msg.id);
        break;
      case 'swing':
        this.cb.onRemoteSwing?.(msg.id);
        break;
      case 'tp':
        this.cb.onForcedTeleport?.(msg.x, msg.y, msg.z);
        break;
      case 'gm':
        this.cb.onForcedGamemode?.(msg.mode);
        break;
      case 'xp':
        this.cb.onAwardXP?.(msg.xp);
        break;
    }
  }

  // Host actions
  kickPeer(targetId, reason = 'Kicked by host.', ban = false) {
    if (!this.isHost() || targetId === this.peerId) return false;
    const peer = this.peers.get(targetId);
    if (!peer) return false;
    if (ban) this.bannedIds.add(targetId);
    this._sendToPeer(peer, { t: 'kick', r: reason }, true);
    setTimeout(() => this._removePeer(targetId, 'kicked'), 180);
    return true;
  }

  teleportPeer(targetId, x, y, z) {
    if (!this.isHost()) return;
    const peer = this.peers.get(targetId);
    if (peer) this._sendToPeer(peer, { t: 'tp', x, y, z }, true);
  }

  setPvp(enabled) {
    if (!this.isHost()) return;
    this.roomMeta.pvp = Boolean(enabled);
    const env = this.cb.getWorldEnv?.();
    this.broadcast({ t: 'time', dt: Math.round(env?.dayTime ?? 4600), w: env?.weather ?? 'clear', pvp: this.roomMeta.pvp }, true);
    if (this.roomMeta.isPublic) this._publishPublicListing().catch(() => {});
  }

  _findByName(rawName) {
    const low = String(rawName || '').toLowerCase();
    for (const r of this.roster.values()) {
      if (r.name.toLowerCase() === low) return r;
    }
    return null;
  }

  _routeWhisper(fromId, fromName, targetName, text) {
    const target = this._findByName(targetName);
    const senderPeer = fromId === this.peerId ? null : this.peers.get(fromId);
    if (!target) {
      const errMsg = { t: 'sys', msg: `Player not found: ${targetName}` };
      if (senderPeer) this._sendToPeer(senderPeer, errMsg, true);
      else this.cb.onChatMessage?.('', errMsg.msg, 'sys');
      return;
    }
    const deliver = { t: 'sys', msg: `[${fromName} -> you] ${text}` };
    const echo = { t: 'sys', msg: `[you -> ${target.name}] ${text}` };
    if (target.id === this.peerId) this.cb.onChatMessage?.('', deliver.msg, 'sys');
    else if (this.peers.has(target.id)) this._sendToPeer(this.peers.get(target.id), deliver, true);
    if (senderPeer) this._sendToPeer(senderPeer, echo, true);
    else this.cb.onChatMessage?.('', echo.msg, 'sys');
  }

  _routeTpa(fromId, fromName, targetName) {
    const target = this._findByName(targetName);
    const senderPeer = fromId === this.peerId ? null : this.peers.get(fromId);
    if (!target || target.id === fromId) {
      const msg = { t: 'sys', msg: `Cannot send TPA to "${targetName}".` };
      if (senderPeer) this._sendToPeer(senderPeer, msg, true);
      else this.cb.onChatMessage?.('', msg.msg, 'sys');
      return;
    }
    this.pendingTpa.set(target.id, fromId);
    const notifyTarget = { t: 'sys', msg: `${fromName} wants to teleport to you. Type /tpaccept` };
    const notifySender = { t: 'sys', msg: `Teleport request sent to ${target.name}.` };
    if (target.id === this.peerId) this.cb.onChatMessage?.('', notifyTarget.msg, 'sys');
    else if (this.peers.has(target.id)) this._sendToPeer(this.peers.get(target.id), notifyTarget, true);
    if (senderPeer) this._sendToPeer(senderPeer, notifySender, true);
    else this.cb.onChatMessage?.('', notifySender.msg, 'sys');
  }

  _routeTpAccept(accepterId, accepterName) {
    const requesterId = this.pendingTpa.get(accepterId);
    const accPeer = accepterId === this.peerId ? null : this.peers.get(accepterId);
    if (!requesterId) {
      const msg = { t: 'sys', msg: 'No pending teleport requests.' };
      if (accPeer) this._sendToPeer(accPeer, msg, true);
      else this.cb.onChatMessage?.('', msg.msg, 'sys');
      return;
    }
    this.pendingTpa.delete(accepterId);
    const pos = this.cb.getPlayerPos?.(accepterId);
    if (!pos) return;
    if (requesterId === this.peerId) {
      this.cb.onForcedTeleport?.(pos.x, pos.y + 0.5, pos.z);
    } else if (this.peers.has(requesterId)) {
      this._sendToPeer(this.peers.get(requesterId), { t: 'tp', x: pos.x, y: pos.y + 0.5, z: pos.z }, true);
      this._sendToPeer(this.peers.get(requesterId), { t: 'sys', msg: `${accepterName} accepted your teleport request.` }, true);
    }
    const okMsg = { t: 'sys', msg: 'Teleport request accepted.' };
    if (accPeer) this._sendToPeer(accPeer, okMsg, true);
    else this.cb.onChatMessage?.('', okMsg.msg, 'sys');
  }

  sendWhisper(targetName, text) {
    const clean = sanitizeChatText(text);
    if (!clean) return;
    if (this.isHost()) this._routeWhisper(this.peerId, this.playerName, targetName, clean);
    else if (this.isClient()) this.sendToHost({ t: 'whisper', to: targetName, msg: clean }, true);
  }

  sendTpa(targetName) {
    if (this.isHost()) this._routeTpa(this.peerId, this.playerName, targetName);
    else if (this.isClient()) this.sendToHost({ t: 'tpa', to: targetName }, true);
  }

  sendTpAccept() {
    if (this.isHost()) this._routeTpAccept(this.peerId, this.playerName);
    else if (this.isClient()) this.sendToHost({ t: 'tpaccept' }, true);
  }

  sendChat(text) {
    const clean = sanitizeChatText(text);
    if (!clean) return;
    if (this.isHost()) {
      this.broadcast({ t: 'chat', name: this.playerName, msg: clean, kind: 'msg' }, true);
      this.cb.onChatMessage?.(this.playerName, clean, 'msg');
    } else if (this.isClient()) {
      this.sendToHost({ t: 'chat', msg: clean }, true);
    }
  }

  sendBlockEdit(x, y, z, id) {
    if (!this.active) return;
    if (this.isHost()) {
      this.broadcast({ t: 'blk', x, y, z, id, by: this.peerId }, true);
    } else {
      this.sendToHost({ t: 'blk', x, y, z, id }, true);
    }
  }

  sendSwing() {
    if (!this.active) return;
    if (this.isHost()) this.broadcast({ t: 'swing', id: this.peerId }, false);
    else this.sendToHost({ t: 'swing' }, false);
  }

  sendFurnaceSync(f) {
    if (!this.active || !f) return;
    const msg = {
      t: 'fe',
      x: f.x, y: f.y, z: f.z,
      in: f.input, fu: f.fuel, out: f.output,
      bt: f.burnTime, btot: f.burnTotal, ct: f.cookTime,
    };
    if (this.isHost()) this.broadcast(msg, true);
    else this.sendToHost(msg, true);
  }

  sendChestSync(x, y, z, slots) {
    if (!this.active) return;
    const msg = { t: 'ch', x, y, z, slots };
    if (this.isHost()) this.broadcast(msg, true);
    else this.sendToHost(msg, true);
  }

  sendMobHit(mobId, dmg, kx, ky, kz) {
    if (this.isClient()) {
      this.sendToHost({ t: 'mob_hit', id: mobId, dmg, kx, ky, kz }, true);
    }
  }

  sendPvpHit(targetId, dmg, kx, ky, kz) {
    if (!this.active) return;
    if (this.isClient()) {
      this.sendToHost({ t: 'pvp_hit', id: targetId, dmg, kx, ky, kz }, true);
    } else if (this.isHost()) {
      this.cb.onHostPvpHit?.(this.peerId, { id: targetId, dmg, kx, ky, kz });
    }
  }

  sendDropPickupRequest(dropId) {
    if (this.isClient()) {
      this.sendToHost({ t: 'drop_req', dropId }, true);
    }
  }

  sendIgniteTNT(x, y, z, r = 3.5) {
    if (this.isClient()) {
      this.sendToHost({ t: 'tnt', x, y, z, r }, true);
    }
  }

  sendDeath() {
    if (this.isHost()) this.broadcast({ t: 'sys', msg: `${this.playerName} died.` }, true);
    else if (this.isClient()) this.sendToHost({ t: 'death' }, true);
  }

  sendLocalMove(dt, moveData) {
    if (!this.active) return;
    const packed = packMove(moveData);

    // 1. P2P fast path (20 Hz)
    this.moveAccum += dt;
    if (this.moveAccum >= 1 / DEFAULT_MOVE_HZ) {
      this.moveAccum = 0;
      if (this.isHost()) {
        for (const peer of this.peers.values()) {
          if (peer.transport === 'p2p' && peer.welcomed) {
            this._sendToPeer(peer, { ...packed, t: 'rmv', id: this.peerId }, false);
          }
        }
      } else {
        const hostPeer = this.peers.get(this.hostId);
        if (hostPeer?.transport === 'p2p') {
          this._sendToPeer(hostPeer, packed, false);
        }
      }
    }

    // 2. RTDB relay state slot (only if any peer is on relay transport, capped at 10 Hz & dirty-checked)
    const needsRelay = this.isHost()
      ? Array.from(this.peers.values()).some((p) => p.transport !== 'p2p')
      : this.peers.get(this.hostId)?.transport !== 'p2p';

    if (needsRelay && this.db) {
      this.relayMoveAccum += dt;
      if (this.relayMoveAccum >= 1 / RELAY_MOVE_HZ) {
        this.relayMoveAccum = 0;
        const hash = `${packed.x}|${packed.y}|${packed.z}|${packed.yaw}|${packed.pitch}|${packed.sn}|${packed.hd}|${packed.ar}|${packed.hp}|${packed.sw}`;
        if (hash !== this.lastSentMoveHash) {
          this.lastSentMoveHash = hash;
          this.api.set(
            this.api.ref(this.db, `mp/rooms/${this.roomCode}/state/${this.peerId}`),
            { ...packed, ts: Date.now() }
          ).catch(() => {});
        }
      }
    }
  }

  maybeBroadcastMobs(dt, mobsSnapshotFn) {
    if (!this.isHost() || this.peers.size === 0) return;
    this.mobSyncAccum += dt;
    if (this.mobSyncAccum >= 0.14) {
      this.mobSyncAccum = 0;
      const list = mobsSnapshotFn();
      this.broadcast({ t: 'mobs', m: list }, false);
    }
  }

  async leave(notify = true) {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.pingTimer);
    clearInterval(this.timeSyncTimer);
    clearTimeout(this._migrationTimer);
    this.heartbeatTimer = null;
    this.pingTimer = null;
    this.timeSyncTimer = null;
    this._migrationTimer = null;
    this._migrating = false;
    this._welcomeResolve = null;
    this._welcomeReject = null;
    this._stopLocalVoice();
    for (const pid of Array.from(this.remoteVoiceNodes.keys())) {
      this._disposeRemoteVoice(pid);
    }

    if (notify && this.isHost()) {
      this.broadcast({ t: 'kick', r: 'Host closed the server.' }, true);
    }

    for (const u of this.unsubs) {
      try { u(); } catch {}
    }
    this.unsubs = [];

    for (const peer of this.peers.values()) {
      try { peer.gameCh?.close(); } catch {}
      try { peer.moveCh?.close(); } catch {}
      try { peer.pc?.close(); } catch {}
    }
    this.peers.clear();

    if (this.db && this.roomCode) {
      const code = this.roomCode;
      try {
        if (this.isHost()) {
          // Delete child nodes first while meta/hostId === auth.uid (required by strict-auth rules)
          await Promise.allSettled([
            this.api.remove(this.api.ref(this.db, `mp/public/${code}`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/members`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/sig`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/relay`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/state`)),
          ]);
          await this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/meta`)).catch(() => {});
        } else {
          await Promise.allSettled([
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/members/${this.peerId}`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/state/${this.peerId}`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/sig/${this.peerId}`)),
            this.api.remove(this.api.ref(this.db, `mp/rooms/${code}/relay/${this.peerId}`)),
          ]);
        }
      } catch {}
    }

    this.active = false;
    this.role = null;
    this.roomCode = '';
    this.roomMeta = null;
    this.hostId = null;
    this.clientConnected = false;
    this.roster.clear();
    this.cb.onRosterChange?.([]);
  }
}
