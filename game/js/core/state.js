// js/core/state.js — Full V4.0 Offline SaveManager (localStorage + IndexedDB mirror)
// Supports ALL 146 Playable Heroes, 268 Duyên Phận Bonds, 49 Interactive Stages,
// Equipment (Cường Hóa / Phụ Linh / Khảm Ngọc), Bồi Dưỡng, Đột Phá, Kỹ Năng,
// 32 Bảo Vật, 20 Linh Thú, 4 Thần Thú Skins, Túi Đồ, Thương Hội, Kỳ Ngộ, Bang Hội & BẢNG GM.
(function (global) {
  'use strict';

  // Separate storage namespaces: existing V4 save remains the main slot.
  const DEMO_SLOT = new URLSearchParams(global.location.search).get('mode') === 'demo';
  const SAVE_KEY = 'mhgh_master_v4_save' + (DEMO_SLOT ? '_r8_demo' : '');
  const IDB_NAME = 'mhgh_master_v4_db';
  const IDB_STORE = 'saves';

  const STARTER_IDS = ['fengzushi5', 'taijizongshi5', 'heibaiqizhu5', 'duanyu5', 'yeerniang5'];

  function openIDB() {
    return new Promise(resolve => {
      if (!global.indexedDB) return resolve(null);
      try {
        const req = global.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbWrite(val) {
    const db = await openIDB();
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, SAVE_KEY);
    } catch (_) {}
  }

  async function idbRead() {
    const db = await openIDB();
    if (!db) return null;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(SAVE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbClear() {
    const db = await openIDB();
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(SAVE_KEY);
    } catch (_) {}
  }

  function makeHeroProg(heroId, isStarter) {
    return {
      lv: isStarter ? 30 : 1,
      stars: isStarter ? 5 : 4,
      breakLv: isStarter ? 1 : 0,
      skillLv: 1,
      train: { hp: isStarter ? 120 : 0, atk: isStarter ? 60 : 0, def: isStarter ? 35 : 0, rec: isStarter ? 25 : 0 },
      equip: { weapon: null, armor: null, helm: null, shoe: null },
      eqLv: { weapon: 1, armor: 1, helm: 1, shoe: 1 },
      eqSoul: { weapon: 0, armor: 0, helm: 0, shoe: 0 },
      eqGems: { weapon: null, armor: null, helm: null, shoe: null },
      trump: null,
      lingshou: null,
    };
  }

  function createDefaultState(gd) {
    const heroes = {};
    STARTER_IDS.forEach((id, idx) => {
      const p = makeHeroProg(id, true);
      if (gd && gd.equipment && gd.equipment.length >= 24) {
        const bySlot = (slot) => gd.equipment.filter(e => e.slot === slot);
        const w = bySlot('weapon')[idx % 6];
        const a = bySlot('armor')[idx % 6];
        const h = bySlot('helm')[idx % 6];
        const s = bySlot('shoe')[idx % 6];
        if (w) p.equip.weapon = w.id;
        if (a) p.equip.armor = a.id;
        if (h) p.equip.helm = h.id;
        if (s) p.equip.shoe = s.id;
        p.eqLv = { weapon: 10, armor: 8, helm: 6, shoe: 6 };
      }
      if (gd && gd.trumps && gd.trumps[idx]) p.trump = gd.trumps[idx].id;
      if (gd && gd.lingshou && gd.lingshou[idx]) p.lingshou = gd.lingshou[idx].id;
      heroes[id] = p;
    });

    const ownedTrumps = (gd && gd.trumps ? gd.trumps.slice(0, 6).map(t => t.id) : []);
    const ownedLingshou = (gd && gd.lingshou ? gd.lingshou.slice(0, 5).map(l => l.id) : []);
    const ownedEquip = (gd && gd.equipment ? gd.equipment.slice(0, 12).map(e => e.id) : []);
    const gemBag = (gd && gd.gems ? gd.gems.slice(0, 8).map(g => g.id) : []);

    return {
      version: '4.0-MASTER',
      playerName: 'Vô Danh Đại Hiệp',
      playerLv: 30,
      playerExp: 420,
      vip: 15,
      gold: 888888,
      knb: 88888,
      food: 168,
      maxFood: 168,
      essence: 1200,
      summonTicket: 15,
      trainDan: 120,
      skillBook: 45,
      breakStone: 60,
      soulDust: 80,
      chests: 5,
      gemBag,
      ownedEquip,
      ownedTrumps,
      ownedLingshou,
      petSkinId: 'feiyunchedian1',
      petLv: 15,
      petUnlocked: ['feiyunchedian1', 'jiuweihu1', 'bailongs1', 'longguis1'],
      squad: STARTER_IDS.slice(),
      ownedHeroes: STARTER_IDS.slice(),
      heroes,
      campaign: {
        chapter: 1,
        maxStage: 1,
        stageStars: {},
        chestClaimed: {},
      },
      towerFloor: 1,
      arenaRank: 288,
      arenaWins: 0,
      kyngo: {
        signDay: 1,
        signedToday: false,
        claimedLv: [],
        wineUsed: 0,
        diceRolls: 3,
        daokiemStage: 1,
        dispatchClaimed: false,
      },
      guild: {
        name: 'Võ Đang Thánh Điện',
        lv: 6,
        exp: 4200,
        contrib: 2400,
        donatedToday: 0,
        bossHpPct: 100,
      },
      mailClaimed: false,
      tasksClaimed: {},
      settings: {
        theme: 'vc9', // 'vc9' (Coral-Gold Imperial) | 'jade' (Classic Jade)
        bgmVol: 0.55,
        sfxVol: 0.85,
        voiceVol: 0.95,
        muted: false,
        quality: 'high',
        speed: 1,
        autoBattle: false,
      },
      gm: {
        enabled: true,
        autoLevel: false,
        botDiff: 1.0,
        giftcodesUsed: [],
      },
      stats: {
        battlesWon: 0,
        summonsDone: 0,
      },
    };
  }

  function createProfile(gd) {
    const state = createDefaultState(gd);
    state.profile = DEMO_SLOT ? 'demo' : 'normal';
    state.foodClock = Date.now();
    if (DEMO_SLOT) return state;
    // Provisional local campaign start, not a claim of native starter parity.
    Object.assign(state, {playerLv:1, playerExp:0, vip:0, gold:0, knb:0,
      food:200,maxFood:200,essence:0,summonTicket:0,trainDan:0,skillBook:0,
      breakStone:0,soulDust:0,chests:0,gemBag:[],ownedEquip:[],ownedTrumps:[],
      ownedLingshou:[],petLv:1,petUnlocked:['feiyunchedian1'],mailClaimed:true});
    state.gm.enabled = false;
    state.gm.autoLevel = false;
    state.guild = {name:'Bang Hội',lv:1,exp:0,contrib:0,donatedToday:0,bossHpPct:100};
    state.squad.forEach(id => {state.heroes[id] = makeHeroProg(id,false);});
    return state;
  }

  const State = {
    isNormal() { return this.data.profile === 'normal'; },
    isDemo() { return DEMO_SLOT && this.data.profile === 'demo'; },
    nativeMode() { return this.isNormal() && !!this.gameData.nativeItemsR81; },
    heroNativeMode() { return this.isNormal() && !!this.gameData.nativeHeroesR82; },
    heroChain(id) { return this.heroNativeMode() ? this.gameData.nativeHeroesR82.heroes[id] : null; },
    combatNativeMode() {return this.heroNativeMode()&&!!this.gameData.nativeCombatR9;},
    campaignNativeMode(){return this.combatNativeMode()&&this.nativeMode()&&!!this.gameData.nativeCampaignR10;},
    campaignMigrate(){
      if(!this.campaignNativeMode())return;
      const d=this.data,n=this.gameData.nativeCampaignR10;
      if(d.nativeCampaign?.version===1)return;
      const p={version:1,stars:{},attempts:{},completeClaimed:{},starClaimed:{},rareClaimed:{},loot:{},migrated:[]};
      // Previously cleared compressed hubs become credited mission progress, never fresh reward grants.
      // Include earlier extra native hubs only as compatibility credit up to the last completed legacy node.
      let last=-1;const ordered=n.chapters.flatMap(c=>c.part);
      ordered.forEach((hid,i)=>{const h=n.hubs[hid];if(h.legacyStage&&(d.campaign.stageStars[h.legacyStage]>0||h.legacyStage<d.campaign.maxStage))last=i;});
      for(let i=0;i<=last;i++){
        const h=n.hubs[ordered[i]],stars=Math.min(3,Math.max(1,d.campaign.stageStars[h.legacyStage]||1));
        for(const id of h.missions){p.stars[id]=stars;p.rareClaimed[id]=true;p.migrated.push(id);}
        p.completeClaimed[h.id]=true;
        // Prior compressed rewards do not correspond exactly to star chest: no duplicated migration reward.
        p.starClaimed[h.id]=true;
      }
      d.nativeCampaign=p;
    },
    chooseJourneyStarter(cardId){
      const d=this.data,n=this.gameData.nativeCampaignR10;
      if(!this.campaignNativeMode()||d.journeyStarter||d.playerLv!==1||Object.keys(d.nativeCampaign.stars).length||Object.keys(d.nativeCampaign.attempts).length)return false;
      const card=n.starters.find(x=>x.id===cardId),id=card&&this.gameData.heroes.find(x=>x.cid===card.cid)?.id;
      if(!id||!this.gameData.roles[card.resID]?.actions?.standby)return false;
      if(!d.ownedHeroes.includes(id)){d.ownedHeroes.push(id);d.heroes[id]=makeHeroProg(id,false);}
      const p=d.heroes[id];p.stars=1;p.lv=1;p.nativeAnchorStar=4;p.nativeCardId=cardId;p.nativeXP=0;
      d.journeyStarter={id,cardId,role:card.resID};d.squad=[id,...d.squad.filter(x=>x!==id)].slice(0,this.teamCapacity());
      this.save();return true;
    },
    teamCapacity(){
      if(!this.campaignNativeMode()||!this.data.journeyStarter)return 5;
      return Math.max(1,Math.min(5,this.gameData.nativeHeroesR82.user_level[this.data.playerLv]?.cardLimit||3));
    },
    fillJourneyTeam(){
      const d=this.data,cap=this.teamCapacity();if(!d.journeyStarter)return;
      d.squad=d.squad.slice(0,cap);
      while(d.squad.length<cap){const id=d.ownedHeroes.find(x=>!d.squad.includes(x));if(!id)break;d.squad.push(id);}
    },
    xpThreshold(level) {
      const rows=this.gameData.nativeHeroesR82?.user_level;
      if(!rows||!Number.isInteger(level)||level<1||level>150)return Infinity;
      let xp=0;
      for(let i=1;i<=level;i++){
        const v=rows[i]?.xp;if(!Number.isFinite(v))return Infinity;
        xp=i===1?v:Math.max(xp+1,v);
      }
      return xp;
    },
    missionRepeatableMaterial(id,mid) {
      const n=this.gameData.nativeHeroesR82,ni=this.gameData.nativeItemsR81;
      return !!(ni.materials[id]||n.card_piece[id]||ni.equipment2_piece[id]||ni.lingshou_piece[id]||ni.magic.some(x=>String(x.rawId)===String(id))||ni.pets.some(x=>String(x.pieceId)===String(id)));
    },
    sweepNativeMission(id,count=10) {
      if(!this.campaignNativeMode()||!Number.isInteger(count)||count<1||count>10)return {count:0,reward:'',error:'Lượt càn quét không hợp lệ'};
      if(this.data.nativeCampaign.stars[id]!==3)return {count:0,reward:'',error:'Cần thắng 3 sao trước'};
      const old={gold:this.data.gold,rice:this.data.heroRice,xp:this.data.playerExp};
      let done=0,error='';
      for(;done<count;done++){
        error=this.spendNativeMission(id);if(error)break;
        this.settleNativeMission(id,3,true);
      }
      return {count:done,error,reward:'+'+(this.data.gold-old.gold)+' Bạc · +'+(this.data.heroRice-old.rice)+' Gạo · +'+(this.data.playerExp-old.xp)+' EXP'};
    },
    nativeLevelRewardRows(){return [[1,5,{"11":1000000,"2020":5,"3006":3}],[2,7,{"1":1000000,"3006":3,"22512":1}],[3,10,{"11":1000000,"2020":5,"3006":3}],[4,12,{"1":1000000,"2016":10,"22512":1}],[5,14,{"11":1000000,"2016":10,"3007":3}],[6,17,{"1":1000000,"2017":5,"3007":3}],[7,20,{"11":1000000,"2017":5,"5003":200}],[8,25,{"1":1500000,"2017":5,"7001":50}],[9,30,{"11":1000000,"2020":5,"5004":10}],[10,35,{"1":1500000,"2020":5,"5003":200}],[11,40,{"11":1000000,"2020":5,"5004":10}],[12,45,{"1":2000000,"2020":5,"5003":300}],[13,50,{"11":2000000,"2020":5,"5004":30}],[14,55,{"1":2000000,"2020":5,"5003":300}],[15,60,{"11":2000000,"2020":5,"5004":30}],[16,65,{"1":2000000,"2020":5,"5003":300}],[17,70,{"11":2000000,"2020":5,"5004":30}],[18,75,{"1":2000000,"2020":5,"5003":300}],[19,80,{"11":2000000,"2020":5,"5004":30}],[20,85,{"1":2000000,"4300":10,"10015":1}],[21,90,{"11":2000000,"4300":10,"10016":1}],[22,95,{"1":2000000,"4300":10,"11009":1}],[23,100,{"11":2000000,"4299":10,"11010":1}]];},
    nativeLevelRewardItem(id){
      return this.gameData.nativeCampaignR10?.items[id]||{"2016":{"name":"Tiên Dược","source":"Quà đạt cấp native"},"2017":{"name":"Thần Dược","source":"Quà đạt cấp native"},"4299":{"name":"Thần Phách","source":"Sự kiện đặc biệt / quà đạt cấp"},"4300":{"name":"Tiên Phách","source":"Đấu liên server và sự kiện / quà đạt cấp"},"22512":{"name":"Mảnh Đào","source":"Mua từ Tiệm Thần Bí / quà đạt cấp"}}[id]||this.gameData.nativeItemsR81?.gems.find(x=>String(x.rawId)===String(id))||this.gameData.nativeHeroesR82?.materials[id]||this.gameData.nativeItemsR81?.materials[id]||null;
    },
    nativeLevelClaimed(id,lv){
      return !!this.data.nativeLevelClaims?.[id]||!!this.data.kyngo.claimedLv?.includes(lv);
    },
    claimNativeLevelReward(id){
      if(!this.campaignNativeMode())return null;
      const row=this.nativeLevelRewardRows().find(x=>x[0]===id);
      if(!row||this.data.playerLv<row[1]||this.nativeLevelClaimed(row[0],row[1]))return null;
      this.data.nativeLevelClaims=this.data.nativeLevelClaims||{};
      this.data.nativeLevelClaims[id]=true;
      const names=Object.entries(row[2]).map(([k,v])=>this.grantMissionItem(k,v)).filter(Boolean);
      this.save();return names.join(' · ');
    },
    lootCount(id){return this.data.nativeCampaign?.loot?.[String(id)]||0;},
    consumeLoot(id,count){
      if(!Number.isInteger(count)||count<=0||this.lootCount(id)<count)return false;
      this.data.nativeCampaign.loot[String(id)]-=count;return true;
    },
    heroPieceExchange(id){
      if(!this.campaignNativeMode()||!this.heroChain(id))return false;
      const piece=this.heroPieceQuote(id)?.piece,n=this.gameData.nativeHeroesR82;
      const price=n.materials[piece]?.buySoulNum;
      if(!Number.isInteger(price)||price<=0||this.data.essence<price)return false;
      this.data.essence-=price;this.addHeroMaterial(piece,1);this.save();return true;
    },
    nativeCollectibleQuote(kind,id){
      const n=this.gameData.nativeItemsR81;if(!this.campaignNativeMode())return null;
      if(kind==='pet'){
        const p=n.pets.find(x=>x.resID2===id);
        if(!p||!this.gameData.petSkins.some(x=>x.id===id)||!this.gameData.roles[id]?.actions?.standby||!p.pieceId||!p.pieceCount)return null;
        return {piece:p.pieceId,count:p.pieceCount};
      }
      const list=kind==='trump'?n.equipment2_piece:kind==='lingshou'?n.lingshou_piece:null;
      if(!list)return null;
      const item=this.gameData[kind==='trump'?'trumps':'lingshou'].find(x=>x.id===id);
      const raw=item&&Number(id.split('_')[1]),key=kind==='trump'?'equipment2Id':'lingshouId';
      const row=Object.values(list).find(x=>x[key]===raw&&x.requireNum>0);
      return row?{piece:row.id,count:row.requireNum}:null;
    },
    assembleNativeCollectible(kind,id){
      if(!this.campaignNativeMode())return false;
      if(kind==='lingshou'&&!this.canAccess('ling'))return false;
      const bag={trump:'ownedTrumps',lingshou:'ownedLingshou',pet:'petUnlocked'}[kind];
      const q=this.nativeCollectibleQuote(kind,id);
      if(!bag||!q||this.data[bag].includes(id)||!this.consumeLoot(q.piece,q.count))return false;
      this.data[bag].push(id);this.save();return true;
    },
    attachNativeMagic(hero,slot,id){
      if(!this.campaignNativeMode()||!this.canAccess('soul')||!this.data.ownedHeroes.includes(hero))return false;
      const p=this.getHeroProg(hero),eq=this.findEquipment(p.equip?.[slot]),item=this.gameData.nativeItemsR81.magic.find(x=>x.id===id);
      if(!eq||eq.slot!==slot||!this.data.ownedEquip.includes(eq.id)||!item)return false;
      const r=item.raw,part=this.equipmentSlots().indexOf(slot)+1;
      const effect=r['magicEffect'+part];
      if(!effect?.length||effect.some(a=>![1,2,3,4,6].includes(a[0]))||!(r.needCount>0)||!(r.silver>=0))return false;
      this.data.nativeMagic=this.data.nativeMagic||{};
      if(this.data.nativeMagic[eq.id]===id||this.data.gold<r.silver||!this.consumeLoot(item.rawId,r.needCount))return false;
      this.data.gold-=r.silver;this.data.nativeMagic[eq.id]=id;this.save();return true;
    },
    nativeMissionAccess(id,now=Date.now()){
      if(!this.campaignNativeMode())return 'Chưa có dữ liệu native';
      const d=this.data,p=d.nativeCampaign,m=this.gameData.nativeCampaignR10.missions[id];
      if(!m)return 'Không có nhiệm vụ';
      if(m.preMission>0&&!(p.stars[m.preMission]>0))return 'Cần vượt nhiệm vụ '+m.preMission;
      if(d.playerLv<m.requireLevel)return 'Yêu cầu cấp '+m.requireLevel;
      const day=new Date(now).toISOString().slice(0,10);
      const a=p.attempts[id];if(a?.day===day&&a.count>=m.attackLimit)return 'Hết lượt hôm nay (UTC)';
      return '';
    },
    spendNativeMission(id){
      const d=this.data,n=this.gameData.nativeCampaignR10,m=n.missions[id],err=this.nativeMissionAccess(id);
      if(err)return err;
      this.refreshFood();
      if(d.food<m.energy){this.save();return 'Cần '+m.energy+' Lương';}
      if(d.food>=d.maxFood)d.foodClock=Date.now();
      const day=new Date().toISOString().slice(0,10),old=d.nativeCampaign.attempts[id];
      d.nativeCampaign.attempts[id]={day,count:(old?.day===day?old.count:0)+1};
      d.food-=m.energy;this.save();return '';
    },
    grantMissionItem(id,count){
      id=String(id);if(!Number.isInteger(count)||count<=0)return '';
      const d=this.data,n=this.gameData.nativeCampaignR10,ni=this.gameData.nativeItemsR81,nh=this.gameData.nativeHeroesR82;
      if(id==='1')d.gold+=count;
      else if(id==='11')d.heroRice+=count;
      else if(id==='21')d.knb+=count;
      else if(id==='31')this.addExp(count);
      else if(id==='5003')d.trainDan+=count;
      else if(id==='5004')d.breakStone+=count;
      else if(ni.materials[id])d.nativeMaterials[id]=(d.nativeMaterials[id]||0)+count;
      else if(nh.materials[id])this.addHeroMaterial(id,count);
      else{
        const e=ni.equipment.find(x=>String(x.rawId)===id);
        if(e&&!d.ownedEquip.includes(e.id)){d.ownedEquip.push(e.id);d.nativeGearLevels[e.id]=0;count=1;}
        else if(e)return ''; // existing one-per-ID inventory rule, no invented conversion
        else if(ni.gems.some(x=>String(x.rawId)===id)){for(let j=0;j<count;j++)this.addNativeGem('gem_'+id);}
        else if(this.gameData.trumps.some(x=>x.id==='tr_'+id)){if(!d.ownedTrumps.includes('tr_'+id))d.ownedTrumps.push('tr_'+id);else return '';}
        else if(this.gameData.lingshou.some(x=>x.id==='ls_'+id)){if(!d.ownedLingshou.includes('ls_'+id))d.ownedLingshou.push('ls_'+id);else return '';}
        else if(this.nativeLevelRewardItem(id)||ni.magic.some(x=>String(x.rawId)===id)||ni.equipment2_piece[id]||ni.lingshou_piece[id]||ni.pets.some(x=>String(x.pieceId)===id))d.nativeCampaign.loot[id]=(d.nativeCampaign.loot[id]||0)+count;
        else return '';
      }
      return '+'+count.toLocaleString('vi-VN')+' '+(this.nativeLevelRewardItem(id)?.name||id);
    },
    grantMissionRewards(rewards){return Object.entries(rewards||{}).map(([k,v])=>this.grantMissionItem(k,v.value)).filter(Boolean);},
    settleNativeMission(id,stars,sweep=false){
      if(!this.campaignNativeMode()||!(stars>0))return '';
      const d=this.data,n=this.gameData.nativeCampaignR10,p=d.nativeCampaign,m=n.missions[id];if(!m)return '';
      const first=!(p.stars[id]>0),h=n.hubs[m.HuiMuID];
      p.stars[id]=Math.max(p.stars[id]||0,Math.min(3,stars));
      const rewards=this.grantMissionRewards(m.rewards);
      if(first)rewards.push(...this.grantMissionRewards(m.firstRewards));
      // No server probability claim: exact rare candidates awarded once per mission;
      // repeatable upgrade material candidates may be earned once per win (R8.1 adapter).
      const candidates=new Set(m.waves.flatMap(w=>w.flatMap(e=>n.monsters[e.monster].rareDropItem)));
      for(const item of candidates)if(!p.rareClaimed[id]||this.missionRepeatableMaterial(item,id)){
        const t=this.grantMissionItem(item,1);if(t)rewards.push(t);
      }
      p.rareClaimed[id]=true;
      // Item 4200 getWay explicitly names mission 1201, but no drop quantity.
      // Offline route: one Huyen Ngoc per paid successful mission/sweep.
      if(Number(id)===1201&&this.gameData.nativeHeroesR82.materials[4200]?.getWay?.some(x=>x[0]===1&&x[1]===1201))rewards.push(this.grantMissionItem(4200,1));
      // Earned milestone supplement: if next native prerequisite requires a
      // higher player level, one reward on victory closes that level gate.
      p.levelMilestones=p.levelMilestones||{};
      if(!p.levelMilestones[id]){
        const next=Object.values(n.missions).filter(x=>x.preMission===Number(id)&&x.requireLevel>d.playerLv).sort((a,b)=>a.requireLevel-b.requireLevel)[0];
        if(next){const delta=this.xpThreshold(next.requireLevel)-d.playerExp;if(Number.isFinite(delta)&&delta>0){this.addExp(delta);rewards.push('+'+delta+' EXP mốc Giang Hồ (offline)');}}
        p.levelMilestones[id]=true;
      }
      if(h.missions.every(mid=>p.stars[mid]>0)){
        if(!p.completeClaimed[h.id]){p.completeClaimed[h.id]=true;rewards.push(...this.grantMissionRewards(h.completeReward));}
        if(h.legacyStage){
          d.campaign.stageStars[h.legacyStage]=Math.max(d.campaign.stageStars[h.legacyStage]||0,Math.min(...h.missions.map(mid=>p.stars[mid])));
          d.campaign.maxStage=Math.max(d.campaign.maxStage,Math.min(49,h.legacyStage+1));
        }
      }
      d.stats.battlesWon=(d.stats.battlesWon||0)+1;this.save();return rewards.join(' · ');
    },
    claimNativeHubStars(hid){
      if(!this.campaignNativeMode())return null;
      const p=this.data.nativeCampaign,h=this.gameData.nativeCampaignR10.hubs[hid];
      if(!h||p.starClaimed[hid]||!h.missions.every(id=>p.stars[id]===3))return null;
      p.starClaimed[hid]=true;const r=this.grantMissionRewards(h.starReward);this.save();return r.join(' · ');
    },
    nativeSkill(id,ultimate=true,desiredLevel=null) {
      if(!this.combatNativeMode())return null;
      const c=this.heroCard(id),n=this.gameData.nativeCombatR9;if(!c)return null;
      let row=n.skills[ultimate?c.bigSkillId:c.skillId];
      if(!row||![1,2,3].includes(row.effectType))return null;
      if(ultimate){
        const desired=Math.max(1,Math.min(6,desiredLevel??(this.getHeroProg(id).skillLv||1)));
        while(row.level<desired){
          const next=n.skills[row.nextLevelId];
          if(!next||next.level!==row.level+1||next.name!==row.name||![1,2,3].includes(next.effectType))break;
          row=next;
        }
      }
      if(row.effectType===1&&![1,6,41,42,43,44,45,73,83].includes(row.targetNum))return null;
      if(row.effectType===2&&![1,6,51,52,53,54,55].includes(row.targetNum))return null;
      return row;
    },
    nativeLeader() {
      if(!this.combatNativeMode())return null;
      const c=this.heroCard(this.data.squad[0]),r=c&&this.gameData.nativeCombatR9.leaders[c.leaderSkillId];
      return r&&r.condition?.every(a=>a.every(x=>x===0))?r:null;
    },
    heroCard(id) { return this.heroChain(id)?.cards[this.getHeroProg(id).stars] || null; },
    heroNext(id) {
      const c=this.heroCard(id),chain=this.heroChain(id);
      const next=c&&chain.cards[c.starLevel+1];
      return next&&c.advId===next.id?next:null;
    },
    heroMigrate() {
      if(!this.heroNativeMode())return;
      const d=this.data,n=this.gameData.nativeHeroesR82;
      if(!d.heroMaterials)d.heroMaterials={};
      if(!Number.isFinite(d.heroRice))d.heroRice=0;
      if(!d.heroRewardClaimed)d.heroRewardClaimed={};
      if(!Number.isInteger(d.nativeLunjianFloor))d.nativeLunjianFloor=1;
      if(d.heroProgressVersion!==1){
        const threshold=n.user_level[d.playerLv]?.xp||0;
        d.heroLegacyExp={level:d.playerLv,exp:d.playerExp};
        d.playerExp=threshold+Math.max(0,Number(d.playerExp)||0);
        d.heroProgressVersion=1;
      }
      for(const id of d.ownedHeroes)this.initHeroProgress(id);
    },
    initHeroProgress(id) {
      if(!this.heroNativeMode())return;
      const p=this.data.heroes[id],n=this.gameData.nativeHeroesR82;
      if(!p)return;
      if(!Number.isFinite(p.nativeXP))p.nativeXP=n.card_level[p.lv]?.xp||0;
      if(!Number.isFinite(p.nativeSkillFails))p.nativeSkillFails=0;
      if(!Number.isFinite(p.nativeAnchorStar))p.nativeAnchorStar=p.stars;
      const c=n.heroes[id]?.cards[p.stars];
      if(c)p.nativeCardId=c.id;
    },
    heroMaterialCount(k) {
      return String(k)==='5004'?this.data.breakStone:(this.data.heroMaterials?.[k]||0);
    },
    addHeroMaterial(k,v) {
      if(String(k)==='5004'){this.data.breakStone+=v;return;}
      this.data.heroMaterials[k]=(this.data.heroMaterials[k]||0)+v;
    },
    heroMaterialsText(materials) {
      const n=this.gameData.nativeHeroesR82;
      return Object.entries(materials||{}).map(([k,v])=>(n.materials[k]?.name||(k==='5004'?'Thần Đan':'ID '+k))+' '+this.heroMaterialCount(k)+'/'+(typeof v==='number'?v:v.value)).join(' · ');
    },
    heroCanPay(materials) {
      return Object.entries(materials||{}).every(([k,v])=>{const q=typeof v==='number'?v:v.value;return Number.isInteger(q)&&q>=0&&this.heroMaterialCount(k)>=q;});
    },
    heroPay(materials) {
      for(const [k,v] of Object.entries(materials||{}))this.addHeroMaterial(k,-(typeof v==='number'?v:v.value));
    },
    heroLevelQuote(id) {
      if(!this.heroNativeMode()||!this.data.ownedHeroes.includes(id))return null;
      const p=this.getHeroProg(id),n=this.gameData.nativeHeroesR82;
      const cap=this.levelCap('cardLevelLimit'),xp=n.card_level[p.lv+1]?.xp;
      const delta=xp-p.nativeXP;
      if(p.lv>=cap||!Number.isFinite(delta)||delta<=0)return null;
      return {cost:Math.round(delta*n.settings.advSwallowSoulMod),xp};
    },
    heroLevelNative(id) {
      const q=this.heroLevelQuote(id);if(!q||this.data.heroRice<q.cost)return false;
      const p=this.getHeroProg(id);this.data.heroRice-=q.cost;p.lv++;p.nativeXP=q.xp;this.save();return true;
    },
    heroStarQuote(id) {
      const c=this.heroCard(id),next=this.heroNext(id),p=this.getHeroProg(id),n=this.gameData.nativeHeroesR82;
      if(!c||!next||!this.data.ownedHeroes.includes(id))return null;
      const r=n.card_star_level[c.starLevel];if(!r||r.advSoul<0)return null;
      // Primary material route only. Alternative special-material server choice HOLD.
      return {next:next.id,star:next.starLevel,minLevel:r.upgradeLevelLimt,rice:r.advSoul,materials:c.advMaterial};
    },
    heroStarNative(id) {
      if(!this.heroNativeMode())return false;
      const q=this.heroStarQuote(id),p=this.getHeroProg(id);
      if(!q||p.lv<q.minLevel||this.data.heroRice<q.rice||!this.heroCanPay(q.materials))return false;
      this.heroPay(q.materials);this.data.heroRice-=q.rice;p.stars=q.star;p.nativeCardId=q.next;this.save();return true;
    },
    heroPieceQuote(id) {
      const chain=this.heroChain(id);if(!chain)return null;
      const n=this.gameData.nativeHeroesR82,c=chain.cards[1],r=c&&n.card_piece[c.breakPieceId];
      if(!r||r.cardId!==c.id||r.requireNum<=0)return null;
      return {id:c.id,piece:c.breakPieceId,count:r.requireNum};
    },
    heroRecruitNative(id) {
      const q=this.heroPieceQuote(id);
      if(!q||this.data.ownedHeroes.includes(id)||this.heroMaterialCount(q.piece)<q.count)return false;
      this.heroPay({[q.piece]:q.count});
      this.data.ownedHeroes.push(id);const p=makeHeroProg(id,false);p.stars=1;this.data.heroes[id]=p;
      this.initHeroProgress(id);
      // Anchor newly assembled low-star cards at the matching four-star Web
      // baseline rather than granting full V4 stats to a one-star card.
      if(this.heroChain(id)?.cards[4])p.nativeAnchorStar=4;
      this.save();return true;
    },
    heroSkillQuote(id) {
      if(!this.heroNativeMode()||!this.data.ownedHeroes.includes(id))return null;
      const p=this.getHeroProg(id),r=this.gameData.nativeHeroesR82.skill_upgrade[p.skillLv];
      if(!r||r.chance<0||p.skillLv>=6)return null;
      if(this.combatNativeMode()){
        const before=this.nativeSkill(id,true,p.skillLv),after=this.nativeSkill(id,true,p.skillLv+1);
        if(!before||!after||before.id===after.id||after.level!==p.skillLv+1)return null;
      }
      return {materials:r.material,chance:Math.min(100,r.chance+Math.max(0,p.nativeSkillFails||0)*this.gameData.nativeHeroesR82.settings.upgradeSkillFailAddChance*100)};
    },
    heroSkillNative(id) {
      if(!this.heroNativeMode()||!this.canAccess('skillup'))return null;
      const q=this.heroSkillQuote(id),p=this.getHeroProg(id);
      if(!q||!this.heroCanPay(q.materials))return null;
      this.heroPay(q.materials);
      // Explicit local RNG adapter to displayed client rate, not server replay.
      const success=Math.random()*100<q.chance;
      if(success){p.skillLv++;p.nativeSkillFails=0;}else p.nativeSkillFails++;
      this.save();return success;
    },
    heroAdvanceRow(level) {return this.heroNativeMode()?this.gameData.nativeHeroesR82.card_advance_level[level]:null;},
    heroAdvanceFactor(level) {return 1+(this.heroAdvanceRow(level)?.advAttrs?.[0]?.[1]??(level||0)*0.05);},
    heroStarRatio(id,field) {
      const p=this.getHeroProg(id),chain=this.heroChain(id),a=chain?.cards[p.nativeAnchorStar],c=chain?.cards[p.stars];
      const old=1+Math.max(0,(p.nativeAnchorStar??p.stars)-4)*0.14;
      if(!a||!c||!(a[field]>0))return 1+Math.max(0,p.stars-4)*0.14;
      return old*c[field]/a[field];
    },
    grantHeroHub(stageId) {
      if(!this.heroNativeMode())return null;
      const d=this.data,n=this.gameData.nativeHeroesR82,r=n.routes[stageId];if(!r)return null;
      const first=!d.heroRewardClaimed[stageId],grants={...r.rewards};
      if(first)for(const [k,v] of Object.entries(r.first))grants[k]=(grants[k]||0)+v;
      // Same compressed-hub adapter as R8.1: one of each evidenced rare
      // hero material on first clear; never claim original random drop odds.
      if(first)for(const k of r.rare)grants[k]=(grants[k]||0)+1;
      d.heroRewardClaimed[stageId]=true;
      d.heroRice+=grants[11]||0;
      for(const [k,v] of Object.entries(grants))if(n.materials[k])this.addHeroMaterial(k,v);
      return {rice:grants[11]||0,xp:grants[31]||0};
    },
    equipmentSlots() { return this.nativeMode() ? ['helm','weapon','armor','belt','shoe'] : ['weapon','armor','helm','shoe']; },
    equipmentCatalog() { return this.nativeMode() ? this.gameData.nativeItemsR81.equipment : this.gameData.equipment; },
    findEquipment(id) { return this.equipmentCatalog().find(e=>e.id===id); },
    nativeLevel(id) { return Number(this.data.nativeGearLevels?.[id] || 0); },
    nativeValue(item) { return item.effectValue + Math.ceil(this.nativeLevel(item.id)*item.strengthValue); },
    nativeCost(item) {
      const n=this.gameData.nativeItemsR81;
      return Math.round(n.strengthCosts[this.nativeLevel(item.id)+1]*n.strengthMods[item.effectType]);
    },
    nativeFlat(entries) {
      const v={hp:0,atk:0,def:0,spd:0,rec:0}, keys={1:'hp',2:'atk',3:'def',4:'rec',6:'spd'};
      for (const [type,value] of entries||[]) if(keys[type] && Number.isFinite(value)) v[keys[type]]+=value;
      return v;
    },
    applyNativeCatalogs() {
      if (!this.nativeMode()) return;
      const gd=this.gameData,n=gd.nativeItemsR81;
      // Existing V4 acquisition routes retained for these supported IDs only. Exact
      // flat native values replace synthetic stats; remaining effect codes are HOLD.
      for(const [key,field] of [['trumps','baseEffectID'],['lingshou','baseEffect']]) {
        const previous=gd[key];
        gd[key]=n[key].map(item=>{const old=previous.find(x=>x.id===item.id);return {...old,id:item.id,...this.nativeFlat(item.raw[field]),name:item.name,icon:item.icon,rarity:old?.rarity||'Native',legacyDirect:!!old,nativeRaw:item.raw,desc:item.description+' · '+item.sourceHint+' · Hiệu ứng đặc biệt chưa phục hồi',specialHeroes:[]};});
      }
      gd.gems=n.gems.map(item=>({...item,...this.nativeFlat([[item.raw.effectType,item.raw.effectValue]]),desc:item.description}));
      gd.petSkins=gd.petSkins.map(old=>{
        const item=n.pets.find(x=>x.resID2===old.id);
        return item?{...old,name:item.name,nativePieceId:item.pieceId,nativePieceCount:item.pieceCount}:old;
      });
    },
    nativeMigrate() {
      if (!this.nativeMode()) return;
      const d=this.data, n=this.gameData.nativeItemsR81;
      if (!d.nativeGearLevels) d.nativeGearLevels={};
      if (!d.nativeMagic) d.nativeMagic={};
      if (!d.nativeMaterials) d.nativeMaterials={};
      if (!d.nativeGearClaimed) d.nativeGearClaimed={};
      if (!d.nativeGemCounts) d.nativeGemCounts=Object.fromEntries(d.gemBag.map(id=>[id,1]));
      if(d.nativeItemsVersion===1) return;
      const map=id=>n.equipment.some(x=>x.id===id)?id:(this.gameData.equipment.find(x=>x.id===id)?'ne_'+this.gameData.equipment.find(x=>x.id===id).rawId:id);
      d.nativeLegacyEquipment=Object.fromEntries(d.ownedHeroes.map(id=>[id,JSON.parse(JSON.stringify({equip:d.heroes[id].equip,eqLv:d.heroes[id].eqLv,eqSoul:d.heroes[id].eqSoul,eqGems:d.heroes[id].eqGems}))]));
      d.ownedEquip=[...new Set(d.ownedEquip.map(map))];
      const used=new Set();
      for(const id of d.ownedHeroes){
        const p=d.heroes[id],old=p.equip||{},levels=p.eqLv||{};
        const newEquip={helm:null,weapon:null,armor:null,belt:null,shoe:null},newLv={};
        for(const [slot,oldId] of Object.entries(old)){
          if(!oldId)continue;
          const item=n.equipment.find(x=>x.id===map(oldId));
          if(!item)continue;
          if(!d.ownedEquip.includes(item.id))d.ownedEquip.push(item.id);
          d.nativeGearLevels[item.id]=Math.max(d.nativeGearLevels[item.id]||0,Math.max(0,Number(levels[slot])||0));
          if(!used.has(item.id)&&!newEquip[item.slot]){newEquip[item.slot]=item.id;newLv[item.slot]=d.nativeGearLevels[item.id];used.add(item.id);}
        }
        p.equip=newEquip;p.eqLv=newLv;
        // Old socket and soul state retained in migration snapshot; do not silently
        // apply it to a different native item or slot.
        p.eqGems={};p.eqSoul={};
      }
      d.nativeItemsVersion=1;
    },
    equipNative(hero,slot,id) {
      if(!this.nativeMode()||!this.canAccess('equip')||!this.data.ownedHeroes.includes(hero))return false;
      const p=this.getHeroProg(hero);
      if(id===null){p.equip[slot]=null;this.save();return true;}
      const item=this.findEquipment(id);
      if(!item||item.slot!==slot||!this.data.ownedEquip.includes(id)||this.usedByOther('equip',id,hero,slot)||this.data.playerLv<item.requireLevel)return false;
      p.equip[slot]=id;p.eqLv[slot]=this.nativeLevel(id);this.save();return true;
    },
    strengthenNative(hero,slot,count=1) {
      if(!this.nativeMode()||!this.canAccess('equip')||!this.data.ownedHeroes.includes(hero))return 0;
      const p=this.getHeroProg(hero),id=p.equip[slot],item=this.findEquipment(id);
      if(!item||item.slot!==slot||!this.data.ownedEquip.includes(id))return 0;
      let done=0;
      for(let i=0;i<count;i++){
        const lv=this.nativeLevel(id),cost=this.nativeCost(item);
        if(lv>=this.levelCap('strengthLimit')||!Number.isFinite(cost)||cost<0||this.data.gold<cost)break;
        this.data.gold-=cost;this.data.nativeGearLevels[id]=lv+1;p.eqLv[slot]=lv+1;done++;
      }
      if(done)this.save();
      return done;
    },
    upgradeNative(hero,slot) {
      if(!this.nativeMode()||!this.canAccess('equip')||!this.data.ownedHeroes.includes(hero))return false;
      const d=this.data,n=this.gameData.nativeItemsR81,p=this.getHeroProg(hero),id=p.equip[slot],item=this.findEquipment(id);
      const r=item&&n.upgrades[item.rawId],next=r&&this.findEquipment('ne_'+r.upgradeId);
      if(!r||!next||next.slot!==slot||!d.ownedEquip.includes(id)||d.ownedEquip.includes(next.id)||this.nativeLevel(id)<r.requireLevel||d.gold<r.silver)return false;
      for(const [k,v] of Object.entries(r.materials))if((d.nativeMaterials[k]||0)<v.value)return false;
      for(const [k,v] of Object.entries(r.materials))d.nativeMaterials[k]-=v.value;
      d.gold-=r.silver;
      d.nativeGearLevels[next.id]=this.nativeLevel(id);delete d.nativeGearLevels[id];
      if(d.nativeMagic?.[id]){d.nativeMagic[next.id]=d.nativeMagic[id];delete d.nativeMagic[id];}
      d.ownedEquip=d.ownedEquip.filter(x=>x!==id);d.ownedEquip.push(next.id);
      p.equip[slot]=next.id;p.eqLv[slot]=this.nativeLevel(next.id);this.save();return true;
    },
    grantNativeHub(stageId) {
      if(!this.nativeMode())return '';
      const d=this.data,n=this.gameData.nativeItemsR81,r=n.routes[stageId];if(!r)return '';
      const counts={...r.materials},names=[];
      // Explicit offline compressed-hub adapter: actual mission material sums and
      // rare candidate materials are deterministic; equipment candidates once per hub.
      for(const e of r.rareCandidates){
        if(n.materials[e.item])counts[e.item]=(counts[e.item]||0)+1;
        else if(!d.nativeGearClaimed[stageId]){
          const id='ne_'+e.item,item=this.findEquipment(id);
          if(item&&!d.ownedEquip.includes(id)){d.ownedEquip.push(id);d.nativeGearLevels[id]=0;names.push(item.name);}
        }
      }
      d.nativeGearClaimed[stageId]=true;
      for(const [k,v] of Object.entries(counts)){d.nativeMaterials[k]=(d.nativeMaterials[k]||0)+v;names.push(n.materials[k].name+' ×'+v);}
      return names.length?' · '+names.join(' · '):'';
    },
    nativeGemUsed(id,hero=null,slot=null) {
      return this.data.ownedHeroes.reduce((a,h)=>a+Object.entries(this.getHeroProg(h).eqGems||{}).filter(([k,v])=>v===id&&(h!==hero||k!==slot)).length,0);
    },
    addNativeGem(id) {
      if(!this.data.gemBag.includes(id))this.data.gemBag.push(id);
      this.data.nativeGemCounts[id]=(this.data.nativeGemCounts[id]||0)+1;
    },
    composeNativeGem(id) {
      if(!this.nativeMode()||!this.canAccess('gem'))return false;
      const n=this.gameData.nativeItemsR81,g=n.gems.find(x=>x.id===id),need=n.gemComposeNeed;
      const next=g&&n.gems.find(x=>x.rawId===g.raw.nextLevelId);
      if(!next||next.id===id||(this.data.nativeGemCounts[id]||0)-this.nativeGemUsed(id)<need)return false;
      this.data.nativeGemCounts[id]-=need;if(!this.data.nativeGemCounts[id])this.data.gemBag=this.data.gemBag.filter(x=>x!==id);
      this.addNativeGem(next.id);this.save();return true;
    },
    gate(key) {
      const rules = this.gameData.nativeProgressionR8;
      return this.isNormal() && rules ? (rules.gates[key] || 0) : 0;
    },
    canAccess(key) {
      const need = this.gate(key);
      if (this.data.playerLv >= need) return true;
      global.MHGH_UI.toast('Mở khóa ở cấp ' + need + '!');
      return false;
    },
    levelCap(key) {
      const rules = this.gameData.nativeProgressionR8;
      if (!this.isNormal() || !rules) return 120;
      return Math.min(120, rules[key][Math.min(149, Math.max(0, this.data.playerLv - 1))] || 120);
    },
    refreshFood(now = Date.now()) {
      if (!this.isNormal()) return false;
      const d = this.data, rule = this.gameData.nativeProgressionR8.food;
      if (!Number.isFinite(d.foodClock) || d.foodClock > now) { d.foodClock = now; return true; }
      if (d.food >= rule.max) {
        if (d.foodClock !== now) { d.foodClock = now; return true; }
        return false;
      }
      const ticks = Math.floor((now-d.foodClock)/(rule.secondsPerPoint*1000));
      if (ticks <= 0) return false;
      d.food = Math.min(rule.max,d.food+ticks);
      d.foodClock = d.food >= rule.max ? now : d.foodClock+ticks*rule.secondsPerPoint*1000;
      return true;
    },
    usedByOther(field,id,heroId,slot) {
      return this.data.ownedHeroes.some(h => {
        const p = this.data.heroes[h];
        if (!p) return false;
        if (field === 'equip' || field === 'eqGems')
          return Object.entries(p[field] || {}).some(([k,v])=>v===id && (h!==heroId || k!==slot));
        return h!==heroId && p[field]===id;
      });
    },
    data: null,
    gameData: null,

    async init(gd) {
      this.gameData = gd;
      let loaded = null;
      try {
        const raw = global.localStorage.getItem(SAVE_KEY);
        if (raw) loaded = JSON.parse(raw);
      } catch (_) {}
      if (!loaded) {
        const idbVal = await idbRead();
        if (idbVal && typeof idbVal === 'object') loaded = idbVal;
      }
      const def = createProfile(gd);
      if (loaded && loaded.version === '4.0-MASTER') {
        this.data = this._merge(def, loaded);
        this.data.profile = DEMO_SLOT ? 'demo' : (loaded.profile === 'normal' ? 'normal' : 'legacy');
      } else {
        this.data = def;
      }
      this._ensureIntegrity();
      this.refreshFood();
      this.save();
      return this.data;
    },

    _merge(def, loaded) {
      const out = Object.assign({}, def, loaded);
      out.campaign = Object.assign({}, def.campaign, loaded.campaign || {});
      out.kyngo = Object.assign({}, def.kyngo, loaded.kyngo || {});
      out.guild = Object.assign({}, def.guild, loaded.guild || {});
      out.settings = Object.assign({}, def.settings, loaded.settings || {});
      out.gm = Object.assign({}, def.gm, loaded.gm || {});
      out.stats = Object.assign({}, def.stats, loaded.stats || {});
      out.heroes = Object.assign({}, def.heroes, loaded.heroes || {});
      return out;
    },

    _ensureIntegrity() {
      const s = this.data;
      if (!DEMO_SLOT) { s.gm.enabled = false; s.gm.autoLevel = false; s.gm.botDiff = 1; }
      // Preserve previously equipped legacy possessions; don't delete old gear.
      for (const [bag,field] of [['ownedEquip','equip'],['gemBag','eqGems'],['ownedTrumps','trump'],['ownedLingshou','lingshou']]) {
        if (!Array.isArray(s[bag])) s[bag] = [];
        if (s.profile === 'legacy') for (const p of Object.values(s.heroes || {})) {
          const vals = typeof p[field] === 'object' && p[field] ? Object.values(p[field]) : [p[field]];
          for (const id of vals) if (id && !s[bag].includes(id)) s[bag].push(id);
        }
      }
      const validIds = new Set((this.gameData.heroes || []).map(h => h.id));
      s.ownedHeroes = (s.ownedHeroes || []).filter(id => validIds.has(id));
      if (s.ownedHeroes.length === 0) s.ownedHeroes = STARTER_IDS.filter(id => validIds.has(id));
      s.squad = (s.squad || []).filter(id => validIds.has(id) && s.ownedHeroes.includes(id));
      while (s.squad.length < Math.min(5, s.ownedHeroes.length)) {
        const pick = s.ownedHeroes.find(id => !s.squad.includes(id));
        if (!pick) break;
        s.squad.push(pick);
      }
      s.ownedHeroes.forEach(id => {
        if (!s.heroes[id]) s.heroes[id] = makeHeroProg(id, false);
        const p = s.heroes[id];
        if (!p.train) p.train = { hp: 0, atk: 0, def: 0, rec: 0 };
        if (!p.equip) p.equip = { weapon: null, armor: null, helm: null, shoe: null };
        if (!p.eqLv) p.eqLv = { weapon: 1, armor: 1, helm: 1, shoe: 1 };
        if (!p.eqSoul) p.eqSoul = { weapon: 0, armor: 0, helm: 0, shoe: 0 };
        if (!p.eqGems) p.eqGems = { weapon: null, armor: null, helm: null, shoe: null };
        if (typeof p.breakLv !== 'number') p.breakLv = 0;
        if (typeof p.skillLv !== 'number') p.skillLv = 1;
      });
      this.nativeMigrate();
      this.heroMigrate();
      this.campaignMigrate();
      this.fillJourneyTeam();
    },

    save() {
      try {
        global.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch (_) {}
      idbWrite(JSON.parse(JSON.stringify(this.data)));
    },

    async resetAll() {
      try { global.localStorage.removeItem(SAVE_KEY); } catch (_) {}
      await idbClear();
      this.data = createProfile(this.gameData);
      this._ensureIntegrity();
      this.save();
    },

    getHeroDef(id) {
      return (this.gameData.heroes || []).find(h => h.id === id) || null;
    },

    getHeroProg(id) {
      if (!this.data.heroes[id]) this.data.heroes[id] = makeHeroProg(id, false);
      return this.data.heroes[id];
    },

    unlockHero(id, grantDupEssence) {
      const s = this.data;
      if (!this.getHeroDef(id)) return { isNew: false, essence: 0 };
      if (!s.ownedHeroes.includes(id)) {
        s.ownedHeroes.push(id);
        s.heroes[id] = makeHeroProg(id, false);
        this.initHeroProgress(id);
        if (s.gm.autoLevel) {
          s.heroes[id].lv = Math.max(s.heroes[id].lv, s.playerLv);
          s.heroes[id].stars = 5;
        }
        this.save();
        return { isNew: true, essence: 0 };
      }
      const ess = grantDupEssence ? 80 : 0;
      // Existing local gacha earns legacy Hồn; exact source price exchange is now available.
      s.essence += ess;
      this.save();
      return { isNew: false, essence: ess };
    },

    getActiveBondsForSquad(squadIds) {
      const set = new Set(squadIds || this.data.squad);
      return (this.gameData.bonds || []).filter(b => b.heroes && b.heroes.length >= 2 && b.heroes.every(id => set.has(id)));
    },

    getActiveBondsForHero(heroId, squadIds) {
      const set = new Set(squadIds || this.data.squad);
      return (this.gameData.bonds || []).filter(b => b.heroes && b.heroes.includes(heroId) && b.heroes.every(id => set.has(id)));
    },

    computeHeroStats(heroId, inSquad) {
      const def = this.getHeroDef(heroId);
      if (!def) return { hp: 3000, atk: 1200, def: 500, spd: 60, crit: 15, power: 5000 };
      const p = this.getHeroProg(heroId);
      const gd = this.gameData;

      const lvFactor = 1 + (p.lv - 1) * 0.065;
      const starFactor = 1 + Math.max(0, p.stars - 4) * 0.14;
      const breakFactor = this.heroAdvanceFactor(p.breakLv||0); // native cumulative factor for normal profile
      const talentFactor = 1 + Math.max(0, (def.talent || 14) - 13) * 0.06;

      let hp = Math.round(def.hp * lvFactor * (this.heroNativeMode()?this.heroStarRatio(heroId,'hp'):starFactor) * breakFactor * talentFactor);
      let atk = Math.round(def.atk * lvFactor * (this.heroNativeMode()?this.heroStarRatio(heroId,'attack'):starFactor) * breakFactor * talentFactor);
      let df = Math.round(def.def * lvFactor * (this.heroNativeMode()?this.heroStarRatio(heroId,'defense'):starFactor) * breakFactor * talentFactor);
      let spd = Math.round((def.spd || 60) + p.stars * 2 + (p.breakLv || 0) * 1.5);
      let crit = Math.min(75, Math.round((def.crit || 20) + Math.max(0, p.stars - 4) * 3 + (p.breakLv || 0)));
      const nativeCard=this.combatNativeMode()?this.heroCard(heroId):null;
      let rec=nativeCard?Math.round(nativeCard.resume+(p.lv-1)*nativeCard.resumeGrow):0,critDmg=0;

      // Bồi Dưỡng bonuses
      if (p.train) {
        hp += (p.train.hp || 0) * 12;
        atk += (p.train.atk || 0) * 6;
        df += (p.train.def || 0) * 4;
      }

      // Equipment + Cường Hóa + Phụ Linh + Ngọc
      const magicCounts={};
      this.equipmentSlots().forEach(slot => {
        const eqId = p.equip && p.equip[slot];
        const eq = eqId && this.findEquipment(eqId);
        if (eq && this.nativeMode()) {
          const v=this.nativeFlat([[eq.effectType,this.nativeValue(eq)]]);
          hp+=v.hp;atk+=v.atk;df+=v.def;spd+=v.spd;rec+=v.rec;
          const magic=this.gameData.nativeItemsR81.magic.find(x=>x.id===this.data.nativeMagic?.[eqId]);
          if(magic){const part=this.equipmentSlots().indexOf(slot)+1,mv=this.nativeFlat(magic.raw['magicEffect'+part]);hp+=mv.hp;atk+=mv.atk;df+=mv.def;spd+=mv.spd;rec+=mv.rec;magicCounts[magic.id]=(magicCounts[magic.id]||0)+1;}
        } else if (eq) {
          const elv = (p.eqLv && p.eqLv[slot]) || 1;
          const soul = (p.eqSoul && p.eqSoul[slot]) || 0;
          const mult = 1 + soul * 0.08;
          hp += Math.round((eq.hp + (elv - 1) * Math.round(eq.grow * 0.8)) * mult);
          atk += Math.round((eq.atk + (elv - 1) * eq.grow) * mult);
          df += Math.round((eq.def + (elv - 1) * Math.round(eq.grow * 0.3)) * mult);
          if (eq.spd) spd += eq.spd;
        }
        const gemId = p.eqGems && p.eqGems[slot];
        const gem = gemId && (gd.gems || []).find(g => g.id === gemId);
        if (gem && (!this.nativeMode()||eq)) {
          hp += gem.hp || 0;
          atk += gem.atk || 0;
          df += gem.def || 0;
          if(this.nativeMode()){spd+=gem.spd||0;rec+=gem.rec||0;}
        }
      });

      if(this.nativeMode()){
        const pct={16:0,17:0,18:0,19:0};
        for(const [id,count] of Object.entries(magicCounts)){const r=gd.nativeItemsR81.magic.find(x=>x.id===id).raw;for(let j=2;j<=Math.min(5,count);j++)for(const [code,val] of r['addition'+j]||[])if(code in pct)pct[code]+=val;}
        hp=Math.round(hp*(1+pct[16]));atk=Math.round(atk*(1+pct[17]));df=Math.round(df*(1+pct[18]));rec=Math.round(rec*(1+pct[19]));
      }
      // Bảo Vật (Trump)
      const tr = p.trump && (gd.trumps || []).find(t => t.id === p.trump);
      if (tr) {
        hp += tr.hp || 0;
        atk += tr.atk || 0;
        df += tr.def || 0;
        if(this.nativeMode()){spd+=tr.spd||0;rec+=tr.rec||0;}
      }

      // Linh Thú
      const ls = p.lingshou && (gd.lingshou || []).find(l => l.id === p.lingshou);
      if (ls) {
        const specMult = (ls.specialHeroes && ls.specialHeroes.includes(heroId)) ? 1.25 : 1.0;
        hp += Math.round((ls.hp || 0) * specMult);
        atk += Math.round((ls.atk || 0) * specMult);
        df += Math.round((ls.def || 0) * specMult);
        if(this.nativeMode()){spd+=ls.spd||0;rec+=ls.rec||0;}
      }

      // Active Duyên Phận Bonds & Leader Skill when in squad
      if (inSquad !== false && this.data.squad.includes(heroId)) {
        const bonds = this.getActiveBondsForHero(heroId);
        let hpPct = 0, atkPct = 0, defPct = 0;
        bonds.forEach(b => {
          hpPct += b.hpPct || 0;
          atkPct += b.atkPct || 0;
          defPct += b.defPct || 0;
        });
        // Leader Skill (+15% Công & +10% HP toàn đội)
        if(this.combatNativeMode()){
          const l=this.nativeLeader();if(l){if(l.effectType===16)hpPct+=l.effectValue*100;else if(l.effectType===17)atkPct+=l.effectValue*100;else if(l.effectType===18)defPct+=l.effectValue*100;else if(l.effectType===7)crit+=l.effectValue/10;else if(l.effectType===8)critDmg+=l.effectValue/100;}
        }else{atkPct+=15;hpPct+=10;}
        hp = Math.round(hp * (1 + hpPct / 100));
        atk = Math.round(atk * (1 + atkPct / 100));
        df = Math.round(df * (1 + defPct / 100));
      }

      const skillBonus = 1 + ((p.skillLv || 1) - 1) * 0.12;
      const power = Math.round((hp * 0.16 + atk * 1.45 + df * 0.9 + spd * 14 + crit * 35) * skillBonus);
      return { hp, atk, def: df, spd, crit, rec,critDmg,power, skillMultBonus: skillBonus };
    },

    computeSquadPower() {
      let total = 0;
      this.data.squad.forEach(id => {
        total += this.computeHeroStats(id, true).power;
      });
      total += (this.data.petLv || 10) * 650;
      return total;
    },

    buildSquadForBattle() {
      return this.data.squad.map(id => {
        const def = this.getHeroDef(id);
        const st = this.computeHeroStats(id, true);
        const prog = this.getHeroProg(id);
        return {
          id: def.id,
          roleId:this.data.journeyStarter?.id===id&&prog.stars===1?this.data.journeyStarter.role:id,
          name: def.name,
          elem: def.elem,
          hp: st.hp,
          atk: st.atk,
          def: st.def,
          spd: st.spd,
          crit: st.crit,rec:st.rec,critDmg:st.critDmg,
          hero: Object.assign({}, def, {
            nativeNormal:this.nativeSkill(id,false),nativeUltimate:this.nativeSkill(id,true),
            nativeMoraleMax:this.combatNativeMode()?this.gameData.nativeCombatR9.cardCombat[this.heroCard(id)?.id]?.moraleMax:null,
            skillMult: (def.skillMult || 1.35) * (st.skillMultBonus || 1),
            skillLv: prog.skillLv || 1,
          }),
        };
      });
    },

    addExp(amt) {
      const s = this.data;
      if(this.heroNativeMode()){
        const n=this.gameData.nativeHeroesR82;
        s.playerExp+=Math.max(0,amt);
        // Offline monotonic envelope of source thresholds; raw table unchanged.
        while(s.playerLv<150){
          const next=this.xpThreshold(s.playerLv+1);
          if(!Number.isFinite(next)||s.playerExp<next)break;
          s.playerLv++;s.food=Math.min(1000,s.food+10);
        }
        this.fillJourneyTeam();this.save();return;
      }
      s.playerExp += amt;
      let need = s.playerLv * 180;
      while (s.playerExp >= need && s.playerLv < 120) {
        s.playerExp -= need;
        s.playerLv++;
        s.food = this.isNormal() ? Math.min(1000, s.food + 10) : Math.min(s.maxFood + 30, s.food + 30);
        if (s.gm.autoLevel) {
          s.squad.forEach(id => {
            const p = this.getHeroProg(id);
            if (p.lv < s.playerLv) p.lv = s.playerLv;
          });
        }
        need = s.playerLv * 180;
      }
      this.save();
    },

    exportJson() {
      return JSON.stringify(this.data, null, 2);
    },

    importJson(str) {
      const parsed = JSON.parse(str);
      if (!parsed || !parsed.ownedHeroes) throw new Error('Dữ liệu save không hợp lệ!');
      this.data = this._merge(createProfile(this.gameData), parsed);
      this.data.profile = DEMO_SLOT ? 'demo' : (parsed.profile === 'normal' ? 'normal' : 'legacy');
      this._ensureIntegrity();
      this.save();
    },
  };

  global.MHGH_State = State;
})(window);
