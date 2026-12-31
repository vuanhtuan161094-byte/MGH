// js/core/pwa.js — Smart Hybrid Service Worker & Full Offline Downloader
(function (global) {
  'use strict';

  const PWA = {
    swReg: null,
    coreReady: false,
    fullOfflineReady: false,
    downloading: false,
    totalFiles: 0,
    cachedFiles: 0,
    listeners: [],

    onStatus(fn) {
      this.listeners.push(fn);
    },

    _emit(info) {
      this.listeners.forEach(fn => {
        try { fn(info); } catch (_) {}
      });
    },

    async register() {
      if (!('serviceWorker' in navigator)) return;
      try {
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
        this.swReg = reg;
        navigator.serviceWorker.addEventListener('message', (ev) => {
          const msg = ev.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'OFFLINE_PROGRESS') {
            this.cachedFiles = msg.done || 0;
            this.totalFiles = msg.total || 0;
            this.downloading = !msg.finished;
            if (msg.finished) this.fullOfflineReady = true;
            this._emit(msg);
          } else if (msg.type === 'CORE_READY') {
            this.coreReady = true;
            this._emit(msg);
          }
        });
        if (navigator.serviceWorker.controller) {
          this.coreReady = true;
        }
        await this.refreshStats();
      } catch (e) {
        console.warn('[PWA] SW register skipped:', e && e.message);
      }
    },

    async refreshStats() {
      if (!('caches' in global)) return { cached: 0, total: 0 };
      try {
        const keys = await caches.keys();
        let count = 0;
        for (const k of keys) {
          if (k.startsWith('mhgh-master')) {
            const c = await caches.open(k);
            const reqs = await c.keys();
            count += reqs.length;
          }
        }
        this.cachedFiles = count;
        if (count >= 1400) this.fullOfflineReady = true;
        this._emit({ type: 'CACHE_STATS', done: count, total: this.totalFiles });
        return { cached: count };
      } catch (_) {
        return { cached: 0 };
      }
    },

    async downloadAllOffline(onStep) {
      if (this.downloading) return;
      const ctrl = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (ctrl) {
        this.downloading = true;
        ctrl.postMessage({ type: 'CACHE_ALL_OFFLINE' });
        if (onStep) this.onStatus(onStep);
        return true;
      }
      // Fallback: if SW hasn't claimed yet, wait for ready
      if (navigator.serviceWorker) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.active) {
          this.downloading = true;
          reg.active.postMessage({ type: 'CACHE_ALL_OFFLINE' });
          if (onStep) this.onStatus(onStep);
          return true;
        }
      }
      return false;
    },
  };

  global.MHGH_PWA = PWA;
})(window);
