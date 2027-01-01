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
    activityState(){
      if(!this.campaignNativeMode())return null;
      const d=this.data;
      return d.nativeActivity||(d.nativeActivity={version:1,essence81:0,beast101:0,reputation:0,daily:{},total:{},wins:{},drink:{},donate:{}});
    },
    activityDay(now=Date.now()){return new Date(now).toISOString().slice(0,10);},
    activityName(id){
      const k=String(id),n=this.gameData.nativeItemsR81,h=this.gameData.nativeHeroesR82;
      if(k==='31')return 'EXP tài khoản';
      if(this.r121MaterialNames()[k])return this.r121MaterialNames()[k];
      const item=this.nativeLevelRewardItem(k)||n?.equipment.find(x=>String(x.rawId)===k)||n?.trumps.find(x=>String(x.rawId)===k)||n?.lingshou.find(x=>String(x.rawId)===k)||n?.magic.find(x=>String(x.rawId)===k);
      if(item?.name)return item.name;
      if(n?.equipment2_piece[k])return 'Mảnh '+(n.trumps.find(x=>x.rawId===n.equipment2_piece[k].equipment2Id)?.name||k);
      if(n?.lingshou_piece[k])return 'Mảnh '+(n.lingshou.find(x=>x.rawId===n.lingshou_piece[k].lingshouId)?.name||k);
      return {"41":"Lương","61":"Võ Hồn","71":"Lượt Tỷ Võ","81":"Tinh Hoa","101":"Hồn Thú","2015":"Linh Dược","2016":"Tiên Dược","2017":"Thần Dược","2018":"Tỷ Võ Lệnh","3301":"Đá Nữ Oa","3408":"M.Thiên Lân","3411":"M.Kim Quy","3420":"M.Cửu Vỹ","4120":"Phiếu Bạc 2","4201":"Rương Đồng","4202":"Rương Bạc","4203":"Rương Vàng","4211":"Chìa Đồng","4212":"Chìa Bạc","4213":"Chìa Vàng","4227":"Túi Tiên Đan","22513":"Mảnh Đào","22515":"Mảnh Đào","22517":"Mảnh Đào","50220":"Túi Thần Đan","99011":"Thú Noãn","99012":"Thú Hồn","99013":"Thú Linh"}[k]||h?.materials[k]?.name||'ID '+k;
    },
    activityWallet(key){
      const a=this.activityState(),d=this.data;
      return key==='knb'?d.knb:key==='rice'?d.heroRice:key==='soul'?d.essence:key==='guild'?d.guild.contrib:(a?.[key]||0);
    },
    activityPay(key,amount){
      if(!this.campaignNativeMode()||!Number.isInteger(amount)||amount<0||this.activityWallet(key)<amount)return false;
      const a=this.activityState(),d=this.data;
      if(key==='knb')d.knb-=amount;else if(key==='rice')d.heroRice-=amount;else if(key==='soul')d.essence-=amount;else if(key==='guild')d.guild.contrib-=amount;else if(['essence81','beast101','reputation'].includes(key))a[key]-=amount;else return false;
      return true;
    },
    activityMarket(kind){
      if(!this.campaignNativeMode())return [];
      const n=this.gameData.nativeItemsR81,h=this.gameData.nativeHeroesR82;
      if(kind==='materials')return ['3006','3007','5004','3101','3102','3104','50220','4227'].map(id=>{const r=n.item_shop[id];return r&&r.buyType===3&&r.requireVipLevel<=1?{id,price:r.price,wallet:'knb',lv:r.requireLevel,daily:r.buyLimit,amount:1}:null;}).filter(Boolean);
      if(kind==='soul')return Object.entries(h.materials).filter(([id,r])=>r.buySoulNum>0).map(([id,r])=>({id,price:r.buySoulNum,wallet:'soul',lv:1,amount:1}));
      if(kind==='rare')return [{id:'100000',price:1500,wallet:'soul',lv:5,amount:1,adapter:true},{id:'4300',price:1000,wallet:'soul',lv:30,amount:1,adapter:true}];
      if(kind==='trump'||kind==='ling'){
        const table=kind==='trump'?n.equipment2_shop:n.lingshou_shop,items=kind==='trump'?n.trumps:n.lingshou,pieces=kind==='trump'?n.equipment2_piece:n.lingshou_piece;
        return Object.entries(table).filter(([id,r])=>r.sellPrice>0&&(pieces[id]||items.some(x=>String(x.rawId)===id))).map(([id,r])=>({id,price:r.sellPrice,wallet:kind==='trump'?'essence81':'beast101',lv:kind==='trump'?18:30,amount:1}));
      }
      if(kind==='arena')return Object.values(n.exchange_point).flatMap(r=>{const e=Object.entries(r.items||{});return e.length===1?[{id:String(r.id),item:e[0][0],price:r.point,wallet:'reputation',lv:r.requiredLv,daily:r.dailyCountCap,total:r.countCap,amount:e[0][1].value}]:[];});
      if(kind==='guild')return [["22513",30,1,1,2,0],["22515",60,1,3,2,0],["22517",120,1,5,2,0],["3301",10,20,2,0,10],["4120",10,1,1,0,0],["4201",15,1,1,5,0],["4202",25,1,2,5,0],["4203",75,1,3,5,0],["4211",30,1,1,5,0],["4212",50,1,2,5,0],["4213",150,1,3,5,0],["5003",3,22,2,0,0],["5004",750,23,3,5,0],["99011",10,20,2,50,0],["99012",30,30,3,30,0],["99013",100,40,4,15,0]].map(([id,price,lv,gl,daily,total])=>({id,price,wallet:'guild',lv:Math.max(21,lv),gl,daily,total,amount:1}));
      return [];
    },
    activityBuyQuote(kind,id,qty=1){
      if(!this.campaignNativeMode()||!Number.isInteger(qty)||qty<1||qty>10)return null;
      const r=this.activityMarket(kind).find(x=>x.id===String(id)),a=this.activityState(),d=this.data;
      if(!r||!(r.price>0)||d.playerLv<r.lv||(r.gl&&d.guild.lv<r.gl))return null;
      const key=kind+':'+r.id,day=this.activityDay(),count=a.daily[key]?.day===day?a.daily[key].count:0;
      if(r.daily>0&&count+qty>r.daily||r.total>0&&(a.total[key]||0)+qty>r.total)return null;
      const item=r.item||r.id,n=this.gameData.nativeItemsR81,box=n.item_box[item];
      if(box&&(!Object.keys(box.items||{}).length||box.requireKey>0||!['2015','2016','2017','2018','4227','50220'].includes(item)))return null;
      const eq=n.equipment.find(x=>String(x.rawId)===item),tr=n.trumps.find(x=>String(x.rawId)===item),ls=n.lingshou.find(x=>String(x.rawId)===item);
      if((eq||tr||ls)&&(qty!==1||r.amount!==1||(eq&&d.ownedEquip.includes(eq.id))||(tr&&d.ownedTrumps.includes(tr.id))||(ls&&d.ownedLingshou.includes(ls.id))))return null;
      if(this.activityWallet(r.wallet)<r.price*qty)return null;
      return {...r,item,qty,key,day,count,cost:r.price*qty};
    },
    buyNativeActivity(kind,id,qty=1){
      const q=this.activityBuyQuote(kind,id,qty);if(!q||!this.activityPay(q.wallet,q.cost))return false;
      const a=this.activityState(),reward=this.grantMissionItem(q.item,q.amount*qty);
      if(!reward){const d=this.data;if(q.wallet==='knb')d.knb+=q.cost;else if(q.wallet==='soul')d.essence+=q.cost;else if(q.wallet==='guild')d.guild.contrib+=q.cost;else a[q.wallet]+=q.cost;return false;}
      a.daily[q.key]={day:q.day,count:q.count+qty};a.total[q.key]=(a.total[q.key]||0)+qty;this.save();return reward;
    },
    canOpenNativeBox(id){
      if(!this.campaignNativeMode()||!['2015','2016','2017','2018','4227','50220'].includes(String(id)))return false;
      const b=this.gameData.nativeItemsR81.item_box[id];
      return !!(b&&this.lootCount(id)>0&&this.data.playerLv>=b.requireLevel&&Object.keys(b.items||{}).length&&!b.requireKey&&(!b.items[41]||this.data.food<1000));
    },
    openNativeBox(id){if(!this.canOpenNativeBox(id)||!this.consumeLoot(id,1))return false;const r=this.grantMissionRewards(this.gameData.nativeItemsR81.item_box[id].items).join(' · ');this.save();return r;},
    refineNativePiece(id,qty=1){
      if(!this.campaignNativeMode()||!Number.isInteger(qty)||qty<1||qty>10)return false;
      const n=this.gameData.nativeItemsR81,h=this.gameData.nativeHeroesR82,d=this.data,a=this.activityState(),row=h.card_piece[id],tr=n.equipment2_piece[id],ls=n.lingshou_piece[id];
      if(row?.changeSoulNum>0&&this.heroMaterialCount(id)>=qty){this.addHeroMaterial(id,-qty);d.essence+=row.changeSoulNum*qty;}
      else if(tr?.changePointNum>0&&this.consumeLoot(id,qty))a.essence81+=tr.changePointNum*qty;
      else if(ls?.changePointNum>0&&this.consumeLoot(id,qty))a.beast101+=ls.changePointNum*qty;
      else return false;
      this.save();return true;
    },
    activityDonate(id){
      if(!this.campaignNativeMode()||this.data.playerLv<21)return false;
      const r={1:{wallet:'rice',amount:6000,cap:5,xp:50},2:{wallet:'knb',amount:500,cap:5,xp:500},3:{wallet:'knb',amount:10000,cap:1,xp:10000}}[id];
      const a=this.activityState(),day=this.activityDay(),old=a.donate[id],count=old?.day===day?old.count:0;
      if(!r||count>=r.cap||!this.activityPay(r.wallet,r.amount))return false;
      const g=this.data.guild;g.exp=(Number.isFinite(g.exp)?g.exp:0)+r.xp;g.contrib+=r.xp; // contribution=XP offline convention
      const levels=[0,15000,69375,212500,528125,1173750,2353750,4440000,8088750,14237500,22780000,36448000];
      while(g.lv<levels.length&&g.exp>=levels[g.lv])g.lv++;
      a.donate[id]={day,count:count+1};this.save();return true;
    },
    claimActivityDrink(now=Date.now()){
      if(!this.campaignNativeMode()||this.data.playerLv<5)return false;
      const a=this.activityState(),dt=new Date(now),hour=dt.getHours(),slot=hour>=12&&hour<14?1:hour>=18&&hour<20?2:hour>=21&&hour<23?3:0,key=dt.getFullYear()+'-'+(dt.getMonth()+1)+'-'+dt.getDate()+':'+slot;
      if(!slot||a.drink[key]||this.data.food>=1000)return false;
      a.drink[key]=true;this.grantMissionItem(41,50);this.save();return true;
    },
    // R18 final: an offline post-campaign XP contract, not a native drop rate.
    r18PostCampaignXP(){
      if(!this.campaignNativeMode())return 0;
      const d=this.data,c=this.gameData.nativeCampaignR10;
      if(d.playerLv<90||d.playerLv>=120||!Object.keys(c.missions).every(id=>d.nativeCampaign.stars[id]>0))return 0;
      const cap=this.xpThreshold(120),base=this.xpThreshold(90);
      if(!Number.isFinite(cap)||!Number.isFinite(base))return 0;
      return Math.max(0,Math.min(Math.ceil((cap-base)/50),cap-d.playerExp));
    },
    activitySupplyOffers(){
      if(!this.campaignNativeMode())return [];
      const h=this.gameData.nativeHeroesR82,n=this.gameData.nativeItemsR81;
      const result=[{id:'11',lv:18,count:1,source:'Tu luyện — tiếp tế Gạo offline'},{id:'5004',lv:23,count:1,source:'Đột phá — tiếp tế Thần Đan offline'},{id:'100000',lv:5,count:1,source:'Sự kiện chỉ định'},{id:'5006',lv:30,count:2,source:'Vật phẩm sự kiện'},{id:'4298',lv:30,count:2,source:'Sự kiện / liên server'},{id:'4300',lv:30,count:2,source:'Sự kiện / liên server'},{id:'4299',lv:50,count:1,source:'Sự kiện đặc biệt'},{id:'4302',lv:50,count:1,source:'Sự kiện'},{id:'4303',lv:50,count:1,source:'Sự kiện'},{id:'4304',lv:50,count:1,source:'Sự kiện'}];
      for(const [id,row] of Object.entries(h.materials))if(h.card_piece[id]&&/sự kiện/i.test(row.source||'')&&!(row.buySoulNum>0))result.push({id,lv:30,count:1,source:row.source});
      for(const [id,source] of [['3408','Sự kiện'],['3411','Sự kiện'],['3420','Cấm Địa Bang Hội']])if(n.pets.some(x=>String(x.pieceId)===id&&this.gameData.petSkins.some(sk=>sk.id===x.resID2)&&this.gameData.roles[x.resID2]?.actions?.standby))result.push({id,lv:30,count:5,source});
      for(const [id,row] of Object.entries(n.equipment2_piece))if(!n.equipment2_shop[id]&&!n.equipment2_shop[row.equipment2Id]&&row.requireNum>0&&n.trumps.some(x=>x.rawId===row.equipment2Id))result.push({id,lv:18,count:1,source:'Bảo vật — bổ sung offline'});
      for(const [id,row] of Object.entries(n.lingshou_piece))if(!n.lingshou_shop[id]&&!n.lingshou_shop[row.lingshouId]&&row.requireNum>0&&n.lingshou.some(x=>x.rawId===row.lingshouId))result.push({id,lv:30,count:1,source:'Linh thú — bổ sung offline'});
      for(const id of Object.keys(this.r121MaterialNames()))if(!result.some(x=>x.id===id))result.push({id,lv:id.startsWith('68')?30:21,count:id==='99013'?1:id==='3301'?10:5,source:id.startsWith('68')?'Sự kiện — tiếp tế offline':'Cấm Địa Bang Hội — tiếp tế offline'});
      if(this.r18PostCampaignXP()>0)result.unshift({id:'31',lv:90,count:1,source:'Hậu Giang Hồ — EXP tài khoản offline (đã vượt 619 ải, đến cấp 120)'});
      return result.filter(r=>['11','5004','31'].includes(r.id)||this.r121MaterialNames()[r.id]||h.materials[r.id]||n.equipment2_piece[r.id]||n.lingshou_piece[r.id]||n.pets.some(p=>String(p.pieceId)===r.id));
    },
    r18TrainingYield(item,mid){
      const c=this.gameData.nativeCampaignR10,h=this.gameData.nativeHeroesR82,m=c.missions[mid];
      if(!m||!['11','5004'].includes(String(item)))return null;
      // Explicit offline pacing: one paid victory provides 1/50 of a
      // single hero's cumulative investment at the next campaign level band.
      // Original source XP, costs, drop tables and existing supplies stay unchanged.
      const next=c.chapters[m.chapter],allDone=Object.keys(c.missions).every(id=>this.data.nativeCampaign.stars[id]>0);
      const cap=next?Math.max(...next.part.flatMap(hid=>c.hubs[hid].missions.map(id=>c.missions[id].requireLevel))):(allDone?120:90);
      if(String(item)==='11')return Math.max(1,Math.floor(h.card_level[cap].xp*h.settings.advSwallowSoulMod/50));
      const adv=[8,16,24,32,40,50,60][m.chapter-1];
      const total=Object.values(h.card_advance_level).filter(row=>row.advLevel<=adv).reduce((sum,row)=>sum+(row.requireItems?.[5004]?.value||0),0);
      return Math.max(1,Math.floor(total/50));
    },
    r13SupplyCount(offer,mid){
      const m=this.gameData.nativeCampaignR10.missions[mid];if(!m)return offer.count;
      if(String(offer.id)==='31')return this.r18PostCampaignXP();
      const trainingYield=this.r18TrainingYield(offer.id,mid);if(trainingYield!==null)return trainingYield;
      const training=['3301','3302','3303','3304','3305','4305','4306','4307','4308','4309','99011','99012','99013','68001','68002','68003','68004','68005','3020','50264','50265','50266','50267','5006'];
      return offer.count*(training.includes(String(offer.id))?Math.pow(2,Math.max(0,Math.min(6,m.chapter-1))):1);
    },
    activitySupplyMission(){
      if(!this.campaignNativeMode())return null;
      const n=this.gameData.nativeCampaignR10,p=this.data.nativeCampaign;
      return Object.values(n.missions).filter(x=>p.stars[x.id]===3&&!this.nativeMissionAccess(x.id)&&this.data.food>=x.energy+10).sort((a,b)=>b.chapter-a.chapter||b.hubIndex-a.hubIndex||b.missionIndex-a.missionIndex)[0]||null;
    },
    activitySpendSupply(item,mid){
      this.refreshFood();const q=this.activitySupplyOffers().find(x=>x.id===String(item)),m=this.activitySupplyMission();
      if(!q||!m||m.id!==Number(mid)||this.data.playerLv<q.lv)return 'Chưa mở nguồn tiếp tế hoặc ải đã đổi';
      this.refreshFood();if(this.data.food<m.energy+10)return 'Cần '+(m.energy+10)+' Lương';
      const err=this.spendNativeMission(mid);if(err)return err;this.data.food-=10;this.save();return '';
    },
    activityWinSupply(item,mid){
      const r=this.activitySupplyOffers().find(x=>x.id===String(item));if(!r||this.data.playerLv<r.lv)return '';
      const a=this.activityState();a.wins.supply=(a.wins.supply||0)+1;
      const reward=this.grantMissionItem(r.id,this.r13SupplyCount(r,mid));this.save();return reward+' (tiếp tế offline)';
    },
    spendActivityBattle(mode,stage){
      if(!this.campaignNativeMode()||!['tower','arena'].includes(mode))return '';
      const d=this.data,a=this.activityState(),day=this.activityDay();
      if(d.playerLv<this.gate(mode))return 'Chưa mở hoạt động';
      if(mode==='tower'&&stage?.nativeTowerFloor!==d.towerFloor)return 'Tầng này đã hoàn thành';
      const key='battle:'+mode,old=a.daily[key],count=old?.day===day?old.count:0;
      if(count>=5)return 'Hết 5 lượt hoạt động hôm nay (offline UTC)';
      this.refreshFood();if(d.food<5)return 'Cần 5 Lương';
      if(d.food>=d.maxFood)d.foodClock=Date.now();
      d.food-=5;a.daily[key]={day,count:count+1};this.save();return '';
    },
    activityWinBattle(mode){
      if(!this.campaignNativeMode())return '';
      const a=this.activityState();a.wins[mode]=(a.wins[mode]||0)+1;
      if(mode==='tower'){a.essence81+=1000;this.save();return '+1.000 Tinh Hoa (offline)';}
      if(mode==='arena'){a.reputation+=2500;a.beast101+=900;this.save();return '+2.500 Danh Vọng · +900 Hồn Thú (offline)';}
      return '';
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
      else if(id==='41'){count=Math.min(count,Math.max(0,1000-d.food));if(!count)return '';d.food+=count;}
      else if(['61','62','63','64','65','66'].includes(id))d.essence+=count;
      else if(id==='81')this.activityState().essence81+=count;
      else if(id==='101')this.activityState().beast101+=count;
      else if(id==='5003')d.trainDan+=count;
      else if(id==='5004')d.breakStone+=count;
      else if(ni.materials[id])d.nativeMaterials[id]=(d.nativeMaterials[id]||0)+count;
      else if(nh.materials[id]||nh.card_piece[id])this.addHeroMaterial(id,count);
      else{
        const e=ni.equipment.find(x=>String(x.rawId)===id);
        if(e&&!d.ownedEquip.includes(e.id)){d.ownedEquip.push(e.id);d.nativeGearLevels[e.id]=0;count=1;}
        else if(e)return ''; // existing one-per-ID inventory rule, no invented conversion
        else if(ni.gems.some(x=>String(x.rawId)===id)){for(let j=0;j<count;j++)this.addNativeGem('gem_'+id);}
        else if(this.gameData.trumps.some(x=>x.id==='tr_'+id)){if(!d.ownedTrumps.includes('tr_'+id))d.ownedTrumps.push('tr_'+id);else return '';}
        else if(this.gameData.lingshou.some(x=>x.id==='ls_'+id)){if(!d.ownedLingshou.includes('ls_'+id))d.ownedLingshou.push('ls_'+id);else return '';}
        else if(this.nativeLevelRewardItem(id)||ni.item_box[id]||this.activityName(id)!=='ID '+id||ni.magic.some(x=>String(x.rawId)===id)||ni.equipment2_piece[id]||ni.lingshou_piece[id]||ni.pets.some(x=>String(x.pieceId)===id))d.nativeCampaign.loot[id]=(d.nativeCampaign.loot[id]||0)+count;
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
    r12AttributeCodes(){return [1,2,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,28];},
    awakeningState(id){
      const p=this.getHeroProg(id);
      return p.nativeAwake||{stage:1,xp:0,fail:0,completed:0};
    },
    awakeningEffects(id){
      if(!this.combatNativeMode())return [];
      const c=this.heroCard(id),q=this.awakeningState(id);
      return (this.gameData.nativeHeroesR82.card_awaken[c?.cid]?.star||[]).filter(x=>x[0]<=q.completed&&this.r12AttributeCodes().includes(x[1])).map(x=>[x[1],x[2]]);
    },
    awakeningQuote(id){
      if(!this.combatNativeMode()||!this.data.ownedHeroes.includes(id))return null;
      const n=this.gameData.nativeHeroesR82,c=this.heroCard(id),p=this.getHeroProg(id),q=this.awakeningState(id),r=n.card_awaken_star[q.stage];
      if(!c||!r||this.data.playerLv<n.settings.CardAwakenRequireLevel||p.stars<=n.settings.CardAwakenRequireCardStarLevel||q.completed===9)return null;
      const effects=(n.card_awaken[c.cid]?.star||[]).filter(x=>x[0]===q.stage);
      if(!effects.length||effects.some(x=>!this.r12AttributeCodes().includes(x[1])||!Number.isFinite(x[2])))return null;
      const piece=String(c.breakPieceId);
      if(!(c.breakPieceId>0)||!n.materials[piece])return null;
      const advance=q.xp>=r.xpMax;
      if(advance&&!r.isUpgrade)return null;
      const materials=advance?Object.fromEntries(r.upgradeMaterials||[]):{};
      materials[piece]=(materials[piece]||0)+(advance?r.upgradePieces:r.singlePiece);
      return {stage:q.stage,advance,materials,gold:advance?0:r.silver,rice:advance?r.upgradeSoul:0,xp:r.singleXP,max:r.xpMax,chance:advance?Math.min(1,r.upgradeSuccess+q.fail*r.upgradeFailAdd):1,effects};
    },
    awakenNative(id){
      const q=this.awakeningQuote(id),d=this.data;
      if(!q||d.gold<q.gold||d.heroRice<q.rice||!this.heroCanPay(q.materials))return null;
      const p=this.getHeroProg(id),v={...this.awakeningState(id)};
      this.heroPay(q.materials);d.gold-=q.gold;d.heroRice-=q.rice;
      // Local deterministic XP increment. Native server early-completion RNG is not recovered.
      // Breakthrough uses displayed probability + failure increments as explicit local RNG.
      let success=true;
      if(q.advance){success=Math.random()<q.chance;if(success){v.stage++;v.xp=0;v.fail=0;}else v.fail++;}
      else{v.xp=Math.min(q.max,v.xp+q.xp);if(v.xp===q.max)v.completed=v.stage;}
      p.nativeAwake=v;this.save();return {success,...v};
    },
    r12ItemEffects(id,inSquad){
      const gd=this.gameData,p=this.getHeroProg(id),out=[];
      const tr=gd.trumps.find(x=>x.id===p.trump),ls=gd.lingshou.find(x=>x.id===p.lingshou);
      out.push(...this.r122Affinity(id));
      // R11 already adds flat codes. Use only the remaining known codes here.
      for(const row of [...this.r121Rows('trump',p.trump),...this.r121Rows('lingshou',p.lingshou)])if(![1,2,3,4,6].includes(row[0]))out.push([row[0],row[1]]);
      for(const slot of this.equipmentSlots()){
        const eq=this.findEquipment(p.equip?.[slot]),gem=gd.gems.find(x=>x.id===p.eqGems?.[slot]);
        if(eq&&gem&&!([1,2,3,4,6].includes(gem.raw.effectType)))out.push([gem.raw.effectType,gem.raw.effectValue]);
      }
      // Formation effect position is 1-based; the exact owner-to-team propagation
      // from the native server is not exposed. Offline: affect matching squad slot,
      // each owned/equipped animal at most once, base (breakthrough 0) only.
      if(inSquad!==false&&this.data.squad.includes(id)){
        const pos=this.data.squad.indexOf(id)+1,seen=new Set();
        for(const owner of this.data.squad){
          const key=this.getHeroProg(owner).lingshou;if(!key||seen.has(key)||!this.data.ownedLingshou.includes(key))continue;seen.add(key);
          const animal=gd.lingshou.find(x=>x.id===key);
          for(const row of animal?.nativeRaw?.formationEffect||[])if(row[0]===pos)out.push([row[1],row[2]+(row[3]||0)*this.r121Progress(key).breakLv]);
        }
      }
      return out;
    },
    r121Item(kind,id){
      if(!this.combatNativeMode()||!['trump','lingshou'].includes(kind))return null;
      return this.gameData.nativeItemsR81[kind==='trump'?'trumps':'lingshou'].find(x=>x.id===id)||null;
    },
    r121Owned(kind){return this.data[kind==='trump'?'ownedTrumps':'ownedLingshou']||[];},
    r121Progress(id){return this.data.nativeCollectibleProgress?.[id]||{xp:0,breakLv:0,fail:0};},
    r121Cap(kind,id){
      const p=this.r121Progress(id),n=this.gameData.nativeItemsR81;
      return kind==='trump'?(n.equipment2_star[p.star||0]?.maxLevel||20):(n.lingshou_upgrade[p.breakLv+1]?.requireLevel||100);
    },
    r121Level(kind,id,xp=null){
      const item=this.r121Item(kind,id);if(!item)return 0;
      const table=this.gameData.nativeItemsR81[kind==='trump'?'equipment2_level':'lingshou_level'];
      const v=xp??this.r121Progress(id).xp;let lv=0;
      while(lv<this.r121Cap(kind,id)&&Number.isFinite(table[lv+1]?.['xp'+item.color])&&v>=table[lv+1]['xp'+item.color])lv++;
      return lv;
    },
    r121Rows(kind,id){
      const item=this.r121Item(kind,id);if(!item)return [];
      const lv=this.r121Level(kind,id);
      return (kind==='trump'?item.raw.baseEffectID:item.raw.baseEffect).map(([code,base,grow])=>[code,base+(grow||0)*lv]);
    },
    r121FeedQuote(kind,id,fodder){
      const target=this.r121Item(kind,id),feed=this.r121Item(kind,fodder),owned=this.r121Owned(kind);
      if(!target||!feed||id===fodder||!owned.includes(id)||!owned.includes(fodder)||this.data.ownedHeroes.some(h=>this.getHeroProg(h)[kind]===fodder))return null;
      const fp=this.r121Progress(fodder);if(fp.breakLv||fp.star)return null;
      const rows=kind==='trump'?target.raw.baseEffectID:target.raw.baseEffect;
      if(!rows.some(x=>this.r12AttributeCodes().includes(x[0])&&x[2]>0))return null;
      const p=this.r121Progress(id),lv=this.r121Level(kind,id),cap=this.r121Cap(kind,id);
      const table=this.gameData.nativeItemsR81[kind==='trump'?'equipment2_level':'lingshou_level'];
      const gain=feed.raw.swallowExp+fp.xp;
      if(lv>=cap||!Number.isFinite(table[lv+1]?.['xp'+target.color])||!Number.isFinite(gain)||gain<=0)return null;
      return {gain,level:lv,next:this.r121Level(kind,id,p.xp+gain),overflow:Math.max(0,p.xp+gain-(table[cap]?.['xp'+target.color]??Infinity))};
    },
    r121Feed(kind,id,fodder){
      const q=this.r121FeedQuote(kind,id,fodder);if(!q)return false;
      const d=this.data,bag=kind==='trump'?'ownedTrumps':'ownedLingshou';
      d.nativeCollectibleProgress=d.nativeCollectibleProgress||{};
      d.nativeCollectibleProgress[id]={...this.r121Progress(id),xp:this.r121Progress(id).xp+q.gain};
      d[bag]=d[bag].filter(x=>x!==fodder);delete d.nativeCollectibleProgress[fodder];this.save();return true;
    },
    r121MaterialNames(){return {'3301':'Đá Nữ Oa','3302':'Dị Linh','3303':'Yêu Linh','3304':'Ma Linh','3305':'Quỷ Linh','4305':'Thủy Linh','4306':'Hỏa Linh','4307':'Lôi Linh','4308':'Ám Linh','4309':'Tử Linh','3020':'Hòa Thị Bích','50264':'Huyền Tinh','50265':'Lam Thủy Tinh','50266':'Tử Thủy Tinh','50267':'Xích Thủy Tinh','99011':'Thú Noãn','99012':'Thú Hồn','99013':'Thú Linh','68001':'Lục Cốt','68002':'Lam Cốt','68003':'Tử Cốt','68004':'Hoàng Cốt','68005':'Xích Cốt'};},
    r121Count(id){return this.lootCount(id)+(this.data.nativeMaterials?.[id]||0)+(this.data.heroMaterials?.[id]||0);},
    r121Consume(id,count){
      if(!Number.isInteger(count)||count<=0||this.r121Count(id)<count)return false;
      let left=count;for(const bag of [this.data.nativeCampaign.loot,this.data.nativeMaterials,this.data.heroMaterials]){const take=Math.min(bag[id]||0,left);if(take)bag[id]-=take;left-=take;}return left===0;
    },
    r121LingQuote(id){
      const item=this.r121Item('lingshou',id),p=this.r121Progress(id),row=this.gameData.nativeItemsR81.lingshou_upgrade[p.breakLv+1],recipe=item&&this.nativeCollectibleQuote('lingshou',id);
      if(!item||!this.r121Owned('lingshou').includes(id)||!row||!recipe||this.r121Level('lingshou',id)<row.requireLevel||!item.raw.formationEffect.some(x=>this.r12AttributeCodes().includes(x[1])&&x[3]>0))return null;
      const materials=row['materials'+item.color]?.map(([k,v])=>[String(k===-1?recipe.piece:k),v]);
      const gold=row.silver.find(x=>x[0]===item.color)?.[1],chance=Math.min(1,row.baseChance[item.color].value+p.fail*row.addChance[item.color].value);
      return materials&&Number.isFinite(gold)?{materials,gold,chance}:null;
    },
    r121LingBreak(id){
      const q=this.r121LingQuote(id),d=this.data;if(!q||d.gold<q.gold||q.materials.some(([k,v])=>this.r121Count(k)<v))return null;
      for(const [k,v] of q.materials)this.r121Consume(k,v);d.gold-=q.gold;
      const p={...this.r121Progress(id)},success=Math.random()<q.chance;if(success){p.breakLv++;p.fail=0;}else p.fail++;
      d.nativeCollectibleProgress=d.nativeCollectibleProgress||{};d.nativeCollectibleProgress[id]=p;this.save();return success;
    },
    r122Profession(cardId){
      const groups=["141-145,171-175,186-190,216-220,266-270,346-350,361-365,561-565,606-610,641-645,776-780,1141-1145,1171-1175,1186-1190,1216-1220,1266-1270,1346-1350,1361-1365,1561-1565,1606-1610,1641-1645,1776-1780,2001,3001-3005,5041-5045,5126-5130,6041-6045,6126-6130","106-110,116-130,136-140,151-155,166-170,181-185,206-210,226-240,256-265,271-275,286-290,296-300,311-315,321-345,356-360,371-396,405-416,421-432,437-521,571-575,581-585,601-605,646-660,666-725,751-755,761-765,781-785,791-795,801-820,826-835,841-850,871-875,881-885,891-895,901-910,921-930,951-955,961-965,971-975,981-990,1001-1002,1004-1006,1106-1110,1116-1130,1136-1140,1151-1155,1166-1170,1181-1185,1206-1210,1226-1240,1256-1265,1271-1275,1286-1290,1296-1300,1311-1315,1321-1345,1356-1360,1371-1380,1571-1575,1581-1585,1601-1605,1646-1660,1666-1725,1751-1755,1761-1765,1781-1785,1791-1795,1801-1820,1826-1835,1841-1850,1871-1875,1881-1885,1891-1895,1901-1910,1921-1930,1951-1955,1961-1965,1971-1975,1981-1990,5001-5005,5011-5015,5026-5035,5046-5075,5081-5085,5091-5095,5101-5105,5121-5125,5156-5160,6001-6005,6011-6015,6026-6035,6046-6075,6081-6085,6091-6095,6101-6105,6121-6125,6156-6160","146-150,156-165,191-195,221-225,276-280,291-295,301-305,316-320,351-355,401-404,566-570,611-615,661-665,771-775,786-790,796-800,886-890,946-950,966-970,976-980,1003,1146-1150,1156-1165,1191-1195,1221-1225,1276-1280,1291-1295,1301-1305,1316-1320,1351-1355,1566-1570,1611-1615,1661-1665,1771-1775,1786-1790,1796-1800,1886-1890,1946-1950,1966-1970,1976-1980,5006-5010,5016-5025,5036-5040,5076-5080,5096-5100,5111-5115,5131-5135,5141-5145,6006-6010,6016-6025,6036-6040,6076-6080,6096-6100,6111-6115,6131-6135,6141-6145","201-205,251-255,281-285,397-400,417-420,596-600,726-730,856-860,1201-1205,1251-1255,1281-1285,1596-1600,1726-1730,1856-1860,5151-5155,6151-6155","101-105,111-115,131-135,176-180,196-200,211-215,241-250,306-310,366-370,433-436,531-535,551-560,586-590,631-635,731-750,756-760,766-770,821-825,836-840,851-855,861-870,876-880,896-900,911-920,931-945,956-960,991-1000,1101-1105,1111-1115,1131-1135,1176-1180,1196-1200,1211-1215,1241-1250,1306-1310,1366-1370,1531-1535,1551-1560,1586-1590,1631-1635,1731-1750,1756-1760,1766-1770,1821-1825,1836-1840,1851-1855,1861-1870,1876-1880,1896-1900,1911-1920,1931-1945,1956-1960,1991-2000,5086-5090,5106-5110,5116-5120,5136-5140,5146-5150,6086-6090,6106-6110,6116-6120,6136-6140,6146-6150"];
      return groups.findIndex(g=>g.split(',').some(r=>{const [a,b]=r.split('-').map(Number);return cardId>=a&&cardId<=(b??a); }))+1;
    },
    r122Affinity(id){
      const c=this.heroCard(id),p=this.getHeroProg(id),tr=this.r121Item('trump',p.trump);if(!c||!tr||!this.r121Owned('trump').includes(tr.id))return [];
      const a={101:[[8023,23,60]],102:[[8023,23,120],[8078,17,.2]],103:[[8023,23,180],[8078,17,.4],[8079,20,.02]],104:[[8023,23,240],[8078,17,.6],[8079,20,.03],[8117,17,.6]],105:[[8023,23,300],[8078,17,1],[8079,20,.04],[8117,17,1.2],[8215,20,.06]],1001:[[8042,17,.2],[8050,18,.2],[8071,16,.2]],1002:[[8030,17,.2],[8046,18,.2],[8062,16,.2]],1003:[[8033,17,.2],[8052,18,.2],[8063,16,.2]]};
      const exact=a[c.id]||(c.id>=1101&&c.id<=1105?a[105]:[]);return exact.filter(x=>x[0]===tr.rawId).map(x=>x.slice(1));
    },
    r122TrumpQuote(id){
      const item=this.r121Item('trump',id),p=this.r121Progress(id),n=this.gameData.nativeItemsR81,recipe=item&&this.nativeCollectibleQuote('trump',id);
      const row=n.equipment2_star[(p.star||0)+1];if(!item||!recipe||!row||row.newRandomAttr!==0||!this.r121Owned('trump').includes(id)||this.r121Level('trump',id)<this.r121Cap('trump',id))return null;
      const materials=Object.entries(row.materials).map(([k,v])=>[k==='-1'?String(recipe.piece):k,v.value]);
      return {materials,gold:row.silver,point:row.point,chance:Math.min(1,(row.chance+(p.starFail||0)*row.chanceAddon)/1000)};
    },
    r122TrumpStar(id){
      const q=this.r122TrumpQuote(id),d=this.data;if(!q||d.gold<q.gold||this.activityWallet('essence81')<q.point||q.materials.some(([k,v])=>this.r121Count(k)<v))return null;
      for(const [k,v] of q.materials)this.r121Consume(k,v);d.gold-=q.gold;this.activityPay('essence81',q.point);
      const p={...this.r121Progress(id)},ok=Math.random()<q.chance;if(ok){p.star=(p.star||0)+1;p.starFail=0;}else p.starFail=(p.starFail||0)+1;
      d.nativeCollectibleProgress=d.nativeCollectibleProgress||{};d.nativeCollectibleProgress[id]=p;this.save();return ok;
    },
    r121PetState(){return this.data.nativePetProgress||{star:1,xp:0,active:40001};},
    r122PetRows(){return [[20,5,30000,2,3302,10,2000,100],[40,20,100000,20,3303,10,2300,115],[60,35,270000,100,3304,10,2645,132],[77,50,600000,400,3305,10,3042,152],[80,65,823000,1000,4305,50,3498,175],[85,80,1118000,1900,4306,100,3869,193.5],[90,85,1395000,3100,4307,200,4268,213.5],[95,90,1680000,4600,4308,500,4667,233.5],[100,95,1950000,6500,4309,1000,5066,253.5],[0,100,2200000,0,0,0,5465,273.5]];},
    r121PetLevel(xp=null){
      const n=this.gameData.nativeHeroesR82,p=this.r121PetState(),v=xp??p.xp;let lv=1;
      while(lv<Math.min(100,this.data.playerLv)&&Number.isFinite(n.card_level[lv+1]?.xp)&&v>=n.card_level[lv+1].xp)lv++;
      return lv;
    },
    r121PetSkillIds(){return [40001,40002,40003,40005,40006,40007,40010];},
    r121PetSelect(id){
      if(!this.combatNativeMode()||!this.r121PetSkillIds().includes(id)||id>40000+this.r121PetState().star)return false;
      this.data.nativePetProgress={...this.r121PetState(),active:id};this.data.nativePetMode='native';this.save();return true;
    },
    r122PetSkin(){return this.gameData.nativeItemsR81.pets.find(x=>x.resID2===this.data.petSkinId);},
    r122Slots(){return Math.min(10,this.r122PetSkin()?.position?.[this.r121PetState().star]?.value||0);},
    r122PassivePool(){const n=this.gameData.nativeCombatR9;return Object.values(n.petPassive).filter(x=>[1,3].includes(x.type)&&x.effectType===4&&n.buffs[x.buffId]?.buffType===1&&[7,8,9,10,11,12,13,15,16,17,18].includes(n.buffs[x.buffId].effectType));},
    r122PassiveCost(){return this.r121PetState().refreshDay===this.activityDay()?50:0;},
    r122Refresh(slot){
      if(!this.combatNativeMode()||!Number.isInteger(slot)||slot<0||slot>=this.r122Slots())return false;
      const p=this.r121PetState(),skills=[...(p.passives||[])],pool=this.r122PassivePool().filter(x=>!skills.includes(x.id)),cost=this.r122PassiveCost();
      if(!pool.length||this.data.knb<cost)return false;
      // Server distribution unknown: explicit uniform offline roll, no duplicates, no paid no-op.
      const row=pool[Math.floor(Math.random()*pool.length)];this.data.knb-=cost;skills[slot]=row.id;
      this.data.nativePetProgress={...p,passives:skills,refreshDay:this.activityDay()};this.data.nativePetMode='native';this.save();return row;
    },
    r121PetConfig(){
      if(!this.combatNativeMode()||!['native','heal'].includes(this.data.nativePetMode))return null;
      const p=this.r121PetState(),row=this.r122PetRows()[p.star-1],skin=this.r122PetSkin();
      const id=this.data.nativePetMode==='heal'?40001:p.active;
      return {id:this.r121PetSkillIds().includes(id)?id:40001,rec:row[6]+Math.max(0,this.r121PetLevel()-1)*row[7],passives:(p.passives||[]).slice(0,this.r122Slots()).filter(Boolean),skin};
    },
    r13PetFeedQuote(id,qty=1){
      const p=this.r121PetState(),unit=({'99011':100,'99012':300,'99013':1000})[id],cap=this.gameData.nativeHeroesR82.card_level[Math.min(100,this.data.playerLv)]?.xp;
      if(!this.combatNativeMode()||!unit||!Number.isFinite(cap)||p.xp>=cap||!Number.isInteger(qty)||qty<1||qty>100)return null;
      const count=Math.min(qty,this.r121Count(id),Math.ceil((cap-p.xp)/unit));
      if(count<1)return null;
      return {count,gain:count*unit,overflow:Math.max(0,p.xp+count*unit-cap)};
    },
    r121PetFeed(id,qty=1){
      const p=this.r121PetState(),q=this.r13PetFeedQuote(id,qty);
      if(!q||!this.r121Consume(id,q.count))return false;
      this.data.nativePetProgress={...p,xp:p.xp+q.gain};this.save();return true;
    },
    r121PetStarQuote(){
      if(!this.combatNativeMode())return null;const p=this.r121PetState(),row=this.r122PetRows()[p.star-1];
      if(!row||p.star>=10||this.r121PetLevel()<row[0]||this.data.playerLv<row[1])return null;
      return {rice:row[2],materials:[['3301',row[3]],[String(row[4]),row[5]]]};
    },
    r121PetStar(){
      const q=this.r121PetStarQuote(),d=this.data;if(!q||d.heroRice<q.rice||q.materials.some(([k,v])=>this.r121Count(k)<v))return false;
      for(const [k,v] of q.materials)this.r121Consume(k,v);d.heroRice-=q.rice;
      const p=this.r121PetState(),next=40001+p.star;d.nativePetProgress={...p,star:p.star+1,active:this.r121PetSkillIds().includes(next)?next:p.active};d.nativePetMode='native';this.save();return true;
    },
    nativePetHealMode(){return !!this.r121PetConfig();},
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
    // R18: exact consecutive native quotes, no discount or automatic spending.
    heroLevelBatchQuote(id,limit=1) {
      if(!this.heroNativeMode()||!this.data.ownedHeroes.includes(id)||!Number.isInteger(limit)||limit<1||limit>120)return null;
      const p=this.getHeroProg(id),n=this.gameData.nativeHeroesR82,cap=this.levelCap('cardLevelLimit');
      let lv=p.lv,xp=p.nativeXP,cost=0,count=0;
      while(lv<cap&&count<limit){
        const next=n.card_level[lv+1]?.xp,delta=next-xp,price=Math.round(delta*n.settings.advSwallowSoulMod);
        if(!Number.isFinite(delta)||delta<=0||!Number.isSafeInteger(price)||price<=0||cost+price>this.data.heroRice)break;
        cost+=price;xp=next;lv++;count++;
      }
      return count?{count,cost,xp,level:lv}:null;
    },
    heroLevelNative(id,limit=1) {
      const q=this.heroLevelBatchQuote(id,limit);if(!q)return false;
      const p=this.getHeroProg(id);this.data.heroRice-=q.cost;p.lv=q.level;p.nativeXP=q.xp;this.save();return true;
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
        gd[key]=n[key].map(item=>{const old=previous.find(x=>x.id===item.id);return {...old,id:item.id,...this.nativeFlat(item.raw[field]),name:item.name,icon:item.icon,rarity:old?.rarity||'Native',legacyDirect:!!old,nativeRaw:item.raw,desc:item.description+' · '+item.sourceHint+' · Thuộc tính số và vị trí đã hỗ trợ; duyên riêng HOLD',specialHeroes:[]};});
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
      this.activityState();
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

      const nativeCombat=nativeCard?gd.nativeCombatR9.cardCombat[nativeCard.id]:null;
      let hit=nativeCombat?(nativeCombat.MingZhong??1000)/1000:1,dodge=(nativeCombat?.ShanBi||0)/1000,anti=(nativeCombat?.KangBao||0)/1000,abs=nativeCombat?.JuiDuiShangHai||0,reduce=(nativeCombat?.ShangHaiJianMian||0)/100,damageAdd=0;
      if(nativeCard){crit=(nativeCard.critRate||0)/10;critDmg=(nativeCard.critGrow||0)/100;}
      const r12Base={hp,atk,df,rec,spd};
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
        const v=this.combatNativeMode()?this.nativeFlat(this.r121Rows('trump',tr.id)):tr;
        hp+=v.hp||0;atk+=v.atk||0;df+=v.def||0;
        if(this.nativeMode()){spd+=v.spd||0;rec+=v.rec||0;}
      }

      // Linh Thú
      const ls = p.lingshou && (gd.lingshou || []).find(l => l.id === p.lingshou);
      if (ls) {
        const specMult = (ls.specialHeroes && ls.specialHeroes.includes(heroId)) ? 1.25 : 1.0;
        const v=this.combatNativeMode()?this.nativeFlat(this.r121Rows('lingshou',ls.id)):ls;
        hp+=Math.round((v.hp||0)*specMult);atk+=Math.round((v.atk||0)*specMult);df+=Math.round((v.def||0)*specMult);
        if(this.nativeMode()){spd+=v.spd||0;rec+=v.rec||0;}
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

      if(nativeCard){
        const totals={};for(const [code,value] of [...this.awakeningEffects(heroId),...this.r12ItemEffects(heroId,inSquad)])if(this.r12AttributeCodes().includes(code)&&Number.isFinite(value))totals[code]=(totals[code]||0)+value;
        const v=k=>totals[k]||0;
        hp=Math.round((hp+v(1)+r12Base.hp*v(16))*(1+v(9)));
        atk=Math.round((atk+v(2)+r12Base.atk*v(17))*(1+v(10)));
        df=Math.round((df+v(3)+r12Base.df*v(18))*(1+v(11)));
        rec=Math.round((rec+v(4)+r12Base.rec*v(19))*(1+v(12)));
        spd=Math.round((spd+v(6)+r12Base.spd*v(20))*(1+v(13)));
        crit+=(v(7)+v(14))/10;critDmg+=(v(8)+v(15))/100;
        hit+=v(21)/1000;dodge+=v(22)/1000;anti+=v(23)/1000;abs+=v(24);reduce+=v(25)/100;damageAdd+=v(28)/100;
      }
      const skillBonus = 1 + ((p.skillLv || 1) - 1) * 0.12;
      const power = Math.round((hp * 0.16 + atk * 1.45 + df * 0.9 + spd * 14 + crit * 35) * skillBonus);
      return { hp, atk, def: df, spd, crit, rec,critDmg,hit,dodge,anti,abs,reduce,damageAdd,power, skillMultBonus: skillBonus };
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
          crit: st.crit,rec:st.rec,critDmg:st.critDmg,hit:st.hit,dodge:st.dodge,anti:st.anti,abs:st.abs,reduce:st.reduce,damageAdd:st.damageAdd,
          hero: Object.assign({}, def, {
            nativeNormal:this.nativeSkill(id,false),nativeUltimate:this.nativeSkill(id,true),nativeProfession:this.r122Profession(this.heroCard(id)?.id)||1,
            nativeMoraleMax:this.combatNativeMode()?this.gameData.nativeCombatR9.cardCombat[this.heroCard(id)?.id]?.moraleMax:null,
            nativeMoraleInit:this.combatNativeMode()?this.gameData.nativeCombatR9.cardCombat[this.heroCard(id)?.id]?.moraleInit:null,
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
      if(!DEMO_SLOT&&parsed.profile==='demo')throw new Error('Save GM chỉ dùng trong hồ sơ thử nghiệm riêng.');
      this.data = this._merge(createProfile(this.gameData), parsed);
      this.data.profile = DEMO_SLOT ? 'demo' : (parsed.profile === 'normal' ? 'normal' : 'legacy');
      this._ensureIntegrity();
      this.save();
    },
  };

  global.MHGH_State = State;
})(window);
