// js/ui/gear-inventory.js — Trang Bị (3-Tab, 3-Pane), Bảo Vật (32), Thần Thú & Linh Thú (4 Skins + 20),
// Thương Hội (3×3 Wooden Shelf), Túi Đồ (5-Col Grid), Đồ Giám (146 Võ Hiệp + 24 Trang Bị + 32 Bảo Vật)
(function (global) {
  'use strict';

  const GearInv = {
    eqTab: 'str', // 'str' | 'soul' | 'gem'
    selectedHeroId: 'fengzushi5',
    selectedSlot: 'weapon',
    selectedShopId: 'sh_1',
    bagTab: 'items',
    selectedBagKey: 'trainDan',
    bookTab: 'heroes',
    bookQuery: '',
    bookRarity: 'ALL',
    petRaf: null,

    init(app) {
      this.app = app;
      document.querySelectorAll('[data-eqtab]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          if (!global.MHGH_State.canAccess(b.dataset.eqtab)) return;
          this.eqTab = b.dataset.eqtab;
          document.querySelectorAll('[data-eqtab]').forEach(x => x.classList.toggle('active', x === b));
          this.renderEquip();
        };
      });
      document.querySelectorAll('[data-bagtab]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.bagTab = b.dataset.bagtab;
          document.querySelectorAll('[data-bagtab]').forEach(x => x.classList.toggle('active', x === b));
          this.renderBag();
        };
      });
      document.querySelectorAll('[data-booktab]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.bookTab = b.dataset.booktab;
          document.querySelectorAll('[data-booktab]').forEach(x => x.classList.toggle('active', x === b));
          this.renderBook();
        };
      });
    },

    stopPetAnim() {
      if (this.petRaf) {
        cancelAnimationFrame(this.petRaf);
        this.petRaf = null;
      }
    },

    // 1. TRANG BỊ 3-PANE (LEFT 5 HEROES | MIDDLE 4 SLOTS | RIGHT STATS + UPGRADE)
    renderNativeEquip() {
      const S=global.MHGH_State,gd=this.app.gameData,n=gd.nativeItemsR81,UI=global.MHGH_UI;
      const root=document.getElementById('equip-layout');
      if(!root||!S.canAccess('equip'))return;
      if(!S.data.ownedHeroes.includes(this.selectedHeroId))this.selectedHeroId=S.data.squad[0];
      const hero=this.selectedHeroId,p=S.getHeroProg(hero),slots=S.equipmentSlots();
      const labels={helm:'Mũ',weapon:'Kiếm',armor:'Áo',belt:'Đai',shoe:'Giày'};
      const effects={1:'HP',2:'Công',3:'Thủ',4:'Hồi',6:'Tốc'};
      const fallback={helm:'slot_manual',weapon:'slot_weapon',armor:'slot_armor',belt:'slot_accessory',shoe:'slot_accessory'};
      if(!slots.includes(this.selectedSlot))this.selectedSlot='weapon';
      if(S.gate(this.eqTab)>S.data.playerLv)this.eqTab='str';
      const slot=this.selectedSlot,item=S.findEquipment(p.equip[slot]),lv=item?S.nativeLevel(item.id):0;
      const avail=n.equipment.filter(e=>e.slot===slot&&S.data.ownedEquip.includes(e.id)&&!S.usedByOther('equip',e.id,hero,slot));
      const recipe=item&&n.upgrades[item.rawId],next=recipe&&S.findEquipment('ne_'+recipe.upgradeId);
      const heroList=S.data.squad.map(id=>`<button class="equip-hero-btn ${id===hero?'active':''}" data-eq-h="${id}"><img src="./${gd.roles[id]?.p3||''}" alt=""><span>${UI.esc(S.getHeroDef(id).name)}</span></button>`).join('');
      const slotList=slots.map(k=>{const e=S.findEquipment(p.equip[k]);return `<button class="eq-slot-btn ${k===slot?'active':''}" data-eq-sl="${k}"><img src="./${e?e.icon:'assets/orig_ui/'+fallback[k]+'.webp'}" alt=""><small>${labels[k]}${e?' +'+S.nativeLevel(e.id):''}</small></button>`;}).join('');
      const title=`<section class="r151-eq-showcase"><div class="r151-eq-art"><img src="./${item?item.icon:'assets/orig_ui/'+fallback[slot]+'.webp'}" alt=""></div><div class="r151-eq-ident"><small>${UI.esc(S.getHeroDef(hero).name)} · ${labels[slot]}</small><h2>${UI.esc(item?item.name:'Chưa có '+labels[slot])}</h2>${item?`<div class="r151-eq-value"><span>${effects[item.effectType]}</span><strong>+${S.nativeValue(item).toLocaleString('vi-VN')}</strong></div><div>Cường hóa +${lv} / ${S.levelCap('strengthLimit')}</div>`:'<p>Chọn trang bị đã sở hữu ở bên dưới.</p>'}</div></section>`;
      let detail='';
      if(this.eqTab==='str'){
        detail=title+(item?`<p>Phí cường hóa: ${(S.nativeCost(item)||0).toLocaleString('vi-VN')} Bạc · Giới hạn +${S.levelCap('strengthLimit')}</p><div class="r151-eq-operations"><button id="btn-eq-up1" class="btn-gold btn-sm">Cường hóa +1</button><button id="btn-eq-up5" class="btn-imperial btn-sm">Cường hóa +5</button></div>`:'')+
          (next?`<div class="info-panel" style="margin-top:6px"><img style="width:32px;height:32px" src="./${next.icon}" alt=""> ${UI.esc(next.name)}<div>Yêu cầu cường hóa +${recipe.requireLevel}</div>${Object.entries(recipe.materials).map(([k,v])=>`<div>${UI.esc(n.materials[k].name)}: ${S.data.nativeMaterials[k]||0}/${v.value}</div>`).join('')}<button id="btn-native-upgrade" class="btn-gold btn-sm">Thăng bậc</button></div>`:'')+
          `<button id="btn-eq-swap" class="btn-jade btn-sm" style="margin-top:6px">Chọn trang bị (${avail.length})</button>`+(item?'<button id="btn-native-unequip" class="btn-imperial btn-sm">Tháo</button>':'')+
          '<details class="r151-source-note"><summary>Gợi ý thu nhận trang bị</summary>Bách Chiến: hồi Kháng Kim, Phá Trận, Trại Kim. Giày: đổi điểm Tỷ Võ (chưa mở đường đổi).</details>';
      }else if(this.eqTab==='gem'){
        const gems=n.gems.filter(g=>(S.data.nativeGemCounts[g.id]||0)>S.nativeGemUsed(g.id,hero,slot));
        detail=title+`<div>Ngọc đã khảm: ${UI.esc(gd.gems.find(g=>g.id===p.eqGems[slot])?.name||'Trống')}</div><button id="btn-native-unsocket" class="btn-imperial btn-sm">Tháo ngọc</button>`+
          gems.map(g=>`<button data-native-gem="${g.id}" class="btn-blue btn-sm"><img src="./${g.icon}" style="width:22px;height:22px" alt="">${UI.esc(g.name)}</button>`).join('');
      }else{
        detail=title+`<p>Phụ Linh hiện tại: ${UI.esc(n.magic.find(x=>x.id===S.data.nativeMagic?.[item?.id])?.name||'Chưa gắn')}</p>`+n.magic.filter(x=>S.lootCount(x.rawId)>0).map(x=>`<div class="h-card"><img class="hc-ico" src="./${x.icon}" alt=""><div class="hc-body">${UI.esc(x.name)}<div>${S.lootCount(x.rawId)}/${x.raw.needCount} phù · ${UI.fmtNum(x.raw.silver)} Bạc</div><small>${UI.esc(x.description)}</small></div><button class="btn-gold btn-sm" data-r11-magic="${x.id}" ${!item||S.data.nativeMagic?.[item.id]===x.id?'disabled':''}>Phụ Linh</button></div>`).join('')+'<small>Kiếm phù từ nhiệm vụ; thay phù sẽ tiêu hao phù mới.</small>';
      }
      root.innerHTML=`<div class="equip-hero-col"><h3>Võ hiệp</h3>${heroList}</div><div class="equip-slot-col"><h3>Trang bị</h3>${slotList}</div><div class="equip-detail-pane r151-eq-detail">${detail}</div>`;
      const refresh=()=>{this.app.refreshHeader();this.renderNativeEquip();};
      root.querySelectorAll('[data-eq-h]').forEach(b=>b.onclick=()=>{this.selectedHeroId=b.dataset.eqH;this.renderNativeEquip();});
      root.querySelectorAll('[data-eq-sl]').forEach(b=>b.onclick=()=>{this.selectedSlot=b.dataset.eqSl;this.renderNativeEquip();});
      for(const [key,count] of [['#btn-eq-up1',1],['#btn-eq-up5',5]]){const b=root.querySelector(key);if(b)b.onclick=()=>{if(!S.strengthenNative(hero,slot,count))UI.toast('Không đủ Bạc hoặc đã đạt giới hạn!');refresh();};}
      const up=root.querySelector('#btn-native-upgrade');if(up)up.onclick=()=>{if(!S.upgradeNative(hero,slot))UI.toast('Chưa đủ cấp/nguyên liệu hoặc đã sở hữu bậc kế tiếp!');refresh();};
      const off=root.querySelector('#btn-native-unequip');if(off)off.onclick=()=>{S.equipNative(hero,slot,null);refresh();};
      const swap=root.querySelector('#btn-eq-swap');if(swap)swap.onclick=()=>{
        if(!avail.length)return UI.toast('Chưa có trang bị phù hợp!');
        const modal=UI.openModal('Chọn '+labels[slot],avail.map(e=>`<div class="h-card"><img class="hc-ico" src="./${e.icon}" alt=""><div class="hc-body"><strong>${UI.esc(e.name)}</strong><div>${effects[e.effectType]} +${S.nativeValue(e)}</div></div><button data-pick-eq="${e.id}" class="btn-gold btn-sm">Mặc</button></div>`).join(''));
        modal.querySelectorAll('[data-pick-eq]').forEach(b=>b.onclick=()=>{if(!S.equipNative(hero,slot,b.dataset.pickEq))return UI.toast('Trang bị không có sẵn!');UI.closeModal();refresh();});
      };
      root.querySelectorAll('[data-native-gem]').forEach(b=>b.onclick=()=>{
        const id=b.dataset.nativeGem;if(!item||!S.canAccess('gem')||(S.data.nativeGemCounts[id]||0)<=S.nativeGemUsed(id,hero,slot))return UI.toast('Cần trang bị và ngọc có sẵn!');
        p.eqGems[slot]=id;S.save();refresh();
      });
      root.querySelectorAll('[data-r11-magic]').forEach(b=>b.onclick=()=>{if(!S.attachNativeMagic(hero,slot,b.dataset.r11Magic))return UI.toast('Thiếu phù/Bạc, trang bị hoặc cấp mở khóa!');refresh();});
      const uns=root.querySelector('#btn-native-unsocket');if(uns)uns.onclick=()=>{delete p.eqGems[slot];S.save();refresh();};
    },

    renderEquip() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const root = document.getElementById('equip-layout');
      if (!root) return;
      if(S.nativeMode()) return this.renderNativeEquip();
      if (S.gate(this.eqTab) > S.data.playerLv) this.eqTab = 'str';
      if (!S.data.ownedHeroes.includes(this.selectedHeroId)) this.selectedHeroId = S.data.squad[0];
      const prog = S.getHeroProg(this.selectedHeroId);
      const slot = this.selectedSlot || 'weapon';
      const eqId = prog.equip[slot];
      const eq = eqId && gd.equipment.find(e => e.id === eqId);
      const eqLv = prog.eqLv[slot] || 1;
      const eqSoul = prog.eqSoul[slot] || 0;
      const gemId = prog.eqGems[slot];
      const gem = gemId && gd.gems.find(g => g.id === gemId);

      const leftHtml = S.data.squad.map(id => {
        const h = S.getHeroDef(id);
        return `
          <button class="equip-hero-btn ${id === this.selectedHeroId ? 'active' : ''}" data-eq-h="${id}" type="button">
            <img src="./${gd.roles[id] ? gd.roles[id].p3 : ''}" alt="${UI.esc(h.name)}">
            <span>${UI.esc(h.name)}</span>
          </button>
        `;
      }).join('');

      const slots = ['weapon', 'armor', 'helm', 'shoe'];
      const slotFallbacks = { weapon: 'slot_weapon', armor: 'slot_armor', helm: 'slot_manual', shoe: 'slot_accessory' };
      const midHtml = slots.map(sl => {
        const eId = prog.equip[sl];
        const eObj = eId && gd.equipment.find(e => e.id === eId);
        const lv = prog.eqLv[sl] || 1;
        return `
          <button class="eq-slot-btn ${sl === slot ? 'active' : ''}" data-eq-sl="${sl}" type="button">
            <img src="./${eObj ? eObj.icon : 'assets/orig_ui/' + slotFallbacks[sl] + '.webp'}" alt="${sl}">
            <small>${UI.SLOT_LABEL[sl]} ${eObj ? `+${lv}` : ''}</small>
          </button>
        `;
      }).join('');

      let rightHtml = '';
      if (this.eqTab === 'str') {
        const curAtk = eq ? Math.round((eq.atk + (eqLv - 1) * eq.grow) * (1 + eqSoul * 0.08)) : 0;
        const nextAtk = eq ? Math.round((eq.atk + eqLv * eq.grow) * (1 + eqSoul * 0.08)) : 0;
        const curHp = eq ? Math.round((eq.hp + (eqLv - 1) * Math.round(eq.grow * 0.8)) * (1 + eqSoul * 0.08)) : 0;
        const nextHp = eq ? Math.round((eq.hp + eqLv * Math.round(eq.grow * 0.8)) * (1 + eqSoul * 0.08)) : 0;
        const cost = eqLv * 1800;
        rightHtml = `
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <img src="./${eq ? eq.icon : 'assets/orig_ui/' + slotFallbacks[slot] + '.webp'}" style="width:46px;height:46px;object-fit:contain;" alt="">
              <div>
                <div style="font-weight:900;color:#ffe891;font-size:13.5px;">${eq ? UI.esc(eq.name) : 'Chưa Trang Bị'}</div>
                <div style="font-size:11px;color:#ff8a80;">${eq ? `${eq.rarity} · Cường Hóa +${eqLv}` : UI.SLOT_LABEL[slot]}</div>
              </div>
            </div>
            ${eq ? `
              <div class="eq-compare-row"><span>Cấp: +${eqLv}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">+${eqLv + 1}</span></div>
              <div class="eq-compare-row"><span>Công: ${UI.fmtNum(curAtk)}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">${UI.fmtNum(nextAtk)}</span></div>
              <div class="eq-compare-row"><span>HP: ${UI.fmtNum(curHp)}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">${UI.fmtNum(nextHp)}</span></div>
              <div style="font-size:11px;color:#e3c89a;margin-top:4px;">Phí cường hóa: <strong style="color:#ffe57f;">${UI.fmtNum(cost)} Bạc</strong></div>
            ` : `<div style="font-size:11.5px;color:#e3c89a;margin:10px 0;">Hãy chọn một trang bị ở danh sách bên dưới để mặc cho tướng.</div>`}
          </div>
          <div style="display:flex;flex-direction:column;gap:5px;margin-top:8px;">
            ${eq ? `
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
                <button id="btn-eq-up1" class="btn-imperial btn-sm" type="button">Cường Hóa +1</button>
                <button id="btn-eq-up5" class="btn-gold btn-sm" type="button">Cao Nhất +5</button>
              </div>
            ` : ''}
            <button id="btn-eq-swap" class="btn-blue btn-sm" type="button">🔄 Đổi Trang Bị (${UI.SLOT_LABEL[slot]})</button>
          </div>
        `;
      } else if (this.eqTab === 'soul') {
        const needDust = (eqSoul + 1) * 5;
        rightHtml = `
          <div>
            <div style="font-weight:900;color:#ffe891;font-size:13.5px;margin-bottom:6px;">✨ Phụ Linh: ${eq ? UI.esc(eq.name) : UI.SLOT_LABEL[slot]}</div>
            <div class="eq-compare-row"><span>Bậc Phụ Linh: +${eqSoul}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">+${eqSoul + 1}</span></div>
            <div class="eq-compare-row"><span>Hiệu Suất: +${eqSoul * 8}%</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">+${(eqSoul + 1) * 8}%</span></div>
            <div style="font-size:11.5px;color:#80d8ff;margin-top:8px;">💎 Linh Thạch đang có: <strong>${S.data.soulDust}</strong> (Cần ${needDust})</div>
          </div>
          <button id="btn-eq-soul" class="btn-jade" style="width:100%;margin-top:10px;" type="button" ${!eq ? 'disabled' : ''}>✨ Phụ Linh Lên Bậc +${eqSoul + 1}</button>
        `;
      } else {
        const availGems = gd.gems.filter(g => S.data.gemBag.includes(g.id) && (S.isDemo() || !S.usedByOther('eqGems',g.id,this.selectedHeroId,slot)));
        rightHtml = `
          <div>
            <div style="font-weight:900;color:#ffe891;font-size:13px;margin-bottom:6px;">💠 Khảm Ngọc (${UI.SLOT_LABEL[slot]})</div>
            <div class="info-panel" style="padding:6px 8px;display:flex;align-items:center;gap:8px;">
              <img src="./${gem ? gem.icon : 'assets/orig_ui/eq_gem_slot.webp'}" style="width:36px;height:36px;" alt="">
              <div style="font-size:11px;">
                <strong style="color:#69f0ae;">${gem ? UI.esc(gem.name) : 'Ô Ngọc Trống'}</strong><br>
                <span style="color:#e3c89a;">${gem ? `+${gem.hp} HP · +${gem.atk} Công · +${gem.def} Thủ` : 'Chọn ngọc bên dưới để khảm!'}</span>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px;max-height:175px;overflow-y:auto;">
              ${availGems.map(g => `
                <button class="btn-blue btn-sm" data-socket-gem="${g.id}" type="button" style="justify-content:flex-start;gap:4px;padding:4px 6px;">
                  <img src="./${g.icon}" style="width:20px;height:20px;" alt="">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${UI.esc(g.name)}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }

      root.innerHTML = `
        <div class="equip-hero-col">${leftHtml}</div>
        <div class="equip-slot-col">${midHtml}</div>
        <div class="equip-detail-pane">${rightHtml}</div>
      `;

      root.querySelectorAll('[data-eq-h]').forEach(b => {
        b.onclick = () => { this.selectedHeroId = b.dataset.eqH; this.renderEquip(); };
      });
      root.querySelectorAll('[data-eq-sl]').forEach(b => {
        b.onclick = () => { this.selectedSlot = b.dataset.eqSl; this.renderEquip(); };
      });

      const up = (n) => {
        if (!eq) return;
        let done = 0;
        for (let i = 0; i < n; i++) {
          const cur = prog.eqLv[slot] || 1;
          if (cur >= S.levelCap('strengthLimit')) break;
          const c = cur * 1800;
          if (S.data.gold < c) break;
          S.data.gold -= c;
          prog.eqLv[slot] = cur + 1;
          done++;
        }
        if (done === 0) return UI.toast('Không đủ Bạc hoặc đã tối đa cấp 120!');
        S.save();
        global.MHGH_Audio.playSfx('cf_star');
        this.app.refreshHeader();
        this.renderEquip();
        UI.toast(`Cường hóa ${eq.name} lên +${prog.eqLv[slot]}!`);
      };
      const b1 = root.querySelector('#btn-eq-up1');
      if (b1) b1.onclick = () => up(1);
      const b5 = root.querySelector('#btn-eq-up5');
      if (b5) b5.onclick = () => up(5);

      const bSwap = root.querySelector('#btn-eq-swap');
      if (bSwap) bSwap.onclick = () => {
        const list = gd.equipment.filter(e => e.slot === slot && (S.isDemo() || (S.data.ownedEquip.includes(e.id) && !S.usedByOther('equip',e.id,this.selectedHeroId,slot)) || e.id === prog.equip[slot]));
        if (!list.length) return UI.toast('Chưa có trang bị phù hợp trong kho!');
        const html = list.map(e => `
          <div class="h-card">
            <img class="hc-ico" src="./${e.icon}" alt="">
            <div class="hc-body">
              <div class="hc-title">${UI.esc(e.name)} (${e.rarity})</div>
              <div class="hc-desc">Công +${UI.fmtNum(e.atk)} · HP +${UI.fmtNum(e.hp)} · Thủ +${UI.fmtNum(e.def)}</div>
            </div>
            <button class="btn-gold btn-sm" data-pick-eq="${e.id}" type="button">${prog.equip[slot] === e.id ? 'Đang Mặc' : 'Mặc'}</button>
          </div>
        `).join('');
        const bd = UI.openModal(`Chọn ${UI.SLOT_LABEL[slot]}`, html);
        bd.querySelectorAll('[data-pick-eq]').forEach(btn => {
          btn.onclick = () => {
            const id = btn.dataset.pickEq;
            if (id === prog.equip[slot]) { UI.closeModal(); return; }
            if (!S.isDemo() && (!S.data.ownedEquip.includes(id) || S.usedByOther('equip',id,this.selectedHeroId,slot))) return UI.toast('Trang bị không có sẵn!');
            prog.equip[slot] = id;
            if (S.isDemo() && !S.data.ownedEquip.includes(id)) S.data.ownedEquip.push(id);
            S.save();
            global.MHGH_Audio.playSfx('hero_picked');
            UI.closeModal();
            this.app.refreshHeader();
            this.renderEquip();
            UI.toast('Đã thay đổi trang bị thành công!');
          };
        });
      };

      const bSoul = root.querySelector('#btn-eq-soul');
      if (bSoul) bSoul.onclick = () => {
        if (!eq || !S.canAccess('soul')) return;
        const need = (eqSoul + 1) * 5;
        if (S.data.soulDust < need) return UI.toast(`Cần ${need} Linh Thạch!`);
        S.data.soulDust -= need;
        prog.eqSoul[slot] = eqSoul + 1;
        S.save();
        global.MHGH_Audio.playSfx('mx25_buff');
        this.app.refreshHeader();
        this.renderEquip();
        UI.toast(`Phụ Linh ${eq.name} đạt Bậc +${prog.eqSoul[slot]}!`);
      };

      root.querySelectorAll('[data-socket-gem]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.socketGem;
          if (!S.canAccess('gem') || !eq || !S.data.gemBag.includes(id) || (!S.isDemo() && S.usedByOther('eqGems',id,this.selectedHeroId,slot))) return UI.toast('Ngọc hoặc trang bị chưa có sẵn!');
          prog.eqGems[slot] = id;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.app.refreshHeader();
          this.renderEquip();
          UI.toast('Đã khảm ngọc vào trang bị!');
        };
      });
    },

    // 2. BẢO VẬT (32 REAL ITEM_EQUIPMENT2)
    openR121Growth(kind,id){
      const S=global.MHGH_State,UI=global.MHGH_UI,item=S.r121Item(kind,id);if(!item)return;
      const p=S.r121Progress(id),lv=S.r121Level(kind,id),q=kind==='lingshou'?S.r121LingQuote(id):S.r122TrumpQuote(id);
      const list=S.r121Owned(kind).filter(x=>x!==id).map(x=>({id:x,item:S.r121Item(kind,x),q:S.r121FeedQuote(kind,id,x)}));
      const html=`<div class="info-panel"><strong>${UI.esc(item.name)} · Lv.${lv}/${S.r121Cap(kind,id)}</strong><div>EXP ${UI.fmtNum(p.xp)} · ${kind==='trump'?'Sao '+(p.star||0):'Đột phá +'+p.breakLv}</div><small>Nuốt vật phẩm cùng loại chưa trang bị. Vật phẩm bị tiêu hao vĩnh viễn; EXP vượt mốc được giữ cho lần mở giới hạn sau.</small></div>`+
        (q?`<div class="info-panel">Đột phá: ${Math.round(q.chance*100)}% · ${UI.fmtNum(q.gold)} Bạc ${q.point?'· '+q.point+' Tinh Hoa':''} · ${q.materials.map(([k,v])=>UI.esc(S.activityName(k))+' '+S.r121Count(k)+'/'+v).join(' · ')}<button class="btn-gold" id="btn-r121-break" ${S.data.gold>=q.gold&&(!q.point||S.activityWallet('essence81')>=q.point)&&q.materials.every(([k,v])=>S.r121Count(k)>=v)?'':'disabled'}>Đột phá</button></div>`:'')+
        list.map(x=>`<div class="h-card"><div class="hc-body">${UI.esc(x.item?.name||x.id)}<div>${x.q?'+'+x.q.gain+' EXP · Lv.'+x.q.level+' → '+x.q.next+(x.q.overflow?' · giữ '+x.q.overflow+' EXP dư':''):'Không đủ điều kiện'}</div></div><button class="btn-gold btn-sm" data-r121-feed="${x.id}" ${x.q?'':'disabled'}>Nuốt</button></div>`).join('');
      UI.openModal('Bồi dưỡng',html);
      document.querySelectorAll('[data-r121-feed]').forEach(btn=>btn.onclick=()=>{if(!confirm('Tiêu hao vĩnh viễn vật phẩm này?'))return;if(S.r121Feed(kind,id,btn.dataset.r121Feed)){this.app.refreshHeader();kind==='trump'?this.renderTrumps():this.renderPets();this.openR121Growth(kind,id);}});
      const bb=document.querySelector('#btn-r121-break');if(bb)bb.onclick=()=>{const ok=kind==='trump'?S.r122TrumpStar(id):S.r121LingBreak(id);if(ok===null)return;this.app.refreshHeader();kind==='trump'?this.renderTrumps():this.renderPets();this.openR121Growth(kind,id);UI.toast(ok?'Đột phá thành công':'Thất bại · tăng tỷ lệ lần sau');};
    },
    renderTrumps() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('trumps-body');
      if (!body) return;
      if (!S.data.ownedHeroes.includes(this.selectedHeroId)) this.selectedHeroId = S.data.squad[0];
      const prog = S.getHeroProg(this.selectedHeroId);
      const heroDef = S.getHeroDef(this.selectedHeroId);

      body.innerHTML = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;">
          ${S.data.squad.map(id => {
            const h = S.getHeroDef(id);
            return `<button class="equip-hero-btn ${id === this.selectedHeroId ? 'active' : ''}" data-trp-h="${id}" type="button">
              <img src="./${gd.roles[id] ? gd.roles[id].p3 : ''}" alt=""><span>${UI.esc(h.name)}</span>
            </button>`;
          }).join('')}
        </div>
        <div class="info-panel" style="display:flex;justify-content:space-between;align-items:center;">
          <span>Bảo Vật đang đeo cho <strong style="color:#ffe891;">${UI.esc(heroDef.name)}</strong></span>
          <span style="color:#69f0ae;font-weight:900;">${S.data.ownedTrumps.length}/${gd.trumps.length}</span>
        </div>
        <div class="r151-collection-tools"><label>Tìm bảo vật <input type="search" id="r151-trump-search" placeholder="Tên bảo vật"></label><div role="group" aria-label="Lọc bảo vật"><button class="btn-sm btn-jade" data-r151-trfilter="all">Tất cả</button><button class="btn-sm btn-imperial" data-r151-trfilter="owned">Đã có</button><button class="btn-sm btn-imperial" data-r151-trfilter="missing">Chưa có</button></div><span id="r151-trump-count" aria-live="polite"></span></div><div class="r151-treasure-gallery">
        ${gd.trumps.map(t => {
          const owned = S.data.ownedTrumps.includes(t.id);
          const equipped = prog.trump === t.id,q=S.campaignNativeMode()?S.nativeCollectibleQuote('trump',t.id):null;
          return `
            <div class="h-card r151-treasure" data-r151-owned="${owned?1:0}" data-r151-name="${UI.esc(t.name)}" data-r151-equipped="${equipped?1:0}">
              <img class="hc-ico" src="./${t.icon}" alt="">
              <div class="hc-body">
                <div class="hc-title">${UI.esc(t.name)} <span style="font-size:10px;color:#ffab40;">[${t.rarity}]</span></div>
                <div class="hc-desc">HP +${t.hp.toLocaleString('vi-VN')} · Công +${t.atk.toLocaleString('vi-VN')} · Thủ +${t.def.toLocaleString('vi-VN')}<br>${UI.esc(t.desc)}${owned&&S.combatNativeMode()?`<br>Lv.${S.r121Level("trump",t.id)} · EXP ${S.r121Progress(t.id).xp}<button class="btn-blue btn-sm" data-r121-trump="${t.id}">Bồi dưỡng</button>`:""}</div>
              </div>
              <button class="btn-sm ${equipped ? 'btn-jade' : (owned ? 'btn-gold' : 'btn-imperial')}" data-act-trump="${t.id}" type="button">
                ${equipped?'Đang Đeo':owned?'Trang Bị':S.campaignNativeMode()&&q?'Ghép '+S.lootCount(q.piece)+'/'+q.count+' mảnh':t.legacyDirect||!S.campaignNativeMode()?'Đúc (200 KNB)':'HOLD'}
              </button>
            </div>
          `;
        }).join('')}
        </div>
      `;
      const search=body.querySelector('#r151-trump-search');search.value=this.r151TrumpSearch||'';
      const filter=()=>{const q=search.value.trim().toLocaleLowerCase('vi-VN'),mode=this.r151TrumpFilter||'all';let count=0;for(const card of body.querySelectorAll('.r151-treasure')){const yes=(!q||card.dataset.r151Name.toLocaleLowerCase('vi-VN').includes(q))&&(mode==='all'||(mode==='owned')===(card.dataset.r151Owned==='1'));card.hidden=!yes;if(yes)count++;}body.querySelector('#r151-trump-count').textContent=count+' / '+gd.trumps.length+' bảo vật';body.querySelectorAll('[data-r151-trfilter]').forEach(b=>{const on=b.dataset.r151Trfilter===mode;b.setAttribute('aria-pressed',String(on));b.classList.toggle('btn-jade',on);b.classList.toggle('btn-imperial',!on);});};
      search.oninput=()=>{this.r151TrumpSearch=search.value;filter();};body.querySelectorAll('[data-r151-trfilter]').forEach(b=>b.onclick=()=>{this.r151TrumpFilter=b.dataset.r151Trfilter;filter();});filter();
      body.querySelectorAll('[data-r121-trump]').forEach(b=>b.onclick=()=>this.openR121Growth('trump',b.dataset.r121Trump));
      body.querySelectorAll('[data-trp-h]').forEach(b => {
        b.onclick = () => { this.selectedHeroId = b.dataset.trpH; this.renderTrumps(); };
      });
      body.querySelectorAll('[data-act-trump]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.actTrump;
          if (!S.isDemo() && S.usedByOther('trump',id,this.selectedHeroId)) return UI.toast('Bảo vật đang được sử dụng!');
          if (!S.data.ownedTrumps.includes(id)) {
            if(S.campaignNativeMode()){
              const item=gd.trumps.find(x=>x.id===id),q=S.nativeCollectibleQuote('trump',id);
              if(q){if(!S.assembleNativeCollectible('trump',id))return UI.toast('Chưa đủ mảnh bảo vật!');}
              else if(!item?.legacyDirect)return UI.toast('Chưa có nguồn kiếm xác minh!');
              else {if(S.data.knb<200)return UI.toast('Cần 200 KNB (offline)!');S.data.knb-=200;S.data.ownedTrumps.push(id);}
            }else{if(S.data.knb<200)return UI.toast('Cần 200 KNB!');S.data.knb-=200;S.data.ownedTrumps.push(id);}
          }
          prog.trump = id;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.app.refreshHeader();
          this.renderTrumps();
          UI.toast(`Đã trang bị Bảo Vật cho ${heroDef.name}!`);
        };
      });
    },

    // 3. THẦN THÚ & LINH THÚ (REAL WHITE BẠCH KỲ LÂN + 4 SKINS + 20 LINH THÚ)
    renderPets() {
      this.stopPetAnim();
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('pets-body');
      if (!body) return;
      const curSkin = (gd.petSkins || []).find(p => p.id === S.data.petSkinId) || gd.petSkins[0];
      const petRole = gd.roles[curSkin.id];
      const heroDef = S.getHeroDef(this.selectedHeroId) || S.getHeroDef(S.data.squad[0]);
      const prog = S.getHeroProg(heroDef.id);

      body.innerHTML = `
        <div class="pet-stage-box">
          ${petRole?.p1||petRole?.p3?`<img id="pet-preview-fallback" src="./${petRole.p1||petRole.p3}" alt="${UI.esc(curSkin.name)}">`:''}
          <canvas id="pet-live-canvas" width="320" height="196" style="width:100%;height:100%;"></canvas>
          <div style="position:absolute;top:8px;left:10px;background:rgba(16,5,4,0.84);border:1px solid #ffd875;border-radius:8px;padding:3px 9px;font-size:11.5px;font-weight:900;color:#ffe891;">
            🐉 ${UI.esc(curSkin.name)} · Cấp ${S.nativePetHealMode()?S.r121PetLevel():S.data.petLv}
          </div>
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:13px;">Tuyệt Kỹ Thần Thú: ${UI.esc(S.nativePetHealMode()?gd.nativeCombatR9.skills[S.r121PetConfig().id].name:curSkin.skillName)}</div>
          <div style="font-size:11.5px;color:#e3c89a;margin:4px 0 8px;">${UI.esc(S.nativePetHealMode()?gd.nativeCombatR9.skills[S.r121PetConfig().id].desc:curSkin.skillDesc)}</div>
          ${S.combatNativeMode()?`<div class="info-panel"><strong>Chế độ kỹ năng thần thú</strong><div>Native: chọn kỹ năng đã mở theo sao và bị động. V4: đòn tấn công cũ. Nộ khí tăng theo hiệp (offline).</div><button id="btn-r12-pet-mode" class="btn-blue btn-sm">${S.nativePetHealMode()?'Đang dùng native — đổi V4':'Dùng native'}</button></div>`:''}
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:8px;">
            ${gd.petSkins.map(sk => `
              <button class="btn-sm ${sk.id === curSkin.id ? 'btn-gold' : 'btn-imperial'}" data-pet-skin="${sk.id}" type="button" style="flex-direction:column;padding:4px;">
                <img src="./${gd.roles[sk.id] ? gd.roles[sk.id].p3 : ''}" style="width:34px;height:34px;border-radius:6px;object-fit:cover;" alt="">
                <span style="font-size:9px;margin-top:2px;">${UI.esc(sk.name)}${S.campaignNativeMode()&&!S.data.petUnlocked.includes(sk.id)&&S.nativeCollectibleQuote('pet',sk.id)?' '+S.lootCount(S.nativeCollectibleQuote('pet',sk.id).piece)+'/'+S.nativeCollectibleQuote('pet',sk.id).count:''}</span>
              </button>
            `).join('')}
          </div>
          ${S.combatNativeMode()?`<div class="info-panel"><strong>Thần thú native: ${S.r121PetState().star} sao · Lv.${S.r121PetLevel()}</strong><div>EXP ${UI.fmtNum(S.r121PetState().xp)}; EXP dư được giữ khi mở cấp tiếp theo. Tiến cấp tới 10 sao. Hùng Đảm, Độc Sát, Ẩn Độn HOLD.</div>${S.r121PetSkillIds().map(id=>`<button class="btn-blue btn-sm" data-r121-petskill="${id}" ${id>40000+S.r121PetState().star?'disabled':''}>${UI.esc(gd.nativeCombatR9.skills[id].name)}</button>`).join('')}<div>${['99011','99012','99013'].map(id=>`<div>${S.activityName(id)} ×${S.r121Count(id)} ${[1,10,100].map(q=>`<button class="btn-sm btn-gold" data-r121-petfeed="${id}" data-qty="${q}" ${S.r13PetFeedQuote(id,q)?'':'disabled'}>Dùng ${S.r13PetFeedQuote(id,q)?.count||q}</button>`).join('')}</div>`).join('')}</div>${S.r121PetStarQuote()?`<div>${S.r121PetStarQuote().rice} Gạo · ${S.r121PetStarQuote().materials.map(([k,v])=>S.activityName(k)+' '+S.r121Count(k)+'/'+v).join(' · ')}</div><button id="btn-r121-petstar" class="btn-gold">Tăng sao</button>`:''}</div>`:''}
          ${S.combatNativeMode()?`<div class="info-panel"><strong>Bị động (${S.r122Slots()} ô)</strong><div>Quay offline đồng đều trong ${S.r122PassivePool().length} kỹ năng; không trùng ID. Miễn phí 1 lượt/ngày UTC, sau đó 50 KNB.</div>${Array.from({length:S.r122Slots()},(_,i)=>{const p=gd.nativeCombatR9.petPassive[S.r121PetState().passives?.[i]];return `<div class="h-card"><div class="hc-body">${i+1}. ${UI.esc(p?.name||'Trống')}<div>${UI.esc(p?.desc||'Chưa học')}</div></div><button class="btn-blue btn-sm" data-r122-passive="${i}" ${S.data.knb<S.r122PassiveCost()?'disabled':''}>${S.r122PassiveCost()? '50 KNB':'Miễn phí'}</button></div>`;}).join('')}</div>`:''}
          <button id="btn-pet-lvup" ${S.nativePetHealMode()?'disabled':''} class="btn-jade" style="width:100%;" type="button">⬆ Bồi Dưỡng Thần Thú (${UI.fmtNum(S.data.petLv * 4500)} Bạc)</button>
        </div>

        <div style="font-size:12.5px;font-weight:900;color:#ffe891;margin:8px 0 6px;">🐾 Linh Thú Hộ Vệ cho ${UI.esc(heroDef.name)} (${gd.lingshou.length} loài):</div>
        ${gd.lingshou.map(ls => {
          const owned = S.data.ownedLingshou.includes(ls.id);
          const equipped = prog.lingshou === ls.id,q=S.campaignNativeMode()?S.nativeCollectibleQuote('lingshou',ls.id):null;
          return `
            <div class="h-card" style="${owned ? '' : 'opacity:0.75;'}">
              <img class="hc-ico" src="./${ls.icon}" alt="">
              <div class="hc-body">
                <div class="hc-title">${UI.esc(ls.name)} <span style="font-size:10px;color:#ce93d8;">[${ls.rarity}]</span></div>
                <div class="hc-desc">HP +${UI.fmtNum(ls.hp)} · Công +${UI.fmtNum(ls.atk)} · Thủ +${UI.fmtNum(ls.def)}${owned&&S.combatNativeMode()?`<br>Lv.${S.r121Level("lingshou",ls.id)} · +${S.r121Progress(ls.id).breakLv}<button class="btn-blue btn-sm" data-r121-ling="${ls.id}">Bồi dưỡng</button>`:""}</div>
              </div>
              <button class="btn-sm ${equipped ? 'btn-jade' : (owned ? 'btn-gold' : 'btn-imperial')}" data-act-ls="${ls.id}" type="button">
                ${equipped?'Đang Mang':owned?'Trang Bị':S.campaignNativeMode()&&q?'Ghép '+S.lootCount(q.piece)+'/'+q.count+' mảnh':ls.legacyDirect||!S.campaignNativeMode()?'Thuần (200 KNB)':'HOLD'}
              </button>
            </div>
          `;
        }).join('')}
      `;

      const petStage=body.querySelector('.pet-stage-box'),petInfo=petStage.nextElementSibling,lingHeading=petInfo.nextElementSibling;
      const mk=(cls)=>{const e=document.createElement('div');e.className=cls;return e;};
      const petLeft=mk('r151-pet-left'),petRight=mk('r151-pet-right'),petTabs=mk('r151-pet-tabs'),petGrowth=mk('r151-pet-page'),petPassive=mk('r151-pet-page'),petLing=mk('r151-pet-page');
      const skinGrid=petInfo.querySelector('[data-pet-skin]')?.parentElement;
      const passive=petInfo.querySelector('[data-r122-passive]')?.closest('.info-panel');
      if(skinGrid){skinGrid.classList.add('r151-skin-grid');petLeft.append(petStage,skinGrid);}else petLeft.append(petStage);
      if(passive)petPassive.append(passive);
      petGrowth.append(petInfo);
      let node=lingHeading;while(node){const next=node.nextElementSibling;petLing.append(node);node=next;}
      petLing.classList.add('r151-ling-gallery');
      const tabPages=[['growth','Phát triển',petGrowth],['passive','Bị động',petPassive],['ling','Linh thú',petLing]].filter(([key])=>key!=='passive'||passive);
      petTabs.setAttribute('role','group');petTabs.setAttribute('aria-label','Quản lý thần thú');
      const activate=key=>{this.r151PetTab=key;for(const [k,,panel] of tabPages)panel.hidden=k!==key;petTabs.querySelectorAll('button').forEach(b=>{const active=b.dataset.r151PetTab===key;b.setAttribute('aria-pressed',String(active));b.classList.toggle('btn-jade',active);b.classList.toggle('btn-imperial',!active);});};
      for(const [key,label,panel] of tabPages){const b=document.createElement('button');b.type='button';b.className='btn-sm btn-imperial';b.dataset.r151PetTab=key;b.textContent=label;b.onclick=()=>activate(key);petTabs.append(b);}
      petRight.append(petTabs,...tabPages.map(x=>x[2]));body.replaceChildren(petLeft,petRight);body.classList.add('r151-pet-layout');activate(tabPages.some(x=>x[0]===this.r151PetTab)?this.r151PetTab:'growth');
      body.querySelectorAll('[data-pet-skin]').forEach(b => {
        b.onclick = () => {
          if (!S.isDemo() && !S.data.petUnlocked.includes(b.dataset.petSkin)&&!S.assembleNativeCollectible('pet',b.dataset.petSkin)) return UI.toast('Chưa đủ mảnh thần thú hoặc chưa có tài nguyên!');
          S.data.petSkinId = b.dataset.petSkin;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.renderPets();
          UI.toast(`Đã xuất chiến Thần Thú: ${gd.petSkins.find(x => x.id === S.data.petSkinId).name}!`);
        };
      });
      body.querySelectorAll('[data-r122-passive]').forEach(btn=>btn.onclick=()=>{if(S.r122PassiveCost()&&!confirm('Làm mới mất 50 KNB?'))return;const x=S.r122Refresh(Number(btn.dataset.r122Passive));if(!x)return UI.toast('Không đủ điều kiện');this.app.refreshHeader();this.renderPets();UI.toast(x.name);});
      body.querySelectorAll('[data-r121-petskill]').forEach(b=>b.onclick=()=>{if(S.r121PetSelect(Number(b.dataset.r121Petskill)))this.renderPets();});
      body.querySelectorAll('[data-r121-petfeed]').forEach(b=>b.onclick=()=>{if(!S.r121PetFeed(b.dataset.r121Petfeed,Number(b.dataset.qty)))return UI.toast('Vượt giới hạn hoặc chưa đủ vật phẩm!');this.app.refreshHeader();this.renderPets();});
      const star=body.querySelector('#btn-r121-petstar');if(star)star.onclick=()=>{if(!S.r121PetStar())return UI.toast('Thiếu nguyên liệu!');this.app.refreshHeader();this.renderPets();};
      const petMode=body.querySelector('#btn-r12-pet-mode');if(petMode)petMode.onclick=()=>{S.data.nativePetMode=S.nativePetHealMode()?'legacy':'native';S.save();this.renderPets();};
      const bUp = body.querySelector('#btn-pet-lvup');
      if (bUp) bUp.onclick = () => {
        if(S.nativePetHealMode())return UI.toast('Thanh Diệp dùng Hồi mục tiêu; không tiêu hao Bạc nâng cấp V4 khi đang chọn chế độ này.');
        const cost = S.data.petLv * 4500;
        if (S.data.gold < cost) return UI.toast('Không đủ Bạc!');
        S.data.gold -= cost;
        S.data.petLv++;
        S.save();
        global.MHGH_Audio.playSfx('mx25_buff');
        this.app.refreshHeader();
        this.renderPets();
        UI.toast(`${curSkin.name} đạt Cấp ${S.data.petLv}!`);
      };
      body.querySelectorAll('[data-r121-ling]').forEach(b=>b.onclick=()=>this.openR121Growth('lingshou',b.dataset.r121Ling));
      body.querySelectorAll('[data-act-ls]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.actLs;
          if (!S.canAccess('ling')) return;
          if (!S.isDemo() && S.usedByOther('lingshou',id,this.selectedHeroId)) return UI.toast('Linh thú đang được sử dụng!');
          if (!S.data.ownedLingshou.includes(id)) {
            if(S.campaignNativeMode()){
              const item=gd.lingshou.find(x=>x.id===id),q=S.nativeCollectibleQuote('lingshou',id);
              if(q){if(!S.assembleNativeCollectible('lingshou',id))return UI.toast('Chưa đủ mảnh linh thú!');}
              else if(!item?.legacyDirect)return UI.toast('Chưa có nguồn kiếm xác minh!');
              else {if(S.data.knb<200)return UI.toast('Cần 200 KNB!');S.data.knb-=200;S.data.ownedLingshou.push(id);}
            }else{if(S.data.knb<200)return UI.toast('Cần 200 KNB!');S.data.knb-=200;S.data.ownedLingshou.push(id);}
          }
          prog.lingshou = id;
          S.save();
          global.MHGH_Audio.playSfx('hero_picked');
          this.app.refreshHeader();
          this.renderPets();
          UI.toast(`Đã trang bị Linh Thú cho ${heroDef.name}!`);
        };
      });

      // Live 30fps Thần Thú animation on canvas!
      const cvs = document.getElementById('pet-live-canvas');
      if (cvs && petRole) {
        const ctx = cvs.getContext('2d');
        if (petRole.actions.standby) global.MHGH_Sprites.preloadImages([petRole.actions.standby.sheet, petRole.actions.attack && petRole.actions.attack.sheet]);
        const fallback=document.getElementById('pet-preview-fallback');
        const frames=Object.values(petRole.actions).flatMap(a=>a.frames||[]);
        const left=Math.min(0,...frames.map(f=>f[4])),right=Math.max(1,...frames.map(f=>f[4]+f[2])),top=Math.min(0,...frames.map(f=>f[5])),bottom=Math.max(1,...frames.map(f=>f[5]+f[3]));
        const scale=Math.min(1,cvs.width/(right-left),cvs.height/(bottom-top));
        let tick = 0, last = performance.now(), mode = 'standby';
        cvs.onclick = () => { mode = 'attack'; tick = 0; global.MHGH_Audio.playSfx('cf_star'); };
        const loop = (ts) => {
          this.petRaf = requestAnimationFrame(loop);
          const dt = Math.min(0.05, (ts - last) / 1000);
          last = ts;
          tick += dt * 30;
          if (mode === 'attack' && petRole.actions.attack && tick >= petRole.actions.attack.wet.length) {
            mode = 'standby'; tick = 0;
          }
          ctx.clearRect(0, 0, cvs.width, cvs.height);
          const drawn=global.MHGH_Sprites.drawRoleFrame(ctx,petRole,mode,tick,(cvs.width-(left+right)*scale)/2,(cvs.height-(top+bottom)*scale)/2,{scale});
          if(fallback)fallback.hidden=drawn;
        };
        this.petRaf = requestAnimationFrame(loop);
      }
    },

    // 4. THƯƠNG HỘI (EXACT 3×3 WOODEN SHOP SHELF)
    openNativeActivityMarket(kind){
      const S=global.MHGH_State,UI=global.MHGH_UI,labels={materials:'Tiệm Thần Bí',soul:'Tiệm Võ Hồn',rare:'Nguyên liệu đặc biệt',trump:'Tiệm Bảo Vật',ling:'Tiệm Linh Thú',arena:'Đổi Danh Vọng',guild:'Tiệm Bang Hội'},wallets={knb:'KNB',soul:'Võ Hồn',essence81:'Tinh Hoa',beast101:'Hồn Thú',reputation:'Danh Vọng',guild:'Cống Hiến'};
      const rows=S.activityMarket(kind);if(!rows.length)return UI.toast('Chưa có dữ liệu tiệm');
      const wallet=rows[0].wallet;
      const html=`<div class="info-panel"><strong>${labels[kind]}</strong><div>${wallets[wallet]} hiện có: ${UI.fmtNum(S.activityWallet(wallet))}</div><small>Giá và giới hạn từ bảng native; hàng cố định / ngày UTC là chuyển thể offline. ${kind==='rare'?'Tiền thanh toán dùng Võ Hồn (offline).':''} Rương chưa rõ phần thưởng bị khóa.</small></div><div style="display:flex;gap:5px;flex-wrap:wrap">${Object.entries(labels).map(([k,v])=>`<button class="btn-sm ${k===kind?'btn-gold':'btn-blue'}" data-r111-market="${k}">${v}</button>`).join('')}</div>`+rows.map(r=>{const id=r.item||r.id,name=S.activityName(id),q=S.activityBuyQuote(kind,r.id,1);return `<div class="h-card"><div class="hc-body"><strong>${UI.esc(name)} ×${r.amount}</strong><div>${UI.fmtNum(r.price)} ${wallets[r.wallet]} · Lv.${r.lv}${r.gl?' · Bang '+r.gl:''}${r.daily?' · '+r.daily+'/ngày':''}${r.adapter?' · offline':''}</div></div><button data-r111-buy="${r.id}" class="btn-gold btn-sm" ${q?'':'disabled'}>Đổi</button></div>`;}).join('');
      UI.openModal(labels[kind],html);
      document.querySelectorAll('[data-r111-market]').forEach(b=>b.onclick=()=>this.openNativeActivityMarket(b.dataset.r111Market));
      document.querySelectorAll('[data-r111-buy]').forEach(b=>b.onclick=()=>{const r=S.buyNativeActivity(kind,b.dataset.r111Buy);if(!r)return UI.toast('Thiếu tài nguyên, hết lượt hoặc chưa mở!');this.app.refreshHeader();this.openNativeActivityMarket(kind);UI.toast(r);});
    },
    renderShop() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('shop-body');
      if (!body) return;
      const catalog = (gd.shopCatalog || []).map(item => {
        // Describe actual local grants, not the misleading native-like product titles.
        if (item.id === 'sh_1') return {...item,name:'Gói Hồn Tướng',desc:'Nhận +250 Hồn Tướng (cơ chế V4)'};
        if (item.id === 'sh_2') return {...item,name:'Gói Hồn Tướng & Bạc',desc:'Nhận +250 Hồn Tướng và +20.000 Bạc (cơ chế V4)'};
        if (item.id === 'sh_3') return {...item,name:'Kho Lương Đại Quân',desc:'Bổ sung Lương đến tối đa 1.000 (cơ chế V4)'};
        return item;
      });
      const cur = catalog.find(x => x.id === this.selectedShopId) || catalog[0];

      body.innerHTML = `
        ${S.campaignNativeMode()?`<div class="info-panel"><strong>Trao đổi nguyên liệu</strong><div style="display:flex;gap:5px;flex-wrap:wrap">${[['materials','Thần Bí'],['soul','Võ Hồn'],['rare','Nguyên liệu'],['trump','Bảo Vật'],['ling','Linh Thú'],['arena','Danh Vọng'],['guild','Bang Hội']].map(([k,n])=>`<button class="btn-blue btn-sm" data-r111-shop="${k}">${n}</button>`).join('')}</div><small>Điểm từ hoạt động offline; các gói V4 dưới đây giữ tương thích.</small></div>`:''}
        <div class="shop-grid-3x3">
          ${catalog.map(item => `
            <button class="shop-card ${cur && cur.id === item.id ? 'selected' : ''}" data-shop-pick="${item.id}" type="button">
              ${item.badge ? `<span class="shop-badge ${item.badge === 'Mới' ? 'new' : ''}">${UI.esc(item.badge)}</span>` : ''}
              <img src="./${item.icon}" alt="${UI.esc(item.name)}">
              <div class="sc-name">${UI.esc(item.name)}</div>
              <div class="sc-price">
                <img src="./${item.currency === 'knb' ? 'assets/ui/yuanbao.webp' : 'assets/orig_ui/header_coin.webp'}" alt="">
                <span>${UI.fmtNum(item.price)}</span>
              </div>
            </button>
          `).join('')}
        </div>

        ${cur ? `
          <div class="info-panel" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <div style="font-weight:900;color:#ffe891;font-size:13.5px;">${UI.esc(cur.name)}</div>
              <div style="font-size:11.5px;color:#e3c89a;margin-top:2px;">${UI.esc(cur.desc)}</div>
            </div>
            <button id="btn-shop-buy" class="btn-gold" type="button" style="flex-shrink:0;">Mua Ngay</button>
          </div>
        ` : ''}
      `;

      body.querySelectorAll('[data-r111-shop]').forEach(b=>b.onclick=()=>this.openNativeActivityMarket(b.dataset.r111Shop));
      body.querySelectorAll('[data-shop-pick]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.selectedShopId = b.dataset.shopPick;
          this.renderShop();
        };
      });
      const buyBtn = body.querySelector('#btn-shop-buy');
      if (buyBtn && cur) {
        buyBtn.onclick = () => {
          if (cur.grant && cur.grant.food && S.data.food >= 1000) return UI.toast('Lương đã đầy!');
          if (cur.currency === 'knb') {
            if (S.data.knb < cur.price) return UI.toast('Không đủ KNB!');
            S.data.knb -= cur.price;
          } else {
            if (S.data.gold < cur.price) return UI.toast('Không đủ Bạc!');
            S.data.gold -= cur.price;
          }
          const g = cur.grant || {};
          if (g.essence) S.data.essence += g.essence;
          if (g.summonTicket) S.data.summonTicket += g.summonTicket;
          if (g.food) S.data.food = Math.max(S.data.food,Math.min(1000,S.data.food+g.food));
          if (g.gold) S.data.gold += g.gold;
          if (g.trainDan) S.data.trainDan += g.trainDan;
          if (g.skillBook) S.data.skillBook += g.skillBook;
          if (g.petLv) S.data.petLv += g.petLv;
          if (g.randomTrump) {
            const pick = gd.trumps[Math.floor(Math.random() * gd.trumps.length)];
            if (pick && !S.data.ownedTrumps.includes(pick.id)) S.data.ownedTrumps.push(pick.id);
          }
          if (g.randomLingshou) {
            const pick = gd.lingshou[Math.floor(Math.random() * gd.lingshou.length)];
            if (pick && !S.data.ownedLingshou.includes(pick.id)) S.data.ownedLingshou.push(pick.id);
          }
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.app.refreshHeader();
          UI.toast(`Đã mua thành công: ${cur.name}!`);
        };
      }
    },

    // 5. TÚI ĐỒ (5-COLUMN INVENTORY GRID)
    renderBag() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('bag-body');
      if (!body) return;

      let cells = [];
      if (this.bagTab === 'items') {
        cells = [
          { key: 'trainDan', name: 'Tiên Đan Bồi Dưỡng', icon: 'assets/items/shop/3010.webp', cnt: S.data.trainDan, desc: 'Dùng trong Bồi Dưỡng để tăng HP/Công/Thủ/Hồi vĩnh viễn.', act: () => this.app.navigate('train'), actLbl: 'Tới Bồi Dưỡng' },
          { key: 'breakStone', name: 'Đột Phá Đan', icon: 'assets/items/shop/3008.webp', cnt: S.data.breakStone, desc: 'Dùng trong Đột Phá để tăng +5% toàn bộ thuộc tính võ hiệp.', act: () => this.app.navigate('break'), actLbl: 'Tới Đột Phá' },
          { key: 'skillBook', name: 'Bí Tịch Kỹ Năng', icon: 'assets/items/shop/3104.webp', cnt: S.data.skillBook, desc: 'Thăng cấp Tuyệt Kỹ võ hiệp từ Cấp 1 lên Cấp 5.', act: () => this.app.navigate('skillup'), actLbl: 'Tới Kỹ Năng' },
          { key: 'summonTicket', name: 'Anh Hùng Thiếp', icon: 'assets/items/shop/2021.webp', cnt: S.data.summonTicket, desc: 'Dùng tại Chiêu Mộ để gọi 146 Võ Hiệp Giang Hồ.', act: () => this.app.navigate('gacha'), actLbl: 'Tới Chiêu Mộ' },
          { key: 'essence', name: 'Hồn Tướng', icon: 'assets/orig_ui/ico_soul.webp', cnt: S.data.essence, desc: 'Dùng để Tăng Sao hoặc Mở Khóa trực tiếp võ hiệp mới.', act: () => this.app.navigate('heroes'), actLbl: 'Tới Võ Hiệp' },
          { key: 'soulDust', name: 'Linh Thạch Phụ Linh', icon: 'assets/orig_ui/ico_knb.webp', cnt: S.data.soulDust, desc: 'Phụ Linh trang bị tăng +8% chỉ số mỗi bậc.', act: () => { this.eqTab = 'soul'; this.app.navigate('equip'); }, actLbl: 'Tới Phụ Linh' },
        ];
      } else if (this.bagTab === 'chests') {
        cells = [
          {
            key: 'chests', name: 'Rương Thần Binh', icon: 'assets/ui/chest.webp', cnt: S.data.chests,
            desc: 'Mở nhận ngay +50.000 Bạc, +15 Tiên Đan, +8 Đột Phá Đan & 1 Ngọc quý ngẫu nhiên!',
            act: () => {
              if (S.data.chests <= 0) return UI.toast('Không còn Rương Thần Binh!');
              S.data.chests--;
              S.data.gold += 50000;
              S.data.trainDan += 15;
              S.data.breakStone += 8;
              const pool=S.nativeMode()?gd.gems.filter(g=>g.rawId>=10001&&g.rawId<=10012):gd.gems;
              const g = pool[Math.floor(Math.random() * pool.length)];
              if(g&&S.nativeMode())S.addNativeGem(g.id);else if (g && !S.data.gemBag.includes(g.id)) S.data.gemBag.push(g.id);
              S.save();
              global.MHGH_Audio.playSfx('mx72_cf_star');
              this.app.refreshHeader();
              this.renderBag();
              UI.toast('Mở Rương nhận +50K Bạc, +15 Tiên Đan, +8 Đột Phá Đan!');
            },
            actLbl: '🎁 Mở 1 Rương',
          },
        ];
      } else {
        cells = gd.gems.filter(g => S.data.gemBag.includes(g.id)).map(g => ({
          key: g.id, name: g.name, icon: g.icon, cnt: S.nativeMode()?(S.data.nativeGemCounts[g.id]||0):1,
          desc: S.nativeMode()?g.description:`Khảm vào trang bị: HP +${g.hp} · Công +${g.atk} · Thủ +${g.def}`,
          act: () => { this.eqTab = 'gem'; this.app.navigate('equip'); },
          actLbl: 'Khảm Vào Trang Bị',
        }));
      }

      if(S.nativeMode()&&this.bagTab==='items')for(const [k,v] of Object.entries(S.data.nativeMaterials))if(v>0){const m=gd.nativeItemsR81.materials[k];if(m)cells.push({key:'native_mat_'+k,name:m.name,cnt:v,icon:['3008','3010'].includes(k)?'assets/items/shop/'+k+'.webp':null,desc:m.sourceHint,act:()=>this.app.navigate('equip'),actLbl:'Tới thăng bậc'});}
      if(S.heroNativeMode()&&this.bagTab==='items'){
        cells.push({key:'native_hero_rice',name:'Gạo',cnt:S.data.heroRice,icon:null,desc:'Dùng tăng cấp và tăng sao võ hiệp (native; khác Lương xuất chiến).',act:()=>this.app.navigate('heroes'),actLbl:'Tới võ hiệp'});
        for(const [k,v] of Object.entries(S.data.heroMaterials))if(v>0){const n=gd.nativeHeroesR82.materials[k],piece=gd.nativeHeroesR82.card_piece[k];cells.push({key:'hero_mat_'+k,name:n?.name||S.activityName(k),cnt:v,icon:null,desc:(n?.source||'Mảnh native')+(piece?.changeSoulNum>0?' · Luyện hóa 1 = '+piece.changeSoulNum+' Võ Hồn':''),act:piece?.changeSoulNum>0?()=>{if(S.refineNativePiece(k)){this.app.refreshHeader();this.renderBag();UI.toast('Luyện hóa thành công');}}:()=>this.app.navigate('heroes'),actLbl:piece?.changeSoulNum>0?'Luyện hóa 1':'Tới võ hiệp'});}
      }
      if(S.campaignNativeMode()&&this.bagTab==='items')for(const [id,v] of Object.entries(S.data.nativeCampaign.loot))if(v>0){const item=S.nativeLevelRewardItem(id);{const box=gd.nativeItemsR81.item_box[id],canOpen=S.canOpenNativeBox(id),magic=gd.nativeItemsR81.magic.some(x=>String(x.rawId)===id),piece=gd.nativeItemsR81.equipment2_piece[id]||gd.nativeItemsR81.lingshou_piece[id];cells.push({key:'campaign_loot_'+id,name:item?.name||S.activityName(id),cnt:v,icon:gd.nativeItemsR81.magic.find(x=>String(x.rawId)===id)?.icon||null,desc:(item?.source||item?.sourceHint||'Dữ liệu native')+(box?' · '+(canOpen?'Mở nhận đúng vật phẩm trong bảng gốc':'Chưa đủ điều kiện hoặc nội dung chưa xác minh'):''),act:canOpen?()=>{const r=S.openNativeBox(id);if(r){this.app.refreshHeader();this.renderBag();UI.toast(r);}}:magic?()=>{this.eqTab='soul';this.app.navigate('equip');}:piece?.changePointNum>0?()=>{if(S.refineNativePiece(id)){this.app.refreshHeader();this.renderBag();UI.toast('Luyện hóa thành công');}}:null,actLbl:canOpen?'Mở / dùng 1':magic?'Tới Phụ Linh':piece?.changePointNum>0?'Luyện hóa 1':'HOLD'});}}
      const cur = cells.find(c => c.key === this.selectedBagKey) || cells[0];
      if (cur) this.selectedBagKey = cur.key;

      body.innerHTML = `
        <div class="bag-grid-5" style="margin-bottom:10px;">
          ${cells.map(c => `
            <button class="bag-cell ${cur && cur.key === c.key ? 'selected' : ''} ${c.icon?'':'no-icon'}" data-bag-pick="${c.key}" type="button" title="${UI.esc(c.name)} ×${c.cnt.toLocaleString('vi-VN')}">
              ${c.icon?`<img src="./${c.icon}" alt="">`:''}
              <span class="bc-item-name">${UI.esc(c.name)}</span>
              <span class="bc-cnt">${c.cnt.toLocaleString('vi-VN')}</span>
            </button>
          `).join('')}
        </div>
        ${cur ? `
          <div class="info-panel">
            <div style="font-weight:900;color:#ffe891;font-size:14px;">${UI.esc(cur.name)} (×${cur.cnt.toLocaleString('vi-VN')})</div>
            <div style="font-size:12px;color:#e3c89a;margin:5px 0 10px;">${UI.esc(cur.desc)}</div>
            <div style="display:flex;gap:8px;">
              <button id="btn-bag-use" class="btn-gold" style="flex:1;" type="button" ${cur.act?"":"disabled"}>${cur.actLbl||"Chưa có thao tác"}</button>
              ${S.nativeMode()&&this.bagTab==='gems'?'<button id="btn-native-compose" class="btn-gold" type="button">Ghép 3 ngọc</button>':'<button id="btn-bag-sell" class="btn-imperial" type="button">Luyện Hóa (+5K Bạc)</button>'}
            </div>
          </div>
        ` : '<div class="info-panel">Túi trống.</div>'}
      `;

      body.querySelectorAll('[data-bag-pick]').forEach(b => {
        b.onclick = () => { this.selectedBagKey = b.dataset.bagPick; this.renderBag(); };
      });
      const useBtn = body.querySelector('#btn-bag-use');
      if (useBtn && cur && cur.act) useBtn.onclick = () => cur.act();
      const comp=body.querySelector('#btn-native-compose');if(comp)comp.onclick=()=>{if(!S.composeNativeGem(cur.key))UI.toast('Cần 3 ngọc rời cùng cấp và mở khóa khảm!');this.app.refreshHeader();this.renderBag();};
      const sellBtn = body.querySelector('#btn-bag-sell');
      if (sellBtn) sellBtn.onclick = () => {
        if(S.campaignNativeMode())return UI.toast('Dùng đúng giao dịch native của vật phẩm; không đổi chung thành 5.000 Bạc.');
        if (!cur || cur.cnt <= 0) return UI.toast('Không có vật phẩm để luyện hóa!');
        if (S.data.gemBag.includes(cur.key)) {
          if (S.usedByOther('eqGems',cur.key,null,null)) return UI.toast('Ngọc đang được khảm!');
          if(S.nativeMode()){if((S.data.nativeGemCounts[cur.key]||0)<=S.nativeGemUsed(cur.key))return UI.toast('Không có ngọc rời!');S.data.nativeGemCounts[cur.key]--;if(!S.data.nativeGemCounts[cur.key])S.data.gemBag=S.data.gemBag.filter(id=>id!==cur.key);}else S.data.gemBag = S.data.gemBag.filter(id=>id!==cur.key);
        } else if (['trainDan','breakStone','skillBook','summonTicket','essence','soulDust','chests'].includes(cur.key) && S.data[cur.key] > 0) {
          S.data[cur.key]--;
        } else return UI.toast('Không có vật phẩm để luyện hóa!');
        S.data.gold += 5000;
        S.save();
        this.renderBag();
        global.MHGH_Audio.playSfx('mx27_crystal_drop');
        this.app.refreshHeader();
        UI.toast('Luyện Hóa vật phẩm dư nhận +5.000 Bạc!');
      };
    },

    // 6. ĐỒ GIÁM (146 VÕ HIỆP + 24 TRANG BỊ + 32 BẢO VẬT)
    renderBook() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('book-body');
      if (!body) return;
      const bookCounts={heroes:['Võ hiệp',gd.heroes.length],equip:['Trang bị',S.nativeMode()?S.equipmentCatalog().length:gd.equipment.length],trumps:['Bảo vật',gd.trumps.length]};
      document.querySelectorAll('[data-booktab]').forEach(b=>{const t=bookCounts[b.dataset.booktab];if(t)b.textContent=t[0]+' ('+t[1]+')';});

      if (this.bookTab === 'heroes') {
        const ownedSet = new Set(S.data.ownedHeroes);
        const pct = Math.round((ownedSet.size / Math.max(1, gd.heroes.length)) * 100);
        const q = (this.bookQuery || '').trim().toLowerCase();
        let list = gd.heroes.slice();
        if (this.bookRarity !== 'ALL') list = list.filter(h => h.rarity === this.bookRarity);
        if (q) list = list.filter(h => h.name.toLowerCase().includes(q) || h.skillName.toLowerCase().includes(q));

        body.innerHTML = `
          <div class="info-panel">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:900;color:#ffe891;margin-bottom:5px;">
              <span>Tiến Độ Sưu Tập Võ Hiệp</span><span>${ownedSet.size} / ${gd.heroes.length} (${pct}%)</span>
            </div>
            <div class="train-bar-track"><div class="train-bar-fill" style="width:${pct}%"></div></div>
          </div>

          <div class="search-row">
            <input id="inp-book-search" class="search-input" type="search" placeholder="Tìm trong 146 tướng..." value="${UI.esc(this.bookQuery)}">
            ${['ALL', 'UR', 'SSR', 'SR'].map(r => `<button class="btn-sm ${this.bookRarity === r ? 'btn-gold' : 'btn-imperial'}" data-br="${r}" type="button">${r === 'ALL' ? 'Tất Cả' : r}</button>`).join('')}
          </div>

          <div class="roster-grid">
            ${list.map(h => {
              const owned = ownedSet.has(h.id);
              return `
                <button class="roster-cell ${owned ? 'in-squad' : ''}" data-book-hero="${h.id}" type="button" style="${owned ? '' : 'opacity:0.58;'}">
                  ${UI.renderHeroAvatar(h, gd.roles[h.id], `TC${h.talent}`, 54)}
                  <div class="rc-name">${UI.esc(h.name)}</div>
                  <div class="rc-sub rarity-${h.rarity}">${h.rarity}${owned ? ' ✓' : ''}</div>
                </button>
              `;
            }).join('')}
          </div>
        `;
        const inp = body.querySelector('#inp-book-search');
        if (inp) inp.oninput = () => {
          this.bookQuery = inp.value;
          this.renderBook();
          const f = document.getElementById('inp-book-search');
          if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
        };
        body.querySelectorAll('[data-br]').forEach(b => {
          b.onclick = () => { this.bookRarity = b.dataset.br; this.renderBook(); };
        });
        body.querySelectorAll('[data-book-hero]').forEach(b => {
          b.onclick = () => this.app.openHeroDetail(b.dataset.bookHero);
        });
      } else if (this.bookTab === 'equip') {
        if(S.nativeMode()){body.innerHTML=S.equipmentCatalog().map(e=>`<div class="h-card"><img class="hc-ico" src="./${e.icon}" alt=""><div class="hc-body"><div class="hc-title">${UI.esc(e.name)}</div><div class="hc-desc">${UI.esc(e.description)} · ${UI.esc(e.sourceHint)}</div></div></div>`).join('');return;}
        body.innerHTML = gd.equipment.map(e => `
          <div class="h-card">
            <img class="hc-ico" src="./${e.icon}" alt="">
            <div class="hc-body">
              <div class="hc-title">${UI.esc(e.name)} (${UI.SLOT_LABEL[e.slot]} · ${e.rarity})</div>
              <div class="hc-desc">Công +${UI.fmtNum(e.atk)} · HP +${UI.fmtNum(e.hp)} · Thủ +${UI.fmtNum(e.def)}</div>
            </div>
          </div>
        `).join('');
      } else {
        body.innerHTML = gd.trumps.map(t => `
          <div class="h-card">
            <img class="hc-ico" src="./${t.icon}" alt="">
            <div class="hc-body">
              <div class="hc-title">${UI.esc(t.name)} (${t.rarity})</div>
              <div class="hc-desc">HP +${UI.fmtNum(t.hp)} · Công +${UI.fmtNum(t.atk)} · ${UI.esc(t.desc)}</div>
            </div>
          </div>
        `).join('');
      }
    },
  };

  global.MHGH_GearInv = GearInv;
})(window);
