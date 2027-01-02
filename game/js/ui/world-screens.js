// js/ui/world-screens.js — Giang Hồ Interactive 7-Chapter Painted Map, PVE Hub, Danh Tướng Lầu,
// Hoa Sơn Luận Kiếm, Chiêu Mộ (3 Doors + Yin-Yang Taiji), Kỳ Ngộ (6 Tabs), Bang Hội & 2ndGenUI Battle HUD
(function (global) {
  'use strict';

  const KYNGO_TABS = [
    { id: 'sign', img: 'act_banner_1.webp', lbl: 'Báo Danh' },
    { id: 'lvup', img: 'act_banner_2.webp', lbl: 'Thăng Cấp' },
    { id: 'wine', img: 'act_banner_3.webp', lbl: 'Uống Rượu' },
    { id: 'dice', img: 'act_banner_4.webp', lbl: 'Đổ Thần' },
    { id: 'daokiem', img: 'act_banner_5.webp', lbl: 'Đao Kiếm' },
    { id: 'dispatch', img: 'act_banner_6.webp', lbl: 'Phái Hiệp' },
  ];

  const WorldUI = {
    chapterIdx: 0,
    kyngoTab: 'sign',
    lastBattleConfig: null,

    init(app) {
      this.app = app;
      const prev = document.getElementById('btn-ch-prev');
      const next = document.getElementById('btn-ch-next');
      if (prev) prev.onclick = () => {
        global.MHGH_Audio.playSfx('button_pressed');
        const n = this.app.gameData.chapters.length;
        this.chapterIdx = (this.chapterIdx + n - 1) % n;
        this.renderCampaignMap();
      };
      if (next) next.onclick = () => {
        global.MHGH_Audio.playSfx('button_pressed');
        const n = this.app.gameData.chapters.length;
        this.chapterIdx = (this.chapterIdx + 1) % n;
        this.renderCampaignMap();
      };
      const sbox = document.getElementById('btn-sandbox-from-map');
      if (sbox) sbox.onclick = () => this.app.startSandboxForHero(global.MHGH_State.data.squad[0]);

      const chestBtn = document.getElementById('btn-claim-ch-chest');
      if (chestBtn) chestBtn.onclick = () => this.claimChapterChest();

      // Battle HUD Controls
      const spdBtn = document.getElementById('btn-battle-speed');
      if (spdBtn) spdBtn.onclick = () => {
        const S = global.MHGH_State;
        const cur = S.data.settings.speed || 1;
        const nxt = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
        S.data.settings.speed = nxt;
        S.save();
        this.app.battle.setSpeed(nxt);
        spdBtn.textContent = `x${nxt}`;
        global.MHGH_Audio.playSfx('button_pressed');
      };
      const autoBtn = document.getElementById('btn-battle-auto');
      if (autoBtn) autoBtn.onclick = () => {
        const S = global.MHGH_State;
        S.data.settings.autoBattle = !S.data.settings.autoBattle;
        S.save();
        this.app.battle.setAutoBattle(S.data.settings.autoBattle);
        global.MHGH_Audio.playSfx('button_pressed');
      };
      const nextTarget=document.getElementById('btn-r19-target');if(nextTarget)nextTarget.onclick=()=>this.app.battle.nextEnemy();
      const pauseBtn = document.getElementById('btn-battle-pause');
      if (pauseBtn) pauseBtn.onclick = () => this.openBattlePauseModal();
    },

    // 1. GIANG HỒ INTERACTIVE PAINTED CHAPTER MAP (49 NODES AT EXACT X,Y)
    renderCampaignMap() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      if(S.campaignNativeMode())return this.renderNativeCampaign();
      const legacyGuide=document.getElementById('map-star-sum');if(legacyGuide){legacyGuide.disabled=true;legacyGuide.onclick=null;}
      const ch = gd.chapters[this.chapterIdx] || gd.chapters[0];
      if (!ch) return;

      const title = document.getElementById('map-title');
      if (title) title.textContent = `Giang Hồ · Chương ${ch.id}`;
      const lbl = document.getElementById('map-chapter-label');
      if (lbl) lbl.textContent = `${ch.id}. ${ch.name}`;

      const wrap = document.getElementById('map-canvas-wrap');
      if (wrap) wrap.style.backgroundImage = `url('./${ch.mapBg}')`;

      // Dotted Golden Path SVG connecting stages 1 -> 7
      const svg = document.getElementById('map-path-svg');
      if (svg) {
        const pts = ch.stages.map(st => `${st.x},${st.y}`).join(' ');
        svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="rgba(255,232,140,0.88)" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round" />`;
      }

      const layer = document.getElementById('map-nodes-layer');
      const maxUnlocked = S.data.campaign.maxStage || 1;
      let totalStars = 0;
      if (layer) {
        layer.innerHTML = ch.stages.map(st => {
          const stars = S.data.campaign.stageStars[st.id] || 0;
          totalStars += stars;
          const unlocked = st.id <= maxUnlocked;
          const isCur = st.id === maxUnlocked;
          const leftPct = (st.x / 640) * 100;
          const topPct = (st.y / 960) * 100;
          return `
            <button class="map-node ${st.boss ? 'boss' : ''} ${isCur ? 'current' : ''} ${unlocked ? '' : 'locked'}"
              style="left:${leftPct.toFixed(1)}%;top:${topPct.toFixed(1)}%;" data-stage-id="${st.id}" type="button">
              <div class="map-node-ring">
                <img class="map-node-icon" src="./${st.bossIcon}" alt="${UI.esc(st.num)}">
              </div>
              <span class="map-node-label">${UI.esc(st.num)} ${st.boss ? '👑' : ''}</span>
              <span class="map-node-stars">${stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : (unlocked ? 'Chinh Phạt' : '🔒')}</span>
            </button>
          `;
        }).join('');

        layer.querySelectorAll('[data-stage-id]').forEach(btn => {
          btn.onclick = () => {
            const stId = Number(btn.dataset.stageId);
            const st = ch.stages.find(x => x.id === stId);
            if (!st) return;
            if (st.id > maxUnlocked) return UI.toast(`Hãy vượt ải trước để mở khóa ${st.num}!`);
            global.MHGH_Audio.playSfx('button_pressed');
            this.openStagePopup(st);
          };
        });
      }

      const sumEl = document.getElementById('map-star-sum');
      if (sumEl) sumEl.textContent = `⭐ Sao Chương ${ch.id}: ${totalStars} / ${ch.stages.length * 3}`;
      const chestBtn = document.getElementById('btn-claim-ch-chest');
      if (chestBtn) {
        const claimed = !!S.data.campaign.chestClaimed[ch.id];
        chestBtn.textContent = claimed ? '✓ Đã Nhận Rương' : '🎁 Rương Chương (6⭐)';
      }
    },

    claimChapterChest() {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      if(S.campaignNativeMode()){
        const n=S.gameData.nativeCampaignR10,p=S.data.nativeCampaign,c=n.chapters[this.chapterIdx];
        const ready=c.part.filter(hid=>!p.starClaimed[hid]&&n.hubs[hid].missions.every(mid=>p.stars[mid]===3));
        if(ready.length)return this.openNativeHub(ready[0]);
        return UI.toast('Thắng đủ 3 sao mọi nhiệm vụ trong một hồi mục để nhận rương sao.');
      }
      const ch = this.app.gameData.chapters[this.chapterIdx];
      if (!ch) return;
      if (S.data.campaign.chestClaimed[ch.id]) return UI.toast('Bạn đã nhận Rương Chương này rồi!');
      const stars = ch.stages.reduce((acc, st) => acc + (S.data.campaign.stageStars[st.id] || 0), 0);
      if (stars < 6) return UI.toast(`Cần đạt ít nhất 6 Sao trong Chương ${ch.id} (hiện có ${stars}⭐)!`);
      S.data.campaign.chestClaimed[ch.id] = true;
      S.data.knb += 1500;
      S.data.summonTicket += 3;
      S.data.chests += 2;
      S.save();
      global.MHGH_Audio.playSfx('mx72_cf_star');
      this.app.refreshHeader();
      this.renderCampaignMap();
      UI.toast(`Nhận Rương Chương ${ch.id}: +1.500 KNB, +3 Thiếp, +2 Rương!`);
    },

    // R17: read-only guidance over existing mission graph and earned reward consumers.
    nextNativeMission(){
      const S=global.MHGH_State,n=S.gameData.nativeCampaignR10,p=S.data.nativeCampaign;
      if(!S.campaignNativeMode())return null;
      const ordered=n.chapters.flatMap((ch,chapter)=>ch.part.flatMap(hid=>n.hubs[hid].missions.map(mid=>({mid,hid,chapter,m:n.missions[mid]}))));
      const incomplete=ordered.filter(x=>!p.stars[x.mid]);
      return incomplete.find(x=>!S.nativeMissionAccess(x.mid))||incomplete.find(x=>x.m.preMission<=0||p.stars[x.m.preMission]>0)||incomplete[0]||null;
    },
    nativeMissionQuote(mid){
      const S=global.MHGH_State,m=S.gameData.nativeCampaignR10.missions[mid];
      if(!m)return {error:'Không có nhiệm vụ',count:0};
      const err=S.nativeMissionAccess(mid),food=S.data.food,day=new Date().toISOString().slice(0,10),a=S.data.nativeCampaign.attempts[mid];
      const left=Math.max(0,m.attackLimit-(a?.day===day?a.count:0));
      return {error:err||(food<m.energy?'Cần '+m.energy+' Lương (hiện '+food+')':''),count:err?0:Math.min(10,left,Math.floor(food/m.energy)),energy:m.energy,left};
    },
    openNextNativeMission(){
      const next=this.nextNativeMission();
      if(!next)return global.MHGH_UI.toast('Đã vượt toàn bộ nhiệm vụ Giang Hồ!');
      this.chapterIdx=next.chapter;
      if(this.app.currentScreen!=='campaign')this.app.navigate('campaign');else this.renderCampaignMap();
      this.openNativeHub(next.hid,next.mid);
    },
    renderNativeCampaign(){
      const S=global.MHGH_State,UI=global.MHGH_UI,gd=this.app.gameData,n=gd.nativeCampaignR10,p=S.data.nativeCampaign;
      const c=n.chapters[this.chapterIdx]||n.chapters[0],old=gd.chapters[this.chapterIdx];
      document.getElementById('map-title').textContent='Giang Hồ · Chương '+c.id;
      document.getElementById('map-chapter-label').textContent=c.id+'. '+c.name;
      document.getElementById('map-canvas-wrap').style.backgroundImage="url('./"+old.mapBg+"')";
      document.getElementById('map-path-svg').innerHTML='<polyline points="'+c.pos.map(v=>v.join(',')).join(' ')+'" fill="none" stroke="rgba(255,232,140,0.88)" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round"/>';
      const layer=document.getElementById('map-nodes-layer');
      let stars=0,total=0;
      layer.innerHTML=c.part.map((hid,i)=>{
        const h=n.hubs[hid],completed=h.missions.filter(mid=>p.stars[mid]>0).length;
        stars+=h.missions.reduce((a,mid)=>a+(p.stars[mid]||0),0);total+=h.missions.length*3;
        const open=h.missions.some(mid=>p.stars[mid]>0||!S.nativeMissionAccess(mid));
        const mission=n.missions[h.missions[h.missions.length-1]];
        const boss=n.monsters[mission.waves.at(-1)[0].monster],role=gd.roles[boss.resID];
        const pos=c.pos[i];
        return `<button type="button" class="map-node ${open?'':'locked'} ${completed===h.missions.length?'boss':''}" style="left:${pos[0]/640*100}%;top:${pos[1]/960*100}%" data-native-hub="${hid}"><div class="map-node-ring"><img class="map-node-icon" src="./${role.p3||role.p1}" alt=""></div><span class="map-node-label">${UI.esc(h.name)}</span><span class="map-node-stars">${completed}/${h.missions.length}</span></button>`;
      }).join('');
      layer.querySelectorAll('[data-native-hub]').forEach(b=>b.onclick=()=>this.openNativeHub(Number(b.dataset.nativeHub)));
      const next=this.nextNativeMission(),guide=document.getElementById('map-star-sum');
      if(next&&next.chapter===this.chapterIdx){const node=layer.querySelector('[data-native-hub="'+next.hid+'"]');if(node){node.classList.add('current');requestAnimationFrame(()=>{if(this.app.currentScreen==='campaign'&&node.isConnected)node.scrollIntoView({block:'nearest',inline:'nearest'});});}}
      guide.textContent=next?'Tiếp tục · '+stars+'/'+total+' sao':'Hoàn thành · '+stars+'/'+total+' sao';
      guide.title=next?next.m.name+' · '+(S.nativeMissionAccess(next.mid)||next.m.energy+' Lương'):'Đã vượt toàn bộ nhiệm vụ';
      guide.disabled=!next;guide.onclick=()=>this.openNextNativeMission();
      const chest=document.getElementById('btn-claim-ch-chest');if(chest){const ready=c.part.filter(hid=>!p.starClaimed[hid]&&n.hubs[hid].missions.every(mid=>p.stars[mid]===3)).length;chest.textContent='Rương sao'+(ready?' ('+ready+')':'');}
    },
    openNativeHub(hid,focusMid=null){
      const S=global.MHGH_State,UI=global.MHGH_UI,n=this.app.gameData.nativeCampaignR10,p=S.data.nativeCampaign,h=n.hubs[hid];
      if(!h)return;
      if(S.refreshFood())S.save();this.app.refreshHeader();
      const rewardText=r=>Object.entries(r||{}).map(([id,v])=>UI.esc(n.items[id]?.name||id)+' ×'+UI.fmtNum(v.value)).join(' · ');
      UI.openModal(h.name,`<div class="info-panel">Lương hiện có: <strong>${S.data.food.toLocaleString('vi-VN')}</strong><div>Hoàn thành: ${h.missions.filter(id=>p.stars[id]>0).length}/${h.missions.length}</div><div>Thưởng hoàn thành: ${rewardText(h.completeReward)}</div><div>Thưởng đủ 3 sao: ${rewardText(h.starReward)}</div><button id="btn-native-hub-stars" class="btn-gold btn-sm" ${p.starClaimed[hid]||!h.missions.every(id=>p.stars[id]===3)?'disabled':''}>${p.starClaimed[hid]?'Đã nhận / kế thừa':'Nhận thưởng sao'}</button></div>`+
        h.missions.map(mid=>{
          const m=n.missions[mid],q=this.nativeMissionQuote(mid),err=q.error,rare=[...new Set(m.waves.flatMap(w=>w.flatMap(e=>n.monsters[e.monster].rareDropItem)))];
          const boss=n.monsters[m.waves.at(-1)[0].monster],role=this.app.gameData.roles[boss.resID];
          return `<div class="h-card r17-mission ${focusMid===mid?'r17-recommended':''}" data-r17-mission="${mid}"><img class="hc-ico" src="./${role.p3||role.p1}" alt=""><div class="hc-body"><strong>${UI.esc(m.name)} · ${'★'.repeat(p.stars[mid]||0)}</strong><div>${m.energy} Lương · ${m.waves.length} đợt · Lv.${m.requireLevel} · lượt/ngày ${m.attackLimit===99999?'∞':m.attackLimit}</div><div>${rewardText(m.rewards)}</div>${rare.length?'<div>Vật phẩm nguồn: '+rare.map(id=>UI.esc(n.items[id]?.name||id)).join(' · ')+'</div>':''}${mid===1201?"<div>Huyền Ngọc ×1 mỗi lần thắng (offline)</div>":""}<small>${UI.esc(err||'Có thể xuất chiến')}${m.attackLimit===99999?'':' · Còn '+q.left+' lượt'}</small></div><div class="r17-mission-actions"><button class="btn-gold btn-sm" data-native-mission="${mid}" ${err?'disabled':''}>Đánh · ${m.energy} Lương</button>${p.stars[mid]===3?`<button class="btn-blue btn-sm" data-r11-sweep="${mid}" data-count="1" ${q.count<1?'disabled':''}>Quét 1 · ${m.energy}</button>${q.count>1?`<button class="btn-blue btn-sm" data-r11-sweep="${mid}" data-count="${q.count}">Quét ${q.count} · ${q.count*m.energy}</button>`:''}`:""}</div></div>`;
        }).join(''));
      document.querySelectorAll('[data-native-mission]').forEach(b=>b.onclick=()=>{UI.closeModal();this.launchNativeMission(Number(b.dataset.nativeMission));});
      document.querySelectorAll('[data-r11-sweep]').forEach(b=>b.onclick=()=>{const r=S.sweepNativeMission(Number(b.dataset.r11Sweep),Number(b.dataset.count));this.app.refreshHeader();this.openNativeHub(hid);UI.toast(r.count?('Quét '+r.count+' lượt · '+r.reward+(r.error?' · '+r.error:'')):r.error);});
      const star=document.getElementById('btn-native-hub-stars');if(star)star.onclick=()=>{const r=S.claimNativeHubStars(hid);if(r===null)return UI.toast('Chưa đủ sao hoặc đã nhận!');this.app.refreshHeader();this.openNativeHub(hid);UI.toast(r);};
      if(focusMid!=null)document.querySelector('[data-r17-mission="'+focusMid+'"]')?.scrollIntoView({block:'nearest'});
    },
    launchNativeMission(mid,supplyId=null){
      const S=global.MHGH_State,gd=this.app.gameData,n=gd.nativeCampaignR10,m=n.missions[mid];
      if(!m||S.nativeMissionAccess(mid))return global.MHGH_UI.toast(m?S.nativeMissionAccess(mid):'Không có nhiệm vụ');
      const supported=row=>row&&[1,2,3].includes(row.effectType)&&(row.effectType!==1||[1,6,41,42,43,44,45,73,83].includes(row.targetNum))&&(row.effectType!==2||[1,6,51,52,53,54,55].includes(row.targetNum))?row:null;
      const waves=m.waves.map(w=>w.map(e=>{
        const z=n.monsters[e.monster],normal=supported(e.normal),ultimate=supported(e.ultimate);
        return {id:z.resID,name:z.displayName,elem:'dark',hp:z.hp,atk:z.attack,def:z.defense,spd:z.speed||48,crit:(z.critRate||0)/10,rec:z.resume||0,hit:(z.hitPoint??1000)/1000,dodge:(z.sideStep||0)/1000,anti:(z.agCritical||0)/1000,abs:z.absDamage||0,reduce:(z.dmgReduce||0)/100,damageAdd:(z.dmgAdd||0)/100,critDmg:(z.critAddtion||0)/100,isBoss:z.enemyType===3,nativeMonsterId:z.id,
          hero:{id:z.resID,skillName:ultimate?.name||'Tuyệt kỹ chưa phục hồi',skillKind:'single',skillMult:1,nativeNormal:normal,nativeUltimate:ultimate,nativeEnemy:true}};
      }));
      this.startBattleWithConfig({mode:'native_campaign',stage:{id:mid,num:String(mid),name:m.name,boss:m.type===3,supplyId},bgKey:m.bgPic.replace('.png',''),waves});
    },

    openStagePopup(st) {
      const UI = global.MHGH_UI;
      const gd = this.app.gameData;
      const waveCnt = (st.waves && st.waves.length) || 1;
      const nativeHub = gd.nativeReferenceR7 && gd.nativeReferenceR7.hubs[String(st.id)];
      const heroRoute=global.MHGH_State.heroNativeMode()?gd.nativeHeroesR82.routes[st.id]:null;
      const html = `
        <div class="info-panel" style="display:flex;align-items:center;gap:10px;">
          <img src="./${st.bossIcon}" style="width:58px;height:58px;border-radius:10px;border:1.5px solid #ffd875;object-fit:cover;" alt="">
          <div>
            <div style="font-size:15px;font-weight:900;color:#ffe891;">Ải ${UI.esc(st.num)} — ${UI.esc(nativeHub ? nativeHub.name : st.name)}</div>
            <div style="font-size:11.5px;color:#ff8a80;">Lực Chiến Đề Xuất: ${UI.fmtNum(st.power)} · ${waveCnt} Đợt Chiến Đấu</div>
            <div style="font-size:11px;color:#69f0ae;margin-top:3px;">Thưởng: +${UI.fmtNum(st.rewardGold)} Bạc · +${st.rewardKnb} KNB · +${heroRoute?heroRoute.rewards[31]||0:st.rewardExp} EXP${heroRoute?' · +'+UI.fmtNum(heroRoute.rewards[11]||0)+' Gạo':''}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="btn-launch-stage" class="btn-gold" style="flex:1;" type="button">⚔ XUẤT CHIẾN NGAY (6 Lương)</button>
        </div>
      `;
      UI.openModal(`Chiến Dịch Giang Hồ ${st.num}`, html);
      const btn = document.getElementById('btn-launch-stage');
      if (btn) btn.onclick = () => {
        UI.closeModal();
        this.launchCampaignStage(st);
      };
    },

    _resolveEnemyDef(id, powerScale, isBoss) {
      const gd = this.app.gameData;
      const S = global.MHGH_State;
      const diff = (S.data.gm && S.data.gm.botDiff) || 1.0;
      const e = gd.enemies.find(x => x.id === id);
      const h = gd.heroes.find(x => x.id === id);
      const src = h || e || gd.enemies[0];
      const mult = powerScale * diff * (isBoss ? 1.38 : 1.0);
      return {
        id: src.id,
        name: src.name,
        elem: src.elem || 'dark',
        hp: Math.round((src.hp || 1800) * mult),
        atk: Math.round((src.atk || 520) * mult * 0.62),
        def: Math.round((src.def || 260) * mult * 0.55),
        spd: src.spd || 46,
        crit: isBoss ? 18 : 8,
        isBoss: !!isBoss,
        hero: h || null,
      };
    },

    launchCampaignStage(st) {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      // All campaign entry and retry costs are settled in startBattleWithConfig.

      const scale = 0.48 + (st.id - 1) * 0.14;
      const rawWaves = (st.waves && st.waves.length) ? st.waves : [st.enemies];
      const waves = rawWaves.map((wIds, wIdx) =>
        wIds.map((eid, idx) => this._resolveEnemyDef(eid, scale * (wIdx === 0 ? 0.65 : 0.92), wIdx === rawWaves.length - 1 && idx === 0))
      );

      this.startBattleWithConfig({
        mode: 'campaign',
        stage: st,
        bgKey: st.bg || 'ch1_light',
        waves,
      });
    },

    // 2. PVE HUB
    renderPveHub() {
      const S = global.MHGH_State;
      const body = document.getElementById('pve-body');
      if (!body) return;
      const items = [
        { img: 'pve_banner_danhtuong.webp', title: 'Danh Tướng Lầu', sub: `Đang ở Tầng ${S.data.towerFloor} · Leo tháp nhận KNB & Đột Phá Đan`, act: () => this.app.navigate('tower') },
        { img: 'pve_banner_luan_kiem.webp', title: 'Hoa Sơn Luận Kiếm', sub: `Hạng #${S.data.arenaRank} · Tỷ thí đội hình 5v5 Võ Lâm`, act: () => this.app.navigate('arena') },
        { img: 'pve_banner_baokho.webp', title: 'Bảo Khố Triều Đình', sub: 'Đột kích kho bạc nhận +150.000 Bạc mỗi trận', act: () => this.launchQuickPve('Bảo Khố Triều Đình', 'ch2_fire', 1.25, () => { S.data.gold += 150000; }) },
        { img: 'pve_banner_thandan.webp', title: 'Thần Đan Bí Cảnh', sub: 'Thu thập +40 Tiên Đan Bồi Dưỡng & +20 Bí Tịch', act: () => this.launchQuickPve('Thần Đan Bí Cảnh', 'ch2_water', 1.35, () => { S.data.trainDan += 40; S.data.skillBook += 20; }) },
        { img: 'pve_banner_hungthu.webp', title: 'Săn Hung Thú Thần Thú', sub: 'Nhận +15 Đột Phá Đan & +20 Linh Thạch Phụ Linh', act: () => this.launchQuickPve('Hung Thú Cổ Đại', 'ch3_fire', 1.5, () => { S.data.breakStone += 15; S.data.soulDust += 20; }) },
        { img: 'pve_banner_loidai.webp', title: 'Võ Đài Thử Chiêu (Sandbox)', sub: 'Nộ 100% vô hạn — Thử tuyệt kỹ & VFX WebGL mọi tướng!', act: () => this.app.startSandboxForHero(S.data.squad[0]) },
      ];
      body.innerHTML = items.map((it, i) => `
        <button class="pve-banner-btn r151-pve-entry" data-pve-i="${i}" type="button"><img class="r151-pve-art" src="./assets/orig_ui/${it.img}" alt="">
          <div class="r151-pve-info" style="text-align:left;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;text-shadow:0 2px 4px #000;">${it.title}</div>
            <div style="font-size:11px;color:#fff3d6;text-shadow:0 1px 2px #000;">${it.sub}</div>
          </div>
          <span class="btn-gold btn-sm">Vào</span>
        </button>
      `).join('');
      body.querySelectorAll('[data-pve-i]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          items[Number(b.dataset.pveI)].act();
        };
      });
    },

    launchQuickPve(name, bgKey, scale, onWinBonus) {
      const gd = this.app.gameData;
      const boss = gd.heroes[Math.floor(Math.random() * Math.min(30, gd.heroes.length))];
      const mobs = gd.enemies.slice(0, 4).map(e => this._resolveEnemyDef(e.id, scale, false));
      const wave2 = [this._resolveEnemyDef(boss.id, scale * 1.15, true), ...mobs.slice(0, 3)];
      this.startBattleWithConfig({
        mode: 'pve',
        stage: { num: 'PVE', name, rewardGold: 45000, rewardKnb: 300, rewardExp: 260, onWinBonus },
        bgKey,
        waves: [mobs, wave2],
      });
    },

    // 3. DANH TƯỚNG LẦU (TOWER)
    renderTower() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('tower-body');
      if (!body) return;
      const floor = S.data.towerFloor || 1;
      const floors = [floor + 2, floor + 1, floor];

      body.innerHTML = `
        <div class="info-panel" style="text-align:center;">
          <div style="font-size:16px;font-weight:900;color:#ffe891;">🏯 Danh Tướng Lầu — Tầng ${floor}</div>
          <div style="font-size:11.5px;color:#69f0ae;margin-top:3px;">Vượt mỗi tầng nhận +500 KNB, +10 Đột Phá Đan &amp; +60.000 Bạc!${S.campaignNativeMode()?' · +1.000 Tinh Hoa; 5 Lương, tối đa 5 lượt/ngày (offline)':''}</div>
        </div>
        ${floors.map(fl => {
          const boss = gd.heroes[(fl * 7) % gd.heroes.length];
          const isCur = fl === floor;
          return `
            <div class="h-card" style="${isCur ? 'border-color:#ffd740;' : 'opacity:0.65;'}">
              ${UI.renderHeroAvatar(boss, gd.roles[boss.id], `T${fl}`, 54)}
              <div class="hc-body">
                <div class="hc-title">Tầng ${fl}: Thủ Lâu ${UI.esc(boss.name)}</div>
                <div class="hc-desc">Tuyệt kỹ: ${UI.esc(boss.skillName)} · Lực chiến ~${UI.fmtNum(18000 + fl * 9500)}</div>
              </div>
              <button class="btn-sm ${isCur ? 'btn-gold' : 'btn-imperial'}" data-tower-fl="${fl}" type="button" ${isCur ? '' : 'disabled'}>
                ${isCur ? 'Khiêu Chiến' : 'Khóa'}
              </button>
            </div>
          `;
        }).join('')}
      `;

      body.querySelectorAll('[data-tower-fl]').forEach(b => {
        b.onclick = () => {
          const fl = Number(b.dataset.towerFl);
          const boss = gd.heroes[(fl * 7) % gd.heroes.length];
          const scale = 0.9 + fl * 0.18;
          const wave = [
            this._resolveEnemyDef(boss.id, scale, true),
            ...gd.enemies.slice(0, 4).map(e => this._resolveEnemyDef(e.id, scale * 0.9, false)),
          ];
          this.startBattleWithConfig({
            mode: 'tower',
            stage: { num: `Tầng ${fl}`, name: `Danh Tướng ${boss.name}`, nativeTowerFloor:fl,rewardGold: 60000, rewardKnb: 500, rewardExp: 320 },
            bgKey: 'huashan',
            waves: [wave],
          });
        };
      });
    },

    // 4. HOA SƠN LUẬN KIẾM (ARENA PVP)
    renderArena() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('arena-body');
      if (!body) return;
      const rank = S.data.arenaRank || 288;
      const nativeFloor=S.heroNativeMode()?S.data.nativeLunjianFloor:0;
      const nativeRow=nativeFloor&&gd.nativeHeroesR82.map_lunjian[nativeFloor];
      const rivals = [
        { name: 'Độc Cô Kiếm Khách', rank: Math.max(1, rank - 35), mult: 0.95, seed: 11 },
        { name: 'Minh Giáo Giáo Chủ', rank: Math.max(1, rank - 18), mult: 1.05, seed: 29 },
        { name: 'Võ Đang Chưởng Môn', rank: Math.max(1, rank - 8), mult: 1.15, seed: 47 },
      ];

      body.innerHTML = `
        <div class="info-panel" style="background-image:url('./assets/orig_ui/lunjian_panel.webp');background-size:cover;text-align:center;">
          <div style="font-size:15px;font-weight:900;color:#ffe891;">⚔ Hoa Sơn Luận Kiếm — Hạng #${rank}</div>
          <div style="font-size:11.5px;color:#69f0ae;margin-top:3px;">Thắng trận: ${S.data.arenaWins} · Thưởng thăng hạng +800 KNB &amp; +80 Hồn Tướng${S.campaignNativeMode()?' · +2.500 Danh Vọng, +900 Hồn Thú; 5 Lương, tối đa 5 lượt/ngày (offline)':''}</div>
        </div>
        ${S.heroNativeMode()?`<div class="info-panel"><strong>Luận Kiếm — 15 lượt (offline)</strong><div>${nativeRow?'Lượt '+nativeFloor+' · '+Object.entries(nativeRow.rewards).map(([id,v])=>v.value+' '+(id==='1'?'Bạc':gd.nativeHeroesR82.materials[id]?.name||id)).join(' · '):'Đã hoàn thành toàn bộ lượt'}</div><small>Thưởng & hệ số đối thủ từ native; đội hình AI V4, không reset khi chưa có quy tắc nguồn.</small><button id="btn-native-lunjian" class="btn-gold btn-sm" ${nativeRow?'':'disabled'}>Khiêu chiến lượt ${nativeFloor}</button></div>`:''}
        ${rivals.map((rv, idx) => {
          const cap = gd.heroes[rv.seed % gd.heroes.length];
          return `
            <div class="h-card">
              ${UI.renderHeroAvatar(cap, gd.roles[cap.id], `#${rv.rank}`, 56)}
              <div class="hc-body">
                <div class="hc-title">${rv.name} (Hạng #${rv.rank})</div>
                <div class="hc-desc">Đội trưởng: ${UI.esc(cap.name)} · Đội hình 5 Cao Thủ Võ Lâm</div>
              </div>
              <button class="btn-gold btn-sm" data-arena-i="${idx}" type="button">Tỷ Thí</button>
            </div>
          `;
        }).join('')}
      `;

      const lunjian=body.querySelector('#btn-native-lunjian');
      if(lunjian&&nativeRow)lunjian.onclick=()=>{
        if(!S.canAccess('arena')||S.data.nativeLunjianFloor!==nativeFloor)return;
        const rv=rivals[(nativeFloor-1)%rivals.length],team=[];
        for(let k=0;k<5;k++){
          const hero=gd.heroes[(rv.seed+k*9)%gd.heroes.length];
          const e=this._resolveEnemyDef(hero.id,rv.mult,k===0);
          e.atk=Math.round(e.atk*nativeRow.AtkFactor);e.hp=Math.round(e.hp*nativeRow.HPFactor);team.push(e);
        }
        this.startBattleWithConfig({mode:'lunjian',stage:{num:'Lượt '+nativeFloor,name:'Luận Kiếm offline',nativeFloor},bgKey:'huashan',waves:[team]});
      };
      body.querySelectorAll('[data-arena-i]').forEach(b => {
        b.onclick = () => {
          const rv = rivals[Number(b.dataset.arenaI)];
          const team = [];
          for (let k = 0; k < 5; k++) {
            const h = gd.heroes[(rv.seed + k * 9) % gd.heroes.length];
            team.push(this._resolveEnemyDef(h.id, rv.mult, k === 0));
          }
          this.startBattleWithConfig({
            mode: 'arena',
            stage: { num: `Hạng #${rv.rank}`, name: rv.name, targetRank: rv.rank, rewardGold: 80000, rewardKnb: 800, rewardExp: 350 },
            bgKey: 'huashan',
            waves: [team],
          });
        };
      });
    },

    // 5. CHIÊU MỘ (3 DOORS + ANIMATED YIN-YANG TAIJI SPLIT-DOOR OVER ALL 146 HEROES)
    renderGacha() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('gacha-body');
      if (!body) return;

      body.innerHTML = `
        <div class="info-panel r151-recruit-wallet" style="display:flex;justify-content:space-between;align-items:center;">
          <span>${S.heroNativeMode()?"Ngân Bài "+S.heroMaterialCount(2019)+" · Kim Bài "+S.heroMaterialCount(2020)+" · ":""}📜 Phiếu chiêu mộ (V4): <strong style="color:#69f0ae;">${S.data.summonTicket}</strong></span>
          <span>💎 KNB: <strong style="color:#ffe891;">${S.data.knb.toLocaleString('vi-VN')}</strong></span>
          <span>👥 ${S.data.ownedHeroes.length}/${gd.heroes.length}</span>
        </div>

        <div class="r151-recruit-hall"><div class="gacha-doors">
          <div class="gacha-door-card">
            <img class="gd-door" src="./assets/orig_ui/gacha_door_common.webp" alt="Chiêu Mộ Thường">
            <div style="font-size:11px;font-weight:900;color:#ffe891;">Bách Lý Tầm Hiệp</div>
            <div class="gd-cost">${S.isNormal() ? "1 Phiếu / 100 KNB" : "1 Phiếu / 50K Bạc"}</div>
            <button class="gd-btn" data-pull="single_common" type="button"><img src="./assets/orig_ui/gacha_btn_call.webp" alt="Mời"></button>
          </div>
          <div class="gacha-door-card">
            <img class="gd-door" src="./assets/orig_ui/gacha_door_high.webp" alt="Vạn Lý Tầm Hiệp">
            <div style="font-size:11px;font-weight:900;color:#ffd740;">Vạn Lý Tầm Hiệp</div>
            <div class="gd-cost">280 KNB${S.heroNativeMode()?" / 1 Kim Bài (V4 odds)":" (Tỉ lệ UR cao)"}</div>
            <button class="gd-btn" data-pull="single_high" type="button"><img src="./assets/orig_ui/gacha_btn_call.webp" alt="Mời"></button>
          </div>
          <div class="gacha-door-card" style="border-color:#ffea70;">
            <img class="gd-door" src="./assets/orig_ui/gacha_door_ten.webp" alt="Rút 10 Lần">
            <div style="font-size:11px;font-weight:900;color:#ff8a80;">Thập Liên Trảm (Bảo Đảm UR)</div>
            <div class="gd-cost">2.480 KNB (×10)</div>
            <button class="gd-btn" data-pull="ten" type="button"><img src="./assets/orig_ui/gacha_btn_ten.webp" alt="Rút 10 Lần"></button>
          </div>
        </div></div>
      `;

      body.querySelectorAll('[data-pull]').forEach(b => {
        b.onclick = () => this.doGachaPull(b.dataset.pull);
      });
    },

    doGachaPull(kind) {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      let count = 1, guaranteeUr = false;
      if (kind === 'single_common') {
        if(S.heroNativeMode()&&S.heroMaterialCount(2019)>0)S.addHeroMaterial(2019,-1);
        else if (S.data.summonTicket > 0) S.data.summonTicket--;
        else if (S.isNormal()) {
          const cost = gd.nativeProgressionR8.recruitment.juniorCallCost;
          if (S.data.knb < cost) return UI.toast('Cần '+cost+' KNB hoặc 1 Phiếu chiêu mộ!');
          S.data.knb -= cost;
        } else if (S.data.gold >= 50000) S.data.gold -= 50000;
        else return UI.toast('Không đủ Phiếu chiêu mộ hoặc 50K Bạc!');
      } else if (kind === 'single_high') {
        if(S.heroNativeMode()&&S.heroMaterialCount(2020)>0)S.addHeroMaterial(2020,-1);
        else {if (S.data.knb < 280) return UI.toast('Cần 280 KNB hoặc Kim Bài!');S.data.knb -= 280;}
      } else {
        if (S.data.knb < 2480) return UI.toast('Cần 2.480 KNB!');
        S.data.knb -= 2480;
        count = 10;
        guaranteeUr = true;
      }

      const urPool = gd.heroes.filter(h => h.talent >= 16);
      const ssrPool = gd.heroes.filter(h => h.talent === 15);
      const results = [];
      for (let i = 0; i < count; i++) {
        let pick;
        if (guaranteeUr && i === count - 1 && urPool.length) {
          pick = urPool[Math.floor(Math.random() * urPool.length)];
        } else {
          const r = Math.random();
          if (r < (kind === 'single_common' ? 0.14 : 0.28) && urPool.length) pick = urPool[Math.floor(Math.random() * urPool.length)];
          else if (r < 0.65 && ssrPool.length) pick = ssrPool[Math.floor(Math.random() * ssrPool.length)];
          else pick = gd.heroes[Math.floor(Math.random() * gd.heroes.length)];
        }
        const res = S.unlockHero(pick.id, true);
        results.push({ hero: pick, isNew: res.isNew, essence: res.essence });
      }
      S.data.stats.summonsDone = (S.data.stats.summonsDone || 0) + count;
      S.save();
      this.app.refreshHeader();
      this.renderGacha();
      global.MHGH_Audio.playSfx('CallHeroStart');

      const html = `
        <div id="taiji-stage" class="taiji-stage">
          <img class="taiji-door-l" src="./assets/orig_ui/gacha_taiji_door_l.webp" alt="">
          <img class="taiji-door-r" src="./assets/orig_ui/gacha_taiji_door_r.webp" alt="">
          <img class="taiji-wheel" src="./assets/orig_ui/gacha_taiji.webp" alt="Thái Cực">
          <div class="taiji-reveal-grid">
            ${results.map(r => `
              <div style="display:flex;flex-direction:column;align-items:center;width:62px;">
                ${UI.renderHeroAvatar(r.hero, gd.roles[r.hero.id], r.isNew ? 'MỚI' : '+80H', 50)}
                <span style="font-size:9px;font-weight:900;color:${r.hero.talent >= 16 ? '#ff8a80' : '#ffe891'};text-align:center;max-width:62px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${UI.esc(r.hero.name)}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <button id="btn-gacha-ok" class="btn-gold" style="width:100%;" type="button">Xác Nhận</button>
      `;
      UI.openModal(count === 10 ? '✨ Thái Cực Thập Liên Chiêu Mộ' : '✨ Thái Cực Chiêu Mộ', html);
      setTimeout(() => {
        const st = document.getElementById('taiji-stage');
        if (st) st.classList.add('opened');
        global.MHGH_Audio.playSfx('CallHeroOpenDoor');
      }, 260);
      const ok = document.getElementById('btn-gacha-ok');
      if (ok) ok.onclick = () => UI.closeModal();
    },

    // 6. KỲ NGỘ (6 ILLUSTRATED ACTIVITY TABS)
    renderKyNgo() {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      const strip = document.getElementById('kyngo-strip');
      const body = document.getElementById('kyngo-body');
      if (!strip || !body) return;

      strip.innerHTML = KYNGO_TABS.map(t => `
        <button class="kyngo-tab ${this.kyngoTab === t.id ? 'active' : ''}" data-kn-tab="${t.id}" type="button">
          <img src="./assets/orig_ui/${t.img}" alt="${t.lbl}">
          <span>${t.lbl}</span>
        </button>
      `).join('');
      strip.querySelectorAll('[data-kn-tab]').forEach(b => {
        b.onclick = () => { global.MHGH_Audio.playSfx('button_pressed'); this.kyngoTab = b.dataset.knTab; this.renderKyNgo(); };
      });

      const k = S.data.kyngo;
      if (this.kyngoTab === 'sign') {
        body.innerHTML = `
          <div class="info-panel" style="text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">📅 Báo Danh Giang Hồ — Ngày ${k.signDay}</div>
            <div style="font-size:12px;color:#69f0ae;margin:6px 0 10px;">Nhận ngay +1.200 KNB, +5 Anh Hùng Thiếp &amp; +30 Tiên Đan!</div>
            <button id="btn-kn-sign" class="btn-gold" style="width:100%;" type="button" ${k.signedToday ? 'disabled' : ''}>
              ${k.signedToday ? '✓ Đã Báo Danh Hôm Nay' : '🎁 Ký Tên Báo Danh'}
            </button>
          </div>
        `;
        const b = body.querySelector('#btn-kn-sign');
        if (b && !k.signedToday) b.onclick = () => {
          k.signedToday = true; k.signDay++;
          S.data.knb += 1200; S.data.summonTicket += 5; S.data.trainDan += 30;
          S.save(); global.MHGH_Audio.playSfx('cf_star'); this.app.refreshHeader(); this.renderKyNgo();
          UI.toast('Báo danh thành công: +1.200 KNB, +5 Thiếp, +30 Tiên Đan!');
        };
      } else if (this.kyngoTab === 'lvup') {
        if(S.campaignNativeMode()){
          body.innerHTML=S.nativeLevelRewardRows().map(([id,lv,reward])=>{const claimed=S.nativeLevelClaimed(id,lv),ok=S.data.playerLv>=lv;return `<div class="h-card"><img class="hc-ico" src="./assets/ui/chest.webp" alt=""><div class="hc-body"><div class="hc-title">Quà Đạt Cấp ${lv}</div><div class="hc-desc">${Object.entries(reward).map(([k,v])=>UI.esc(S.nativeLevelRewardItem(k)?.name||k)+' ×'+UI.fmtNum(v)).join(' · ')}</div></div><button class="btn-gold btn-sm" data-r11-level-reward="${id}" ${!ok||claimed?'disabled':''}>${claimed?'Đã nhận / kế thừa':ok?'Nhận':'Lv.'+lv}</button></div>`;}).join('');
          body.querySelectorAll('[data-r11-level-reward]').forEach(b=>b.onclick=()=>{const msg=S.claimNativeLevelReward(Number(b.dataset.r11LevelReward));if(msg===null)return UI.toast('Chưa đủ điều kiện!');this.app.refreshHeader();this.renderKyNgo();UI.toast(msg);});return;
        }
        const packs = [10, 20, 30, 40, 50];
        body.innerHTML = packs.map(lv => {
          const claimed = k.claimedLv.includes(lv);
          const ok = S.data.playerLv >= lv;
          return `
            <div class="h-card">
              <img class="hc-ico" src="./assets/ui/chest.webp" alt="">
              <div class="hc-body">
                <div class="hc-title">Quà Đạt Cấp ${lv}</div>
                <div class="hc-desc">+${lv * 100} KNB · +${lv * 2} Đột Phá Đan · +${lv * 5000} Bạc</div>
              </div>
              <button class="btn-sm ${claimed ? 'btn-blue' : (ok ? 'btn-gold' : 'btn-imperial')}" data-lvp="${lv}" ${(!ok || claimed) ? 'disabled' : ''}>
                ${claimed ? 'Đã Nhận' : (ok ? 'Nhận' : `Lv.${lv}`)}
              </button>
            </div>
          `;
        }).join('');
        body.querySelectorAll('[data-lvp]').forEach(b => {
          b.onclick = () => {
            const lv = Number(b.dataset.lvp);
            if (k.claimedLv.includes(lv) || S.data.playerLv < lv) return;
            k.claimedLv.push(lv);
            S.data.knb += lv * 100; S.data.breakStone += lv * 2; S.data.gold += lv * 5000;
            S.save(); global.MHGH_Audio.playSfx('cf_star'); this.app.refreshHeader(); this.renderKyNgo();
            UI.toast(`Nhận Quà Cấp ${lv} thành công!`);
          };
        });
      } else if (this.kyngoTab === 'wine') {
        if(S.campaignNativeMode()){
          body.innerHTML='<div class="info-panel"><strong>Đối Tửu Đương Ca</strong><div>12:00–13:59 · 18:00–19:59 · 21:00–22:59 (giờ thiết bị offline). Mỗi khung +50 Lương, một lần.</div><button id="btn-r111-drink" class="btn-gold">Cạn chén</button></div>';
          body.querySelector('#btn-r111-drink').onclick=()=>{if(!S.claimActivityDrink())return UI.toast('Chưa đến giờ, đã nhận hoặc Lương đầy!');this.app.refreshHeader();UI.toast('+50 Lương');};return;
        }
        body.innerHTML = `
          <div class="info-panel" style="text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">🍶 Đối Tửu Đương Ca — Hồi Lương Thực</div>
            <div style="font-size:12px;color:#e3c89a;margin:6px 0 10px;">Uống 1 chén Nữ Nhi Hồng hồi ngay +80 Lương Thực &amp; +20.000 Bạc!</div>
            <button id="btn-kn-wine" class="btn-jade" style="width:100%;" type="button">🍶 Cạn Chén (+80 Lương)</button>
          </div>
        `;
        body.querySelector('#btn-kn-wine').onclick = () => {
          if (!S.isDemo() && k.wineUsed >= 1) return UI.toast('Đã nhận thưởng rượu; chu kỳ native chưa phục hồi.');
          S.data.food = Math.max(S.data.food,Math.min(S.isNormal()?1000:S.data.maxFood+120,S.data.food+80));
          S.data.gold += 20000;
          k.wineUsed++;
          S.save(); global.MHGH_Audio.playSfx('mx24_cure'); this.app.refreshHeader();
          UI.toast('Cạn chén sảng khoái! +80 Lương Thực & +20K Bạc!');
        };
      } else if (this.kyngoTab === 'dice') {
        body.innerHTML = `
          <div class="info-panel" style="text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">🎲 Đổ Thần Giang Hồ (Còn ${k.diceRolls} lượt)</div>
            <div style="font-size:12px;color:#e3c89a;margin:6px 0 10px;">Tung xí ngầu may mắn trúng KNB, Hồn Tướng hoặc Rương Thần Binh!</div>
            <button id="btn-kn-dice" class="btn-gold" style="width:100%;" type="button">🎲 Tung Xí Ngầu</button>
          </div>
        `;
        body.querySelector('#btn-kn-dice').onclick = () => {
          if (k.diceRolls <= 0) { if (S.isDemo()) k.diceRolls = 3; else return UI.toast('Đã hết lượt xúc xắc!'); }
          k.diceRolls--;
          const roll = 1 + Math.floor(Math.random() * 6);
          const rewardKnb = roll * 250;
          S.data.knb += rewardKnb;
          S.save(); global.MHGH_Audio.playSfx('cf_star'); this.app.refreshHeader(); this.renderKyNgo();
          UI.toast(`Tung ra ${roll} điểm! Trúng ngay +${rewardKnb} KNB!`);
        };
      } else if (this.kyngoTab === 'daokiem') {
        if(S.campaignNativeMode()){
          S.refreshFood();const m=S.activitySupplyMission(),offers=S.activitySupplyOffers();
          body.innerHTML=`<div class="info-panel"><strong>Đao Kiếm — Tiếp tế offline</strong><div>${m?'Tái chiến '+UI.esc(m.name)+' · '+(m.energy+10)+' Lương':'Cần ải đã thắng 3 sao còn lượt và đủ Lương'}</div><small>Chọn một vật phẩm, thắng trận mới nhận. Số lượng và điều kiện chuyển thể offline; không phải tỷ lệ rơi server. Không dùng càn quét cho tiếp tế. Nguyên liệu bồi dưỡng tăng theo chương đã thắng (offline). Gạo và Thần Đan có nguồn tiếp tế riêng; mỗi lượt vẫn cần thắng trận, không cấp sẵn. Sau khi vượt đủ 619 ải, mở tiếp tế EXP tài khoản từ cấp 90 đến 120; thưởng không vượt phần EXP còn thiếu sau khi nhận thưởng trận.</small><div><input id="r111-supply-filter" placeholder="Tìm vật phẩm" style="width:100%"></div></div><div id="r111-supply-list">${offers.map(x=>`<div class="h-card" data-r111-supply-row="${UI.esc(S.activityName(x.id).toLowerCase())}"><div class="hc-body"><strong>${UI.esc(S.activityName(x.id))} ×${m?S.r13SupplyCount(x,m.id):x.count}</strong><div>Lv.${x.lv} · ${UI.esc(x.source)}</div></div><button class="btn-gold btn-sm" data-r111-supply="${x.id}" ${m&&S.data.playerLv>=x.lv?'':'disabled'}>Khiêu chiến</button></div>`).join('')}</div>`;
          body.querySelector('#r111-supply-filter').oninput=e=>{const q=e.target.value.toLowerCase();body.querySelectorAll('[data-r111-supply-row]').forEach(row=>row.style.display=row.dataset.r111SupplyRow.includes(q)?'':'none');};
          body.querySelectorAll('[data-r111-supply]').forEach(b=>b.onclick=()=>{if(m)this.launchNativeMission(m.id,b.dataset.r111Supply);});return;
        }
        body.innerHTML = `
          <div class="info-panel" style="text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">⚔ Đao Kiếm Luận Anh Hùng (Ải ${k.daokiemStage})</div>
            <div style="font-size:12px;color:#e3c89a;margin:6px 0 10px;">Chiến thắng ải Đao Kiếm nhận +500 KNB &amp; +20 Bí Tịch Kỹ Năng!</div>
            <button id="btn-kn-dk" class="btn-imperial" style="width:100%;" type="button">⚔ Khiêu Chiến Đao Kiếm</button>
          </div>
        `;
        body.querySelector('#btn-kn-dk').onclick = () => {
          this.launchQuickPve(`Đao Kiếm Ải ${k.daokiemStage}`, 'ch1_fire', 1.15, () => {
            k.daokiemStage++; S.data.knb += 500; S.data.skillBook += 20;
          });
        };
      } else {
        body.innerHTML = `
          <div class="info-panel" style="text-align:center;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">🐎 Phái Võ Hiệp Tuần Tra</div>
            <div style="font-size:12px;color:#e3c89a;margin:6px 0 10px;">Thu hoạch phần thưởng tuần tra giang hồ: +120.000 Bạc, +25 Tiên Đan &amp; +10 Linh Thạch!</div>
            <button id="btn-kn-disp" class="btn-jade" style="width:100%;" type="button">🎁 Thu Hoạch Tuần Tra</button>
          </div>
        `;
        body.querySelector('#btn-kn-disp').onclick = () => {
          if (!S.isDemo() && k.dispatchClaimed) return UI.toast('Đã nhận thưởng tuần tra; chu kỳ native chưa phục hồi.');
          k.dispatchClaimed = true;
          S.data.gold += 120000; S.data.trainDan += 25; S.data.soulDust += 10;
          S.save(); global.MHGH_Audio.playSfx('cf_star'); this.app.refreshHeader();
          UI.toast('Thu hoạch tuần tra: +120K Bạc, +25 Tiên Đan, +10 Linh Thạch!');
        };
      }
    },

    // 7. BANG HỘI
    renderGuild() {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      const g = S.data.guild;
      const body = document.getElementById('guild-body');
      if (!body) return;
      body.innerHTML = `
        <div class="info-panel" style="background-image:url('./assets/orig_ui/alliance_castle_bg.webp');background-size:cover;min-height:120px;display:flex;flex-direction:column;justify-content:flex-end;">
          <div style="background:rgba(16,5,4,0.82);padding:8px;border-radius:8px;">
            <div style="font-size:16px;font-weight:900;color:#ffe891;">🏰 ${UI.esc(g.name)} · Cấp ${g.lv}</div>
            <div style="font-size:11.5px;color:#69f0ae;">Cống Hiến Bang: <strong>${UI.fmtNum(g.contrib)}</strong> · EXP Bang: ${UI.fmtNum(g.exp)}</div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <button id="btn-guild-don-gold" class="btn-jade" type="button">💰 Cống Hiến Bạc<br><small>20K Bạc → +400 CH</small></button>
          <button id="btn-guild-don-knb" class="btn-gold" type="button">💎 Cống Hiến KNB<br><small>200 KNB → +1.200 CH</small></button>
        </div>
        <div class="info-panel">
          <div style="font-weight:900;color:#ff8a80;font-size:13.5px;">🐉 Bí Cảnh Boss Bang Hội (HP: ${g.bossHpPct}%)</div>
          <div class="train-bar-track" style="margin:6px 0 8px;"><div class="train-bar-fill" style="width:${g.bossHpPct}%;background:linear-gradient(90deg,#c62828,#ff5252);"></div></div>
          <button id="btn-guild-boss" class="btn-imperial" style="width:100%;" type="button">⚔ Khiêu Chiến Boss Bang Hội</button>
        </div>
      `;

      if(S.campaignNativeMode()){
        const oldGold=body.querySelector('#btn-guild-don-gold'),oldKnb=body.querySelector('#btn-guild-don-knb');
        oldGold.textContent='Cống hiến 6.000 Gạo · +50 XP/CH';oldKnb.textContent='Cống hiến 500 KNB · +500 XP/CH';
        oldGold.onclick=()=>{if(!S.activityDonate(1))return UI.toast('Thiếu Gạo hoặc hết lượt/ngày');this.app.refreshHeader();this.renderGuild();};
        oldKnb.onclick=()=>{if(!S.activityDonate(2))return UI.toast('Thiếu KNB hoặc hết lượt/ngày');this.app.refreshHeader();this.renderGuild();};
        const market=document.createElement('button');market.className='btn-gold btn-sm';market.textContent='Tiệm Bang Hội';market.id='btn-r111-guild-market';market.onclick=()=>global.MHGH_GearInv.openNativeActivityMarket('guild');body.appendChild(market);
        const high=document.createElement('button');high.className='btn-blue btn-sm';high.textContent='Cống hiến 10.000 KNB · +10.000 XP/CH';high.onclick=()=>{if(!S.activityDonate(3))return UI.toast('Thiếu KNB hoặc hết lượt/ngày');this.app.refreshHeader();this.renderGuild();};body.appendChild(high);
        const note=document.createElement('small');note.textContent='Chi phí/XP native; CH bằng XP và chu kỳ ngày UTC là chuyển thể offline.';body.appendChild(note);
        body.querySelector('#btn-guild-boss').onclick=()=>this.launchQuickPve('Boss Bang Hội — Hắc Phong Lão Yêu (offline)','ch2_dark',1.4,()=>{g.bossHpPct=Math.max(0,g.bossHpPct-25);if(!g.bossHpPct)g.bossHpPct=100;g.contrib+=1000;S.data.knb+=600;});return;
      }
      body.querySelector('#btn-guild-don-gold').onclick = () => {
        if (S.data.gold < 20000) return UI.toast('Không đủ 20K Bạc!');
        S.data.gold -= 20000; g.contrib += 400; g.exp += 400;
        if (g.exp >= g.lv * 1000) { g.lv++; }
        S.save(); global.MHGH_Audio.playSfx('cf_star'); this.app.refreshHeader(); this.renderGuild();
        UI.toast('Cống hiến thành công! +400 Cống Hiến Bang!');
      };
      body.querySelector('#btn-guild-don-knb').onclick = () => {
        if (S.data.knb < 200) return UI.toast('Không đủ 200 KNB!');
        S.data.knb -= 200; g.contrib += 1200; g.exp += 1200;
        if (g.exp >= g.lv * 1000) { g.lv++; }
        S.save(); global.MHGH_Audio.playSfx('mx72_cf_star'); this.app.refreshHeader(); this.renderGuild();
        UI.toast('Đại Cống Hiến thành công! +1.200 Cống Hiến Bang!');
      };
      body.querySelector('#btn-guild-boss').onclick = () => {
        this.launchQuickPve('Boss Bang Hội — Hắc Phong Lão Yêu', 'ch2_dark', 1.4, () => {
          g.bossHpPct = Math.max(0, g.bossHpPct - 25);
          if (g.bossHpPct === 0) g.bossHpPct = 100;
          g.contrib += 1000; S.data.knb += 600;
        });
      };
    },

    // 8. LAUNCH BATTLE & RENDER 2ndGenUI HUD (WITH BUFF ICONS + 6 ORBS + WHITE BẠCH KỲ LÂN)
    startBattleWithConfig(cfg) {
      const S = global.MHGH_State;
      if(cfg.mode==='native_campaign'){
        if(!S.campaignNativeMode())return false;
        const err=cfg.stage?.supplyId?S.activitySpendSupply(cfg.stage.supplyId,cfg.stage.id):S.spendNativeMission(cfg.stage?.id);if(err){global.MHGH_UI.toast(err);this.app.refreshHeader();return false;}
        this.app.refreshHeader();
      }
      if (cfg.mode === 'campaign') {
        const stage = cfg.stage;
        if (!stage || stage.id > S.data.campaign.maxStage) { global.MHGH_UI.toast('Ải chưa mở!'); return false; }
        S.refreshFood();
        if (S.data.food < 6) { S.save(); global.MHGH_UI.toast('Cần 6 Lương để xuất chiến!'); this.app.refreshHeader(); return false; }
        if (S.isNormal() && S.data.food >= S.data.maxFood) S.data.foodClock = Date.now();
        S.data.food -= 6;
        S.save();
        this.app.refreshHeader();
      }
      if(cfg.mode==='lunjian'&&(!S.heroNativeMode()||!S.canAccess('arena')||cfg.stage?.nativeFloor!==S.data.nativeLunjianFloor||!S.gameData.nativeHeroesR82.map_lunjian[cfg.stage.nativeFloor])){global.MHGH_UI.toast('Lượt đã hoàn thành hoặc chưa mở!');return false;}
      if(S.campaignNativeMode()&&['tower','arena'].includes(cfg.mode)){const err=S.spendActivityBattle(cfg.mode,cfg.stage);if(err){global.MHGH_UI.toast(err);this.app.refreshHeader();return false;}this.app.refreshHeader();}
      this.r8Settled = false;
      this.lastBattleConfig = cfg;
      const scr = document.getElementById('scr-battle');
      if (scr) scr.classList.add('active');
      const fullCfg = Object.assign({}, cfg, {
        ourHeroes: S.buildSquadForBattle(),
        petSkinId: S.data.petSkinId,
        petLv: S.data.petLv,
        nativePlayerLevel:S.combatNativeMode()?S.data.playerLv:0,
        nativePetHeal:S.nativePetHealMode(),nativePetConfig:S.r121PetConfig(),
        speed: S.data.settings.speed || 1,
        autoBattle: !!S.data.settings.autoBattle,
        quality: S.data.settings.quality || 'high',
      });
      this.app.battle.startBattle(fullCfg);
      return true;
    },

    requestBattleSkill(slot=null){
      const B=this.app.battle,UI=global.MHGH_UI;
      const ok=slot===null?B.triggerPetUltimate():B.triggerUltimate(slot);
      if(ok){UI.toast('Đã yêu cầu tuyệt kỹ · chờ lượt thi triển');this.updateBattleHud(B.getHudSnapshot());return true;}
      if(!B.running||B.paused||B.finished)return false;
      const u=slot===null?B.petUnit:B.ourUnits[slot];
      if(!u||u.hp<=0&&slot!==null)UI.toast('Võ hiệp không thể xuất chiêu');
      else if((slot===null?B.petRage:u.rage)<100)UI.toast('Chưa đủ 100% nộ khí');
      else if(B.ultQueue.includes(u)||B.activeAction?.actor===u&&B.activeAction.isUlt)UI.toast('Tuyệt kỹ đang chờ hoặc đang thi triển');
      else if(slot===null)UI.toast(B.petSkillBlock()||'Thần thú chưa thể thi triển');
      else UI.toast('Võ hiệp đang bị khống chế, chưa thể thi triển');
      return false;
    },

    retryCostText(cfg){
      const S=global.MHGH_State;
      if(cfg?.mode==='native_campaign')return ' · '+((S.gameData.nativeCampaignR10.missions[cfg.stage.id]?.energy||0)+(cfg.stage.supplyId?10:0))+' Lương';
      if(cfg?.mode==='campaign')return ' · 6 Lương';
      if(['tower','arena'].includes(cfg?.mode)&&S.campaignNativeMode())return ' · tính lượt hoạt động';
      return '';
    },

    updateBattleHud(snap) {
      const UI = global.MHGH_UI;
      const stEl = document.getElementById('bt-stage-name');
      if (stEl) stEl.textContent = snap.stageName;
      const wvEl = document.getElementById('bt-wave-pill');
      if (wvEl) wvEl.textContent = `Đợt ${snap.wave}/${snap.totalWaves}`;
      const rdEl = document.getElementById('bt-round-pill');
      if (rdEl) rdEl.textContent = `Hiệp ${snap.round}/${snap.maxRounds}`;
      const gEl = document.getElementById('bt-loot-gold');
      if (gEl) gEl.textContent = UI.fmtNum(snap.lootGold);
      const fEl = document.getElementById('bt-loot-food');
      if (fEl) fEl.textContent = UI.fmtNum(snap.lootFood);
      const cEl = document.getElementById('bt-loot-cards');
      if (cEl) cEl.textContent = String(snap.lootCards);

      const spdBtn = document.getElementById('btn-battle-speed');
      if (spdBtn) spdBtn.textContent = `x${snap.speed}`;
      const focus=document.getElementById('bt-focus');if(focus){focus.textContent=snap.focusName?'Mục tiêu: '+snap.focusName+' · '+Math.max(0,snap.focusHp).toLocaleString('vi-VN')+'/'+snap.focusMaxHp.toLocaleString('vi-VN')+' HP':'Chạm vào đối thủ để chọn mục tiêu';}
      const nextTarget=document.getElementById('btn-r19-target');if(nextTarget){nextTarget.disabled=snap.liveEnemies<2;nextTarget.title='Chuyển sang đối thủ còn sống tiếp theo';}
      const mode=document.getElementById('r19-mode');if(mode)mode.textContent=snap.autoBattle?'Tự động · kỹ năng tự thi triển':'Thủ công · chọn mục tiêu, giữ nộ đến khi cần';
      const autoControl=document.getElementById('btn-battle-auto');if(autoControl){autoControl.setAttribute('aria-pressed',String(snap.autoBattle));autoControl.setAttribute('aria-label',snap.autoBattle?'Tự động đang bật':'Tự động đang tắt');}
      const autoImg = document.getElementById('img-battle-auto');
      const autoSrc=snap.autoBattle?'./assets/ui/btn_pve_at.webp':'./assets/ui/btn_pve_mt.webp';
      if(autoImg&&autoImg.getAttribute('src')!==autoSrc)autoImg.src=autoSrc;

      const focused=document.activeElement;const focusKey=focused&&['ultSlot','ultPet','orbSlot','orbPet'].find(k=>focused.dataset?.[k]!=null);const focusValue=focusKey?focused.dataset[focusKey]:null;
      // 5 Hero Cards + Slot 6 White Bạch Kỳ Lân (with status buff icons row above each hero!)
      const hudIdentity=JSON.stringify([snap.ourUnits.map(u=>[u.slot,u.id,u.name,u.elem,u.p3]),snap.petName,snap.petP3]);
      const heroStatus=u=>u.casting?'Thi triển':u.queued?'Đang chờ':u.ready?'Tuyệt kỹ':u.block&&u.block!=='Thiếu nộ'?u.block:Math.max(0,Math.min(100,Math.round(u.hp/Math.max(1,u.maxHp)*100)))+'% HP';
      const petStatus=snap.petCasting?'Thi triển':snap.petQueued?'Đang chờ':snap.petReady?'Sẵn sàng':snap.petBlock&&snap.petBlock!=='Thiếu nộ'?snap.petBlock:snap.petRage+'% nộ';
      const cardsRow = document.getElementById('battle-cards-row');
      if (cardsRow) {
        const heroCards = snap.ourUnits.map(u => {
          const hpPct = Math.max(0, Math.min(100, Math.round((u.hp / Math.max(1, u.maxHp)) * 100)));
          const hpCls = hpPct <= 30 ? 'low' : (hpPct <= 60 ? 'mid' : '');
          const dead = u.hp <= 0;
          const buffsHtml = (u.buffs || []).map(src => `<img src="./${src}" alt="">`).join('');
          return `
            <div class="b-card-wrap">
              <div class="b-buff-row">${buffsHtml}</div>
              <button class="b-card ${u.ready ? 'ready' : ''} ${dead ? 'dead' : ''}" data-ult-slot="${u.slot}" type="button" title="${UI.esc(u.name)} · HP ${u.hp.toLocaleString('vi-VN')}/${u.maxHp.toLocaleString('vi-VN')} · Nộ ${u.rage}% · ${UI.esc(u.skillName)}" aria-label="${UI.esc(u.name)}: ${u.ready?'Có thể dùng tuyệt kỹ':dead?'Đã gục':'Nộ '+u.rage+'%'}">
                <img class="bc-p3" src="./${u.p3}" alt="${UI.esc(u.name)}">
                <img class="bc-frame" src="./assets/ui/headframe_${u.elem}.webp" alt="">
                ${u.ready ? `<img class="bc-ready-arrow" src="./assets/ui/ready_arrow.webp" alt="Sẵn sàng">` : ''}
                <div class="bc-bars">
                  <span class="r16-card-name">${UI.esc(u.name)}</span><span class="r16-card-status">${dead?'Gục':u.ready?'Tuyệt kỹ':hpPct+'% HP'}</span>
                  <div class="bc-hp-track"><div class="bc-hp-fill ${hpCls}" style="width:${hpPct}%"></div></div>
                  <div class="bc-rage-track"><div class="bc-rage-fill" style="width:${Math.min(100, u.rage)}%"></div></div>
                </div>
              </button>
            </div>
          `;
        }).join('');

        const petReady = snap.petReady;
        const petCard = `
          <div class="b-card-wrap">
            <div class="b-buff-row"></div>
            <button class="b-card ${petReady ? 'ready' : ''}" data-ult-pet="1" type="button" title="${UI.esc(snap.petName)} · Nộ ${snap.petRage}%" aria-label="${UI.esc(snap.petName)}: ${petReady?'Có thể thi triển':'Nộ '+snap.petRage+'%'}">
              <img class="bc-p3" src="./${snap.petP3}" alt="${UI.esc(snap.petName)}">
              <img class="bc-frame" src="./assets/ui/headframe_light.webp" alt="">
              ${petReady ? `<img class="bc-ready-arrow" src="./assets/ui/ready_arrow.webp" alt="Thần Thú">` : ''}
              <div class="bc-bars"><span class="r16-card-name">${UI.esc(snap.petName)}</span><span class="r16-card-status">${petReady?'Sẵn sàng':snap.petRage+'% nộ'}</span>
                <div class="bc-rage-track" style="height:6px;"><div class="bc-rage-fill" style="width:${Math.min(100, snap.petRage)}%;background:linear-gradient(90deg,#26c6da,#fff176);"></div></div>
              </div>
            </button>
          </div>
        `;
        // Keep native image nodes and hit targets alive across HUD snapshots.
        if(cardsRow.dataset.r16Identity!==hudIdentity||cardsRow.children.length!==snap.ourUnits.length+1){
          cardsRow.innerHTML=heroCards+petCard;cardsRow.dataset.r16Identity=hudIdentity;
        }
        const updateArrow=(button,ready,label)=>{
          let arrow=button.querySelector('.bc-ready-arrow');
          if(ready&&!arrow){arrow=document.createElement('img');arrow.className='bc-ready-arrow';arrow.src='./assets/ui/ready_arrow.webp';arrow.alt=label;button.append(arrow);}
          if(arrow)arrow.hidden=!ready;
        };
        for(const u of snap.ourUnits){
          const button=cardsRow.querySelector('[data-ult-slot="'+u.slot+'"]');if(!button)continue;
          const pct=Math.max(0,Math.min(100,Math.round(u.hp/Math.max(1,u.maxHp)*100))),dead=u.hp<=0;
          button.classList.toggle('ready',u.ready);button.classList.toggle('dead',dead);
          button.title=u.name+' · HP '+u.hp.toLocaleString('vi-VN')+'/'+u.maxHp.toLocaleString('vi-VN')+' · Nộ '+u.rage+'% · '+u.skillName+' · '+u.targetLabel+' · '+heroStatus(u);
          button.setAttribute('aria-label',button.title);
          button.classList.toggle('r19-queued',!!u.queued);button.classList.toggle('r19-casting',!!u.casting);
          button.querySelector('.r16-card-status').textContent=heroStatus(u);
          const hp=button.querySelector('.bc-hp-fill');hp.classList.toggle('low',pct<=30);hp.classList.toggle('mid',pct>30&&pct<=60);hp.style.width=pct+'%';
          button.querySelector('.bc-rage-fill').style.width=Math.min(100,u.rage)+'%';updateArrow(button,u.ready,'Sẵn sàng');
          const buffs=button.parentElement.querySelector('.b-buff-row'),key=JSON.stringify(u.buffs||[]);
          if(buffs.dataset.r16Buffs!==key){buffs.replaceChildren(...(u.buffs||[]).map(src=>{const img=document.createElement('img');img.src='./'+src;img.alt='';return img;}));buffs.dataset.r16Buffs=key;}
        }
        const pet=cardsRow.querySelector('[data-ult-pet]');if(pet){
          pet.classList.toggle('ready',petReady);pet.classList.toggle('r19-queued',snap.petQueued);pet.classList.toggle('r19-casting',snap.petCasting);pet.title=snap.petName+' · '+snap.petSkill+' · Nộ '+snap.petRage+'% · '+petStatus+(snap.petRemaining==null?'':' · Còn '+snap.petRemaining+' lượt');pet.setAttribute('aria-label',pet.title);
          pet.querySelector('.r16-card-status').textContent=petStatus;pet.querySelector('.bc-rage-fill').style.width=Math.min(100,snap.petRage)+'%';updateArrow(pet,petReady,'Thần Thú');
        }
        cardsRow.querySelectorAll('[data-ult-slot]').forEach(b => {
          b.onclick = () => this.requestBattleSkill(Number(b.dataset.ultSlot));
        });
        const pBtn = cardsRow.querySelector('[data-ult-pet]');
        if (pBtn) pBtn.onclick = () => this.requestBattleSkill();
      }

      // 6 Elemental Rage Orbs (pure radial glow + orb_*.webp + bp_ball_specular.webp!)
      const orbsRow = document.getElementById('battle-orbs');
      if (orbsRow) {
        const heroOrbs = snap.ourUnits.map(u => `
          <button class="orb-btn ${u.ready ? 'ready' : ''}" data-orb-slot="${u.slot}" type="button" aria-label="${UI.esc(u.name)} · Nộ ${u.rage}%">
            <img class="orb-img" src="./assets/orig_ui/orb_${u.elem}.webp" style="opacity:${u.hp <= 0 ? 0.25 : (0.45 + (u.rage / 100) * 0.55)};" alt="">
            <img class="orb-spec" src="./assets/ui/bp_ball_specular.webp" alt="">
            <span class="orb-pct">${u.rage}%</span>
          </button>
        `).join('');
        const petOrb = `
          <button class="orb-btn ${snap.petReady ? 'ready' : ''}" data-orb-pet="1" type="button" aria-label="${UI.esc(snap.petName)} · Nộ ${snap.petRage}%">
            <img class="orb-img" src="./assets/orig_ui/orb_light.webp" style="opacity:${0.45 + (snap.petRage / 100) * 0.55};" alt="">
            <img class="orb-spec" src="./assets/ui/bp_ball_specular.webp" alt="">
            <span class="orb-pct">${snap.petRage}%</span>
          </button>
        `;
        if(orbsRow.dataset.r16Identity!==hudIdentity||orbsRow.children.length!==snap.ourUnits.length+1){orbsRow.innerHTML=heroOrbs+petOrb;orbsRow.dataset.r16Identity=hudIdentity;}
        const updateOrb=(button,name,rage,ready,opacity)=>{if(!button)return;button.classList.toggle('ready',ready);button.setAttribute('aria-label',name+' · Nộ '+rage+'%');button.querySelector('.orb-img').style.opacity=opacity;button.querySelector('.orb-pct').textContent=rage+'%';};
        for(const u of snap.ourUnits)updateOrb(orbsRow.querySelector('[data-orb-slot="'+u.slot+'"]'),u.name,u.rage,u.ready,u.hp<=0?.25:.45+u.rage/100*.55);
        updateOrb(orbsRow.querySelector('[data-orb-pet]'),snap.petName,snap.petRage,snap.petReady,.45+snap.petRage/100*.55);
        orbsRow.querySelectorAll('[data-orb-slot]').forEach(b => {
          b.onclick = () => this.requestBattleSkill(Number(b.dataset.orbSlot));
        });
        const po = orbsRow.querySelector('[data-orb-pet]');
        if (po) po.onclick = () => this.requestBattleSkill();
      }
      if(focusKey){const next=[...document.querySelectorAll('#battle-cards-row button,#battle-orbs button')].find(b=>b.dataset[focusKey]===focusValue);next?.focus({preventScroll:true});}
    },

    openBattlePauseModal() {
      const UI = global.MHGH_UI;
      this.app.battle.setPaused(true);
      const html = `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button id="btn-bp-resume" class="btn-jade" type="button">▶ Tiếp Tục Chiến Đấu</button>
          <button id="btn-bp-restart" class="btn-gold" type="button">Đánh lại${this.retryCostText(this.lastBattleConfig)}</button>
          <button id="btn-bp-exit" class="btn-imperial" type="button">Rút lui${['native_campaign','campaign'].includes(this.lastBattleConfig?.mode)?' · không hoàn Lương':''}</button>
        </div>
      `;
      UI.openModal('Tạm Dừng Chiến Đấu', html, { locked: true });
      document.getElementById('btn-bp-resume').onclick = () => { UI.closeModal(); this.app.battle.setPaused(false); };
      document.getElementById('btn-bp-restart').onclick = () => { UI.closeModal(); if (this.lastBattleConfig && this.startBattleWithConfig(this.lastBattleConfig) === false) this.exitBattleScreen(); };
      document.getElementById('btn-bp-exit').onclick = () => {
        UI.closeModal();
        this.exitBattleScreen();
      };
    },

    exitBattleScreen() {
      this.app.battle.stop();
      const scr = document.getElementById('scr-battle');
      if (scr) scr.classList.remove('active');
      global.MHGH_Audio.playBgm('main');
      this.app.refreshHeader();
      this.app.renderCurrentScreen();
    },

    handleBattleFinish(res) {
      const S = global.MHGH_State;
      const UI = global.MHGH_UI;
      const st = res.stage || {};
      if (res.mode !== 'sandbox' && this.r8Settled) return;
      if (res.mode !== 'sandbox') this.r8Settled = true;
      let bonusText = '';
      if(res.mode==='native_campaign'){
        if(res.victory){bonusText=S.settleNativeMission(st.id,res.stars);if(st.supplyId)bonusText+=' · '+S.activityWinSupply(st.supplyId,st.id);}
        this.app.refreshHeader();
      }else if(res.victory&&res.mode==='lunjian'&&S.heroNativeMode()){
        const floor=st.nativeFloor,row=S.gameData.nativeHeroesR82.map_lunjian[floor];
        if(row&&S.data.nativeLunjianFloor===floor){
          S.data.stats.battlesWon=(S.data.stats.battlesWon||0)+1;
          const names=[];
          for(const [k,v] of Object.entries(row.rewards)){
            if(k==='1')S.data.gold+=v.value;
            else if(S.gameData.nativeHeroesR82.materials[k])S.addHeroMaterial(k,v.value);
            else continue;
            names.push('+'+UI.fmtNum(v.value)+' '+(k==='1'?'Bạc':S.gameData.nativeHeroesR82.materials[k].name));
          }
          S.data.nativeLunjianFloor++;bonusText=names.join(' · ');S.save();this.app.refreshHeader();
        }
      }else if (res.victory && res.mode !== 'sandbox' && res.mode!=='lunjian') {
        S.data.stats.battlesWon = (S.data.stats.battlesWon || 0) + 1;
        const gainGold = (st.rewardGold || 10000) + (res.lootGold || 0);
        const gainKnb = st.rewardKnb || 100;
        const nativeGrant = res.mode==='campaign'&&st.id?S.grantHeroHub(st.id):null;
        const gainExp = nativeGrant?nativeGrant.xp:(st.rewardExp || 150);
        S.data.gold += gainGold;
        S.data.knb += gainKnb;
        S.addExp(gainExp);
        bonusText = `+${UI.fmtNum(gainGold)} Bạc · +${gainKnb} KNB · +${gainExp} EXP`+(nativeGrant?' · +'+UI.fmtNum(nativeGrant.rice)+' Gạo':'');

        if (res.mode === 'campaign' && st.id) {
          bonusText += S.grantNativeHub(st.id);
          const prevStars = S.data.campaign.stageStars[st.id] || 0;
          S.data.campaign.stageStars[st.id] = Math.max(prevStars, res.stars);
          if (st.id >= S.data.campaign.maxStage) S.data.campaign.maxStage = Math.min(49, st.id + 1);
        } else if (res.mode === 'tower') {
          S.data.towerFloor++;
          S.data.breakStone += 10;
          if(S.campaignNativeMode())bonusText+=' · '+S.activityWinBattle('tower');
        } else if (res.mode === 'arena') {
          S.data.arenaWins++;
          if (st.targetRank) S.data.arenaRank = Math.min(S.data.arenaRank, st.targetRank);
          S.data.essence += 80;
          if(S.campaignNativeMode())bonusText+=' · '+S.activityWinBattle('arena');
        } else if (st.onWinBonus) {
          st.onWinBonus();
        }
        S.save();
        this.app.refreshHeader();
      }

      const maxDmg = Math.max(1, ...(res.damageReport || []).map(x => x.dmg || 0));
      const dmgHtml = (res.damageReport || []).map(d => `
        <div class="end-dmg-row">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#ffe891;">${UI.esc(d.name)}</span>
          <div class="end-dmg-track"><div class="end-dmg-fill" style="width:${Math.round((d.dmg / maxDmg) * 100)}%"></div></div>
          <span style="text-align:right;color:#ffab40;">${UI.fmtNum(d.dmg)}</span>
        </div>
      `).join('');

      const starsHtml = [1, 2, 3].map(i => `<img src="./assets/orig_ui/${i <= res.stars ? 'end_star.webp' : 'end_star_bg.webp'}" alt="★">`).join('');
      const modalHtml = `
        <div class="end-modal-card">
          <img class="end-title-img" src="./assets/orig_ui/${res.victory ? 'end_title_win.webp' : 'end_title_lose.webp'}" alt="${res.victory ? 'Chiến Thắng' : 'Thất Bại'}">
          ${res.victory ? `<div class="end-stars">${starsHtml}</div>` : '<div style="font-size:13px;font-weight:900;color:#ff8a80;margin:6px 0;">Thất Bại — Hãy nâng cấp Võ Hiệp &amp; Trang Bị!</div>'}
          ${bonusText ? `<div style="font-size:12px;font-weight:900;color:#69f0ae;margin-bottom:6px;">${bonusText}</div>` : ''}
          <div class="end-dmg-list">
            <div style="font-size:11px;font-weight:900;color:#ffd56b;margin-bottom:4px;">📊 Thống Kê Sát Thương Đội Hình</div>
            ${dmgHtml}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
            <button id="btn-end-retry" class="btn-imperial" type="button">Đánh lại${this.retryCostText(this.lastBattleConfig)}</button>
            <button id="btn-end-done" class="btn-gold" type="button">Về màn hình trước</button>
          </div>
          ${res.victory&&res.mode==='native_campaign'&&this.nextNativeMission()?'<button id="btn-r17-next" class="btn-jade" type="button" style="width:100%;margin-top:8px">Nhiệm vụ tiếp theo</button>':''}
        </div>
      `;
      UI.openModal('', modalHtml, { raw: true, locked: true });
      document.getElementById('btn-end-retry').onclick = () => {
        UI.closeModal();
        if (this.lastBattleConfig && this.startBattleWithConfig(this.lastBattleConfig) === false) this.exitBattleScreen();
      };
      const nextBtn=document.getElementById('btn-r17-next');if(nextBtn)nextBtn.onclick=()=>{UI.closeModal();this.exitBattleScreen();this.openNextNativeMission();};
      document.getElementById('btn-end-done').onclick = () => {
        UI.closeModal();
        this.exitBattleScreen();
      };
    },
  };

  global.MHGH_WorldUI = WorldUI;
})(window);
