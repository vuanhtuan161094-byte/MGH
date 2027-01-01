// js/engine/battle-engine.js — Authentic Mộng Huyễn Giang Hồ Multi-Wave Turn-Based Engine
// Features: Wave 1/2 -> Boss Warning -> Wave 2/2, Real 30fps ear_table VFX + BigSkillName Cut-Ins,
// Real Status Buff/Debuff Icons, Floating Battlefield Loot Drops, and White Bạch Kỳ Lân (Slot 6)!
(function (global) {
  'use strict';

  const LOGICAL_W = 640;
  const LOGICAL_H = 600;
  const FPS_30 = 30.0;

  const OUR_POS = [
    [502, 412], [411, 354], [424, 470], [551, 318], [574, 514],
  ];
  const PET_POS = [598, 412];
  const ENEMY_POS = [
    [131, 414], [78, 318], [64, 514], [226, 356], [215, 472],
  ];

  function elemBonus(a, b) {
    if ((a === 'fire' && b === 'thunder') || (a === 'thunder' && b === 'water') || (a === 'water' && b === 'fire')) return 1.2;
    if ((a === 'thunder' && b === 'fire') || (a === 'water' && b === 'thunder') || (a === 'fire' && b === 'water')) return 0.88;
    if ((a === 'light' && b === 'dark') || (a === 'dark' && b === 'light')) return 1.15;
    return 1.0;
  }

  class BattleEngine {
    constructor(opts) {
      this.gameData = opts.gameData;
      this.canvas2d = opts.canvas2d;
      this.ctx = opts.canvas2d.getContext('2d');
      this.vfxCanvas = opts.vfxCanvas;
      this.vfx = new global.MHGH_EazyParticles(opts.vfxCanvas, LOGICAL_W, LOGICAL_H);
      this.vfx.setDefinitions(opts.particleDefs || {});
      this.onHudUpdate = opts.onHudUpdate || (() => {});
      this.onFinish = opts.onFinish || (() => {});

      this.rafId = null;
      this.lastTs = 0;
      this.running = false;
      this.paused = false;
      this.finished = false;
      this.time = 0;

      this.mode = 'campaign';
      this.stage = null;
      this.bgUrl = 'assets/bg/ch1_light.webp';
      this.speed = 1;
      this.autoBattle = false;

      this.round = 1;
      this.maxRounds = 25;
      this.waveIdx = 0;
      this.wavesConfig = [];
      this.waveBanner = null;

      this.ourUnits = [];
      this.enemyUnits = [];
      this.petUnit = null;
      this.petRage = 45;
      this.focusedEnemyIdx = 0;

      this.actionQueue = [];
      this.ultQueue = [];
      this.activeAction = null;
      this.cutIn = null;
      this.betweenTimer = 0.45;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.floats = [];
      this.drops = [];

      this._bindTouchTarget();
      // HUD can change flex height after canvas allocation; observe actual CSS viewport.
      if(typeof ResizeObserver!=='undefined'){this.presentationObserver=new ResizeObserver(()=>{if(this.running)this.resize();});this.presentationObserver.observe(this.canvas2d);}
    }

    _bindTouchTarget() {
      const handler = (ev) => {
        if (!this.running || this.paused || this.finished) return;
        const rect = this.canvas2d.getBoundingClientRect();
        const pt = ev.touches ? ev.touches[0] : ev;
        const lx = ((pt.clientX - rect.left) / rect.width) * LOGICAL_W;
        const ly = ((pt.clientY - rect.top) / rect.height) * (this.curLogicalH || LOGICAL_H) - (this.yOffset || 0);
        let best = -1, bestD = 84;
        for (let i = 0; i < this.enemyUnits.length; i++) {
          const e = this.enemyUnits[i];
          if (e.hp <= 0) continue;
          const d = Math.hypot(lx - e.homeX, ly - (e.homeY - 52));
          if (d < bestD) { bestD = d; best = i; }
        }
        if(best!==-1)this.selectEnemy(best);
      };
      this.canvas2d.addEventListener('pointerdown', handler);
    }

    selectEnemy(index){
      if(!this.running||this.paused||this.finished||!Number.isInteger(index)||!(this.enemyUnits[index]?.hp>0))return false;
      this.focusedEnemyIdx=index;
      global.MHGH_Audio.playSfx('button_pressed');
      this.onHudUpdate(this.getHudSnapshot());
      return true;
    }
    nextEnemy(){
      const n=this.enemyUnits.length;
      for(let k=1;k<=n;k++){const idx=(this.focusedEnemyIdx+k)%n;if(this.enemyUnits[idx]?.hp>0)return this.selectEnemy(idx);}
      return false;
    }
    // Shared eligibility for the HUD, player queue and actual execution.
    heroSkillBlock(u){
      if(!u||u.hp<=0)return 'Đã gục';
      if(u.stun>0)return 'Choáng';
      if(u.sleep>0)return 'Ngủ';
      if(u.silence>0)return 'Phong kỹ';
      if(u.rage<100)return 'Thiếu nộ';
      return '';
    }
    petSkillBlock(){
      if(!this.petUnit)return 'Chưa có thần thú';
      if(this.petRage<100)return 'Thiếu nộ';
      if(this.nativePetHeal){
        const r=this.gameData.nativeCombatR9.petSkills[this.nativePetConfig?.id||40001];
        if(!r)return 'Kỹ năng HOLD';
        if(this.nativePetUses>=r.shifangnumber)return 'Hết lượt';
      }
      return this._canNativePetHeal()?'':'Chưa có mục tiêu';
    }
    skillTargetLabel(row){
      if(!row)return 'Theo kỹ năng hiện hữu';
      if(row.effectType===2)return row.targetNum===1?'Hồi bản thân':row.targetNum===6?'Hồi toàn đội':'Hồi đồng đội';
      if(row.effectType!==1)return 'Hiệu ứng hỗ trợ / trạng thái';
      if(row.targetNum===1)return 'Mục tiêu đang chọn';
      if(row.targetNum===6)return 'Toàn bộ địch';
      if(row.targetNum===73)return 'Địch Công cao nhất';
      if(row.targetNum===83)return 'Địch Bạo kích cao nhất';
      if(row.targetNum>=41&&row.targetNum<=45)return (row.targetNum-40)+' địch · thủ công ưu tiên mục tiêu chọn';
      return 'Theo kỹ năng';
    }

    resize() {
      const rect = this.canvas2d.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(rect.width * dpr);
      const ph = Math.round(rect.height * dpr);
      if (this.canvas2d.width !== pw || this.canvas2d.height !== ph) {
        this.canvas2d.width = pw;
        this.canvas2d.height = ph;
      }
      this.curLogicalH = Math.max(LOGICAL_H, Math.round(LOGICAL_W * (ph / pw)));
      // Render projection only: center the combat band higher in a tall portrait view.
      const nextOffset=Math.round((this.curLogicalH - LOGICAL_H) * 0.28),delta=nextOffset-(this.yOffset||0);
      // Existing particles were emitted in the previous presentation viewport; retain alignment on resize.
      if(delta)for(const inst of this.vfx.instances){inst.y+=delta;for(const gen of inst.gens)for(const particle of gen.particles)particle.y+=delta;}
      this.yOffset=nextOffset;
      this.vfx.resize(pw, ph, LOGICAL_W, this.curLogicalH);
    }

    _buildEnemyUnits(list) {
      return (list || []).slice(0, 5).map((e, i) => {
        const pos = ENEMY_POS[i] || ENEMY_POS[0];
        return {
          uid: `en_${this.waveIdx}_${i}`,
          side: 1,
          slot: i,
          id: e.id,
          name: e.name,
          elem: e.elem || 'dark',
          hero: e.hero || null,
          role: this.gameData.roles[e.id],
          maxHp: e.hp, hp: e.hp,
          atk: e.atk, def: e.def, spd: e.spd ?? 48, crit: e.crit ?? 10,rec:e.rec||0,nativeMonsterId:e.nativeMonsterId||null,hit:e.hit??1,dodge:e.dodge||0,anti:e.anti||0,abs:e.abs||0,reduce:e.reduce||0,damageAdd:e.damageAdd||0,critDmg:e.critDmg||0,
          nativeBuffs:[],baseMaxHp:e.hp,
          rage: 35,
          homeX: pos[0], homeY: pos[1],
          x: pos[0] - 80, y: pos[1], // Enter smoothly!
          action: 'standby',
          wetTick: Math.random() * 24,
          hitFlash: 0,
          recoilX: -80,
          stun: 0, sleep: 0, silence: 0,
          buffAtk: 0, buffDef: 0, buffSpd: 0, buffCrit: 0,
          debuffAtk: 0, debuffDef: 0,
          damageDealt: 0,
          isPet: false, isBoss: !!e.isBoss,
          trails: [],
        };
      });
    }

    _preloadUnits(units) {
      const urls = [];
      units.forEach(u => {
        if (!u || !u.role) return;
        if (u.role.actions.standby) urls.push(u.role.actions.standby.sheet);
        if (u.role.actions.attack) urls.push(u.role.actions.attack.sheet);
        if (u.role.p1) urls.push(u.role.p1);
        if (u.hero && u.hero.namePic) urls.push(u.hero.namePic);
        ['attack', 'burstattack'].forEach(ak => {
          const evs = u.role.ear && u.role.ear[ak] && u.role.ear[ak].ev;
          if (evs) {
            evs.forEach(([, cmds]) => cmds.forEach(c => {
              if (c[0] === 'fx1' || c[0] === 'fxA' || c[0] === 'fxT') this.vfx.preloadSystem(c[1]);
            }));
          }
        });
        if (u.hero && u.hero.fallbackFx) this.vfx.preloadSystem(u.hero.fallbackFx);
      });
      global.MHGH_Sprites.preloadImages(urls);
    }

    startBattle(config) {
      this.stop();
      this.mode = config.mode || 'campaign';
      this.nativePlayerLevel=config.nativePlayerLevel||0;
      this.nativePetHeal=!!config.nativePetHeal&&this.nativePlayerLevel>0;
      this.nativePetUses=0;
      this.nativePetConfig=config.nativePetConfig||{id:40001};
      this.stage = config.stage || null;
      this.bgUrl = this.gameData.bgs[config.bgKey] || 'assets/bg/ch1_light.webp';
      this.speed = config.speed || 1;
      this.autoBattle = !!config.autoBattle;
      this.vfx.setQuality(config.quality || 'high');

      this.round = 1;
      this.maxRounds = this.mode === 'sandbox' ? 99 : 25;
      this.time = 0;
      this.finished = false;
      this.paused = false;
      this.actionQueue = [];
      this.ultQueue = [];
      this.activeAction = null;
      this.cutIn = null;
      this.floats = [];
      this.drops = [];
      this.petRage = this.mode === 'sandbox' ? 100 : 45;
      this.shakeTime = 0;
      this.betweenTimer = 0.55;
      this.lootGold = 0;
      this.lootFood = 0;
      this.lootCards = 0;

      // Support multi-wave (waves = [[wave1Enemies], [wave2Enemies]]) or single wave
      this.wavesConfig = (config.waves && config.waves.length > 0) ? config.waves : [config.enemies || []];
      this.waveIdx = 0;

      this.ourUnits = (config.ourHeroes || []).slice(0, 5).map((h, i) => {
        const pos = OUR_POS[i] || OUR_POS[0];
        return {
          uid: 'our_' + i,
          side: 0,
          slot: i,
          id: h.id,
          name: h.name,
          elem: h.elem,
          hero: h.hero,
          role: this.gameData.roles[h.roleId||h.id],
          maxHp: h.hp, hp: h.hp,
          atk: h.atk, def: h.def, spd: h.spd, crit: h.crit,rec:h.rec||0,critDmg:h.critDmg||0,hit:h.hit??1,dodge:h.dodge||0,anti:h.anti||0,abs:h.abs||0,reduce:h.reduce||0,damageAdd:h.damageAdd||0,
          nativeBuffs:[],baseMaxHp:h.hp,
          rage: this.mode === 'sandbox'?100:this.nativePlayerLevel&&h.hero?.nativeMoraleMax>0?Math.min(100,h.hero.nativeMoraleMax===999?100:100*h.hero.nativeMoraleInit/h.hero.nativeMoraleMax):65,
          homeX: pos[0], homeY: pos[1],
          x: pos[0], y: pos[1],
          action: 'standby',
          wetTick: Math.random() * 24,
          hitFlash: 0,
          recoilX: 0,
          stun: 0, sleep: 0, silence: 0,
          buffAtk: h.hero?.nativeNormal?0:1, buffDef: 0, buffSpd: 0, buffCrit: 0,
          debuffAtk: 0, debuffDef: 0,
          damageDealt: 0,
          isPet: false, isBoss: false,
          trails: [],
        };
      });

      const petSkinId = config.petSkinId || (this.gameData.pet && this.gameData.pet.id) || 'feiyunchedian1';
      const petDef = (this.gameData.petSkins || []).find(p => p.id === petSkinId) || this.gameData.pet;
      const petLv = config.petLv || 15;
      const petRule=this.nativePetHeal?this.gameData.nativeCombatR9.petSkills[this.nativePetConfig?.id||40001]:null;
      if(petRule)this.petRage=100*petRule.moraleInit/petRule.moraleMax;
      this.petUnit = {
        uid: 'pet_0',
        side: 0,
        slot: 5,
        id: petDef.id,
        name: petDef.name,
        elem: 'light',
        hero: {
          id: petDef.id,
          name: petDef.name,
          elem: 'light',
          skillName: petDef.skillName,
          skillDesc: petDef.skillDesc,
          skillKind: 'aoe',
          skillMult: 1.38,
          teamBuff: 'heal',
          namePic: null,
          voice: null,
          fallbackFx: petDef.fx,
          nativeUltimate:petRule?this.gameData.nativeCombatR9.skills[this.nativePetConfig?.id||40001]:null,
        },
        role: this.gameData.roles[petDef.id],
        maxHp: 99999, hp: 99999,
        atk: 650 + petLv * 95, def: 999, spd: 50, crit: 25,rec:this.nativePetConfig?.rec||0,nativeBuffs:[],baseMaxHp:99999,
        rage: 0,
        homeX: PET_POS[0], homeY: PET_POS[1],
        x: PET_POS[0], y: PET_POS[1],
        action: 'standby',
        wetTick: 0,
        hitFlash: 0, recoilX: 0,
        stun: 0, sleep: 0, silence: 0,
        buffAtk: 0, buffDef: 0, buffSpd: 0, buffCrit: 0,
        debuffAtk: 0, debuffDef: 0,
        damageDealt: 0,
        isPet: true, isBoss: false,
        trails: [],
      };

      this.enemyUnits = this._buildEnemyUnits(this.wavesConfig[0]);
      this.focusedEnemyIdx = 0;
      if(this.nativePetHeal)this._r122ApplyPassives(this.nativePetConfig);

      // Show Wave 1 banner if multi-wave!
      if (this.wavesConfig.length > 1) {
        this.waveBanner = {
          title: `ĐỢT 1 / ${this.wavesConfig.length}`,
          sub: this.stage ? `${this.stage.num} ${this.stage.name}` : 'Khai Chiến!',
          isBoss: false,
          age: 0,
          dur: 1.15,
        };
      }

      const urls = [
        this.bgUrl,
        'assets/ui/enemy_target.webp', 'assets/ui/ehp_frame.webp', 'assets/ui/ehp_red.webp',
        'assets/ui/skill_name_bg.webp', 'assets/ui/coin_big.webp', 'assets/orig_ui/battle_food_big.webp', 'assets/ui/card_big.webp',
        'assets/orig_ui/buff_atk_up.webp', 'assets/orig_ui/buff_def_up.webp', 'assets/orig_ui/buff_crit_up.webp',
        'assets/orig_ui/buff_heal.webp', 'assets/orig_ui/buff_stun.webp', 'assets/orig_ui/buff_silence.webp',
      ];
      '0123456789'.split('').forEach(d => {
        urls.push(`assets/orig_ui/num_dmg_${d}.webp`, `assets/orig_ui/num_cure_${d}.webp`);
      });
      urls.push('assets/orig_ui/num_dmg_sub.webp', 'assets/orig_ui/num_cure_plus.webp');
      global.MHGH_Sprites.preloadImages(urls);
      this._preloadUnits([...this.ourUnits, this.petUnit, ...this.enemyUnits]);
      // Also pre-warm wave 2 enemies
      if (this.wavesConfig[1]) {
        this._preloadUnits(this._buildEnemyUnits(this.wavesConfig[1]));
      }

      global.MHGH_Audio.playBgm(this.mode === 'arena' ? 'arena' : (this.stage && this.stage.boss ? 'battle2' : 'battle1'));
      this.running = true;
      this.onHudUpdate(this.getHudSnapshot());
      this.resize();
      this.lastTs = performance.now();
      this._loop(this.lastTs);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.running = false;
      this.vfx.clear();
    }

    setPaused(p) {
      this.paused = !!p;
      if (!this.paused) this.lastTs = performance.now();
    }

    setSpeed(spd) {
      this.speed = spd;
      this.onHudUpdate(this.getHudSnapshot());
    }

    setAutoBattle(flag) {
      this.autoBattle = !!flag;
      this.onHudUpdate(this.getHudSnapshot());
    }

    triggerUltimate(slotIndex) {
      if (!this.running || this.paused || this.finished) return false;
      const u = this.ourUnits[slotIndex];
      if (this.heroSkillBlock(u)) return false;
      if (this.ultQueue.includes(u) || (this.activeAction && this.activeAction.actor === u && this.activeAction.isUlt)) return false;
      this.ultQueue.push(u);
      global.MHGH_Audio.playSfx('button_pressed');
      if (!this.activeAction) this.betweenTimer = Math.min(this.betweenTimer, 0.05);
      return true;
    }

    triggerPetUltimate() {
      if (!this.running || this.paused || this.finished) return false;
      if(this.petSkillBlock()||this.ultQueue.includes(this.petUnit)||(this.activeAction?.actor===this.petUnit&&this.activeAction.isUlt))return false;
      this.ultQueue.push(this.petUnit);
      global.MHGH_Audio.playSfx('cf_star');
      return true;
    }

    _getUnitBuffIcons(u) {
      const icons = [];
      if (u.buffAtk > 0) icons.push('assets/orig_ui/buff_atk_up.webp');
      if (u.buffDef > 0) icons.push('assets/orig_ui/buff_def_up.webp');
      if (u.buffCrit > 0) icons.push('assets/orig_ui/buff_crit_up.webp');
      if (u.buffSpd > 0) icons.push('assets/orig_ui/buff_heal.webp');
      if (u.debuffDef > 0) icons.push('assets/orig_ui/buff_def_dn.webp');
      if (u.stun > 0) icons.push('assets/orig_ui/buff_stun.webp');
      if (u.silence > 0) icons.push('assets/orig_ui/buff_silence.webp');
      for(const [type,icon] of [[7,'buff_crit_up'],[10,'buff_atk_up'],[11,'buff_def_up'],[13,'buff_heal'],[14,'buff_heal']])if(this._nativeSum(u,type)>0&&!icons.includes('assets/orig_ui/'+icon+'.webp'))icons.push('assets/orig_ui/'+icon+'.webp');
      return icons.slice(0, 3);
    }

    getHudSnapshot() {
      return {
        mode: this.mode,
        round: this.round,
        maxRounds: this.maxRounds,
        wave: this.waveIdx + 1,
        totalWaves: Math.max(1, this.wavesConfig.length),
        speed: this.speed,
        autoBattle: this.autoBattle,
        petRage: Math.round(this.petRage),
        petReady: !this.petSkillBlock()&&!this.ultQueue.includes(this.petUnit)&&!(this.activeAction?.actor===this.petUnit&&this.activeAction.isUlt),
        petQueued: !!this.petUnit&&this.ultQueue.includes(this.petUnit),
        petCasting: !!this.petUnit&&this.activeAction?.actor===this.petUnit&&this.activeAction.isUlt,
        petBlock: this.petSkillBlock(),
        petSkill: this.petUnit?.hero?.nativeUltimate?.name||'Kỹ năng thần thú',
        petRemaining: this.nativePetHeal?Math.max(0,(this.gameData.nativeCombatR9.petSkills[this.nativePetConfig?.id||40001]?.shifangnumber||0)-this.nativePetUses):null,
        focusIndex: this.focusedEnemyIdx,
        liveEnemies: this.enemyUnits.filter(u=>u.hp>0).length,
        focusName: this.enemyUnits[this.focusedEnemyIdx]?.hp>0?this.enemyUnits[this.focusedEnemyIdx].name:'',
        focusHp: this.enemyUnits[this.focusedEnemyIdx]?.hp||0,
        focusMaxHp: this.enemyUnits[this.focusedEnemyIdx]?.maxHp||0,
        petP3: (this.petUnit && this.petUnit.role && this.petUnit.role.p3) || 'assets/roles/feiyunchedian1_p3.webp',
        petName: (this.petUnit && this.petUnit.name) || 'Bạch Kỳ Lân',
        lootGold: this.lootGold || 0,
        lootFood: this.lootFood || 0,
        lootCards: this.lootCards || 0,
        stageName: this.stage ? `${this.stage.num} ${this.stage.name}` : (this.mode === 'sandbox' ? 'Thử Tuyệt Kỹ Tướng Gốc' : (this.mode === 'arena' ? 'Hoa Sơn Luận Kiếm' : 'Danh Tướng Lầu')),
        ourUnits: this.ourUnits.map(u => ({
          slot: u.slot,
          id: u.id,
          name: u.name,
          elem: u.elem,
          hp: u.hp,
          maxHp: u.maxHp,
          rage: Math.round(u.rage),
          p3: u.role ? u.role.p3 : '',
          skillName: u.hero?.nativeUltimate?.name||u.hero?.skillName||'',
          targetLabel: this.skillTargetLabel(u.hero?.nativeUltimate),
          queued: this.ultQueue.includes(u),
          casting: this.activeAction?.actor===u&&this.activeAction.isUlt,
          block: this.heroSkillBlock(u),
          ready: !this.heroSkillBlock(u)&&!this.ultQueue.includes(u)&&!(this.activeAction?.actor===u&&this.activeAction.isUlt),
          buffs: this._getUnitBuffIcons(u),
          stun: u.stun,
          sleep: u.sleep,
        })),
      };
    }

    _loop(ts) {
      if (!this.running) return;
      this.rafId = requestAnimationFrame((t) => this._loop(t));
      const rawDt = Math.min(0.1, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused) {
        this._update(rawDt * this.speed);
      }
      this._render();
    }

    _update(dt) {
      this.time += dt;
      this.vfx.update(dt);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.age += dt;
        f.y += f.vy * dt;
        f.vy *= 0.94;
        if (f.age >= f.life) this.floats.splice(i, 1);
      }

      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.age += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 260 * dt;
        if (d.age >= d.life) this.drops.splice(i, 1);
      }

      const allU = [...this.ourUnits, this.petUnit, ...this.enemyUnits];
      for (let i = 0; i < allU.length; i++) {
        const u = allU[i];
        if (!u) continue;
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 4.5);
        if (Math.abs(u.recoilX) > 0.2) u.recoilX *= Math.pow(0.002, dt);
        else u.recoilX = 0;

        if (!this.activeAction || this.activeAction.actor !== u) {
          u.action = 'standby';
          u.wetTick += dt * FPS_30;
          u.x = u.homeX + u.recoilX;
          u.y = u.homeY;
        }
        for (let ti = u.trails.length - 1; ti >= 0; ti--) {
          u.trails[ti].a -= dt * 3.8;
          if (u.trails[ti].a <= 0) u.trails.splice(ti, 1);
        }
      }

      if (this.waveBanner) {
        this.waveBanner.age += dt;
        if (this.waveBanner.age >= this.waveBanner.dur) this.waveBanner = null;
        else return;
      }

      if (this.cutIn) {
        this.cutIn.age += dt;
        if (this.cutIn.age >= this.cutIn.dur) this.cutIn = null;
        else return;
      }

      if (this.finished) return;

      if (this.activeAction) {
        this._updateActiveAction(dt);
        return;
      }

      this.betweenTimer -= dt;
      if (this.betweenTimer > 0) return;

      if (this._checkBattleEnd()) return;

      if (this.mode === 'sandbox') {
        this.ourUnits.forEach(u => { u.rage = 100; u.hp = u.maxHp; });
        this.petRage = 100;
        this.enemyUnits.forEach(e => { if (e.hp < e.maxHp * 0.25) e.hp = e.maxHp; });
        if (this.ultQueue.length > 0) {
          this._beginAction(this.ultQueue.shift(), true);
          return;
        }
        if (this.autoBattle) {
          const alive = this.ourUnits.filter(u => u.hp > 0);
          const pick = alive[this._sandboxCursor++ % alive.length] || alive[0];
          if (pick) this._beginAction(pick, true);
        }
        return;
      }

      while (this.ultQueue.length > 0) {
        const u = this.ultQueue.shift();
        if (u && u.hp > 0 && (u.isPet ? !this.petSkillBlock() : !this.heroSkillBlock(u))) {
          this._beginAction(u, true);
          return;
        }
      }

      if (this.autoBattle) {
        if (!this.petSkillBlock()) {
          this._beginAction(this.petUnit, true);
          return;
        }
        const readyHero = this.ourUnits.find(u => u.hp > 0 && u.rage >= 100 && u.stun <= 0 && u.sleep <= 0 && u.silence <= 0);
        if (readyHero) {
          this._beginAction(readyHero, true);
          return;
        }
      }

      if (this.actionQueue.length === 0) {
        if (this.round > this.maxRounds) {
          this._finishBattle(false);
          return;
        }
        const alive = [...this.ourUnits, ...this.enemyUnits].filter(u => u.hp > 0);
        alive.sort((a, b) => {
          const sa = this._nativeStat(a,'spd') * (a.buffSpd > 0 ? 1.35 : 1);
          const sb = this._nativeStat(b,'spd') * (b.buffSpd > 0 ? 1.35 : 1);
          return sb - sa;
        });
        this.actionQueue = alive;
      }

      const actor = this.actionQueue.shift();
      if (!actor || actor.hp <= 0) {
        this.betweenTimer = 0.05;
        return;
      }

      if (actor.stun > 0) {
        actor.stun--;
        this._spawnFloat(actor.x, actor.y - 95, 'Choáng!', 'status', '#ffea00');
        this._endActorTurn();
        return;
      }
      if (actor.sleep > 0) {
        actor.sleep--;
        this._spawnFloat(actor.x, actor.y - 95, 'Ngủ say...', 'status', '#ea80fc');
        this._endActorTurn();
        return;
      }

      const useUlt = (actor.side === 1 && actor.rage >= 100 && actor.silence <= 0 && actor.hero && (!actor.hero.nativeEnemy||actor.hero.nativeUltimate)) ||
                     (actor.side === 0 && this.autoBattle && actor.rage >= 100 && actor.silence <= 0);
      this._beginAction(actor, useUlt);
    }

    _endActorTurn() {
      if (this.actionQueue.length === 0) {
        [...this.ourUnits, ...this.enemyUnits].forEach(u => {
          this._tickNativeBuffs(u);
          if (u.silence > 0) u.silence--;
          if (u.buffAtk > 0) u.buffAtk--;
          if (u.buffDef > 0) u.buffDef--;
          if (u.buffSpd > 0) u.buffSpd--;
          if (u.buffCrit > 0) u.buffCrit--;
          if (u.debuffAtk > 0) u.debuffAtk--;
          if (u.debuffDef > 0) u.debuffDef--;
        });
        if(this.nativePetHeal){const r=this.gameData.nativeCombatR9.petSkills[this.nativePetConfig?.id||40001];this.petRage=Math.min(100,this.petRage+100*r.addmorale/r.moraleMax);}
        this.round++;
      }
      this.betweenTimer = 0.22;
      this.onHudUpdate(this.getHudSnapshot());
    }

    _pickTarget(actor) {
      const pool = (actor.side === 0 ? this.enemyUnits : this.ourUnits).filter(u => u.hp > 0);
      if (pool.length === 0) return null;
      if (actor.side === 0) {
        const foc = this.enemyUnits[this.focusedEnemyIdx];
        if (foc && foc.hp > 0) return foc;
        this.focusedEnemyIdx = this.enemyUnits.indexOf(pool[0]);
      }
      return pool[0];
    }

    _beginAction(actor, isUlt) {
      const target = this._pickTarget(actor);
      if (!target) {
        this._checkBattleEnd();
        return;
      }
      if (isUlt) {
        if (actor.isPet){this.petRage=0;if(this.nativePetHeal)this.nativePetUses++;}
        else actor.rage = this.mode === 'sandbox' ? 100 : 0;
      }

      const earKey = isUlt ? 'burstattack' : 'attack';
      const earData = (actor.role && actor.role.ear && (actor.role.ear[earKey] || actor.role.ear.attack)) || {
        tot: 45, s1: 9, s2: 36, spd: 0.3, ev: [[22, [['dmg', -1], ['sfx', 'mx01_slash1']]]]
      };
      const atkMeta = actor.role && actor.role.actions && actor.role.actions.attack;
      const wetLen = atkMeta && atkMeta.wet ? atkMeta.wet.length : Math.max(20, earData.s2 || 36);
      const closeDist = atkMeta ? (atkMeta.cd || 68) : 68;
      const nativeSkill=actor.hero&&(isUlt?actor.hero.nativeUltimate:actor.hero.nativeNormal);
      const skillKind = nativeSkill?(nativeSkill.effectType!==1?'support':nativeSkill.targetNum===6?'aoe':nativeSkill.targetNum>=42&&nativeSkill.targetNum<=45?'multi2':'single'):(isUlt && actor.hero ? actor.hero.skillKind : 'single');
      const isRanged = isUlt && (skillKind === 'aoe' || skillKind === 'support' || skillKind === 'control' || skillKind === 'control_support' || actor.isPet);

      const dashX = isRanged
        ? (actor.side === 0 ? actor.homeX - 55 : actor.homeX + 55)
        : (actor.side === 0 ? Math.min(actor.homeX - 20, target.homeX + closeDist + 24) : Math.max(actor.homeX + 20, target.homeX - closeDist - 24));
      const dashY = isRanged ? actor.homeY : target.homeY;

      const foePool = (actor.side === 0 ? this.enemyUnits : this.ourUnits).filter(u => u.hp > 0);
      const allyPool = (actor.side === 0 ? this.ourUnits : this.enemyUnits).filter(u => u.hp > 0);
      let hitTargets = [target];
      if (isUlt && actor.hero) {
        if (skillKind === 'aoe') hitTargets = foePool.slice();
        else if (skillKind === 'multi2') {
          const rest = foePool.filter(u => u !== target);
          hitTargets = rest.length > 0 ? [target, rest[Math.floor(Math.random() * rest.length)]] : [target];
        } else if (skillKind === 'control' || skillKind === 'control_support') {
          const shuffled = foePool.slice().sort(() => Math.random() - 0.5);
          hitTargets = shuffled.slice(0, Math.min(2, shuffled.length));
        } else if (skillKind === 'support') {
          hitTargets = [];
        }
      }

      if(nativeSkill){hitTargets=nativeSkill.effectType===1?this._nativeTargets(actor,nativeSkill.targetNum,target,foePool):[];}
      const evList = (earData.ev || []).slice();
      let dmgTickCount = 0;
      let hasAnyFx = false;
      evList.forEach(([, cmds]) => {
        cmds.forEach(c => {
          if (c[0] === 'dmg') dmgTickCount++;
          if (c[0] === 'fx1' || c[0] === 'fxA' || c[0] === 'fxT') hasAnyFx = true;
        });
      });

      this.activeAction = {
        actor, target, hitTargets, allyPool, isUlt,nativeSkill,
        phase: 'dash', phaseTime: 0,
        dashDur: isRanged ? 0.16 : 0.24,
        retDur: isRanged ? 0.16 : 0.22,
        dashX, dashY,
        s1: earData.s1 || 9,
        wetLen, frameFloat: 0,
        firedEvIdx: new Set(), evList,
        dmgTickCount: Math.max(1, dmgTickCount),
        dmgDealtTicks: 0, effectApplied: false,
        hasAnyFx, fallbackFxFired: false,
      };

      if (isUlt && actor.hero) {
        this.cutIn = {
          heroName: actor.name,
          skillName: nativeSkill?.name||actor.hero.skillName,
          namePic: actor.hero.namePic,
          portraitUrl: actor.role ? actor.role.p1 : '',
          elem: actor.elem,
          side: actor.side,
          age: 0, dur: 0.78,
        };
        if (actor.hero.voice) global.MHGH_Audio.playVoice(actor.hero.voice);
        else global.MHGH_Audio.playSfx('cf_star');
      }
      this.onHudUpdate(this.getHudSnapshot());
    }

    _updateActiveAction(dt) {
      const act = this.activeAction;
      const u = act.actor;

      if (act.phase === 'dash') {
        act.phaseTime += dt;
        const p = Math.min(1, act.phaseTime / act.dashDur);
        const ease = 1 - Math.pow(1 - p, 3);
        const prevX = u.x, prevY = u.y;
        u.x = u.homeX + (act.dashX - u.homeX) * ease;
        u.y = u.homeY + (act.dashY - u.homeY) * ease;
        u.action = 'attack';
        u.wetTick = 0;
        if (Math.hypot(u.x - prevX, u.y - prevY) > 6) {
          u.trails.push({ x: prevX, y: prevY, wet: 0, a: 0.42 });
        }
        if (p >= 1) {
          act.phase = 'attack';
          act.phaseTime = 0;
          act.frameFloat = 0;
          if (act.isUlt && !act.hasAnyFx && u.hero && u.hero.fallbackFx && !act.fallbackFxFired) {
            act.fallbackFxFired = true;
            this._spawnSkillFx('fxA', u.hero.fallbackFx, act);
          }
        }
        return;
      }

      if (act.phase === 'attack') {
        act.frameFloat += dt * FPS_30;
        u.action = 'attack';
        u.wetTick = Math.min(act.wetLen - 1, act.frameFloat);
        const earFrame = Math.floor(act.s1 + act.frameFloat);

        for (let i = 0; i < act.evList.length; i++) {
          if (act.firedEvIdx.has(i)) continue;
          const [evF, cmds] = act.evList[i];
          if (earFrame >= evF) {
            act.firedEvIdx.add(i);
            this._executeFrameCommands(cmds, act);
          }
        }

        if (act.frameFloat >= act.wetLen) {
          if (act.dmgDealtTicks === 0 && (!act.isUlt || !u.hero || u.hero.skillKind !== 'support')) {
            this._dealDamageTick(act);
          }
          if (!act.effectApplied) this._applyActionEffects(act, true);
          act.phase = 'return';
          act.phaseTime = 0;
        }
        return;
      }

      if (act.phase === 'return') {
        act.phaseTime += dt;
        const p = Math.min(1, act.phaseTime / act.retDur);
        const ease = p * (2 - p);
        u.x = act.dashX + (u.homeX - act.dashX) * ease;
        u.y = act.dashY + (u.homeY - act.dashY) * ease;
        u.action = 'standby';
        u.wetTick += dt * FPS_30;
        if (p >= 1) {
          u.x = u.homeX;
          u.y = u.homeY;
          if (!act.isUlt && !u.isPet) {
            u.rage = Math.min(100, u.rage + 36);
            if (u.side === 0&&!this.nativePetHeal) this.petRage = Math.min(100, this.petRage + 16);
          }
          this.activeAction = null;
          this._endActorTurn();
        }
      }
    }

    _executeFrameCommands(cmds, act) {
      for (let i = 0; i < cmds.length; i++) {
        const c = cmds[i];
        const kind = c[0];
        if (kind === 'sfx') global.MHGH_Audio.playSfx(c[1]);
        else if (kind === 'fx1' || kind === 'fxA' || kind === 'fxT') this._spawnSkillFx(kind, c[1], act);
        else if (kind === 'shake') { this.shakeTime = 0.22; this.shakeMag = act.isUlt ? 8 : 4; }
        else if (kind === 'buff') { if (act.isUlt && !act.effectApplied) this._applyActionEffects(act, false); }
        else if (kind === 'dmg') this._dealDamageTick(act);
      }
    }

    _spawnSkillFx(kind, fxName, act) {
      const u = act.actor;
      const flipX = u.side === 1;
      const yo = this.yOffset || 0;
      if (kind === 'fx1') {
        const targets = act.hitTargets.length > 0 ? act.hitTargets : [act.target];
        targets.forEach(t => {
          if (t) this.vfx.spawn(fxName, t.homeX, t.homeY - 48 + yo, { flipX, scale: act.isUlt ? 1.05 : 0.85 });
        });
      } else if (kind === 'fxA') {
        const cx = u.side === 0 ? 185 : 465;
        this.vfx.spawn(fxName, cx, 405 + yo, { flipX, scale: 1.08 });
      } else if (kind === 'fxT') {
        const isTeamOnly = act.isUlt && u.hero && u.hero.skillKind === 'support';
        const cx = isTeamOnly ? (u.side === 0 ? 485 : 155) : 320;
        this.vfx.spawn(fxName, cx, 405 + yo, { flipX, scale: 1.08 });
      }
    }

    _spawnLootDrop(x, y, img) {
      this.drops.push({
        x, y: y - 40,
        vx: (Math.random() - 0.5) * 110,
        vy: -135 - Math.random() * 55,
        img, age: 0, life: 0.95,
      });
    }

    // Native code meanings from Constants.lua / BattleMainFrame.lua.
    _nativeSum(u,type){return (u.nativeBuffs||[]).filter(b=>b.row.buffType===1&&b.row.effectType===type).reduce((a,b)=>a+b.row.effectValue,0);}
    _nativeStat(u,key){
      const ids={atk:[2,10],def:[3,11],spd:[6,13],rec:[4,12]}[key];
      return Math.max(0,((u[key]||0)+this._nativeSum(u,ids[0]))*(1+this._nativeSum(u,ids[1])));
    }
    _nativeSample(pool,count){const a=pool.slice(),out=[];while(a.length&&out.length<count)out.push(a.splice(Math.floor(Math.random()*a.length),1)[0]);return out;}
    _nativeTargets(actor,code,target,foes){
      if(code===1)return target?[target]:[];
      if(code===6)return foes.slice();
      if(code>=41&&code<=45){
        if(!this.autoBattle&&actor.side===0&&target&&foes.includes(target))return [target,...this._nativeSample(foes.filter(x=>x!==target),code-41)];
        return this._nativeSample(foes,code-40);
      }
      if(code===73||code===83)return foes.slice().sort((a,b)=>code===73?this._nativeStat(b,'atk')-this._nativeStat(a,'atk'):b.crit-a.crit).slice(0,1);
      return [];
    }
    _r122ApplyPassives(config){
      const n=this.gameData.nativeCombatR9,skin=config.skin;
      for(const id of config.passives||[]){
        const row=n.petPassive[id],buff=row&&n.buffs[row.buffId];if(!buff||![1,3].includes(row.type))continue;
        let extra=0;for(let i=1;i<=4;i++)if(skin?.['maintype'+i]===row.type&&skin?.['subtype'+i]===row.subtype){extra=skin['buff'+i];break;}
        const targets=row.effectTarget===6?this.ourUnits:this.ourUnits.filter(u=>u.hero?.nativeProfession===row.effectTarget-10);
        for(const u of targets)this._nativeRegister(u,{...buff,id:600000+row.id,effectValue:buff.effectValue+extra},this.petUnit);
      }
    }
    _r122Cleanse(target,buff,source){
      if(!target||target.hp<=0)return;
      target.stun=target.sleep=target.silence=target.debuffAtk=target.debuffDef=0;
      const before=this._nativeSum(target,9);target.nativeBuffs=(target.nativeBuffs||[]).filter(x=>x.row.effectValue>=0);
      if(before!==this._nativeSum(target,9))this._nativeResizeHp(target);if(buff)this._nativeRegister(target,buff,source);
    }
    _canNativePetHeal(){
      if(!this.nativePetHeal)return true;
      const r=this.gameData.nativeCombatR9.petSkills[this.nativePetConfig?.id||40001];
      if(this.nativePetUses>=r.shifangnumber)return false;
      const id=this.nativePetConfig?.id||40001;
      if(id===40003||id===40010)return this.ourUnits.some(u=>u.hp<=0)&&this.ourUnits.some(u=>u.hp>0);
      if(id===40005)return this.ourUnits.some(u=>u.hp>0&&u.rage<100);
      if(id===40002||id===40007)return this.ourUnits.some(u=>u.hp>0&&(u.hp<u.maxHp||u.stun||u.sleep||u.silence||u.debuffAtk||u.debuffDef||u.nativeBuffs?.some(x=>x.row.effectValue<0)));
      return this.ourUnits.some(u=>u.hp>0&&u.hp<u.maxHp);
    }
    _nativeHitChance(u,t){
      if(!this.nativePlayerLevel||this.nativePlayerLevel<15)return 1;
      return Math.max(0,Math.min(1,(u.hit??1)+this._nativeSum(u,15)/1000-(t.dodge||0)-this._nativeSum(t,16)/1000));
    }
    _nativeCritChance(u,t){
      if(this.nativePlayerLevel>0&&this.nativePlayerLevel<10)return 0;
      return Math.max(0,Math.min(1,(u.crit+(u.buffCrit>0?25:0)+this._nativeSum(u,7)/10)/100-(t.anti||0)-this._nativeSum(t,17)/1000));
    }
    _nativeDamage(act,target,atk,def,crit){
      const n=this.gameData.nativeCombatR9,u=act.actor,row=act.nativeSkill;
      const weights=row.batterWeight||[],i=act.dmgDealtTicks-1,k=act.dmgTickCount;
      const share=weights.length===k?Math.max(0,weights[i]||0)/100:1/k;
      const a=atk*row.effectValue,raw=Math.max(a-def,0.05*a);
      const critical=crit?Math.max(1,n.settings.critAddtionMod+(u.critDmg||0)+this._nativeSum(u,8)/100):1;
      // ElementVSFactorTable in this native client is [1,1,1].
      const mod=Math.max(0,1-Math.min(1,(target.reduce||0)+this._nativeSum(target,19)/100)+(u.damageAdd||0)+this._nativeSum(u,22)/100);
      return Math.max(0,Math.ceil(raw*share*critical*mod+(u.abs||0)+this._nativeSum(u,18)));
    }
    _nativeHp(u,delta){
      if(!u||u.hp<=0)return;
      const old=u.hp;u.hp=Math.max(0,Math.min(u.maxHp,old+Math.trunc(delta)));
      const d=u.hp-old;if(d)this._spawnFloat(u.homeX,u.homeY-96,(d>0?'+':'')+d,d>0?'heal':'dmg');
    }
    _nativeResizeHp(u){
      if(u.hp<=0)return;
      const old=u.maxHp,base=u.baseMaxHp||old;
      const pct=Math.max(this.gameData.nativeCombatR9.settings.maxpercentageHPlimitdamage,this._nativeSum(u,9));
      u.maxHp=Math.max(1,Math.ceil(base*(1+pct)));u.hp=Math.max(1,Math.min(u.maxHp,Math.trunc(u.hp*u.maxHp/old)));
    }
    _nativeBuffTargets(act,code){
      const u=act.actor,foes=(u.side===0?this.enemyUnits:this.ourUnits).filter(x=>x.hp>0),allies=(u.side===0?this.ourUnits:this.enemyUnits).filter(x=>x.hp>0);
      if(code===1)return [u];if(code===2)return allies;if(code===3)return act.hitTargets.filter(x=>x.hp>0);if(code===4)return foes;
      if(code>=41&&code<=45)return this._nativeSample(foes,code-40);
      if(code>=51&&code<=56)return this._nativeSample(allies,code-50);
      return [];
    }
    _nativeRegister(u,row,source){
      if(!u||u.hp<=0)return;
      if(row.buffType===3){
        if((u.nativeBuffs||[]).some(b=>b.row.effectType===21&&b.row.buffType===1))return;
        const k={3:'silence',4:'stun',5:'sleep'}[row.effectType];
        if(k){u[k]=Math.max(u[k]||0,row.rounds);this._spawnFloat(u.homeX,u.homeY-110,{3:'Trầm mặc',4:'Choáng',5:'Ngủ'}[row.effectType],'status','#ffd740');}
        return;
      }
      if(row.buffType!==1||![7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23].includes(row.effectType))return;
      if(row.effectType===20){if(u.hero?.nativeMoraleMax>0&&u.hero.nativeMoraleMax!==999)u.rage=Math.max(0,Math.min(100,u.rage+100*row.effectValue/u.hero.nativeMoraleMax));return;}
      u.nativeBuffs=u.nativeBuffs||[];
      u.nativeBuffs=u.nativeBuffs.filter(b=>!(b.row.id===row.id&&b.source===source.uid));u.nativeBuffs.push({row,source:source.uid,left:row.rounds});
      if(row.effectType===9)this._nativeResizeHp(u);

      if(row.effectType===21){u.stun=0;u.sleep=0;u.silence=0;}
      this._spawnFloat(u.homeX,u.homeY-110,row.effectValue<0?'Giảm thuộc tính':'Hiệu ứng '+row.id,'status',row.effectValue<0?'#ff8a80':'#69f0ae');
    }
    _tickNativeBuffs(u){
      if(!u.nativeBuffs?.length||u.hp<=0)return;
      const hpBefore=this._nativeSum(u,9);
      for(const b of u.nativeBuffs){
        if(b.row.effectType===14&&b.row.effectValue>0)this._nativeHp(u,b.row.effectValue*this._nativeStat(u,'rec'));
        if(b.row.effectType===23&&b.row.effectValue<0)this._nativeHp(u,Math.max(this.gameData.nativeCombatR9.settings.maxpercentageHPdamage,b.row.effectValue)*u.hp);
        b.left--;
      }
      u.nativeBuffs=u.nativeBuffs.filter(b=>b.left>0);
      if(hpBefore!==this._nativeSum(u,9))this._nativeResizeHp(u);
    }
    _nativeEffects(act){
      const n=this.gameData.nativeCombatR9,row=act.nativeSkill,u=act.actor;
      if(row.effectType===101&&u.isPet){const target=act.allyPool.filter(a=>a.hp>0&&a.hp<a.maxHp).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];if(target)this._nativeHp(target,row.effectValue*this._nativeStat(target,'rec'));return;}
      if(u.isPet&&row.effectType===105){for(const t of act.allyPool)if(t.hp>0)t.rage=100;return;}
      if(u.isPet&&row.effectType===106){for(const t of act.allyPool)if(t.hp>0)this._nativeHp(t,row.effectValue*this._nativeStat(u,'rec'));return;}
      if(u.isPet&&row.effectType===107){for(const t of act.allyPool)this._r122Cleanse(t,n.buffs[row.buffId],u);return;}
      if(u.isPet&&row.effectType===102){
        const allies=act.allyPool.filter(a=>a.hp>0);
        const target=allies.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp).find(a=>a.hp<a.maxHp||a.stun||a.sleep||a.silence||a.debuffAtk||a.debuffDef||a.nativeBuffs?.some(x=>x.row.effectValue<0));
        if(target){target.stun=target.sleep=target.silence=target.debuffAtk=target.debuffDef=0;const hpBefore=this._nativeSum(target,9);target.nativeBuffs=(target.nativeBuffs||[]).filter(x=>x.row.effectValue>=0);if(hpBefore!==this._nativeSum(target,9))this._nativeResizeHp(target);this._nativeRegister(target,n.buffs[row.buffId],u);}
        return;
      }
      if(u.isPet&&row.effectType===103){
        const target=this.ourUnits.filter(a=>a.hp<=0).sort((a,b)=>b.maxHp-a.maxHp)[0];
        if(target){target.hp=target.maxHp;target.rage=100;target.stun=target.sleep=target.silence=0;target.action='standby';target.wetTick=0;this._spawnFloat(target.homeX,target.homeY-96,'Tái Sinh','heal');}
        return;
      }
      if(row.effectType===2){
        const allies=act.allyPool.filter(a=>a.hp>0);
        const targets=row.targetNum===1?[u]:row.targetNum===6?allies:this._nativeSample(allies.filter(a=>a.hp<a.maxHp),row.targetNum-50);
        for(const a of targets)this._nativeHp(a,row.effectValue*this._nativeStat(u,'rec'));
      }
      for(const [id,code] of [[row.buffId,row.buffTarget],[row.buff2Id,row.buff2Target]]){
        if(!id||id===9999)continue;const buff=n.buffs[id];if(!buff)continue;
        for(const t of this._nativeBuffTargets(act,code))this._nativeRegister(t,buff,u);
      }
    }

    _dealDamageTick(act) {
      const u = act.actor;
      const targets = act.hitTargets;
      act.dmgDealtTicks++;
      const share = 1 / act.dmgTickCount;

      if(act.nativeSkill&&act.nativeSkill.effectType!==1){if(!act.effectApplied)this._applyActionEffects(act,false);return;}
      const atkMult = (u.buffAtk > 0 ? 1.28 : 1.0) * (u.debuffAtk > 0 ? 0.82 : 1.0);
      const skillMult = act.isUlt && u.hero ? Math.max(0.8, u.hero.skillMult || 1.45) : 1.0;
      const critChance = Math.max(0,Math.min(1,(u.crit + (u.buffCrit > 0 ? 25 : 0)+this._nativeSum(u,7)/10)/100));

      targets.forEach(t => {
        if (!t || t.hp <= 0) return;
        const defMult = (t.buffDef > 0 ? 1.3 : 1.0) * (t.debuffDef > 0 ? 0.72 : 1.0);
        const effDef = this._nativeStat(t,'def') * defMult;
        const effectiveAtk=this._nativeStat(u,'atk')*atkMult;
        const raw = Math.max(u.atk * 0.28, effectiveAtk - effDef * 0.42);
        const eb = elemBonus(u.elem, t.elem);
        if(this.nativePlayerLevel>=15&&Math.random()>=this._nativeHitChance(u,t)){this._spawnFloat(t.homeX,t.homeY-96,'Né','status','#80d8ff');return;}
        const isCrit = Math.random() < (this.nativePlayerLevel?this._nativeCritChance(u,t):critChance);
        const variance = 0.93 + Math.random() * 0.14;
        const dmg = act.nativeSkill?this._nativeDamage(act,t,effectiveAtk,effDef,isCrit):Math.max(15, Math.round(raw * skillMult * share * eb * (isCrit ? 1.55 : 1.0) * variance));

        t.hp = Math.max(0, t.hp - dmg);
        u.damageDealt = (u.damageDealt || 0) + dmg;
        if (u.side === 0 && this.mode!=='native_campaign') {
          this.lootGold += Math.round(50 + dmg * 0.04);
          this.lootFood += Math.round(35 + dmg * 0.025);
          if (t.hp <= 0) {
            this.lootCards += 1;
            global.MHGH_Audio.playSfx(t.isBoss ? 'mx45_death_boss' : 'mx30_item_drop');
            this._spawnLootDrop(t.homeX, t.homeY, 'assets/ui/coin_big.webp');
            this._spawnLootDrop(t.homeX + 16, t.homeY, 'assets/orig_ui/battle_food_big.webp');
            if (t.isBoss) this._spawnLootDrop(t.homeX - 16, t.homeY, 'assets/ui/card_big.webp');
          }
        }
        t.hitFlash = 1.0;
        t.recoilX = t.side === 1 ? -14 : 14;
        if (t.sleep > 0) t.sleep = 0;
        if (!t.isPet) t.rage = Math.min(100, t.rage + Math.round(16 * share));

        const jx = (Math.random() - 0.5) * 34;
        const jy = (Math.random() - 0.5) * 18;
        this._spawnFloat(t.homeX + jx, t.homeY - 96 + jy, `-${dmg}`, isCrit ? 'crit' : 'dmg');
        if (isCrit) global.MHGH_Audio.playSfx('mx05_critical');
      });

      if ((act.isUlt||act.nativeSkill) && !act.effectApplied && act.dmgDealtTicks >= act.dmgTickCount) {
        this._applyActionEffects(act, false);
      }
      this.onHudUpdate(this.getHudSnapshot());
    }

    _applyActionEffects(act, isFinalFallback) {
      act.effectApplied = true;
      const u = act.actor;
      if ((!act.isUlt&&!act.nativeSkill) || !u.hero) {
        if (isFinalFallback && act.dmgDealtTicks === 0) this._dealDamageTick(act);
        return;
      }
      const h = u.hero;
      if(act.nativeSkill){this._nativeEffects(act);this.onHudUpdate(this.getHudSnapshot());return;}

      if (h.teamBuff === 'heal') {
        global.MHGH_Audio.playSfx('mx24_cure');
        act.allyPool.forEach(a => {
          if (a.hp <= 0) return;
          const healAmt = Math.round(a.maxHp * 0.24 + u.atk * 0.45);
          a.hp = Math.min(a.maxHp, a.hp + healAmt);
          this._spawnFloat(a.homeX, a.homeY - 96, `+${healAmt}`, 'heal');
        });
      } else if (h.teamBuff === 'speed') {
        global.MHGH_Audio.playSfx('mx25_buff');
        act.allyPool.forEach(a => {
          a.buffSpd = 2;
          a.rage = Math.min(100, a.rage + 15);
          this._spawnFloat(a.homeX, a.homeY - 98, 'Tăng Tốc ↑', 'status', '#80d8ff');
        });
      } else if (h.teamBuff === 'atk') {
        global.MHGH_Audio.playSfx('mx25_buff');
        act.allyPool.forEach(a => {
          a.buffAtk = 2;
          this._spawnFloat(a.homeX, a.homeY - 98, 'Tăng Công ↑', 'status', '#ffab40');
        });
      } else if (h.teamBuff === 'def') {
        global.MHGH_Audio.playSfx('mx25_buff');
        act.allyPool.forEach(a => {
          a.buffDef = 2;
          this._spawnFloat(a.homeX, a.homeY - 98, 'Tăng Thủ ↑', 'status', '#69f0ae');
        });
      } else if (h.teamBuff === 'crit') {
        u.buffCrit = 2;
        this._spawnFloat(u.homeX, u.homeY - 98, 'Bạo Kích ↑', 'status', '#ffd740');
      }

      if (h.statusEff) {
        act.hitTargets.forEach(t => {
          if (!t || t.hp <= 0) return;
          if (h.statusEff === 'stun') { t.stun = 2; this._spawnFloat(t.homeX, t.homeY - 122, 'Choáng!', 'status', '#ffea00'); }
          else if (h.statusEff === 'sleep') { t.sleep = 2; this._spawnFloat(t.homeX, t.homeY - 122, 'Ru Ngủ Zzz', 'status', '#ea80fc'); }
          else if (h.statusEff === 'silence') { t.silence = 2; this._spawnFloat(t.homeX, t.homeY - 122, 'Trầm Mặc', 'status', '#ff80ab'); }
          else if (h.statusEff === 'def_down') { t.debuffDef = 2; this._spawnFloat(t.homeX, t.homeY - 122, 'Giảm Thủ ↓', 'status', '#ff8a65'); }
          else if (h.statusEff === 'atk_down') { t.debuffAtk = 2; this._spawnFloat(t.homeX, t.homeY - 122, 'Giảm Công ↓', 'status', '#ffd180'); }
        });
      }

      if (isFinalFallback && act.dmgDealtTicks === 0 && (h.skillKind === 'aoe' || h.skillKind === 'single' || h.skillKind === 'multi2')) {
        this._dealDamageTick(act);
      }
      this.onHudUpdate(this.getHudSnapshot());
    }

    _spawnFloat(x, y, text, kind, color) {
      this.floats.push({ x, y, vy: -52, text, kind, color, age: 0, life: 1.05 });
    }

    _checkBattleEnd() {
      if (this.mode === 'sandbox') return false;
      const ourAlive = this.ourUnits.some(u => u.hp > 0);
      const enAlive = this.enemyUnits.some(u => u.hp > 0);
      if (!enAlive) {
        // Multi-Wave transition: advance to next wave if available!
        if (this.waveIdx + 1 < this.wavesConfig.length) {
          this.waveIdx++;
          this.enemyUnits = this._buildEnemyUnits(this.wavesConfig[this.waveIdx]);
          this.focusedEnemyIdx = 0;
          this.actionQueue = [];
          const hasBoss = this.enemyUnits.some(e => e.isBoss);
          // Slight heal + rage boost between waves
          this.ourUnits.forEach(u => {
            if (u.hp > 0) {
              u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.12));
              u.rage = Math.min(100, u.rage + 20);
            }
          });
          this._preloadUnits(this.enemyUnits);
          this.waveBanner = {
            title: hasBoss ? '⚠ CẢNH BÁO BOSS! ⚠' : `ĐỢT ${this.waveIdx + 1} / ${this.wavesConfig.length}`,
            sub: hasBoss ? (this.enemyUnits.find(e => e.isBoss).name + ' Xuất Trận!') : 'Tiếp Tục Tiến Công!',
            isBoss: hasBoss,
            age: 0,
            dur: 1.35,
          };
          if (hasBoss) global.MHGH_Audio.playSfx('mx51_whiteout');
          this.onHudUpdate(this.getHudSnapshot());
          return true;
        }
        this._finishBattle(true);
        return true;
      }
      if (!ourAlive) {
        this._finishBattle(false);
        return true;
      }
      return false;
    }

    _finishBattle(victory) {
      this.finished = true;
      const aliveCount = this.ourUnits.filter(u => u.hp > 0).length;
      const totalCount = Math.max(1, this.ourUnits.length);
      const stars = !victory ? 0 : (aliveCount === totalCount ? 3 : (aliveCount >= totalCount - 1 ? 2 : 1));
      if (victory) global.MHGH_Audio.playBgm('victory');
      const damageReport = this.ourUnits.map(u => ({
        id: u.id, name: u.name, elem: u.elem, dmg: u.damageDealt || 0,
      }));
      this.onFinish({
        victory, stars, round: this.round, mode: this.mode, stage: this.stage,
        lootGold: this.lootGold, lootFood: this.lootFood, lootCards: this.lootCards,
        damageReport,
      });
    }

    // Stable standby silhouette reference. Not a body-height measurement: weapon/aura pixels may remain.
    _presentationScale(u) {
      const original=u.isBoss?1.12:u.isPet?0.86:1;
      if(u.isPet||u.isBoss||!u.hero||u.hero.nativeEnemy)return original;
      const frames=u.role?.actions?.standby?.frames;if(!frames?.length)return original;
      const heights=frames.map(f=>Math.max(1,-f[5])).sort((a,b)=>a-b),med=heights[Math.floor(heights.length/2)];
      return Math.max(.82,Math.min(1.12,150/med));
    }

    _render() {
      const ctx = this.ctx;
      const cw = this.canvas2d.width;
      const ch = this.canvas2d.height;
      if (!cw || !ch) return;

      const curH = this.curLogicalH || LOGICAL_H;
      const yo = this.yOffset || 0;
      const scale = cw / LOGICAL_W;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      if (this.shakeTime > 0) {
        const mag = Math.min(3,this.shakeMag * (this.shakeTime / 0.22));
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      const bgRec = global.MHGH_Sprites.getImage(this.bgUrl);
      if (bgRec && bgRec.loaded) {
        const bgAspect = bgRec.img.width / bgRec.img.height;
        const viewAspect = LOGICAL_W / curH;
        let dw = LOGICAL_W, dh = curH, dx = 0, dy = 0;
        if (bgAspect > viewAspect) {
          dh = curH; dw = curH * bgAspect; dx = (LOGICAL_W - dw) * 0.5;
        } else {
          dw = LOGICAL_W; dh = LOGICAL_W / bgAspect; dy = (curH - dh) * 0.5;
        }
        ctx.drawImage(bgRec.img, dx, dy, dw, dh);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, curH);
        g.addColorStop(0, '#1e2840');
        g.addColorStop(1, '#3b2e22');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, LOGICAL_W, curH);
      }

      const vig = ctx.createRadialGradient(LOGICAL_W * 0.5, curH * 0.52, 160, LOGICAL_W * 0.5, curH * 0.52, Math.max(460, curH * 0.72));
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.19)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_W, curH);

      ctx.save();
      ctx.translate(0, yo);

      const renderList = [...this.ourUnits, this.petUnit, ...this.enemyUnits].filter(u => u && u.hp > 0);
      renderList.sort((a, b) => {
        const ay = (this.activeAction && this.activeAction.actor === a) ? a.y + 400 : a.y;
        const by = (this.activeAction && this.activeAction.actor === b) ? b.y + 400 : b.y;
        return ay - by;
      });

      for (let i = 0; i < renderList.length; i++) {
        global.MHGH_Sprites.drawUnitShadowAndAura(ctx, renderList[i], this.time, this._presentationScale(renderList[i]));
      }

      for (let i = 0; i < renderList.length; i++) {
        const u = renderList[i];
        const flipX = (u.side === 1);
        const unitScale = this._presentationScale(u);
        for (let ti = 0; ti < u.trails.length; ti++) {
          const tr = u.trails[ti];
          global.MHGH_Sprites.drawRoleFrame(ctx, u.role, 'attack', tr.wet, tr.x, tr.y, {
            flipX, scale: unitScale, alpha: tr.a * 0.55,
          });
        }
        global.MHGH_Sprites.drawRoleFrame(ctx, u.role, u.action, u.wetTick, u.x, u.y, {
          flipX, scale: unitScale, hitFlash: u.hitFlash, sleep: u.sleep > 0, stun: u.stun > 0,
        });
      }

      const focEnemy = this.enemyUnits[this.focusedEnemyIdx];
      for (let i = 0; i < renderList.length; i++) {
        global.MHGH_Sprites.drawUnitOverlay(ctx, renderList[i], this.time, renderList[i] === focEnemy, this._presentationScale(renderList[i]));
      }

      global.MHGH_Sprites.drawLootDrops(ctx, this.drops);
      global.MHGH_Sprites.drawFloatingTexts(ctx, this.floats);
      if (this.waveBanner) global.MHGH_Sprites.drawWaveBanner(ctx, this.waveBanner, LOGICAL_W, LOGICAL_H);
      if (this.cutIn) global.MHGH_Sprites.drawCutIn(ctx, this.cutIn, LOGICAL_W, LOGICAL_H);
      ctx.restore();

      this.vfx.render();
    }
  }

  BattleEngine.prototype._sandboxCursor = 0;
  global.MHGH_BattleEngine = BattleEngine;
})(window);
