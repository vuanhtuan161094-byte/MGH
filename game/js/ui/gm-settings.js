// js/ui/gm-settings.js — Full BẢNG GM (A–Z Search across ALL 146 Heroes, Unlock All, Max Resources, Giftcode "GM")
// + Settings Screen (Audio, VFX Quality, Dual Theme Switcher, Smart Hybrid Offline Downloader, Save Export/Import/Reset)
(function (global) {
  'use strict';

  const GmSettings = {
    gmTab: 'heroes',
    gmLetter: 'ALL',
    gmQuery: '',
    gmFilter: 'all',

    init(app) {
      this.app = app;
      this._initDraggableGmButton();
      global.MHGH_PWA.onStatus((info) => {
        const bar = document.getElementById('offline-dl-fill');
        const txt = document.getElementById('offline-dl-txt');
        if (bar && info.total > 0) {
          const pct = Math.min(100, Math.round((info.done / info.total) * 100));
          bar.style.width = pct + '%';
          if (txt) txt.textContent = info.finished
            ? `✅ Đã tải 100% toàn bộ ${info.done} tài nguyên offline (146 tướng)!`
            : `Đang tải offline: ${info.done} / ${info.total} tệp (${pct}%)...`;
        }
      });
    },

    _initDraggableGmButton() {
      const btn = document.getElementById('btn-float-gm');
      if (!btn) return;
      if (!global.MHGH_State.isDemo()) { btn.style.display = 'none'; return; }
      let startX = 0, startY = 0, origL = 4, origT = 360, dragging = false, moved = false;
      btn.addEventListener('pointerdown', (e) => {
        dragging = true; moved = false;
        startX = e.clientX; startY = e.clientY;
        origL = btn.offsetLeft; origT = btn.offsetTop;
        btn.setPointerCapture(e.pointerId);
      });
      btn.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (!moved) return;
        const shell = document.getElementById('app-shell');
        const maxL = (shell ? shell.clientWidth : 375) - 48;
        const maxT = (shell ? shell.clientHeight : 760) - 52;
        btn.style.left = Math.max(4, Math.min(maxL, origL + dx)) + 'px';
        btn.style.top = Math.max(66, Math.min(maxT, origT + dy)) + 'px';
      });
      btn.addEventListener('pointerup', () => {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          global.MHGH_Audio.playSfx('button_pressed');
          this.openGmModal();
        }
      });
    },

    openGmModal() {
      const S = global.MHGH_State;
      if (!S.isDemo()) return;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const tabs = `
        <div class="tab-strip" style="margin:-12px -12px 10px;">
          <button class="tab-pill ${this.gmTab === 'heroes' ? 'active' : ''}" data-gmt="heroes" type="button">Võ Hiệp (${gd.heroes.length})</button>
          <button class="tab-pill ${this.gmTab === 'res' ? 'active' : ''}" data-gmt="res" type="button">Tài Nguyên &amp; Đồ</button>
          <button class="tab-pill ${this.gmTab === 'code' ? 'active' : ''}" data-gmt="code" type="button">Hỗ Trợ &amp; Code</button>
        </div>
      `;

      let content = '';
      if (this.gmTab === 'heroes') {
        const ownedSet = new Set(S.data.ownedHeroes);
        const letters = ['ALL', 'A', 'B', 'C', 'D', 'Đ', 'G', 'H', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'S', 'T', 'V', 'X', 'Y'];
        const q = (this.gmQuery || '').trim().toLowerCase();
        let list = gd.heroes.slice();
        if (this.gmFilter === 'owned') list = list.filter(h => ownedSet.has(h.id));
        if (this.gmFilter === 'unowned') list = list.filter(h => !ownedSet.has(h.id));
        if (this.gmLetter !== 'ALL') list = list.filter(h => (h.letter || '').toUpperCase() === this.gmLetter || h.name.toUpperCase().startsWith(this.gmLetter));
        if (q) list = list.filter(h => h.name.toLowerCase().includes(q) || h.id.toLowerCase().includes(q));

        content = `
          <div style="display:flex;gap:5px;margin-bottom:6px;">
            <button id="btn-gm-unlock-all" class="btn-gold btn-sm" style="flex:1;" type="button">🔓 Mở Toàn Bộ ${gd.heroes.length} Tướng</button>
            <button class="btn-sm ${this.gmFilter === 'all' ? 'btn-jade' : 'btn-imperial'}" data-gmf="all" type="button">Tất Cả</button>
            <button class="btn-sm ${this.gmFilter === 'unowned' ? 'btn-jade' : 'btn-imperial'}" data-gmf="unowned" type="button">Chưa Có</button>
          </div>
          <div class="search-row">
            <input id="inp-gm-search" class="search-input" type="search" placeholder="Tìm Lạc Long Quân, Âu Cơ, Phù Đổng..." value="${UI.esc(this.gmQuery)}">
          </div>
          <div class="az-strip">
            ${letters.map(l => `<button class="az-btn ${this.gmLetter === l ? 'active' : ''}" data-gml="${l}" type="button">${l === 'ALL' ? 'All' : l}</button>`).join('')}
          </div>
          <div style="max-height:280px;overflow-y:auto;">
            ${list.slice(0, 60).map(h => {
              const owned = ownedSet.has(h.id);
              return `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px;border-bottom:1px solid rgba(255,215,120,0.18);">
                  <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                    <img src="./${gd.roles[h.id] ? gd.roles[h.id].p3 : ''}" style="width:34px;height:34px;border-radius:6px;object-fit:cover;" alt="" loading="lazy">
                    <div style="min-width:0;">
                      <div style="font-size:12px;font-weight:900;color:${h.talent >= 16 ? '#ff8a80' : '#ffe891'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${UI.esc(h.name)}</div>
                      <div style="font-size:10px;color:#e3c89a;">TC ${h.talent} · ${h.rarity} · ${UI.esc(h.skillName)}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:4px;flex-shrink:0;">
                    ${owned
                      ? `<button class="btn-jade btn-sm" data-gm-deploy="${h.id}" type="button">Ra Trận</button>`
                      : `<button class="btn-gold btn-sm" data-gm-add="${h.id}" type="button">+ Nhận</button>`
                    }
                  </div>
                </div>
              `;
            }).join('')}
            ${list.length > 60 ? `<div style="text-align:center;font-size:11px;color:#e3c89a;padding:6px;">Hiển thị 60/${list.length} tướng — hãy gõ tên hoặc chọn chữ cái A-Z để lọc nhanh!</div>` : ''}
          </div>
        `;
      } else if (this.gmTab === 'res') {
        content = `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button class="btn-gold btn-sm" data-gm-res="gold" type="button">+10.000.000 Bạc</button>
            <button class="btn-gold btn-sm" data-gm-res="knb" type="button">+1.000.000 KNB</button>
            <button class="btn-jade btn-sm" data-gm-res="mats" type="button">+500 Đan &amp; Bí Tịch</button>
            <button class="btn-jade btn-sm" data-gm-res="tickets" type="button">+100 Thiếp &amp; Rương</button>
            <button class="btn-imperial btn-sm" data-gm-res="gear" type="button">Mở Hết Trang Bị/BV/LT</button>
            <button class="btn-imperial btn-sm" data-gm-res="stages" type="button">Mở 49 Ải (7 Chương)</button>
            <button class="btn-blue btn-sm" data-gm-res="lvmax" type="button">Đội Hình Lv.80 &amp; +5</button>
            <button class="btn-blue btn-sm" data-gm-res="food" type="button">+999 Lương Thực</button>
          </div>
        `;
      } else {
        content = `
          <div class="info-panel">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-weight:800;font-size:12px;">Tự động nâng cấp tướng mới (Auto-Level)</span>
              <button id="btn-gm-autolv" class="btn-sm ${S.data.gm.autoLevel ? 'btn-jade' : 'btn-imperial'}" type="button">${S.data.gm.autoLevel ? 'Đang BẬT' : 'Đang TẮT'}</button>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-weight:800;font-size:12px;">Độ khó địch (Bot Difficulty)</span>
              <div style="display:flex;gap:4px;">
                ${[0.5, 1.0, 1.5].map(v => `<button class="btn-sm ${S.data.gm.botDiff === v ? 'btn-gold' : 'btn-blue'}" data-gm-diff="${v}" type="button">${v}x</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="info-panel">
            <div style="font-weight:900;color:#ffe891;font-size:12px;margin-bottom:6px;">🎁 Nhập Giftcode (Thử nhập: GM hoặc MHGH2026)</div>
            <div class="search-row" style="margin:0;">
              <input id="inp-giftcode" class="search-input" type="text" placeholder="Nhập mã GM...">
              <button id="btn-use-giftcode" class="btn-gold btn-sm" type="button">Đổi Quà</button>
            </div>
          </div>
        `;
      }

      const bd = UI.openModal('🛠 BẢNG GM — Quản Trị Toàn Bộ 146 Tướng', tabs + content);
      bd.querySelectorAll('[data-gmt]').forEach(b => {
        b.onclick = () => { this.gmTab = b.dataset.gmt; this.openGmModal(); };
      });
      bd.querySelectorAll('[data-gmf]').forEach(b => {
        b.onclick = () => { this.gmFilter = b.dataset.gmf; this.openGmModal(); };
      });
      bd.querySelectorAll('[data-gml]').forEach(b => {
        b.onclick = () => { this.gmLetter = b.dataset.gml; this.openGmModal(); };
      });
      const inp = bd.querySelector('#inp-gm-search');
      if (inp) inp.oninput = () => {
        this.gmQuery = inp.value;
        this.openGmModal();
        const f = document.getElementById('inp-gm-search');
        if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      };

      const unlAll = bd.querySelector('#btn-gm-unlock-all');
      if (unlAll) unlAll.onclick = () => {
        gd.heroes.forEach(h => S.unlockHero(h.id, false));
        S.save();
        global.MHGH_Audio.playSfx('mx72_cf_star');
        this.app.refreshHeader();
        this.openGmModal();
        UI.toast(`Đã mở khóa toàn bộ ${gd.heroes.length} Võ Hiệp gốc!`);
      };
      bd.querySelectorAll('[data-gm-add]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.gmAdd;
          S.unlockHero(id, false);
          global.MHGH_Audio.playSfx('cf_star');
          this.openGmModal();
          UI.toast(`Đã thêm ${S.getHeroDef(id).name} vào kho tướng!`);
        };
      });
      bd.querySelectorAll('[data-gm-deploy]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.gmDeploy;
          if (!S.data.squad.includes(id)) {
            S.data.squad[0] = id;
            S.save();
          }
          global.MHGH_Audio.playSfx('hero_picked');
          this.app.refreshHeader();
          this.app.renderCurrentScreen();
          UI.closeModal();
          UI.toast(`Đã đặt ${S.getHeroDef(id).name} làm Đội Trưởng xuất chiến!`);
        };
      });

      bd.querySelectorAll('[data-gm-res]').forEach(b => {
        b.onclick = () => {
          const k = b.dataset.gmRes;
          if (k === 'gold') S.data.gold += 10000000;
          else if (k === 'knb') S.data.knb += 1000000;
          else if (k === 'mats') { S.data.essence += 5000; S.data.trainDan += 500; S.data.skillBook += 500; S.data.breakStone += 500; S.data.soulDust += 500; }
          else if (k === 'tickets') { S.data.summonTicket += 100; S.data.chests += 50; }
          else if (k === 'gear') {
            S.data.ownedEquip = gd.equipment.map(x => x.id);
            S.data.ownedTrumps = gd.trumps.map(x => x.id);
            S.data.ownedLingshou = gd.lingshou.map(x => x.id);
            S.data.gemBag = gd.gems.map(x => x.id);
          } else if (k === 'stages') {
            S.data.campaign.maxStage = 49;
          } else if (k === 'lvmax') {
            S.data.playerLv = Math.max(S.data.playerLv, 80);
            S.data.squad.forEach(id => { const p = S.getHeroProg(id); p.lv = Math.max(p.lv, 80); p.breakLv = Math.max(p.breakLv, 5); p.stars = 7; });
          } else if (k === 'food') S.data.food += 999;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.app.refreshHeader();
          this.app.renderCurrentScreen();
          UI.toast('Đã kích hoạt gói GM thành công!');
        };
      });

      const autoBtn = bd.querySelector('#btn-gm-autolv');
      if (autoBtn) autoBtn.onclick = () => { S.data.gm.autoLevel = !S.data.gm.autoLevel; S.save(); this.openGmModal(); };
      bd.querySelectorAll('[data-gm-diff]').forEach(b => {
        b.onclick = () => { S.data.gm.botDiff = Number(b.dataset.gmDiff); S.save(); this.openGmModal(); };
      });
      const gcBtn = bd.querySelector('#btn-use-giftcode');
      if (gcBtn) gcBtn.onclick = () => {
        const code = (document.getElementById('inp-giftcode').value || '').trim().toUpperCase();
        if (code === 'GM' || code === 'MHGH2026') {
          S.data.knb += 50000; S.data.gold += 1000000; S.data.summonTicket += 30;
          S.save(); global.MHGH_Audio.playSfx('mx72_cf_star'); this.app.refreshHeader();
          UI.toast(`Giftcode ${code} hợp lệ! +50K KNB, +1M Bạc, +30 Thiếp!`);
        } else {
          UI.toast('Mã chưa đúng! Hãy thử nhập GM hoặc MHGH2026.');
        }
      };
    },

    // CÀI ĐẶT & SMART OFFLINE MANAGER
    renderSettings() {
      const S = global.MHGH_State;
      const st = S.data.settings;
      const pwa = global.MHGH_PWA;
      const UI = global.MHGH_UI;
      const body = document.getElementById('settings-body');
      if (!body) return;

      body.innerHTML = `
        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:13.5px;margin-bottom:6px;">Giao diện</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button class="btn-sm ${st.theme !== 'jade' ? 'btn-gold' : 'btn-imperial'}" data-theme-set="vc9" type="button">Giao diện gốc (mặc định)</button>
            <button class="btn-sm ${st.theme === 'jade' ? 'btn-jade' : 'btn-blue'}" data-theme-set="jade" type="button">🐉 Cổ Điển Ngọc Bích</button>
          </div>
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:13.5px;margin-bottom:6px;">📥 Chế Độ Chơi Offline 100% </div>
          <div id="offline-dl-txt" style="font-size:11.5px;color:#69f0ae;margin-bottom:6px;">
            ${pwa.fullOfflineReady ? '✅ Đã lưu toàn bộ 146 tướng & VFX offline trên máy!' : `Đang lưu sẵn lõi game (${pwa.cachedFiles} tệp). Bấm nút bên dưới để tải toàn bộ 146 tướng về máy chơi khi tắt Wi-Fi / 4G!`}
          </div>
          <div class="train-bar-track" style="margin-bottom:8px;">
            <div id="offline-dl-fill" class="train-bar-fill" style="width:${pwa.fullOfflineReady ? 100 : 25}%"></div>
          </div>
          <button id="btn-dl-all-offline" class="btn-gold" style="width:100%;" type="button">📥 Tải Toàn Bộ 146 Tướng Về Máy (Offline 100%)</button>
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:13.5px;margin-bottom:8px;">🔊 Âm Thanh &amp; Hiệu Năng </div>
          <label style="display:block;font-size:12px;margin-bottom:6px;">Nhạc nền (BGM): <input id="rng-bgm" type="range" min="0" max="100" value="${Math.round(st.bgmVol * 100)}" style="width:58%;vertical-align:middle;"></label>
          <label style="display:block;font-size:12px;margin-bottom:6px;">Hiệu ứng (SFX): <input id="rng-sfx" type="range" min="0" max="100" value="${Math.round(st.sfxVol * 100)}" style="width:58%;vertical-align:middle;"></label>
          <label style="display:block;font-size:12px;margin-bottom:8px;">Giọng Tướng: <input id="rng-voice" type="range" min="0" max="100" value="${Math.round(st.voiceVol * 100)}" style="width:58%;vertical-align:middle;"></label>
          <div style="display:flex;gap:6px;">
            <button id="btn-mute-toggle" class="btn-sm ${st.muted ? 'btn-imperial' : 'btn-jade'}" style="flex:1;" type="button">${st.muted ? '🔇 Đang Tắt Tiếng' : '🔊 Đang Bật Tiếng'}</button>
            <button id="btn-qual-toggle" class="btn-sm btn-blue" style="flex:1;" type="button">VFX: ${st.quality === 'high' ? 'Cao (Đẹp Nhất)' : 'Tiết Kiệm Pin'}</button>
          </div>
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:13.5px;margin-bottom:8px;">💾 Quản Lý Dữ Liệu Lưu Trữ (Offline)</div>
          <div style="margin-bottom:6px;">Hồ sơ: ${S.isDemo() ? 'GM thử nghiệm riêng' : (S.isNormal() ? 'Chơi thường' : 'Save V4 kế thừa')}</div>
          ${S.isDemo()?'<button id="btn-profile-switch" class="btn-blue btn-sm" style="width:100%;margin-bottom:6px;" type="button">Về hồ sơ chơi chính</button>':''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button id="btn-save-export" class="btn-blue btn-sm" type="button">Tải bản sao Save (JSON)</button>
            <button id="btn-save-reset" class="btn-imperial btn-sm" type="button">🗑 Xóa Dữ Liệu Chơi Lại</button>
          </div>
        </div>
      `;

      const profileSwitch=body.querySelector('#btn-profile-switch');
      if(profileSwitch&&S.isDemo())profileSwitch.onclick=()=>{
        S.save();
        const url=new URL(global.location.href);url.searchParams.delete('mode');url.searchParams.delete('hero-ui');
        global.location.href=url.href;
      };
      body.querySelectorAll('[data-theme-set]').forEach(b => {
        b.onclick = () => {
          st.theme = b.dataset.themeSet;
          document.body.classList.toggle('theme-jade', st.theme === 'jade');
          S.save();
          global.MHGH_Audio.playSfx('button_pressed');
          this.renderSettings();
          UI.toast(st.theme === 'jade' ? 'Đã chuyển sang giao diện Cổ Điển Ngọc Bích!' : 'Đã chuyển sang giao diện gốc!');
        };
      });

      const dlBtn = body.querySelector('#btn-dl-all-offline');
      if (dlBtn) dlBtn.onclick = async () => {
        const ok = await pwa.downloadAllOffline();
        UI.toast(ok ? 'Đang tải toàn bộ tài nguyên 146 tướng vào bộ nhớ offline...' : 'Service Worker đang khởi tạo, thử lại sau 2 giây!');
      };

      const bindRange = (id, key) => {
        const el = body.querySelector(id);
        if (el) el.oninput = () => {
          st[key] = Number(el.value) / 100;
          global.MHGH_Audio.applySettings(st);
          S.save();
        };
      };
      bindRange('#rng-bgm', 'bgmVol');
      bindRange('#rng-sfx', 'sfxVol');
      bindRange('#rng-voice', 'voiceVol');

      body.querySelector('#btn-mute-toggle').onclick = () => {
        st.muted = !st.muted;
        global.MHGH_Audio.applySettings(st);
        S.save();
        this.renderSettings();
      };
      body.querySelector('#btn-qual-toggle').onclick = () => {
        st.quality = st.quality === 'high' ? 'low' : 'high';
        S.save();
        this.renderSettings();
      };
      body.querySelector('#btn-save-export').onclick = () => {
        try {
          const blob=new Blob([S.exportJson()],{type:'application/json'});
          const url=URL.createObjectURL(blob),a=document.createElement('a');
          a.href=url;a.download='MGH-'+(S.isDemo()?'demo':S.isNormal()?'normal':'legacy')+'-'+new Date().toISOString().slice(0,10)+'.json';
          document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
          UI.toast('Đã yêu cầu tải bản sao Save. Kiểm tra thư mục tải xuống.');
        }catch(e){UI.toast('Không thể tạo bản sao Save: '+e.message);}
      };
      body.querySelector('#btn-save-reset').onclick = () => {
        const html = `
          <div style="font-size:12.5px;color:#ffe891;margin-bottom:10px;">Bạn có chắc chắn muốn xóa toàn bộ tiến trình và chơi lại từ đầu?</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button id="btn-rst-no" class="btn-blue" type="button">Hủy</button>
            <button id="btn-rst-yes" class="btn-imperial" type="button">Xóa &amp; Chơi Lại</button>
          </div>
        `;
        UI.openModal('Xác Nhận Xóa Dữ Liệu', html);
        document.getElementById('btn-rst-no').onclick = () => UI.closeModal();
        document.getElementById('btn-rst-yes').onclick = async () => {
          await S.resetAll();
          document.body.classList.remove('theme-jade');
          UI.closeModal();
          this.app.refreshHeader();
          this.app.navigate('home');
          UI.toast('Đã khôi phục dữ liệu về trạng thái ban đầu!');
        };
      };
    },
  };

  global.MHGH_GmSettings = GmSettings;
})(window);
