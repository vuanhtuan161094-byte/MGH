// js/main.js — Application Bootstrap, Parallel Data Loader (game_data + roles_meta + particles) & Screen Router
(function (global) {
  'use strict';

  const App = {
    gameData: null,
    particleDefs: null,
    battle: null,
    currentScreen: 'home',

    async boot() {
      const setLoad = (pct, text) => {
        const fill = document.getElementById('loading-fill');
        const txt = document.getElementById('loading-text');
        if (fill) fill.style.width = pct + '%';
        if (txt) txt.textContent = text;
      };

      try {
        setLoad(22, 'Đang nạp dữ liệu 146 võ hiệp, 7 chương bản đồ & 268 duyên phận...');
        const [gdRes, rmRes, ptRes, ni, nh, nc, camp] = await Promise.all([
          fetch('./assets/data/game_data.json'),
          fetch('./assets/data/roles_meta.json'),
          fetch('./assets/data/particles.json'),
          fetch('./assets/data/native_items_r81.json').then(r=>r.ok?r.json():null).catch(()=>null),
          fetch('./assets/data/native_heroes_r82.json').then(r=>r.ok?r.json():null).catch(()=>null),
          fetch('./assets/data/native_combat_r9.json').then(r=>r.ok?r.json():null).catch(()=>null),
          fetch('./assets/data/native_campaign_r10.json').then(r=>r.ok?r.json():null).catch(()=>null),
        ]);
        setLoad(68, 'Đang khởi tạo bộ máy đồ họa WebGL & dữ liệu lưu trữ...');
        const [gd, rm, pt] = await Promise.all([gdRes.json(), rmRes.json(), ptRes.json()]);
        gd.roles = rm;
        gd.nativeItemsR81 = ni && ni.schema === 1 ? ni : null;
        gd.nativeHeroesR82 = nh && nh.schema === 1 ? nh : null;
        gd.nativeCombatR9 = nc && nc.schema === 1 ? nc : null;
        gd.nativeCampaignR10 = camp && camp.schema === 1 ? camp : null;
        if(!gd.nativeItemsR81||!gd.nativeHeroesR82||!gd.nativeCombatR9||!gd.nativeCampaignR10)throw new Error('Thiếu dữ liệu native. Hãy giải nén lại toàn bộ ZIP; Save chưa được thay đổi.');
        Object.assign(gd.roles,gd.nativeCampaignR10.roles);
        this.gameData = gd;
        this.particleDefs = pt;

        await global.MHGH_State.init(gd);
        global.MHGH_State.applyNativeCatalogs();
        const st = global.MHGH_State.data.settings;
        document.body.classList.toggle('theme-jade', st.theme === 'jade');
        global.MHGH_Audio.init(gd.audio, st);

        this.battle = new global.MHGH_BattleEngine({
          gameData: gd,
          particleDefs: pt,
          canvas2d: document.getElementById('battle-canvas'),
          vfxCanvas: document.getElementById('vfx-canvas'),
          onHudUpdate: (snap) => global.MHGH_WorldUI.updateBattleHud(snap),
          onFinish: (res) => global.MHGH_WorldUI.handleBattleFinish(res),
        });

        global.MHGH_HeaderHome.init(this);
        global.MHGH_HeroesUI.init(this);
        global.MHGH_GearInv.init(this);
        global.MHGH_WorldUI.init(this);
        global.MHGH_GmSettings.init(this);
        this._bindGlobalNavigation();

        this.refreshHeader();
        this.renderCurrentScreen();
        setInterval(() => { if (global.MHGH_State.refreshFood()) { global.MHGH_State.save(); this.refreshHeader(); } }, 30000);

        // Register Smart Hybrid Service Worker
        global.MHGH_PWA.register();

        setLoad(100, 'Hoàn tất! Chào mừng Đại Hiệp!');
        setTimeout(() => {
          const ld = document.getElementById('scr-loading');
          const lg = document.getElementById('scr-login');
          if (ld) ld.classList.add('hidden');
          if (lg) lg.classList.remove('hidden');
        }, 220);
      } catch (err) {
        console.error('[BOOT ERROR]', err);
        setLoad(100, 'Lỗi nạp dữ liệu: ' + (err && err.message));
      }
    },

    _bindGlobalNavigation() {
      const enterBtn = document.getElementById('btn-enter-game');
      if (enterBtn) {
        enterBtn.onclick = () => {
          global.MHGH_Audio.unlock();
          global.MHGH_Audio.playSfx('CallHeroOpenDoor');
          global.MHGH_Audio.playBgm('main');
          global.MHGH_Audio.preloadCore();
          const lg = document.getElementById('scr-login');
          if (lg) lg.classList.add('hidden');
          this.navigate('home');
        };
      }

      document.querySelectorAll('[data-nav]').forEach(el => {
        el.addEventListener('click', () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.navigate(el.dataset.nav);
        });
      });

      document.querySelectorAll('[data-dock]').forEach(btn => {
        btn.addEventListener('click', () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.navigate(btn.dataset.dock);
        });
      });

      window.addEventListener('resize', () => {
        if (this.battle && this.battle.running) this.battle.resize();
      });
    },

    refreshHeader() {
      global.MHGH_HeaderHome.renderHeader();
    },

    navigate(screenName) {
      global.MHGH_HeroesUI.stopDetailAnim();
      global.MHGH_GearInv.stopPetAnim();

      if (!global.MHGH_State.canAccess(screenName)) return;
      this.currentScreen = screenName;
      document.querySelectorAll('#screen-container > .screen').forEach(s => {
        s.classList.toggle('active', s.id === `scr-${screenName}`);
      });

      // Update 6-tab Dock active highlight
      const dockMap = {
        home: 'home', campaign: 'home', pve: 'home', tower: 'home', arena: 'home',
        heroes: 'heroes', 'hero-detail': 'heroes', formation: 'heroes', equip: 'heroes',
        train: 'heroes', break: 'heroes', skillup: 'heroes', trumps: 'heroes', pets: 'heroes', bag: 'heroes', book: 'heroes',
        gacha: 'gacha', kyngo: 'kyngo', shop: 'shop', guild: 'guild', settings: 'home',
      };
      const activeDock = dockMap[screenName] || 'home';
      document.querySelectorAll('#global-dock .dock-btn').forEach(btn => {
        const on = btn.dataset.dock === activeDock;
        btn.classList.toggle('active', on);
        const img = btn.querySelector('img');
        if (img) img.src = on ? img.dataset.on : img.dataset.off;
      });

      this.refreshHeader();
      this.renderCurrentScreen();
    },

    openHeroDetail(heroId) {
      global.MHGH_HeroesUI.selectedHeroId = heroId;
      this.navigate('hero-detail');
    },

    renderCurrentScreen() {
      const s = this.currentScreen;
      if (s === 'home') global.MHGH_HeaderHome.renderHome();
      else if (s === 'campaign') global.MHGH_WorldUI.renderCampaignMap();
      else if (s === 'heroes') global.MHGH_HeroesUI.renderHeroesHub();
      else if (s === 'hero-detail') global.MHGH_HeroesUI.renderHeroDetail();
      else if (s === 'formation') global.MHGH_HeroesUI.renderFormation();
      else if (s === 'equip') global.MHGH_GearInv.renderEquip();
      else if (s === 'train') global.MHGH_HeroesUI.renderTrain();
      else if (s === 'break') global.MHGH_HeroesUI.renderBreakthrough();
      else if (s === 'skillup') global.MHGH_HeroesUI.renderSkillUp();
      else if (s === 'trumps') global.MHGH_GearInv.renderTrumps();
      else if (s === 'pets') global.MHGH_GearInv.renderPets();
      else if (s === 'gacha') global.MHGH_WorldUI.renderGacha();
      else if (s === 'kyngo') global.MHGH_WorldUI.renderKyNgo();
      else if (s === 'shop') global.MHGH_GearInv.renderShop();
      else if (s === 'bag') global.MHGH_GearInv.renderBag();
      else if (s === 'book') global.MHGH_GearInv.renderBook();
      else if (s === 'pve') global.MHGH_WorldUI.renderPveHub();
      else if (s === 'tower') global.MHGH_WorldUI.renderTower();
      else if (s === 'arena') global.MHGH_WorldUI.renderArena();
      else if (s === 'guild') global.MHGH_WorldUI.renderGuild();
      else if (s === 'settings') global.MHGH_GmSettings.renderSettings();
    },

    startSandboxForHero(heroId) {
      const S = global.MHGH_State;
      const gd = this.gameData;
      // Ensure requested hero is in slot 0 for testing
      const origSquad = S.data.squad.slice();
      let testSquad = origSquad.slice();
      if (heroId && !testSquad.includes(heroId)) {
        testSquad[0] = heroId;
      }
      const ourHeroes = testSquad.map(id => {
        const def = S.getHeroDef(id) || gd.heroes[0];
        const st = S.computeHeroStats(def.id, true);
        return { id: def.id, name: def.name, elem: def.elem, hp: st.hp, atk: st.atk, def: st.def, spd: st.spd, crit: st.crit, hero: def };
      });
      const dummies = gd.enemies.slice(0, 5).map((e, i) => ({
        id: e.id, name: e.name, elem: e.elem, hp: 50000, atk: 120, def: 150, spd: 30, crit: 5, isBoss: i === 0,
      }));
      const scr = document.getElementById('scr-battle');
      if (scr) scr.classList.add('active');
      this.battle.startBattle({
        mode: 'sandbox',
        stage: { num: 'Võ Đài', name: 'Thử Tuyệt Kỹ & VFX Gốc (Nộ 100%)' },
        bgKey: 'huashan',
        ourHeroes,
        waves: [dummies],
        petSkinId: S.data.petSkinId,
        petLv: S.data.petLv,
        speed: S.data.settings.speed || 1,
        autoBattle: false,
        quality: S.data.settings.quality || 'high',
      });
    },
  };

  global.MHGH_App = App;
  window.addEventListener('DOMContentLoaded', () => App.boot());
})(window);
