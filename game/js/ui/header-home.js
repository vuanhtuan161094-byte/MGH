// js/ui/header-home.js — Global Imperial Header, Home Hub (5 Cards, 5 Utils, 3 Medallions, 2-Page BottomBar, 6-Tab Dock)
(function (global) {
  'use strict';

  const BBAR_PAGES = [
    [
      { nav: 'formation', img: 'home_ico_doingu.webp', label: 'Đội Ngũ' },
      { nav: 'equip', img: 'home_ico_trangbi.webp', label: 'Trang Bị' },
      { nav: 'trumps', img: 'home_ico_baovat.webp', label: 'Bảo Vật' },
      { nav: 'pets', img: 'home_ico_linhthu.webp', label: 'Thần Thú' },
      { nav: 'bag', img: 'home_ico_tuido.webp', label: 'Túi Đồ' },
    ],
    [
      { nav: 'train', img: 'home_ico_tangtuong.webp', label: 'Bồi Dưỡng' },
      { nav: 'break', img: 'home_ico_tangcap.webp', label: 'Đột Phá' },
      { nav: 'skillup', img: 'home_ico_luyenhoa.webp', label: 'Kỹ Năng' },
      { nav: 'tower', img: 'home_ico_thanbi.webp', label: 'Danh Tướng' },
      { nav: 'settings', img: 'home_ico_caidat.webp', label: 'Cài Đặt' },
    ],
  ];

  const HeaderHome = {
    bbarPage: 0,

    init(app) {
      this.app = app;
      const prev = document.getElementById('btn-bbar-prev');
      const next = document.getElementById('btn-bbar-next');
      if (prev) prev.onclick = () => {
        global.MHGH_Audio.playSfx('button_pressed');
        this.bbarPage = (this.bbarPage + BBAR_PAGES.length - 1) % BBAR_PAGES.length;
        this.renderBottomBar();
      };
      if (next) next.onclick = () => {
        global.MHGH_Audio.playSfx('button_pressed');
        this.bbarPage = (this.bbarPage + 1) % BBAR_PAGES.length;
        this.renderBottomBar();
      };

      // Home utility modals (Mail & Tasks)
      document.querySelectorAll('[data-action="mail"]').forEach(b => {
        b.onclick = () => this.openMailModal();
      });
      document.querySelectorAll('[data-action="tasks"]').forEach(b => {
        b.onclick = () => this.openTasksModal();
      });
    },

    renderHeader() {
      const S = global.MHGH_State;
      const d = S.data;
      const UI = global.MHGH_UI;
      const vipImg = document.getElementById('hdr-vip-img');
      if (vipImg) { vipImg.style.display = d.vip > 0 ? '' : 'none'; if (d.vip > 0) vipImg.src = `./assets/orig_ui/vip_${Math.min(15, Math.max(1, d.vip))}.webp`; }
      const lvEl = document.getElementById('hdr-lv');
      if (lvEl) lvEl.textContent = `Lv.${d.playerLv}`;
      const nmEl = document.getElementById('hdr-name');
      if (nmEl) {nmEl.textContent = d.playerName;nmEl.title=d.playerName;}
      const gEl = document.getElementById('hdr-gold');
      if (gEl) {gEl.textContent=d.gold.toLocaleString('vi-VN');gEl.title='Bạc: '+gEl.textContent;}
      const kEl = document.getElementById('hdr-knb');
      if (kEl) {kEl.textContent=d.knb.toLocaleString('vi-VN');kEl.title='KNB: '+kEl.textContent;}
      const fEl = document.getElementById('hdr-food');
      if (fEl) fEl.textContent = `${d.food}/${d.maxFood}`;
      const pEl = document.getElementById('hdr-power-fnum');
      if (pEl) {const power=S.computeSquadPower();pEl.innerHTML=UI.renderFnumHtml(power);pEl.title='Lực chiến: '+power.toLocaleString('vi-VN');pEl.setAttribute('aria-label',pEl.title);}
    },

    renderHome() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const row = document.getElementById('home-squad-row');
      if (row) {
        row.innerHTML = S.data.squad.map(id => {
          const def = S.getHeroDef(id);
          const role = gd.roles[id];
          const prog = S.getHeroProg(id);
          if (!def) return '';
          const elem = def.elem || 'water';
          const p1 = (role && role.p1) ? `./${role.p1}` : '';
          const brk = prog.breakLv > 0 ? `+${prog.breakLv}` : '';
          return `
            <button class="home-hero-card" data-hero-card="${id}" type="button"
              style="background-image:url('./assets/orig_ui/home_card_bg_${elem}.webp')">
              ${p1 ? `<img class="hh-art" src="${p1}" alt="${UI.esc(def.name)}">` : ''}
              <img class="hh-mask" src="./assets/orig_ui/home_card_mask_${elem}.webp" alt="">
              <img class="hh-elem" src="./assets/ui/elem_${elem}.webp" alt="${elem}">
              <span class="hh-lv">Lv.${prog.lv}${brk}</span>
              <div class="hh-foot">
                <div class="hh-stars">${UI.starsStr(prog.stars)}</div>
                <div class="hh-name">${UI.esc(def.name)}</div>
              </div>
            </button>
          `;
        }).join('');
        row.querySelectorAll('[data-hero-card]').forEach(btn => {
          btn.onclick = () => {
            global.MHGH_Audio.playSfx('hero_picked');
            this.app.openHeroDetail(btn.dataset.heroCard);
          };
        });
      }
      this.renderBottomBar();
    },

    renderBottomBar() {
      const box = document.getElementById('home-bbar-icons');
      if (!box) return;
      const items = BBAR_PAGES[this.bbarPage] || BBAR_PAGES[0];
      box.innerHTML = items.map(it => `
        <button class="bbar-item" data-bnav="${it.nav}" type="button" aria-label="${it.label}" title="${it.label}">
          <img src="./assets/orig_ui/${it.img}" alt="${it.label}">
        </button>
      `).join('');
      box.querySelectorAll('[data-bnav]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.app.navigate(b.dataset.bnav);
        };
      });
    },

    openMailModal() {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      global.MHGH_Audio.playSfx('button_pressed');
      const claimed = S.data.mailClaimed;
      const html = `
        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;margin-bottom:4px;">🎁 Thư Tri Ân Bản Gốc V4.0 (146 Tướng)</div>
          <div style="color:#e3c89a;font-size:11.5px;line-height:1.45;">
            Chào mừng Đại Hiệp trở lại Mộng Huyễn Giang Hồ! Toàn bộ 146 võ hiệp gốc, 4 Thần Thú, 7 Chương bản đồ &amp; 32 Bảo Vật đã sẵn sàng offline 100%.
          </div>
          <div style="margin-top:8px;color:#69f0ae;font-weight:800;font-size:12px;">
            Phần thưởng: +200.000 Bạc · +5.000 KNB · +10 Anh Hùng Thiếp · +50 Tiên Đan
          </div>
        </div>
        <button id="btn-claim-mail" class="btn-gold" style="width:100%;" ${claimed ? 'disabled' : ''}>
          ${claimed ? '✓ Đã Nhận Thư Quà' : 'Nhận Quà Hộp Thư'}
        </button>
      `;
      UI.openModal('Hộp Thư Giang Hồ', html);
      const btn = document.getElementById('btn-claim-mail');
      if (btn && !claimed) {
        btn.onclick = () => {
          if (S.data.mailClaimed || S.isNormal()) return;
          S.data.mailClaimed = true;
          S.data.gold += 200000;
          S.data.knb += 5000;
          S.data.summonTicket += 10;
          S.data.trainDan += 50;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.renderHeader();
          UI.closeModal();
          UI.toast('Đã nhận quà Hộp Thư: +200K Bạc, +5K KNB, +10 Thiếp!');
        };
      }
    },

    openTasksModal() {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      global.MHGH_Audio.playSfx('button_pressed');
      const tasks = [
        { id: 't1', title: 'Sở hữu ít nhất 5 Võ Hiệp', done: S.data.ownedHeroes.length >= 5, reward: '+1.000 KNB & +30 Tiên Đan', fn: () => { S.data.knb += 1000; S.data.trainDan += 30; } },
        { id: 't2', title: 'Chiến thắng 1 trận', done: (S.data.stats.battlesWon || 0) >= 1, reward: '+80.000 Bạc & +10 Đột Phá Đan', fn: () => { S.data.gold += 80000; S.data.breakStone += 10; } },
        { id: 't3', title: 'Chiêu mộ 1 lần', done: (S.data.stats.summonsDone || 0) >= 1, reward: '+5 Anh Hùng Thiếp & +15 Bí Tịch', fn: () => { S.data.summonTicket += 5; S.data.skillBook += 15; } },
        { id: 't4', title: 'Đạt 25.000 Lực Chiến Đội Hình', done: S.computeSquadPower() >= 25000, reward: '+2.000 KNB & +3 Rương Thần Binh', fn: () => { S.data.knb += 2000; S.data.chests += 3; } },
      ];
      const next=S.campaignNativeMode()?global.MHGH_WorldUI.nextNativeMission():null;
      const earned=S.campaignNativeMode()?S.nativeLevelRewardRows().filter(([id,lv])=>S.data.playerLv>=lv&&!S.nativeLevelClaimed(id,lv)):[];
      const guide=S.campaignNativeMode()?`<div class="info-panel r17-guide"><strong>Hành trình Giang Hồ</strong><div>${next?UI.esc(next.m.name)+' · '+UI.esc(S.nativeMissionAccess(next.mid)||next.m.energy+' Lương'):'Đã vượt toàn bộ nhiệm vụ'}</div><button id="r17-task-next" class="btn-jade btn-sm" ${next?'':'disabled'}>Xem nhiệm vụ tiếp theo</button><div>Quà đạt cấp chưa nhận: ${earned.length}</div><button id="r17-task-level" class="btn-gold btn-sm" ${S.data.playerLv<S.gate('kyngo')?'disabled':''}>Quà đạt cấp${S.data.playerLv<S.gate('kyngo')?' · mở cấp '+S.gate('kyngo'):''}</button></div>`:'';
      const html = guide+tasks.map(t => {
        const claimed = !!S.data.tasksClaimed[t.id];
        return `
          <div class="info-panel" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div style="font-weight:900;color:#ffe891;font-size:12.5px;">${t.title}</div>
              <div style="font-size:11px;color:#69f0ae;">${t.reward}</div>
            </div>
            <button class="btn-sm ${claimed ? 'btn-blue' : (t.done ? 'btn-gold' : 'btn-imperial')}" data-claim-task="${t.id}" ${(!t.done || claimed) ? 'disabled' : ''}>
              ${claimed ? 'Đã Nhận' : (t.done ? 'Nhận' : 'Chưa Đạt')}
            </button>
          </div>
        `;
      }).join('');
      const bd = UI.openModal('Nhiệm Vụ Giang Hồ', html);
      const go=bd.querySelector('#r17-task-next');if(go)go.onclick=()=>{UI.closeModal();global.MHGH_WorldUI.openNextNativeMission();};
      const lv=bd.querySelector('#r17-task-level');if(lv)lv.onclick=()=>{UI.closeModal();global.MHGH_WorldUI.kyngoTab='lvup';this.app.navigate('kyngo');};
      bd.querySelectorAll('[data-claim-task]').forEach(btn => {
        btn.onclick = () => {
          const t = tasks.find(x => x.id === btn.dataset.claimTask);
          if (!t || !t.done || S.data.tasksClaimed[t.id]) return;
          S.data.tasksClaimed[t.id] = true;
          t.fn();
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.renderHeader();
          UI.toast(`Hoàn thành nhiệm vụ: ${t.reward}`);
          this.openTasksModal();
        };
      });
    },
  };

  global.MHGH_HeaderHome = HeaderHome;
})(window);
