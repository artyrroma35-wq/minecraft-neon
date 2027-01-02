export class GameControls {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks; // { onKeyAction, onHotbarSelect, onHotbarScroll, onLook, onDoubleJump, onMineState, onUse }
    this.keys = new Set();
    this.pointerLocked = false;
    this.enabled = false;
    this.sensitivity = 0.0024;
    this.lastJumpPress = 0;

    // Touch state
    this.touchMove = { active: false, id: null, startX: 0, startY: 0, x: 0, y: 0 };
    this.touchLook = { active: false, id: null, startX: 0, startY: 0, lastX: 0, lastY: 0, startTime: 0, moved: false };
    this.touchCanvasMine = false;
    this._touchHoldTimer = null;
    this.touchButtons = { jump: false, sneak: false, mine: false, use: false };
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.dragLooking = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this._bindDesktop();
    this._bindTouchButtons();
    this._bindCanvasEvents();
  }

  rebindCanvas(newCanvas) {
    if (!newCanvas || newCanvas === this.canvas) return;
    this.canvas = newCanvas;
    this._bindCanvasEvents();
  }

  _bindCanvasEvents() {
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      this.cb.onUserGesture?.();
      if (!this.pointerLocked) {
        try { this.canvas.requestPointerLock?.(); } catch {}
        this.dragLooking = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.cb.onAttackOrMineStart?.();
      } else if (e.button === 1) {
        e.preventDefault();
        this.cb.onKeyAction?.('pickblock');
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.cb.onUse?.();
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      this.cb.onHotbarScroll?.(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Look drag + direct Bedrock-style tap (use/place) & hold (mine) on game canvas
    const clearHoldTimer = () => {
      if (this._touchHoldTimer) {
        clearTimeout(this._touchHoldTimer);
        this._touchHoldTimer = null;
      }
    };

    this.canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      this.cb.onUserGesture?.();
      for (const t of e.changedTouches) {
        if (!this.touchLook.active) {
          this.touchLook.active = true;
          this.touchLook.id = t.identifier;
          this.touchLook.startX = t.clientX;
          this.touchLook.startY = t.clientY;
          this.touchLook.lastX = t.clientX;
          this.touchLook.lastY = t.clientY;
          this.touchLook.startTime = performance.now();
          this.touchLook.moved = false;
          clearHoldTimer();
          this._touchHoldTimer = setTimeout(() => {
            this._touchHoldTimer = null;
            if (this.enabled && this.touchLook.active && !this.touchLook.moved) {
              this.touchCanvasMine = true;
              this.cb.onAttackOrMineStart?.();
            }
          }, 260);
        }
      }
    }, { passive: true });

    this.canvas.addEventListener('touchmove', (e) => {
      if (!this.enabled || !this.touchLook.active) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.touchLook.id) {
          const dx = t.clientX - this.touchLook.lastX;
          const dy = t.clientY - this.touchLook.lastY;
          this.touchLook.lastX = t.clientX;
          this.touchLook.lastY = t.clientY;
          if (!this.touchLook.moved && Math.hypot(t.clientX - this.touchLook.startX, t.clientY - this.touchLook.startY) >= 12) {
            this.touchLook.moved = true;
            clearHoldTimer();
          }
          this.cb.onLook?.(dx * this.sensitivity * 2.1, dy * this.sensitivity * 2.1);
          break;
        }
      }
    }, { passive: true });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.touchLook.id) {
          clearHoldTimer();
          const elapsed = performance.now() - this.touchLook.startTime;
          const wasQuickTap = !this.touchLook.moved && !this.touchCanvasMine && elapsed < 250;
          this.touchLook.active = false;
          this.touchCanvasMine = false;
          if (this.enabled && wasQuickTap) {
            this.cb.onUse?.();
          }
        }
      }
    };
    this.canvas.addEventListener('touchend', endLook);
    this.canvas.addEventListener('touchcancel', (e) => {
      clearHoldTimer();
      for (const t of e.changedTouches) {
        if (t.identifier === this.touchLook.id) {
          this.touchLook.active = false;
          this.touchCanvasMine = false;
        }
      }
    });
  }

  _bindDesktop() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape') this.cb.onKeyAction?.('escape');
        return;
      }

      if (e.key === 'F3') {
        e.preventDefault();
        this.cb.onKeyAction?.('debug');
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        this.cb.onTabList?.(true);
        return;
      }
      if (e.key === 'Escape') {
        this.cb.onKeyAction?.('escape');
        return;
      }
      if (e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') {
        e.preventDefault();
        this.cb.onKeyAction?.('inventory');
        return;
      }
      if (!this.enabled) return;

      if (e.key === 't' || e.key === 'T' || e.key === 'е' || e.key === 'Е') {
        e.preventDefault();
        this.cb.onKeyAction?.('chat');
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        this.cb.onKeyAction?.('command');
        return;
      }
      if (e.key === 'q' || e.key === 'Q' || e.key === 'й' || e.key === 'Й') {
        e.preventDefault();
        this.cb.onKeyAction?.('drop');
        return;
      }
      if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') {
        e.preventDefault();
        this.cb.onKeyAction?.('map');
        return;
      }
      if (e.key === 'x' || e.key === 'X' || e.key === 'ч' || e.key === 'Ч') {
        e.preventDefault();
        this.cb.onKeyAction?.('pickblock');
        return;
      }
      if (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л') {
        e.preventDefault();
        this.cb.onKeyAction?.('palette');
        return;
      }
      if (e.key === 'F5') {
        e.preventDefault();
        this.cb.onKeyAction?.('camera_mode');
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        this.cb.onKeyAction?.('screenshot');
        return;
      }
      if (e.key === 'l' || e.key === 'L' || e.key === 'д' || e.key === 'Д') {
        e.preventDefault();
        this.cb.onKeyAction?.('advancements');
        return;
      }
      if (e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') {
        e.preventDefault();
        this.cb.onKeyAction?.('offhand_swap');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'я' || e.key === 'Я')) {
        e.preventDefault();
        this.cb.onKeyAction?.('undo');
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        this.cb.onHotbarSelect?.(parseInt(e.key, 10) - 1);
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        const now = performance.now();
        if (now - this.lastJumpPress < 290) {
          this.cb.onDoubleJump?.();
          this.lastJumpPress = 0;
        } else {
          this.lastJumpPress = now;
        }
      }
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Tab') this.cb.onTabList?.(false);
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (!this.pointerLocked) {
        this.mouseDownLeft = false;
        this.mouseDownRight = false;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      if (e.button === 2) this.mouseDownRight = false;
      this.dragLooking = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.pointerLocked) {
        this.cb.onLook?.(e.movementX * this.sensitivity, e.movementY * this.sensitivity);
      } else if (this.dragLooking) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.cb.onLook?.(dx * this.sensitivity * 1.4, dy * this.sensitivity * 1.4);
      }
    });
  }

  _bindTouchButtons() {
    const joyBase = document.getElementById('joy-base');
    const joyKnob = document.getElementById('joy-knob');

    if (joyBase && joyKnob) {
      joyBase.addEventListener('touchstart', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        this.cb.onUserGesture?.();
        const t = e.changedTouches[0];
        const rect = joyBase.getBoundingClientRect();
        this.touchMove.active = true;
        this.touchMove.id = t.identifier;
        this.touchMove.startX = rect.left + rect.width / 2;
        this.touchMove.startY = rect.top + rect.height / 2;
        this._updateJoy(t.clientX, t.clientY, joyKnob);
      }, { passive: false });

      joyBase.addEventListener('touchmove', (e) => {
        if (!this.touchMove.active) return;
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.touchMove.id) {
            this._updateJoy(t.clientX, t.clientY, joyKnob);
            break;
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.touchMove.id) {
            this.touchMove.active = false;
            this.touchMove.x = 0;
            this.touchMove.y = 0;
            joyKnob.style.transform = 'translate(0px, 0px)';
          }
        }
      };
      joyBase.addEventListener('touchend', endJoy);
      joyBase.addEventListener('touchcancel', endJoy);
    }

    // Holdable action buttons
    const bindHold = (id, key, onDown = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        this.cb.onUserGesture?.();
        if (key === 'jump' && !this.touchButtons.jump) {
          const now = performance.now();
          if (now - this.lastJumpPress < 300) {
            this.cb.onDoubleJump?.();
            this.lastJumpPress = 0;
          } else {
            this.lastJumpPress = now;
          }
        }
        this.touchButtons[key] = true;
        el.classList.add('pressed');
        onDown?.();
      };
      const end = (e) => {
        e.preventDefault();
        this.touchButtons[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('touchstart', start, { passive: false });
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('touchcancel', end, { passive: false });
      el.addEventListener('mousedown', start);
      el.addEventListener('mouseup', end);
    };

    bindHold('btn-jump', 'jump');
    bindHold('btn-mine', 'mine', () => this.cb.onAttackOrMineStart?.());
    bindHold('btn-use', 'use', () => this.cb.onUse?.());

    const sneakBtn = document.getElementById('btn-sneak');
    if (sneakBtn) {
      sneakBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.touchButtons.sneak = !this.touchButtons.sneak;
        sneakBtn.classList.toggle('pressed', this.touchButtons.sneak);
      });
    }
    const invBtn = document.getElementById('btn-inv');
    if (invBtn) invBtn.addEventListener('click', () => this.cb.onKeyAction?.('inventory'));
    const mapBtn = document.getElementById('btn-map');
    if (mapBtn) mapBtn.addEventListener('click', () => this.cb.onKeyAction?.('map'));
    const chatBtn = document.getElementById('btn-chat');
    if (chatBtn) chatBtn.addEventListener('click', () => this.cb.onKeyAction?.('chat'));
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.addEventListener('click', () => this.cb.onKeyAction?.('escape'));
  }

  _updateJoy(cx, cy, knob) {
    const maxR = 40;
    const dx = cx - this.touchMove.startX;
    const dy = cy - this.touchMove.startY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    const ox = Math.cos(ang) * clamped;
    const oy = Math.sin(ang) * clamped;
    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    this.touchMove.x = ox / maxR;
    this.touchMove.y = oy / maxR;
  }

  requestPointerLock() {
    try { this.canvas.requestPointerLock?.(); } catch {}
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try { document.exitPointerLock?.(); } catch {}
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.touchButtons.mine = false;
      this.touchButtons.jump = false;
      this.touchButtons.use = false;
      this.touchCanvasMine = false;
      if (this._touchHoldTimer) {
        clearTimeout(this._touchHoldTimer);
        this._touchHoldTimer = null;
      }
      this.dragLooking = false;
      this.touchLook.active = false;
      this.touchMove.active = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    }
  }

  getInput() {
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    if (this.touchMove.active) {
      if (Math.abs(this.touchMove.y) > 0.15) forward -= this.touchMove.y;
      if (Math.abs(this.touchMove.x) > 0.15) strafe += this.touchMove.x;
    }

    return {
      forward: Math.max(-1, Math.min(1, forward)),
      strafe: Math.max(-1, Math.min(1, strafe)),
      jump: this.keys.has('Space') || this.touchButtons.jump,
      sneak: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchButtons.sneak,
      sprint: this.keys.has('ControlLeft') || this.keys.has('ControlRight') || (this.touchMove.active && this.touchMove.y < -0.82),
      mine: this.mouseDownLeft || this.touchButtons.mine || this.touchCanvasMine,
      use: this.mouseDownRight || this.touchButtons.use,
    };
  }
}
