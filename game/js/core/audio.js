// js/audio.js — iOS Safari Native WebAudio + BGM/SFX/Voice Manager
(function (global) {
  'use strict';

  const AudioManager = {
    ctx: null,
    unlocked: false,
    buffers: new Map(),
    loading: new Map(),
    bgmEl: null,
    bgmKey: null,
    bgmMap: {},
    sfxMap: {},
    settings: { bgmVol: 0.55, sfxVol: 0.85, voiceVol: 0.95, muted: false },

    init(audioCfg, settings) {
      this.bgmMap = (audioCfg && audioCfg.bgm) || {};
      this.sfxMap = (audioCfg && audioCfg.sfx) || {};
      if (settings) this.applySettings(settings);

      this.bgmEl = new Audio();
      this.bgmEl.loop = true;
      this.bgmEl.preload = 'auto';
      this.bgmEl.playsInline = true;
      this.updateBgmVolume();

      const unlockOnce = () => {
        this.unlock();
      };
      window.addEventListener('touchstart', unlockOnce, { passive: true });
      window.addEventListener('pointerdown', unlockOnce, { passive: true });
      window.addEventListener('click', unlockOnce, { passive: true });
    },

    unlock() {
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC) {
          try { this.ctx = new AC(); } catch (_) {}
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
      if (this.bgmKey && this.bgmEl && this.bgmEl.paused && !this.settings.muted && this.settings.bgmVol > 0.01) {
        this.bgmEl.play().catch(() => {});
      }
    },

    applySettings(s) {
      this.settings = Object.assign({}, this.settings, s);
      this.updateBgmVolume();
    },

    updateBgmVolume() {
      if (!this.bgmEl) return;
      const v = this.settings.muted ? 0 : Math.max(0, Math.min(1, this.settings.bgmVol));
      this.bgmEl.volume = v;
      if (v <= 0.005) {
        if (!this.bgmEl.paused) this.bgmEl.pause();
      } else if (this.unlocked && this.bgmKey && this.bgmEl.paused) {
        this.bgmEl.play().catch(() => {});
      }
    },

    playBgm(key) {
      const url = this.bgmMap[key];
      if (!url || !this.bgmEl) return;
      if (this.bgmKey === key) {
        this.updateBgmVolume();
        return;
      }
      this.bgmKey = key;
      this.bgmEl.src = url;
      this.bgmEl.loop = (key !== 'victory');
      this.updateBgmVolume();
      if (this.unlocked && !this.settings.muted && this.settings.bgmVol > 0.01) {
        this.bgmEl.play().catch(() => {});
      }
    },

    async loadBuffer(url) {
      if (!url || !this.ctx) return null;
      if (this.buffers.has(url)) return this.buffers.get(url);
      if (this.loading.has(url)) return this.loading.get(url);
      const p = fetch(url)
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(ab => (ab ? this.ctx.decodeAudioData(ab.slice(0)) : null))
        .then(buf => {
          if (buf) this.buffers.set(url, buf);
          this.loading.delete(url);
          return buf;
        })
        .catch(() => {
          this.loading.delete(url);
          return null;
        });
      this.loading.set(url, p);
      return p;
    },

    playUrl(url, vol, rate) {
      if (!url || this.settings.muted || vol <= 0.01 || !this.unlocked) return;
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const cached = this.buffers.get(url);
        if (cached) {
          try {
            const src = this.ctx.createBufferSource();
            const gain = this.ctx.createGain();
            src.buffer = cached;
            if (rate) src.playbackRate.value = rate;
            gain.gain.value = Math.min(1, vol);
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(0);
            return;
          } catch (_) {}
        } else {
          this.loadBuffer(url).then(buf => {
            if (!buf || this.settings.muted) return;
            try {
              const src = this.ctx.createBufferSource();
              const gain = this.ctx.createGain();
              src.buffer = buf;
              if (rate) src.playbackRate.value = rate;
              gain.gain.value = Math.min(1, vol);
              src.connect(gain);
              gain.connect(this.ctx.destination);
              src.start(0);
            } catch (_) {}
          });
          return;
        }
      }
      // HTMLAudio fallback
      try {
        const a = new Audio(url);
        a.volume = Math.min(1, vol);
        a.play().catch(() => {});
      } catch (_) {}
    },

    playSfx(name, rate) {
      if (!name) return;
      const url = this.sfxMap[name] || this.sfxMap[name.toLowerCase()];
      if (url) this.playUrl(url, this.settings.sfxVol, rate || 1);
    },

    playVoice(url) {
      if (!url) return;
      this.playUrl(url, this.settings.voiceVol, 1);
    },

    preloadCore() {
      if (!this.ctx) return;
      ['button_pressed', 'mx01_slash1', 'mx05_critical', 'mx09_water1', 'mx06_fire1', 'mx15_thunder1', 'mx18_saint1', 'mx21_dark1', 'mx24_cure'].forEach(k => {
        if (this.sfxMap[k]) this.loadBuffer(this.sfxMap[k]);
      });
    }
  };

  global.MHGH_Audio = AudioManager;
})(window);
