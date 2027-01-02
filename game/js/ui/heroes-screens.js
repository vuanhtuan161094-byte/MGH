// js/ui/heroes-screens.js — Quản Lý Võ Hiệp, Chi Tiết Tướng (Giant Portrait + 30fps toggle),
// Đội Ngũ (5 stat cols + Duyên Phận), Bồi Dưỡng (4 bars), Đột Phá (+5%), Thăng Cấp Kỹ Năng
(function (global) {
  'use strict';

  const HeroesUI = {
    selectedHeroId: 'fengzushi5',
    detailLiveAnim: false,
    detailRaf: null,
    formationSlot: 0,
    rosterQuery: '',
    rosterFilter: 'owned', // 'owned' | 'all'

    init(app) {
      this.app = app;
      const sboxBtn = document.getElementById('btn-det-sandbox');
      if (sboxBtn) sboxBtn.onclick = () => {
        this.app.startSandboxForHero(this.selectedHeroId);
      };
    },

    stopDetailAnim() {
      if (this.detailRaf) {
        cancelAnimationFrame(this.detailRaf);
        this.detailRaf = null;
      }
    },

    // 1. QUẢN LÝ VÕ HIỆP (Bronze Management Buttons + Full Roster)
    renderHeroesHub() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('heroes-body');
      if (!body) return;

      const mgmtBtns = [
        { nav: 'formation', img: 'mgmt_doingu.webp', lbl: 'Đội Ngũ' },
        { nav: 'train', img: 'mgmt_boiduong.webp', lbl: 'Bồi Dưỡng' },
        { nav: 'break', img: 'mgmt_dotpha.webp', lbl: 'Đột Phá' },
        { nav: 'skillup', img: 'mgmt_kynang.webp', lbl: 'Kỹ Năng' },
        { nav: 'equip', img: 'mgmt_trangbi.webp', lbl: 'Trang Bị' },
        { nav: 'trumps', img: 'mgmt_tangcap.webp', lbl: 'Bảo Vật' },
        { nav: 'pets', img: 'mgmt_giactinh.webp', lbl: 'Thần Thú' },
        { nav: 'book', img: 'mgmt_danhtuong.webp', lbl: 'Đồ Giám' },
      ];

      const ownedSet = new Set(S.data.ownedHeroes);
      const squadSet = new Set(S.data.squad);
      const q = (this.rosterQuery || '').trim().toLowerCase();
      let list = gd.heroes.filter(h => this.rosterFilter === 'all' || ownedSet.has(h.id));
      if (q) list = list.filter(h => h.name.toLowerCase().includes(q) || h.skillName.toLowerCase().includes(q));
      list.sort((a, b) => {
        const sa = squadSet.has(a.id) ? 2 : (ownedSet.has(a.id) ? 1 : 0);
        const sb = squadSet.has(b.id) ? 2 : (ownedSet.has(b.id) ? 1 : 0);
        if (sb !== sa) return sb - sa;
        return (b.talent || 14) - (a.talent || 14);
      });

      body.innerHTML = `
        <div class="mgmt-grid">
          ${mgmtBtns.map(m => `
            <button class="mgmt-btn" data-mnav="${m.nav}" type="button">
              <img src="./assets/orig_ui/${m.img}" alt="${m.lbl}">
              <span>${m.lbl}</span>
            </button>
          `).join('')}
        </div>

        <div class="search-row">
          <input id="inp-roster-search" class="search-input" type="search" placeholder="Tìm trong 146 Võ Hiệp..." value="${UI.esc(this.rosterQuery)}">
          <button class="btn-sm ${this.rosterFilter === 'owned' ? 'btn-gold' : 'btn-imperial'}" data-rf="owned" type="button">Đã Có (${S.data.ownedHeroes.length})</button>
          <button class="btn-sm ${this.rosterFilter === 'all' ? 'btn-gold' : 'btn-imperial'}" data-rf="all" type="button">Tất Cả (${gd.heroes.length})</button>
        </div>

        <div class="roster-grid">
          ${list.map(h => {
            const owned = ownedSet.has(h.id);
            const inSq = squadSet.has(h.id);
            const prog = owned ? S.getHeroProg(h.id) : null;
            const role = gd.roles[h.id];
            const tag = inSq ? 'Đội' : (owned ? `Lv.${prog.lv}` : `TC${h.talent}`);
            return `
              <button class="roster-cell ${inSq ? 'in-squad' : ''}" data-open-hero="${h.id}" type="button" style="${owned ? '' : 'opacity:0.65;'}">
                ${UI.renderHeroAvatar(h, role, tag, 56)}
                <div class="rc-name">${UI.esc(h.name)}</div>
                <div class="rc-sub rarity-${h.rarity}">${h.rarity} · TC ${h.talent}${prog && prog.breakLv ? ` +${prog.breakLv}` : ''}</div>
              </button>
            `;
          }).join('')}
        </div>
      `;

      body.querySelectorAll('[data-mnav]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('button_pressed');
          this.app.navigate(b.dataset.mnav);
        };
      });
      const inp = body.querySelector('#inp-roster-search');
      if (inp) {
        inp.oninput = () => {
          this.rosterQuery = inp.value;
          this.renderHeroesHub();
          const fresh = document.getElementById('inp-roster-search');
          if (fresh) { fresh.focus(); fresh.setSelectionRange(fresh.value.length, fresh.value.length); }
        };
      }
      body.querySelectorAll('[data-rf]').forEach(b => {
        b.onclick = () => { this.rosterFilter = b.dataset.rf; this.renderHeroesHub(); };
      });
      body.querySelectorAll('[data-open-hero]').forEach(b => {
        b.onclick = () => {
          global.MHGH_Audio.playSfx('hero_picked');
          this.app.openHeroDetail(b.dataset.openHero);
        };
      });
    },

    // 2. CHI TIẾT TƯỚNG (GIANT PORTRAIT DEFAULT + 30FPS ANIM TOGGLE)

    // R14.1 owner selection pilot: view-only, no Save fields or gameplay consumers.
    applyR141HeroPilot(body,def,prog,st,owned,role,tr,ls,nq,ns){
      const requested=(global.MHGH_State.isDemo()?new URLSearchParams(location.search).get('hero-ui'):null)||'a3-final';
      const finalJade=requested==='a3-final';
      const mode=finalJade?'a3':requested;
      if(!['a1','a2','a3'].includes(mode))return;
      const S=global.MHGH_State,UI=global.MHGH_UI,gd=this.app.gameData;
      const exact=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{maximumFractionDigits:8}):'—';
      const percent=(n,m=100)=>exact(n*m)+'%';
      const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;};
      const stage=body.querySelector('.hero-det-stage'),stats=body.querySelector('.stat-grid-4');
      const panels=[...body.children].filter(e=>e.classList.contains('info-panel'));
      const skill=panels[0],bond=panels[1],actions=body.lastElementChild;
      const gear=stage.querySelector('.hero-det-col.left'),extras=stage.querySelector('.hero-det-col.right');
      body.className='screen-scroll r141-hero r141-'+mode;
      const title=document.getElementById('hero-detail-title');title.textContent=def.name;
      const left=el('div','r141-art-column'),right=el('div','r141-info-column');
      const card=S.heroCard(def.id),awake=S.awakeningState(def.id);
      const seal=el('div','r141-identity',`<div class="r141-kicker">VÕ HIỆP · ${UI.esc(UI.ELEM_LABEL[def.elem]||def.elem)}</div><h2>${UI.esc(def.name)}</h2><div class="r141-meta"><span>Cấp ${prog.lv}</span><span>${prog.stars} sao</span><span>Đột phá +${prog.breakLv}</span><span>Tư chất ${def.talent}</span></div>`);
      const talent=stage.querySelector('.det-talent-badge');talent.textContent=def.rarity+' · '+prog.stars+' sao';
      const toggle=stage.querySelector('#btn-toggle-live');toggle.textContent=this.detailLiveAnim?'Xem tranh gốc':'Xem chuyển động';
      // Preserve every existing slot/navigation button, only change its presentation.
      gear.className='r141-gear-grid';
      gear.querySelectorAll('button').forEach(b=>{
        const slot=b.dataset.jumpEquip,e=S.findEquipment(prog.equip?.[slot]);
        const label=b.querySelector('.ds-lbl').textContent;
        const name=e?.name||'Chưa trang bị';
        b.title=label+' — '+name+(e?' · +'+S.nativeLevel(e.id):'');
        b.setAttribute('aria-label',b.title);
        const col=e?.color||0;b.dataset.rarity=String(col);
        b.append(el('span','r141-item-name',UI.esc(name)));
      });
      extras.className='r141-extra-grid';
      extras.querySelectorAll('button').forEach(b=>{
        const item=b.dataset.navDet==='trumps'?tr:b.dataset.navDet==='pets'?ls:null;
        const label=b.querySelector('.ds-lbl').textContent;b.title=label+(item?' — '+item.name:'');b.setAttribute('aria-label',b.title);
        if(item)b.append(el('span','r141-item-name',UI.esc(item.name)));
      });
      const equipPanel=el('section','r141-panel r141-loadout','<h3>Trang bị <span>'+Object.values(prog.equip||{}).filter(Boolean).length+'/'+S.equipmentSlots().length+'</span></h3>');
      equipPanel.append(gear);
      const inspect=el('details','r141-inspect','<summary>Chi tiết trang bị và ngọc</summary>');
      const eqRows=S.equipmentSlots().map(slot=>{
        const e=S.findEquipment(prog.equip?.[slot]),gem=gd.gems.find(x=>x.id===prog.eqGems?.[slot]);
        return '<div><strong>'+UI.esc(({helm:'Mũ',weapon:'Kiếm',armor:'Áo',belt:'Đai',shoe:'Giày'})[slot]||slot)+'</strong><span>'+UI.esc(e?e.name+' +'+S.nativeLevel(e.id)+' · '+exact(S.nativeValue(e)):'Chưa trang bị')+(gem?' · '+UI.esc(gem.name):'')+'</span></div>';
      });
      inspect.append(el('div','r141-inspect-rows',eqRows.join('')));equipPanel.append(inspect);
      const extraPanel=el('section','r141-panel r141-companions','<h3>Bảo vật & phát triển</h3>');extraPanel.append(extras);
      const statRows=[['Sinh lực',exact(st.hp),'hp'],['Công kích',exact(st.atk),'atk'],['Phòng thủ',exact(st.def),'def'],['Lực chiến',exact(st.power),'power']];
      stats.className='r141-primary-stats';
      stats.innerHTML=statRows.map(([k,v,id])=>`<div data-stat="${id}" class="r141-stat"><span>${k}</span><strong>${v}</strong></div>`).join('');
      const detailRows=[['Hồi phục',exact(st.rec),'rec'],['Tốc độ',exact(st.spd),'spd'],['Bạo kích',percent(st.crit,1),'crit'],['Bạo thương bổ sung',percent(st.critDmg),'critDmg'],['Chuẩn',percent(st.hit),'hit'],['Né',percent(st.dodge),'dodge'],['Bền',percent(st.anti),'anti'],['Sát thương tuyệt đối',exact(st.abs),'abs'],['Giảm sát thương',percent(st.reduce),'reduce'],['Tăng sát thương',percent(st.damageAdd),'damageAdd']];
      const attrs=el('section','r141-panel r141-attributes','<h3>Thuộc tính chiến đấu</h3>');
      attrs.append(stats,el('div','r141-stat-details',detailRows.map(([k,v,id])=>`<div data-stat="${id}"><span>${k}</span><strong>${v}</strong></div>`).join('')));
      attrs.append(el('p','r141-note','Giá trị engine trước hiệu ứng trong trận; xác suất thực tế còn phụ thuộc đối thủ.'));
      skill.className='r141-panel r141-skill';
      const nativeSkill=S.nativeSkill(def.id,true);
      skill.innerHTML=`<h3>Tuyệt kỹ <span>Cấp ${prog.skillLv}/${S.heroNativeMode()?6:5}</span></h3><div class="r141-skill-name">${UI.esc(nativeSkill?.name||def.skillName)}</div><p>${UI.esc(nativeSkill?.desc||def.skillDesc)}</p><p class="r141-note">Đội trưởng · ${UI.esc(def.leaderSkill||'+15% Công toàn đội')}</p>`;
      bond.className='r141-panel r141-bonds';
      const bc=bond.querySelector('.bond-chips');const bh=bond.firstElementChild;bh.textContent=bh.textContent.replace('🔗 ','');bh.className='r141-bond-title';bh.removeAttribute('style');
      if(bc)bc.querySelectorAll('[title]').forEach(x=>{x.tabIndex=0;const tip=el('span','r141-bond-tip',UI.esc(x.title));x.append(tip);});
      actions.className='r141-panel r141-actions';actions.removeAttribute('style');
      actions.prepend(el('h3','','Phát triển võ hiệp'));
      const ap=actions.querySelector('.info-panel');
      if(ap){ap.className='r141-awake-summary';ap.removeAttribute('style');
        const aw=ap.querySelector('#btn-native-awake');
        ap.innerHTML=`<div class="r141-awake-head"><strong>Thức tỉnh</strong><span>${awake.completed}/9 bậc</span></div><div class="r141-awake-meter" aria-label="${awake.completed} trên 9 bậc">${Array.from({length:9},(_,j)=>'<i class="'+(j<awake.completed?'done':'')+'"></i>').join('')}</div><p>Gạo: <strong>${exact(S.data.heroRice)}</strong></p>${ns?'<p>'+UI.esc(S.heroMaterialsText(ns.materials))+'</p>':''}`;
        if(aw){aw.textContent='Xem 9 bậc thức tỉnh';ap.append(aw);}
      }
      const labelMap={'btn-hero-lvup':'Tăng cấp','btn-hero-starup':'Tăng sao','btn-hero-deploy':squadLabel()};
      function squadLabel(){return S.data.squad.includes(def.id)?'Đang xuất chiến':'Đưa vào đội hình';}
      actions.querySelectorAll('button').forEach(b=>{
        if(b.id==='btn-native-awake')return;
        if(b.id==='btn-hero-lvup'&&S.heroNativeMode()){b.textContent='Tăng cấp';b.append(el('small','',nq?exact(nq.cost)+' Gạo':'Đạt trần / HOLD'));b.disabled=!nq||S.data.heroRice<nq.cost;}
        else if(b.id==='btn-hero-starup'&&S.heroNativeMode()){b.textContent='Tăng sao';b.append(el('small','',ns?'Cấp '+ns.minLevel+' · '+exact(ns.rice)+' Gạo':'Đạt trần / HOLD'));b.disabled=!ns||prog.lv<ns.minLevel||S.data.heroRice<ns.rice||!S.heroCanPay(ns.materials);}
        else if(labelMap[b.id])b.textContent=labelMap[b.id];
        else b.textContent=b.textContent.replace(/^[^\p{L}\p{N}]+/u,'');
      });
      const money=el('div','r141-wallet',`<span>Bạc <strong>${exact(S.data.gold)}</strong></span><span>KNB <strong>${exact(S.data.knb)}</strong></span><span>Gạo <strong>${exact(S.data.heroRice)}</strong></span>`);
      left.append(seal,stage,equipPanel,extraPanel);right.append(money,attrs,actions,skill,bond);
      body.replaceChildren(left,right);
      if(mode==='a3'){
        title.textContent='Hồ sơ võ hiệp';
        // One character title; original quality stage and art retained.
        talent.textContent=def.rarity;
        const tabbar=el('div','r142-tabbar');tabbar.setAttribute('role','tablist');tabbar.setAttribute('aria-label','Hồ sơ võ hiệp');
        const content=el('div','r142-tab-content');
        const tabPanels=[['growth','Phát triển','mgmt_tangcap',actions],['skill','Tuyệt kỹ','mgmt_kynang',skill],['bonds','Duyên phận','team_fate_btn',bond]];
        const select=key=>{
          for(const [k,, ,panel] of tabPanels){panel.hidden=k!==key;panel.setAttribute('role','tabpanel');}
          tabbar.querySelectorAll('button').forEach(b=>{const active=b.dataset.tab===key;b.setAttribute('aria-selected',String(active));b.classList.toggle('selected',active);});
          this.r142HeroTab=key;
        };
        for(const [key,label,icon,panel] of tabPanels){
          const button=el('button','r142-tab',`<img src="./assets/orig_ui/${icon}.webp" alt=""><span>${label}</span>`);
          button.type='button';button.dataset.tab=key;button.setAttribute('role','tab');button.onclick=()=>select(key);
          tabbar.append(button);content.append(panel);
        }
        // Remove duplicated shortcuts only: retain the original wired growth controls.
        extras.querySelectorAll('[data-nav-det="train"],[data-nav-det="break"]').forEach(b=>b.remove());
        extraPanel.querySelector('h3').textContent='Bảo vật · Linh thú';
        const aw=actions.querySelector('.r141-awake-summary');
        if(aw){aw.querySelectorAll('p').forEach(e=>{if(e.textContent.startsWith('Gạo:'))e.remove();});}
        // Keep exact account resources in one visible ledger; CSS hides duplicate global currency chips only here.
        money.innerHTML=`<span><img src="./assets/orig_ui/header_coin.webp" alt=""> Bạc <strong>${exact(S.data.gold)}</strong></span><span><img src="./assets/orig_ui/ico_knb.webp" alt=""> KNB <strong>${exact(S.data.knb)}</strong></span><span>Gạo <strong>${exact(S.data.heroRice)}</strong></span>`;
        const leader=skill.querySelector('.r141-note');
        if(leader&&S.combatNativeMode()){
          const row=S.nativeLeader();
          leader.textContent=row?'Đội trưởng hiện tại · '+(row.name||'Hiệu ứng đang áp dụng theo đội hình'):'Chưa có hiệu ứng đội trưởng native được xác nhận';
        }
        right.replaceChildren(attrs,tabbar,content);
        body.prepend(money);
        select(['growth','skill','bonds'].includes(this.r142HeroTab)?this.r142HeroTab:'growth');
        if(finalJade){
          body.classList.add('r143-master');
          // A single framed portrait composition. Native ornament is outside the image area.
          const folio=el('section','r143-portrait-folio');
          folio.append(seal,stage);left.prepend(folio);
          const trim=el('div','r143-native-trim');trim.setAttribute('aria-hidden','true');folio.append(trim);
          // Preserve original gear buttons and expanded inspection; consolidate companion rail.
          extraPanel.classList.add('r143-companion-rail');
          equipPanel.append(extraPanel);
          // Keep native quality colors and show selected hero identity once.
          talent.setAttribute('aria-label','Phẩm chất '+def.rarity);
          const detailTitle=attrs.querySelector('h3');
          detailTitle.innerHTML='<span class="r143-stat-heading">Nội lực & thuộc tính</span>';
          const name=seal.querySelector('h2');name.title=def.name;
          // Explicit active hero navigation state is CSS-scoped, no dock mutation.
          tabbar.addEventListener('keydown',e=>{
            if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
            const buttons=[...tabbar.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);
            if(i<0)return;e.preventDefault();
            const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
            buttons[next].focus();select(buttons[next].dataset.tab);
          });
        }
      }
    },

    renderHeroDetail(heroId) {
      this.stopDetailAnim();
      if (heroId) this.selectedHeroId = heroId;
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const def = S.getHeroDef(this.selectedHeroId) || gd.heroes[0];
      this.selectedHeroId = def.id;
      const role = gd.roles[S.data.journeyStarter?.id===def.id&&S.getHeroProg(def.id).stars===1?S.data.journeyStarter.role:def.id];
      const owned = S.data.ownedHeroes.includes(def.id);
      const prog = S.getHeroProg(def.id);
      const st = S.computeHeroStats(def.id, true);
      const nq=S.heroNativeMode()?S.heroLevelQuote(def.id):null, ns=S.heroNativeMode()?S.heroStarQuote(def.id):null, np=S.heroNativeMode()?S.heroPieceQuote(def.id):null;
      const nativeSkill=S.nativeSkill(def.id,true);

      const titleEl = document.getElementById('hero-detail-title');
      if (titleEl) titleEl.textContent = `${def.name}${prog.breakLv > 0 ? ` +${prog.breakLv}` : ''}`;

      const slotIcon = (slot) => {
        const eqId = prog.equip && prog.equip[slot];
        const eq = eqId && S.findEquipment(eqId);
        const lv = S.nativeMode()&&eq?S.nativeLevel(eq.id):((prog.eqLv && prog.eqLv[slot]) || 1);
        const fallback = { weapon: 'slot_weapon', armor: 'slot_armor', helm: 'slot_manual', shoe: 'slot_accessory', belt: 'slot_accessory' }[slot];
        return `
          <button class="det-slot" data-jump-equip="${slot}" type="button">
            <img src="./${eq ? eq.icon : 'assets/orig_ui/' + fallback + '.webp'}" alt="${slot}">
            <span class="ds-lbl">${S.nativeMode()?({helm:"Mũ",weapon:"Kiếm",armor:"Áo",belt:"Đai",shoe:"Giày"}[slot]):UI.SLOT_LABEL[slot]}</span>
            ${eq ? `<span class="ds-lv">+${lv}</span>` : ''}
          </button>
        `;
      };

      const tr = prog.trump && gd.trumps.find(t => t.id === prog.trump);
      const ls = prog.lingshou && gd.lingshou.find(l => l.id === prog.lingshou);
      const heroBonds = (gd.bonds || []).filter(b => b.heroes && b.heroes.includes(def.id)).slice(0, 6);
      const squadSet = new Set(S.data.squad);
      const bgQuality = def.talent >= 16 ? 'bg_hero_red.webp' : (def.talent === 15 ? 'bg_hero_orange.webp' : 'bg_hero_purple.webp');

      const body = document.getElementById('hero-detail-body');
      if (!body) return;
      body.innerHTML = `
        <div class="hero-det-stage" style="background-image:url('./assets/orig_ui/${bgQuality}')">
          <div class="det-talent-badge rarity-${def.rarity}">Tư Chất ${def.talent} · ${def.rarity} · ${UI.ELEM_LABEL[def.elem] || def.elem} · ${UI.starsStr(prog.stars)}</div>
          <div class="hero-det-col left">
            ${slotIcon('weapon')}
            ${slotIcon('armor')}
            ${slotIcon('helm')}
            ${slotIcon('shoe')}
            ${S.nativeMode()?slotIcon('belt'):''}
          </div>
          ${this.detailLiveAnim
            ? `<canvas id="hero-det-canvas" class="hero-det-canvas" width="260" height="290"></canvas>`
            : `<img class="hero-det-portrait" src="./${role && role.p1 ? role.p1 : ''}" alt="${UI.esc(def.name)}">`
          }
          <div class="hero-det-col right">
            <button class="det-slot" data-nav-det="trumps" type="button">
              <img src="./${tr ? tr.icon : 'assets/orig_ui/home_ico_baovat.webp'}" alt="Bảo Vật">
              <span class="ds-lbl">Bảo Vật</span>
            </button>
            <button class="det-slot" data-nav-det="pets" type="button">
              <img src="./${ls ? ls.icon : 'assets/orig_ui/slot_lingshou.webp'}" alt="Linh Thú">
              <span class="ds-lbl">Linh Thú</span>
            </button>
            <button class="det-slot" data-nav-det="train" type="button">
              <img src="./assets/orig_ui/mgmt_boiduong.webp" alt="Bồi Dưỡng">
              <span class="ds-lbl">Bồi Dưỡng</span>
            </button>
            <button class="det-slot" data-nav-det="break" type="button">
              <img src="./assets/orig_ui/mgmt_dotpha.webp" alt="Đột Phá">
              <span class="ds-lbl">Đột Phá</span>
              <span class="ds-lv">+${prog.breakLv}</span>
            </button>
          </div>
        </div>
        <div class="native-preview-controls">
          <button id="btn-toggle-live" class="btn-blue btn-sm" type="button" aria-pressed="${this.detailLiveAnim?'true':'false'}">${this.detailLiveAnim?'Xem tranh lớn':'Xem chuyển động'}</button>
          <button id="btn-native-skill-inspect" class="btn-gold btn-sm" type="button">Tuyệt kỹ · Cấp ${prog.skillLv}</button>
        </div>

        <div class="stat-grid-4">
          <div class="stat-box"><small>Sinh Lực</small><strong>${UI.fmtNum(st.hp)}</strong></div>
          <div class="stat-box"><small>Công Kích</small><strong>${UI.fmtNum(st.atk)}</strong></div>
          <div class="stat-box"><small>Phòng Thủ</small><strong>${UI.fmtNum(st.def)}</strong></div>
          <div class="stat-box"><small>Lực Chiến</small><strong style="color:#69f0ae;">${UI.fmtNum(st.power)}</strong></div>
        </div>

        <div class="info-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-weight:900;color:#ffe891;">⚔ Tuyệt Kỹ: ${UI.esc(nativeSkill?.name||def.skillName)} (Cấp ${prog.skillLv}/${S.heroNativeMode()?6:5})</span>
            <span style="font-size:10.5px;color:#80d8ff;">Tốc ${st.spd} · Bạo ${Math.round(st.crit*10)/10}%${S.combatNativeMode()?` · Chuẩn ${Math.round(st.hit*1000)/10}% · Né ${Math.round(st.dodge*1000)/10}% · Bền ${Math.round(st.anti*1000)/10}%`:''}</span>
          </div>
          <div style="font-size:11.5px;color:#e3c89a;line-height:1.4;">${UI.esc(def.skillDesc)}</div>
          <div style="font-size:11px;color:#ffd56b;margin-top:4px;">👑 Kỹ năng Đội Trưởng: ${UI.esc(def.leaderSkill || '+15% Công toàn đội')}</div>
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:12px;">🔗 Duyên Phận (${heroBonds.filter(b => b.heroes.every(x => squadSet.has(x))).length}/${heroBonds.length} Kích Hoạt)</div>
          <div class="bond-chips">
            ${heroBonds.length ? heroBonds.map(b => {
              const active = b.heroes.every(x => squadSet.has(x));
              const names = b.heroes.map(id => { const h = S.getHeroDef(id); return h ? h.name : id; }).join(' + ');
              return `<span class="bond-chip ${active ? 'on' : ''}" title="${UI.esc(names)}">${UI.esc(b.name)} (+${b.atkPct || b.hpPct || 15}%)</span>`;
            }).join('') : '<span class="bond-chip">Chưa có dữ liệu duyên phận</span>'}
          </div>
        </div>

        <div class="native-growth-actions" style="display:grid;grid-template-columns:repeat(2,1fr);gap:6px;">
          ${owned && S.heroNativeMode()?`<div class="info-panel" style="grid-column:1/-1">Gạo: ${UI.fmtNum(S.data.heroRice)} · Card ID: ${S.heroCard(def.id)?.id||"HOLD"}${ns?`<div>Nguyên liệu tăng sao: ${UI.esc(S.heroMaterialsText(ns.materials))}</div>`:""}<button id="btn-native-awake" class="btn-blue btn-sm" type="button">Thức tỉnh</button></div>`:""}
          ${owned ? `
            <button id="btn-hero-lvup" class="btn-imperial" type="button">⬆ Tăng Cấp (${S.heroNativeMode()?(nq?UI.fmtNum(nq.cost)+' Gạo':'MAX/HOLD'):UI.fmtNum(prog.lv * 1200)+' Bạc'})</button>
            <button id="btn-hero-starup" class="btn-gold" type="button">★ Tăng Sao (${S.heroNativeMode()?(ns?'Lv.'+ns.minLevel+' · '+UI.fmtNum(ns.rice)+' Gạo':'MAX/HOLD'):(prog.stars >= 7 ? 'MAX' : `${prog.stars * 40} Hồn`)})</button>
            <button class="btn-jade" data-nav-det="train" type="button">💊 Bồi Dưỡng</button>
            <button class="btn-blue" data-nav-det="break" type="button">🔥 Đột Phá (+${prog.breakLv})</button>
            <button class="btn-imperial" data-nav-det="skillup" type="button">📜 Thăng Cấp Kỹ Năng</button>
            <button id="btn-hero-deploy" class="btn-gold" type="button">${squadSet.has(def.id) ? '✓ Đang Xuất Chiến' : '⚔ Đưa Vào Đội Hình'}</button>
          ` : `
            <button id="btn-hero-unlock-now" class="btn-gold" style="grid-column:1/-1;" type="button">${S.heroNativeMode()?(np?'Ghép võ hiệp: '+UI.esc(S.heroMaterialsText({[np.piece]:np.count})):'Chưa xác định đường ghép (HOLD)'):'✨ Mở Khóa Ngay Bằng 300 Hồn Tướng (Đang có '+S.data.essence+')'}</button>
          `}
        </div>
      `;

      // Native/V4 portrait-first layout, R20 controls and exact data preserved.
      const exact=n=>Number.isFinite(n)?n.toLocaleString('vi-VN',{maximumFractionDigits:8}):'—';
      const percent=(n,m=100)=>exact(n*m)+'%';
      const primary=[['Sinh lực',st.hp,'hp'],['Công kích',st.atk,'atk'],['Phòng thủ',st.def,'def'],['Lực chiến',st.power,'power']];
      body.querySelector('.stat-grid-4').innerHTML=primary.map(([label,value,id])=>`<div class="stat-box" data-stat="${id}"><small>${label}</small><strong>${exact(value)}</strong></div>`).join('');
      const rows=[['Hồi phục',exact(st.rec),'rec'],['Tốc độ',exact(st.spd),'spd'],['Bạo kích',percent(st.crit,1),'crit'],['Bạo thương bổ sung',percent(st.critDmg),'critDmg'],['Chuẩn',percent(st.hit),'hit'],['Né',percent(st.dodge),'dodge'],['Bền',percent(st.anti),'anti'],['Sát thương tuyệt đối',exact(st.abs),'abs'],['Giảm sát thương',percent(st.reduce),'reduce'],['Tăng sát thương',percent(st.damageAdd),'damageAdd']];
      const details=document.createElement('details');details.className='info-panel native-inspect';
      details.innerHTML='<summary>Thuộc tính chi tiết</summary>'+rows.map(([label,value,id])=>`<div data-stat="${id}"><span>${label}</span><strong>${value}</strong></div>`).join('');
      body.querySelector('.stat-grid-4').after(details);
      const gearInfo=document.createElement('details');gearInfo.className='info-panel native-inspect';
      gearInfo.innerHTML='<summary>Trang bị và ngọc</summary>'+S.equipmentSlots().map(slot=>{const e=S.findEquipment(prog.equip?.[slot]),gem=gd.gems.find(x=>x.id===prog.eqGems?.[slot]);return '<div><span>'+UI.esc(({helm:'Mũ',weapon:'Kiếm',armor:'Áo',belt:'Đai',shoe:'Giày'})[slot]||slot)+'</span><strong>'+UI.esc(e?e.name+' +'+S.nativeLevel(e.id)+' · '+exact(S.nativeValue(e)):'Chưa trang bị')+(gem?' · '+UI.esc(gem.name):'')+'</strong></div>';}).join('');
      details.after(gearInfo);
      const heroTitle=body.querySelector('.det-talent-badge');heroTitle.textContent=def.talent+' · '+def.rarity+' · '+(UI.ELEM_LABEL[def.elem]||def.elem)+' · Cấp '+prog.lv+' · '+prog.stars+' sao';
      const skillPanel=[...body.children].find(e=>e.classList.contains('info-panel')&&!e.classList.contains('native-inspect'));
      const skillName=UI.esc(nativeSkill?.name||def.skillName),skillDesc=UI.esc(nativeSkill?.desc||def.skillDesc);
      const skillPic=global.MHGH_Sprites.nativeSkillNamePic(nativeSkill?.namePic);
      const skillBody=`<div class="native-skill-title">${skillPic?`<img src="./${skillPic}" alt="">`:''}<strong>${skillName} · Cấp ${prog.skillLv}/${S.heroNativeMode()?6:5}</strong></div><p>${skillDesc}</p>`;
      if(skillPanel){skillPanel.classList.add('native-skill-panel');skillPanel.innerHTML=skillBody;details.before(skillPanel);}
      const growth=body.querySelector('.native-growth-actions');
      if(growth){const wallet=growth.querySelector('.info-panel'),awake=wallet?.querySelector('#btn-native-awake');if(wallet){wallet.classList.add('native-growth-wallet');if(awake)growth.append(awake);growth.append(wallet);}body.querySelector('.stat-grid-4').after(growth);}
      body.querySelector('#btn-native-skill-inspect').onclick=()=>UI.openModal('Tuyệt kỹ · '+def.name,`<div class="info-panel native-skill-panel">${skillBody}</div>`);
      if(S.heroNativeMode()){
        const lv=body.querySelector('#btn-hero-lvup'),star=body.querySelector('#btn-hero-starup');
        if(lv){lv.textContent='Tăng cấp · '+(nq?exact(nq.cost)+' Gạo':'MAX/HOLD');lv.disabled=!nq||S.data.heroRice<nq.cost;}
        if(star){star.textContent='Tăng sao · '+(ns?'Cấp '+ns.minLevel+' · '+exact(ns.rice)+' Gạo':'MAX/HOLD');star.disabled=!ns||prog.lv<ns.minLevel||S.data.heroRice<ns.rice||!S.heroCanPay(ns.materials);}
        const awake=body.querySelector('#btn-native-awake');if(awake)awake.textContent='Thức tỉnh · '+S.awakeningState(def.id).completed+'/9';
      }
      const tog = body.querySelector('#btn-toggle-live');
      if (tog) tog.onclick = () => {
        this.detailLiveAnim = !this.detailLiveAnim;
        this.renderHeroDetail(def.id);
      };
      body.querySelectorAll('[data-jump-equip]').forEach(b => {
        b.onclick = () => {
          global.MHGH_GearInv.selectedHeroId = def.id;
          global.MHGH_GearInv.selectedSlot = b.dataset.jumpEquip;
          this.app.navigate('equip');
        };
      });
      body.querySelectorAll('[data-nav-det]').forEach(b => {
        b.onclick = () => this.app.navigate(b.dataset.navDet);
      });

      const lvBtn = body.querySelector('#btn-hero-lvup');
      if (lvBtn) lvBtn.onclick = () => {
        if(S.heroNativeMode()){
          const options=[1,10,120].map(n=>({n,q:S.heroLevelBatchQuote(def.id,n)})).filter(x=>x.q);
          if(!options.length)return UI.toast('Không đủ Gạo hoặc đã đạt giới hạn!');
          const seen=new Set(),unique=options.filter(x=>!seen.has(x.q.count)&&seen.add(x.q.count));
          UI.openModal('Tăng cấp · '+def.name,`<div class="info-panel">Gạo hiện có: <strong>${S.data.heroRice.toLocaleString('vi-VN')}</strong><div>Chỉ tiêu hao đúng chi phí từng cấp. Không tự động mua thêm.</div></div>${unique.map(({n,q})=>`<div class="h-card"><div class="hc-body"><strong>Cấp ${prog.lv} → ${q.level}</strong><div>${q.cost.toLocaleString('vi-VN')} Gạo</div></div><button class="btn-gold btn-sm" data-r18-level="${n}">Tăng ${q.count} cấp</button></div>`).join('')}`);
          document.querySelectorAll('[data-r18-level]').forEach(b=>b.onclick=()=>{const q=S.heroLevelBatchQuote(def.id,Number(b.dataset.r18Level));if(!q||!S.heroLevelNative(def.id,Number(b.dataset.r18Level)))return UI.toast('Không đủ Gạo hoặc đã đạt giới hạn!');UI.closeModal();this.app.refreshHeader();this.renderHeroDetail(def.id);UI.toast(def.name+' lên cấp '+q.level);});return;
        }
        const cost = prog.lv * 1200;
        const cap = S.levelCap('cardLevelLimit');
        if (prog.lv >= cap) return UI.toast('Giới hạn cấp Võ Hiệp hiện tại: '+cap+'!');
        if (S.data.gold < cost) return UI.toast('Không đủ Bạc!');
        S.data.gold -= cost;
        prog.lv++;
        S.save();
        global.MHGH_Audio.playSfx('cf_star');
        this.app.refreshHeader();
        this.renderHeroDetail(def.id);
        UI.toast(`${def.name} thăng lên Cấp ${prog.lv}!`);
      };

      const stBtn = body.querySelector('#btn-hero-starup');
      if (stBtn) stBtn.onclick = () => {
        if(S.heroNativeMode()){
          if(!S.heroStarNative(def.id))return UI.toast('Chưa đủ cấp, Gạo hoặc nguyên liệu; kiểm tra chuỗi native!');
          this.app.refreshHeader();this.renderHeroDetail(def.id);return;
        }
        if (prog.stars >= 7) return UI.toast('Đã đạt 7 Sao tối đa!');
        const cost = prog.stars * 40;
        if (S.data.essence < cost) return UI.toast(`Cần ${cost} Hồn Tướng (đang có ${S.data.essence})!`);
        S.data.essence -= cost;
        prog.stars++;
        S.save();
        global.MHGH_Audio.playSfx('mx72_cf_star');
        this.app.refreshHeader();
        this.renderHeroDetail(def.id);
        UI.toast(`${def.name} đột phá lên ${prog.stars} Sao!`);
      };

      const depBtn = body.querySelector('#btn-hero-deploy');
      if (depBtn) depBtn.onclick = () => {
        if (S.data.squad.includes(def.id)) {
          this.app.navigate('formation');
        } else {
          S.data.squad[4] = def.id;
          S.save();
          global.MHGH_Audio.playSfx('hero_picked');
          this.app.refreshHeader();
          this.renderHeroDetail(def.id);
          UI.toast(`Đã đưa ${def.name} vào vị trí 5 đội hình!`);
        }
      };

      const unlBtn = body.querySelector('#btn-hero-unlock-now');
      if (unlBtn) unlBtn.onclick = () => {
        if(S.heroNativeMode()){
          if(!S.heroRecruitNative(def.id))return UI.toast('Chưa đủ mảnh võ hiệp hoặc chưa xác định công thức!');
          this.app.refreshHeader();this.renderHeroDetail(def.id);return;
        }
        if (S.data.essence < 300) return UI.toast('Không đủ 300 Hồn Tướng! Mở Bảng GM hoặc Chiêu Mộ thêm.');
        S.data.essence -= 300;
        S.unlockHero(def.id, false);
        global.MHGH_Audio.playSfx('mx72_cf_star');
        this.app.refreshHeader();
        this.renderHeroDetail(def.id);
        UI.toast(`Chiêu mộ thành công ${def.name}!`);
      };

      if(S.campaignNativeMode()&&np){const price=gd.nativeHeroesR82.materials[np.piece]?.buySoulNum;if(price>0){const btn=document.createElement("button");btn.className="btn-blue btn-sm";btn.type="button";btn.id="btn-r11-piece-exchange";btn.textContent="Đổi 1 mảnh · "+price+" Hồn";(body.classList.contains("r141-a3")?body.querySelector(".r141-actions"):body).appendChild(btn);btn.onclick=()=>{if(!S.heroPieceExchange(def.id))return UI.toast("Không đủ Hồn!");this.app.refreshHeader();this.renderHeroDetail(def.id);};}}
      const awake=body.querySelector('#btn-native-awake');
      if(awake)awake.onclick=()=>{
        const n=gd.nativeHeroesR82,c=S.heroCard(def.id),v=S.awakeningState(def.id),q=S.awakeningQuote(def.id);
        const rows=Object.values(n.card_awaken_star).sort((a,b)=>a.id-b.id),names={1:'HP',2:'Công',3:'Thủ',4:'Hồi',6:'Tốc',7:'Bạo',8:'Bạo thương',16:'HP gốc',17:'Công gốc',18:'Thủ gốc',19:'Hồi gốc',20:'Tốc gốc',21:'Chuẩn',22:'Né',23:'Bền',24:'Sát thương tuyệt đối',25:'Giảm sát thương',28:'Tăng sát thương'};
        const fmt=(code,val)=>[16,17,18,19,20].includes(code)?Math.round(val*10000)/100+'%':[7,21,22,23].includes(code)?val/10+'%':[8,25,28].includes(code)?val+'%':val;
        UI.openModal('Thức tỉnh — '+def.name,`<div class="info-panel">Mở ở cấp ${n.settings.CardAwakenRequireLevel}, trên ${n.settings.CardAwakenRequireCardStarLevel} sao. Hoàn thành ${v.completed}/9 bậc. EXP tăng cố định theo bảng; xác suất đột phá dùng thông số hiển thị native (offline).</div>`+rows.map(r=>`<div class="h-card"><div class="hc-body"><strong>${r.id}. ${UI.esc(r.stars)} ${r.id<=v.completed?'✓':''}</strong><div>${r.id===v.stage?v.xp:r.id<=v.completed?r.xpMax:0}/${r.xpMax} EXP</div><div>${(n.card_awaken[c?.cid]?.star||[]).filter(a=>a[0]===r.id).map(a=>UI.esc((names[a[1]]||'ID '+a[1])+' +'+fmt(a[1],a[2]))).join(' · ')}</div></div></div>`).join('')+(q?`<div class="info-panel">${UI.esc(S.heroMaterialsText(q.materials))}<div>Bạc ${UI.fmtNum(q.gold)} · Gạo ${UI.fmtNum(q.rice)} · ${q.advance?'Đột phá '+Math.round(q.chance*100)+'%':'+'+q.xp+' EXP'}</div><button id="btn-r12-awake" class="btn-gold" ${S.data.gold>=q.gold&&S.data.heroRice>=q.rice&&S.heroCanPay(q.materials)?'':'disabled'}>${q.advance?'Đột phá':'Tích lũy'}</button></div>`:'<div class="info-panel">Chưa đủ điều kiện, hoàn tất hoặc hiệu ứng HOLD.</div>'));
        if(body.classList.contains('r141-hero'))document.querySelector('#modal-backdrop .modal-card')?.classList.add('r141-awake-modal',body.classList.contains('r141-a2')?'r141-awake-paper':'r141-awake-lacquer');
        const btn=document.querySelector('#btn-r12-awake');if(btn)btn.onclick=()=>{const result=S.awakenNative(def.id);if(!result)return UI.toast('Không đủ nguyên liệu hoặc điều kiện!');this.app.refreshHeader();this.renderHeroDetail(def.id);const next=document.querySelector('#btn-native-awake');if(next)next.click();UI.toast(result.success?'Thức tỉnh tiến triển':'Đột phá thất bại, tăng tỷ lệ lần sau');};
      };

      // Live 30fps preview animation if toggled
      if (this.detailLiveAnim && role) {
        const cvs = document.getElementById('hero-det-canvas');
        if (cvs) {
          const ctx = cvs.getContext('2d');
          let tick = 0;
          let last = performance.now();
          let mode = 'standby';
          if (role.actions.standby) global.MHGH_Sprites.preloadImages([role.actions.standby.sheet, role.actions.attack && role.actions.attack.sheet]);
          cvs.onclick = () => {
            mode = (mode === 'standby') ? 'attack' : 'standby';
            tick = 0;
            if (def.voice && mode === 'attack') global.MHGH_Audio.playVoice(def.voice);
          };
          const loop = (ts) => {
            this.detailRaf = requestAnimationFrame(loop);
            const dt = Math.min(0.05, (ts - last) / 1000);
            last = ts;
            tick += dt * 30;
            if (mode === 'attack' && role.actions.attack && tick >= role.actions.attack.wet.length) {
              mode = 'standby';
              tick = 0;
            }
            ctx.clearRect(0, 0, cvs.width, cvs.height);
            // Fit actual native action extents into the preview; no forced enlargement.
            const frames=Object.values(role.actions).flatMap(a=>a.frames||[]);
            const left=Math.min(0,...frames.map(f=>f[4])),right=Math.max(1,...frames.map(f=>f[4]+f[2]));
            const top=Math.min(0,...frames.map(f=>f[5])),bottom=Math.max(1,...frames.map(f=>f[5]+f[3]));
            const scale=Math.min(1,cvs.width/(right-left),cvs.height/(bottom-top));
            global.MHGH_Sprites.drawRoleFrame(ctx,role,mode,tick,(cvs.width-(right+left)*scale)/2,(cvs.height-(bottom+top)*scale)/2,{scale});
          };
          this.detailRaf = requestAnimationFrame(loop);
        }
      }
    },

    // 3. ĐỘI NGŨ (5 STAT COLUMNS + ACTIVE DUYÊN PHẬN + SWAP GRID)
    renderFormation() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('formation-body');
      if (!body) return;

      const activeBonds = S.getActiveBondsForSquad();
      const squadSet = new Set(S.data.squad);
      const leaderDef = S.getHeroDef(S.data.squad[0]);
      const nativeLeader=S.nativeLeader(),leaderDesc=S.combatNativeMode()?nativeLeader&&[16,17,18,7,8].includes(nativeLeader.effectType)?nativeLeader.desc:'Chưa có hiệu ứng đội trưởng native được áp dụng':leaderDef?.leaderSkill||'+15% Công toàn đội';
      const skillLabel=id=>{const row=S.nativeSkill(id,true);if(!row)return 'Kỹ năng hiện hữu / HOLD native';if(row.effectType===2)return row.name+' · Hồi phục';if(row.effectType!==1)return row.name+' · Hỗ trợ / trạng thái';return row.name+' · '+({1:'Mục tiêu chọn',6:'Toàn địch',73:'Công cao nhất',83:'Bạo kích cao nhất'}[row.targetNum]||(row.targetNum>=41&&row.targetNum<=45?row.targetNum-40+' địch':'Theo kỹ năng'));};

      body.innerHTML = `
        <div class="info-panel" style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-weight:900;color:#ffe891;font-size:12.5px;">👑 Đội Trưởng: ${UI.esc(leaderDef ? leaderDef.name : '')}</div>
            <div style="font-size:11px;color:#69f0ae;">${UI.esc(leaderDesc)}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:10px;color:#e3c89a;">Tổng Lực Chiến</div>
            <div style="font-weight:900;color:#ffe891;font-size:14px;">${UI.fmtNum(S.computeSquadPower())}</div>
          </div>
        </div>

        ${S.campaignNativeMode()&&!S.data.journeyStarter&&S.data.playerLv===1&&!Object.keys(S.data.nativeCampaign.attempts).length?`<div class="info-panel"><strong>Chọn võ hiệp khởi đầu</strong><div>1 sao native; hai đồng đội từ đội hình R10 hỗ trợ, mở thêm ô theo cấp. Có thể giữ đội hình hiện tại.</div>${gd.nativeCampaignR10.starters.map(c=>`<button class="btn-gold btn-sm" data-journey-starter="${c.id}">${UI.esc(c.name)}</button>`).join("")}</div>`:""}
        ${S.data.journeyStarter?`<div class="info-panel">Đội hình: ${S.data.squad.length}/${S.teamCapacity()} · mở ô tiếp theo theo cấp native</div>`:""}
        <div class="form-cols">
          ${S.data.squad.map((id, idx) => {
            const def = S.getHeroDef(id);
            const role = gd.roles[id];
            const st = S.computeHeroStats(id, true);
            return `
              <button class="form-col ${idx === 0 ? 'leader' : ''} ${this.formationSlot === idx ? 'active' : ''}" data-fslot="${idx}" type="button">
                <span style="font-size:8.5px;font-weight:900;color:${idx === 0 ? '#ffea00' : '#e3c89a'};">${idx === 0 ? 'Đội Trưởng' : `Vị Trí ${idx + 1}`}</span>
                <img class="fc-art" src="./${role && role.p1 ? role.p1 : ''}" alt="${UI.esc(def.name)}">
                <div class="fc-name">${UI.esc(def.name)}</div>
                <div class="fc-stat">⚔ ${UI.fmtNum(st.atk)}</div>
                <div class="fc-stat">❤ ${UI.fmtNum(st.hp)}</div><div class="fc-stat" style="white-space:normal" title="${UI.esc(skillLabel(id))}">${UI.esc(skillLabel(id))}</div>
              </button>
            `;
          }).join('')}
        </div>

        <div class="info-panel">
          <div style="font-weight:900;color:#ffe891;font-size:12px;">✨ Duyên Phận Đang Kích Hoạt (${activeBonds.length})</div>
          <div class="bond-chips">
            ${activeBonds.length ? activeBonds.map(b => `<span class="bond-chip on">${UI.esc(b.name)} (+${b.atkPct || 0}% Công / +${b.hpPct || 0}% HP)</span>`).join('') : '<span class="bond-chip">Chọn đúng tổ hợp võ hiệp có duyên phận để kích hoạt.</span>'}
          </div>
        </div>

        <div style="font-size:12px;font-weight:900;color:#ffe891;margin:8px 0 6px;">
          Chọn Võ Hiệp thay vào Vị Trí ${this.formationSlot + 1} (${S.data.ownedHeroes.length} tướng đã sở hữu):
        </div>
        <div class="roster-grid">
          ${S.data.ownedHeroes.map(id => {
            const def = S.getHeroDef(id);
            if (!def) return '';
            const role = gd.roles[id];
            const inSq = squadSet.has(id);
            return `
              <button class="roster-cell ${inSq ? 'in-squad' : ''}" data-pick-squad="${id}" type="button">
                ${UI.renderHeroAvatar(def, role, inSq ? `Ô ${S.data.squad.indexOf(id) + 1}` : `TC${def.talent}`, 52)}
                <div class="rc-name">${UI.esc(def.name)}</div>
                <div class="rc-sub">${def.rarity}</div>
              </button>
            `;
          }).join('')}
        </div>
      `;

      body.querySelectorAll('[data-journey-starter]').forEach(b=>b.onclick=()=>{if(S.chooseJourneyStarter(Number(b.dataset.journeyStarter))){this.formationSlot=0;this.app.refreshHeader();this.renderFormation();}else UI.toast('Không thể đổi lựa chọn sau khi bắt đầu!');});
      body.querySelectorAll('[data-fslot]').forEach(b => {
        b.onclick = () => {
          this.formationSlot = Number(b.dataset.fslot);
          global.MHGH_Audio.playSfx('button_pressed');
          this.renderFormation();
        };
      });
      this.formationSlot=Math.min(this.formationSlot,S.data.squad.length-1);
      body.querySelectorAll('[data-pick-squad]').forEach(b => {
        b.onclick = () => {
          const id = b.dataset.pickSquad;
          const oldIdx = S.data.squad.indexOf(id);
          if (oldIdx !== -1 && oldIdx !== this.formationSlot) {
            const tmp = S.data.squad[this.formationSlot];
            S.data.squad[this.formationSlot] = id;
            S.data.squad[oldIdx] = tmp;
          } else {
            S.data.squad[this.formationSlot] = id;
          }
          S.save();
          global.MHGH_Audio.playSfx('hero_picked');
          this.app.refreshHeader();
          this.renderFormation();
          UI.toast(`Đã bố trí ${S.getHeroDef(id).name} vào Vị Trí ${this.formationSlot + 1}!`);
        };
      });
    },

    // 4. BỒI DƯỠNG (4 GREEN PROGRESS BARS: HP, CÔNG, THỦ, HỒI)
    renderTrain() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('train-body');
      if (!body) return;
      if (!S.data.ownedHeroes.includes(this.selectedHeroId)) this.selectedHeroId = S.data.squad[0];
      const def = S.getHeroDef(this.selectedHeroId);
      const role = gd.roles[def.id];
      const prog = S.getHeroProg(def.id);
      const cap = S.isNormal() ? 16 + prog.lv * 16 + (prog.breakLv || 0)*240 : 500 + prog.lv * 10;

      const bar = (key, label, val) => {
        const pct = Math.min(100, Math.round((val / cap) * 100));
        return `
          <div class="train-bar-row">
            <span class="train-bar-lbl">${label}</span>
            <div class="train-bar-track">
              <div class="train-bar-fill" style="width:${pct}%"></div>
              <div class="train-bar-val">+${val} / ${cap}</div>
            </div>
          </div>
        `;
      };

      body.innerHTML = `
        <div class="r151-train-roster" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;">
          ${S.data.squad.map(id => {
            const h = S.getHeroDef(id);
            return `<button class="equip-hero-btn ${id === def.id ? 'active' : ''}" data-tr-hero="${id}" type="button">
              <img src="./${gd.roles[id] ? gd.roles[id].p3 : ''}" alt="${UI.esc(h.name)}"><span>${UI.esc(h.name)}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="r151-train-hero info-panel">
          <img src="./${role && role.p1 ? role.p1 : ''}" style="height:112px;width:90px;object-fit:contain;" alt="${UI.esc(def.name)}">
          <div style="flex:1;">
            <div style="font-size:15px;font-weight:900;color:#ffe891;">${UI.esc(def.name)} (Lv.${prog.lv})</div>
            <div style="font-size:11.5px;color:#69f0ae;margin:4px 0;">💊 Tiên Đan Bồi Dưỡng: <strong>${S.data.trainDan}</strong></div>
            <div style="font-size:11px;color:#e3c89a;">Bồi Dưỡng tăng trực tiếp 4 thuộc tính vĩnh viễn cho võ hiệp!</div>
          </div>
        </div>

        <div class="info-panel r151-train-stats"><h3>Tu luyện nội lực</h3>
          ${bar('hp', 'HP', prog.train.hp)}
          ${bar('atk', 'Công', prog.train.atk)}
          ${bar('def', 'Thủ', prog.train.def)}
          ${bar('rec', 'Hồi', prog.train.rec)}
        </div>

        <div class="r151-train-actions">
          <button class="btn-jade" data-do-train="1" type="button">Bồi Dưỡng ×1<br><small style="font-weight:700;">1 Đan</small></button>
          <button class="btn-imperial" data-do-train="10" type="button">Cao Cấp ×10<br><small style="font-weight:700;">10 Đan</small></button>
          <button class="btn-gold" data-do-train="50" type="button">Cực Hạn ×50<br><small style="font-weight:700;">50 Đan</small></button>
        </div>
      `;

      body.querySelectorAll('[data-tr-hero]').forEach(b => {
        b.onclick = () => { this.selectedHeroId = b.dataset.trHero; this.renderTrain(); };
      });
      body.querySelectorAll('[data-do-train]').forEach(b => {
        b.onclick = () => {
          const times = Number(b.dataset.doTrain);
          if (S.data.trainDan < times) return UI.toast(`Cần ${times} Tiên Đan (đang có ${S.data.trainDan})!`);
          if (['hp','atk','def','rec'].every(k => prog.train[k] >= cap)) return UI.toast('Đã đạt giới hạn bồi dưỡng!');
          S.data.trainDan -= times;
          prog.train.hp = Math.min(cap, prog.train.hp + times * 6);
          prog.train.atk = Math.min(cap, prog.train.atk + times * 4);
          prog.train.def = Math.min(cap, prog.train.def + times * 3);
          prog.train.rec = Math.min(cap, prog.train.rec + times * 3);
          S.save();
          global.MHGH_Audio.playSfx('mx25_buff');
          this.app.refreshHeader();
          this.renderTrain();
          UI.toast(`Bồi Dưỡng ×${times} thành công cho ${def.name}!`);
        };
      });
    },

    // 5. ĐỘT PHÁ (LEFT HERO +N -> ARROW +5% -> RIGHT HERO +(N+1))
    renderBreakthrough() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('break-body');
      if (!body) return;
      if (!S.data.ownedHeroes.includes(this.selectedHeroId)) this.selectedHeroId = S.data.squad[0];
      const def = S.getHeroDef(this.selectedHeroId);
      const role = gd.roles[def.id];
      const prog = S.getHeroProg(def.id);
      const curSt = S.computeHeroStats(def.id, true);
      const maxBreak=S.heroNativeMode()?gd.nativeHeroesR82.settings.maxAdvanceLevel:15;
      const atCap=prog.breakLv>=maxBreak,nextLevel=Math.min(maxBreak,prog.breakLv+1);
      const row=S.heroAdvanceRow(prog.breakLv+1), current=S.heroAdvanceFactor(prog.breakLv),nextFactor=S.heroAdvanceFactor(Math.min(maxBreak,prog.breakLv+1));
      const needStone = S.isNormal() ? (row?.requireItems?.[5004]?.value ?? gd.nativeProgressionR8.breakStone5004[prog.breakLv] ?? 0) : (prog.breakLv + 1) * 8;
      const needGold = S.isNormal() ? 0 : (prog.breakLv + 1) * 15000;

      body.innerHTML = `
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;">
          ${S.data.squad.map(id => {
            const h = S.getHeroDef(id);
            return `<button class="equip-hero-btn ${id === def.id ? 'active' : ''}" data-br-hero="${id}" type="button">
              <img src="./${gd.roles[id] ? gd.roles[id].p3 : ''}" alt="${UI.esc(h.name)}"><span>${UI.esc(h.name)}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="break-stage">
          <div class="break-card">
            <img src="./${role && role.p1 ? role.p1 : ''}" alt="">
            <div style="font-size:12px;font-weight:900;color:#ffe891;">${UI.esc(def.name)}</div>
            <div style="font-size:11px;color:#ffd56b;">Đột Phá +${prog.breakLv}</div>
          </div>
          <div class="break-arrow-col">
            <img src="./assets/orig_ui/eq_arrow.webp" style="width:28px;" alt="→">
            <span>${atCap?'Đã đạt giới hạn +'+maxBreak:'+'+Math.round((nextFactor-current)*10000)/100+'% thuộc tính gốc · tối đa +'+maxBreak}</span>
          </div>
          <div class="break-card" style="border-color:#69f0ae;">
            <img src="./${role && role.p1 ? role.p1 : ''}" alt="">
            <div style="font-size:12px;font-weight:900;color:#69f0ae;">${UI.esc(def.name)}</div>
            <div style="font-size:11px;color:#69f0ae;">Đột Phá +${nextLevel}</div>
          </div>
        </div>

        <div class="info-panel">
          <div class="eq-compare-row"><span>Sinh Lực: ${UI.fmtNum(curSt.hp)}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">${UI.fmtNum(Math.round(curSt.hp * nextFactor/current))}</span></div>
          <div class="eq-compare-row"><span>Công Kích: ${UI.fmtNum(curSt.atk)}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">${UI.fmtNum(Math.round(curSt.atk * nextFactor/current))}</span></div>
          <div class="eq-compare-row"><span>Phòng Thủ: ${UI.fmtNum(curSt.def)}</span><img class="arr" src="./assets/orig_ui/eq_arrow.webp" alt=""><span class="next">${UI.fmtNum(Math.round(curSt.def * nextFactor/current))}</span></div>
          <div style="font-size:11.5px;color:#ffe891;margin-top:6px;">
            ${atCap?'Đã đạt giới hạn đột phá.':'Nguyên liệu: Đột Phá Đan <strong>'+S.data.breakStone.toLocaleString('vi-VN')+'/'+needStone.toLocaleString('vi-VN')+'</strong> · Bạc <strong>'+UI.fmtNum(needGold)+'</strong>'}
          </div>
        </div>

        <button id="btn-do-break" class="btn-gold" style="width:100%;" type="button" ${atCap||(S.heroNativeMode()&&!row)?'disabled':''}>${atCap?'Đã đạt giới hạn +'+maxBreak:S.heroNativeMode()&&!row?'Chưa có dữ liệu bậc tiếp theo':'Đột phá lên +'+nextLevel}</button>
      `;

      body.querySelectorAll('[data-br-hero]').forEach(b => {
        b.onclick = () => { this.selectedHeroId = b.dataset.brHero; this.renderBreakthrough(); };
      });
      const btn = body.querySelector('#btn-do-break');
      if (btn) btn.onclick = () => {
        if (!S.canAccess('break')||prog.breakLv >= maxBreak || (S.heroNativeMode()&&!row)) return UI.toast('Đạt giới hạn hoặc chưa mở khóa!');
        if (S.data.breakStone < needStone) return UI.toast(`Cần ${needStone} Đột Phá Đan!`);
        if (S.data.gold < needGold) return UI.toast('Không đủ Bạc!');
        S.data.breakStone -= needStone;
        S.data.gold -= needGold;
        prog.breakLv++;
        S.save();
        global.MHGH_Audio.playSfx('mx72_cf_star');
        this.app.refreshHeader();
        this.renderBreakthrough();
        UI.toast(`Đột Phá thành công! ${def.name} đạt +${prog.breakLv}!`);
      };
    },

    // 6. THĂNG CẤP KỸ NĂNG (5-COL HERO GRID + CẤP 1..5)
    renderSkillUp() {
      const S = global.MHGH_State;
      const gd = this.app.gameData;
      const UI = global.MHGH_UI;
      const body = document.getElementById('skillup-body');
      if (!body) return;
      if (!S.data.ownedHeroes.includes(this.selectedHeroId)) this.selectedHeroId = S.data.squad[0];
      const def = S.getHeroDef(this.selectedHeroId);
      const prog = S.getHeroProg(def.id);
      const needBooks = prog.skillLv * 5;
      const nativeSkill=S.heroNativeMode()?S.heroSkillQuote(def.id):null,maxSkill=S.heroNativeMode()?6:5;

      body.innerHTML = `
        <div class="info-panel" style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:900;color:#ffe891;">📜 Bí Tịch Kỹ Năng đang có:</span>
          <strong style="color:#69f0ae;font-size:15px;">${S.heroNativeMode()?UI.esc(nativeSkill?S.heroMaterialsText(nativeSkill.materials):'MAX/HOLD'):S.data.skillBook}</strong>
        </div>

        <div class="roster-grid" style="grid-template-columns:repeat(5,minmax(0,1fr));margin-bottom:10px;">
          ${S.data.ownedHeroes.slice(0, 25).map(id => {
            const h = S.getHeroDef(id);
            const p = S.getHeroProg(id);
            return `
              <button class="roster-cell ${id === def.id ? 'selected' : ''}" data-sk-hero="${id}" type="button">
                ${UI.renderHeroAvatar(h, gd.roles[id], `Cấp ${p.skillLv}`, 44)}
                <div class="rc-name">${UI.esc(h.name)}</div>
              </button>
            `;
          }).join('')}
        </div>

        <div class="info-panel">
          <div style="font-size:14px;font-weight:900;color:#ffe891;">⚔ ${UI.esc(def.name)} — ${UI.esc(def.skillName)}</div>
          <div style="font-size:12px;color:#69f0ae;margin:4px 0;">Cấp Tuyệt Kỹ Hiện Tại: <strong>Cấp ${prog.skillLv} / ${maxSkill}</strong> (+${(prog.skillLv - 1) * 12}% Sát Thương &amp; Hiệu Quả)</div>
          <div style="font-size:11.5px;color:#e3c89a;margin-bottom:8px;">${UI.esc(def.skillDesc)}</div>
          <button id="btn-do-skillup" class="btn-imperial" style="width:100%;" type="button" ${prog.skillLv >= maxSkill || (S.heroNativeMode()&&!nativeSkill) ? 'disabled' : ''}>
            ${prog.skillLv >= maxSkill?'✓ Đạt cấp tối đa':S.heroNativeMode()?(nativeSkill?'Thăng cấp · '+nativeSkill.chance+'% (offline)':'HOLD'):`📜 Thăng Cấp Kỹ Năng lên Cấp ${prog.skillLv + 1} (Cần ${needBooks} Bí Tịch)`}
          </button>
        </div>
      `;

      body.querySelectorAll('[data-sk-hero]').forEach(b => {
        b.onclick = () => { this.selectedHeroId = b.dataset.skHero; this.renderSkillUp(); };
      });
      const btn = body.querySelector('#btn-do-skillup');
      if (btn && prog.skillLv < maxSkill) {
        btn.onclick = () => {
          if(S.heroNativeMode()){
            const result=S.heroSkillNative(def.id);
            if(result===null)return UI.toast('Thiếu nguyên liệu hoặc chưa mở khóa!');
            this.app.refreshHeader();this.renderSkillUp();UI.toast(result?'Thăng cấp thành công!':'Chưa thành công; tăng xác suất lần sau.');return;
          }
          if (S.data.skillBook < needBooks) return UI.toast(`Cần ${needBooks} Bí Tịch Kỹ Năng!`);
          S.data.skillBook -= needBooks;
          prog.skillLv++;
          S.save();
          global.MHGH_Audio.playSfx('cf_star');
          this.app.refreshHeader();
          this.renderSkillUp();
          UI.toast(`${def.skillName} thăng lên Cấp ${prog.skillLv}!`);
        };
      }
    },
  };

  global.MHGH_HeroesUI = HeroesUI;
})(window);
