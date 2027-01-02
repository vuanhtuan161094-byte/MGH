// js/engine/sprite-engine.js — Authentic Frame-by-Frame 30fps Sprite, Loot Drop,
// Boss Warning, Bitmap Damage Numbers & Ultimate Cut-In 2D Renderer
(function (global) {
  'use strict';

  const imgCache = new Map();

  function getImage(url) {
    if (!url) return null;
    let rec = imgCache.get(url);
    if (rec) return rec;
    const img = new Image();
    rec = { img, loaded: false, failed: false };
    imgCache.set(url, rec);
    img.onload = () => { rec.loaded = true; };
    img.onerror = () => { rec.failed = true; };
    img.src = url;
    return rec;
  }

  function preloadImages(urls) {
    return Promise.all((urls || []).filter(Boolean).map(url => {
      const rec = getImage(url);
      if (!rec || rec.loaded || rec.failed) return Promise.resolve();
      return new Promise(res => {
        rec.img.addEventListener('load', res, { once: true });
        rec.img.addEventListener('error', res, { once: true });
      });
    }));
  }

  // VR1 pilot: manually inspected first standby frame, approximate visual head-to-foot
  // landmarks excluding floating weapon, aura and shadow. Units are SOURCE pixels.
  // Do NOT infer anatomy from atlas frame size. Unreviewed roles retain source ratios.
  const reviewedBody=Object.freeze({
    fengzushi5:108,taijizongshi5:100,heibaiqizhu5:117,duanyu5:94,
    yeerniang5:101,xiaolongnv5:97,tianboguang2:96,gaibangdizier2:85,gaibangdizisan2:86
  });
  function bodyScale(role,isPet=false,isBoss=false){
    const key=role?.actions?.standby?.sheet?.split('/').pop()?.replace('_standby.webp','');
    if(isPet)return .86*.84;
    return reviewedBody[key]?84/reviewedBody[key]:.84*(isBoss?1.12:1);
  }
  function previewScale(role,w,h){
    // Preview uses same reviewed proportions in a common 640-unit visual reference.
    // Uniform atlas fit prevents cropping during attack; no per-frame zoom.
    const frames=Object.values(role?.actions||{}).flatMap(a=>a.frames||[]);
    const extentX=Math.max(1,...frames.map(f=>Math.max(Math.abs(f[4]),Math.abs(f[4]+f[2]))));
    const above=Math.max(1,...frames.map(f=>-f[5]));
    const below=Math.max(1,...frames.map(f=>f[5]+f[3]));
    return Math.min(bodyScale(role)*1.65,(w*.44)/extentX,(h*.72)/above,(h*.14)/below);
  }
  function drawRoleFrame(ctx, roleMeta, actionName, wetTick, x, y, opts) {
    if (!roleMeta || !roleMeta.actions) return false;
    opts = opts || {};
    const act = roleMeta.actions[actionName] || roleMeta.actions.standby;
    if (!act || !act.frames || act.frames.length === 0) return false;
    const rec = getImage(act.sheet);
    if (!rec || !rec.loaded) return false;

    const wet = act.wet || [0];
    const wIdx = ((Math.floor(wetTick) % wet.length) + wet.length) % wet.length;
    const frameIdx = wet[wIdx] || 0;
    const fr = act.frames[frameIdx] || act.frames[0];
    const scale = opts.scale != null ? opts.scale : 1.0;
    const flipX = opts.flipX ? -1 : 1;
    const alpha = opts.alpha != null ? opts.alpha : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (opts.hitFlash > 0) {
      ctx.filter = `brightness(${1 + opts.hitFlash * 1.35})`;
    } else if (opts.sleep || opts.stun) {
      ctx.filter = 'saturate(0.62) brightness(0.86)';
    }
    ctx.scale(flipX * scale, scale);
    ctx.drawImage(rec.img, fr[0], fr[1], fr[2], fr[3], fr[4], fr[5], fr[2], fr[3]);
    ctx.restore();
    return true;
  }

  function drawUnitShadowAndAura(ctx, unit, time, presentationScale=1) {
    ctx.save();
    const rX = (unit.isPet ? 36 : 38)*presentationScale;
    const rY = (unit.isPet ? 12 : 13)*presentationScale;
    const sh = ctx.createRadialGradient(unit.x, unit.y + 2, 2, unit.x, unit.y + 2, rX);
    sh.addColorStop(0, 'rgba(0,0,0,0.52)');
    sh.addColorStop(0.65, 'rgba(0,0,0,0.22)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(unit.x, unit.y + 2, rX, rY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Readiness remains in HUD; do not overlay every native sprite with synthetic domes.
    if (unit.hp > 0 && (unit.buffAtk > 0 || unit.buffSpd > 0 || unit.buffDef > 0)) {
      const col = unit.buffSpd > 0 ? 'rgba(64, 210, 255, 0.45)' : (unit.buffAtk > 0 ? 'rgba(255, 110, 64, 0.45)' : 'rgba(110, 255, 160, 0.45)');
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(unit.x, unit.y + 1, 36, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawUnitOverlay(ctx, unit, time, isFocusedTarget, presentationScale=1) {
    if (unit.hp <= 0) return;
    ctx.save();
    if (unit.side === 1) {
      const bw = 62, bh = 7;
      const bx = unit.x - bw / 2;
      const frames=unit.role?.actions?.standby?.frames||[];
      const tops=frames.map(f=>Math.max(1,-f[5])).sort((a,b)=>a-b);
      const by=unit.y-Math.max(68,Math.min(160,(tops[Math.floor(tops.length/2)]||116)*presentationScale+8));
      const pct = Math.max(0, Math.min(1, unit.hp / unit.maxHp));
      const frameRec = getImage('assets/ui/ehp_frame.webp');
      const fillRec = getImage('assets/ui/ehp_red.webp');
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      ctx.fillRect(bx, by, bw, bh);
      if (fillRec && fillRec.loaded) {
        ctx.drawImage(fillRec.img, bx + 2, by + 2, (bw - 4) * pct, bh - 4);
      } else {
        ctx.fillStyle = '#e53935';
        ctx.fillRect(bx + 2, by + 2, (bw - 4) * pct, bh - 4);
      }
      if (frameRec && frameRec.loaded) {
        ctx.drawImage(frameRec.img, bx - 2, by - 2, bw + 4, bh + 4);
      } else {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, by, bw, bh);
      }
      if (unit.isBoss) {
        ctx.font = '700 13px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText('BOSS ' + unit.name, unit.x, by - 5);
        ctx.fillStyle = '#ffd740';
        ctx.fillText('BOSS ' + unit.name, unit.x, by - 5);
      }
      if (isFocusedTarget) {
        const tRec = getImage('assets/ui/enemy_target.webp');
        const bob = Math.sin(time * 7) * 4;
        if (tRec && tRec.loaded) {
          ctx.drawImage(tRec.img, unit.x - 22, by - 46 + bob, 44, 44);
        }
      }
    }

    // Small overhead status icon sprites (real assets/orig_ui/buff_*.webp!)
    const statuses = [];
    if (unit.buffAtk > 0) statuses.push('buff_atk_up');
    if (unit.buffDef > 0) statuses.push('buff_def_up');
    if (unit.buffCrit > 0) statuses.push('buff_crit_up');
    if (unit.buffSpd > 0) statuses.push('buff_heal');
    if (unit.debuffAtk > 0) statuses.push('buff_atk_dn');
    if (unit.debuffDef > 0) statuses.push('buff_def_dn');
    if (unit.stun > 0) statuses.push('buff_stun');
    if (unit.silence > 0) statuses.push('buff_silence');
    if (statuses.length > 0) {
      const sz = 18;
      const startX = unit.x - (statuses.length * (sz + 2)) / 2;
      const sy = unit.y - (unit.side === 1 ? 150 : 122)*presentationScale - 16;
      statuses.slice(0, 4).forEach((k, idx) => {
        const rec = getImage(`assets/orig_ui/${k}.webp`);
        if (rec && rec.loaded) {
          ctx.drawImage(rec.img, startX + idx * (sz + 2), sy, sz, sz);
        }
      });
    }

    if (unit.sleep > 0) {
      const bob = (time * 22) % 24;
      ctx.font = '900 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(30,0,60,0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText('Zzz', unit.x + 18, unit.y - 102 - bob);
      ctx.fillStyle = '#ea80fc';
      ctx.fillText('Zzz', unit.x + 18, unit.y - 102 - bob);
    }
    ctx.restore();
  }

  // Real floating loot drops (coins, rice/food, hero cards) arcing on battlefield!
  function drawLootDrops(ctx, drops) {
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const p = d.age / d.life;
      const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
      const rec = getImage(d.img);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(d.x, d.y);
      const sc = 0.8 + 0.25 * Math.sin(p * Math.PI);
      ctx.scale(sc, sc);
      if (rec && rec.loaded) {
        ctx.drawImage(rec.img, -16, -16, 32, 32);
      }
      ctx.restore();
    }
  }

  function drawBitmapNumber(ctx, str, prefix, digitH) {
    const glyphs = [];
    let totalW = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      let key = ch;
      if (ch === '-') key = 'sub';
      else if (ch === '+') key = 'plus';
      const rec = getImage(`assets/orig_ui/${prefix}_${key}.webp`);
      if (!rec || !rec.loaded) return false;
      const w = (rec.img.width / Math.max(1, rec.img.height)) * digitH;
      glyphs.push({ img: rec.img, w });
      totalW += w * 0.88;
    }
    let cx = -totalW * 0.5;
    for (let i = 0; i < glyphs.length; i++) {
      ctx.drawImage(glyphs[i].img, cx, -digitH * 0.5, glyphs[i].w, digitH);
      cx += glyphs[i].w * 0.88;
    }
    return true;
  }

  function drawFloatingTexts(ctx, floats) {
    for (let i = 0; i < floats.length; i++) {
      const f = floats[i];
      const p = f.age / f.life;
      const alpha = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
      const scale = p < 0.14 ? (0.55 + (p / 0.14) * 0.68) : (p < 0.26 ? 1.23 - ((p - 0.14) / 0.12) * 0.23 : 1.0);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(f.x, f.y);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (f.kind === 'crit') {
        ctx.font = 'italic 900 18px Georgia, serif';
        ctx.strokeStyle = '#3b0000';
        ctx.lineWidth = 4.5;
        ctx.strokeText('Bạo Kích!', 0, -24);
        const g0 = ctx.createLinearGradient(0, -34, 0, -14);
        g0.addColorStop(0, '#fff59d');
        g0.addColorStop(0.5, '#ff9100');
        g0.addColorStop(1, '#ff1744');
        ctx.fillStyle = g0;
        ctx.fillText('Bạo Kích!', 0, -24);
        ctx.save();
        ctx.translate(0, 4);
        if (!drawBitmapNumber(ctx, f.text, 'num_dmg', 34)) {
          ctx.font = '900 32px Impact, "Arial Black", sans-serif';
          ctx.strokeStyle = '#2d0000';
          ctx.lineWidth = 5.5;
          ctx.strokeText(f.text, 0, 0);
          ctx.fillStyle = '#ffea00';
          ctx.fillText(f.text, 0, 0);
        }
        ctx.restore();
      } else if (f.kind === 'heal') {
        if (!drawBitmapNumber(ctx, f.text, 'num_cure', 26)) {
          ctx.font = '900 25px Impact, "Arial Black", sans-serif';
          ctx.strokeStyle = '#003314';
          ctx.lineWidth = 4.5;
          ctx.strokeText(f.text, 0, 0);
          ctx.fillStyle = '#69f0ae';
          ctx.fillText(f.text, 0, 0);
        }
      } else if (f.kind === 'status') {
        ctx.font = '800 18px -apple-system, "PingFang SC", sans-serif';
        ctx.strokeStyle = '#120024';
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color || '#80d8ff';
        ctx.fillText(f.text, 0, 0);
      } else {
        if (!drawBitmapNumber(ctx, f.text, 'num_dmg', 26)) {
          ctx.font = '900 25px Impact, "Arial Black", sans-serif';
          ctx.strokeStyle = '#1a0a00';
          ctx.lineWidth = 4.5;
          ctx.strokeText(f.text, 0, 0);
          ctx.fillStyle = f.color || '#ffffff';
          ctx.fillText(f.text, 0, 0);
        }
      }
      ctx.restore();
    }
  }

  // Boss / Wave Transition Banner (matching 15_battle_boss_warn.jpg!)
  function drawWaveBanner(ctx, banner, W, H) {
    if (!banner || banner.age >= banner.dur) return;
    const t = banner.age / banner.dur;
    const alpha = t < 0.18 ? t / 0.18 : (t > 0.78 ? (1 - t) / 0.22 : 1);
    const pulse = 1 + 0.04 * Math.sin(banner.age * 16);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const cy = H * 0.46;
    const g = ctx.createLinearGradient(0, cy - 48, 0, cy + 48);
    if (banner.isBoss) {
      g.addColorStop(0, 'rgba(120,0,0,0)');
      g.addColorStop(0.25, 'rgba(145,10,10,0.88)');
      g.addColorStop(0.75, 'rgba(145,10,10,0.88)');
      g.addColorStop(1, 'rgba(120,0,0,0)');
    } else {
      g.addColorStop(0, 'rgba(15,35,65,0)');
      g.addColorStop(0.25, 'rgba(15,35,65,0.84)');
      g.addColorStop(0.75, 'rgba(15,35,65,0.84)');
      g.addColorStop(1, 'rgba(15,35,65,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, cy - 48, W, 96);

    ctx.strokeStyle = banner.isBoss ? '#ffd740' : '#80d8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(20, cy - 36); ctx.lineTo(W - 20, cy - 36);
    ctx.moveTo(20, cy + 36); ctx.lineTo(W - 20, cy + 36);
    ctx.stroke();

    ctx.translate(W * 0.5, cy);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 32px Georgia, "Times New Roman", serif';
    ctx.strokeStyle = '#1f0000';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.title, 0, -6);
    ctx.fillStyle = banner.isBoss ? '#ffea00' : '#e1f5fe';
    ctx.fillText(banner.title, 0, -6);

    if (banner.sub) {
      ctx.font = '700 16px -apple-system, sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeText(banner.sub, 0, 22);
      ctx.fillStyle = '#fff8e1';
      ctx.fillText(banner.sub, 0, 22);
    }
    ctx.restore();
  }

  function drawCutIn(ctx, cutIn, W, H) {
    if (!cutIn || cutIn.age >= cutIn.dur) return;
    const t=cutIn.age/cutIn.dur,alpha=Math.min(1,t/.12)*Math.min(1,(1-t)/.19);
    // Compact native portrait and verified skill name in the upper background.
    // Never dim the entire arena or replace the native particle effect.
    const width=Math.min(W-32,420),height=86,x=(W-width)/2,y=108;
    const accents={fire:'#b47b68',water:'#8eafbc',thunder:'#91b59b',light:'#c5af7e',dark:'#a89aaf'};
    const accent=accents[cutIn.elem]||'#b3b9a0';
    ctx.save();ctx.globalAlpha=alpha;
    const grad=ctx.createLinearGradient(x,y,x+width,y);
    grad.addColorStop(0,'rgba(18,31,32,.94)');grad.addColorStop(1,'rgba(23,34,35,.82)');
    ctx.fillStyle=grad;ctx.fillRect(x,y,width,height);
    ctx.fillStyle=accent;ctx.fillRect(x,y,3,height);ctx.fillRect(x,y+height-1,width,1);
    const portrait=getImage(cutIn.portraitUrl);
    if(portrait?.loaded){const ph=height-8,pw=portrait.img.width/portrait.img.height*ph;
      const k=Math.min(1,100/pw);ctx.drawImage(portrait.img,x+8+(100-pw*k)/2,y+height-ph*k-3,pw*k,ph*k);}
    ctx.fillStyle='#d1d9d0';ctx.font='600 14px system-ui,sans-serif';
    ctx.fillText(cutIn.heroName||'',x+116,y+25,width-128);
    ctx.fillStyle='#f6eedc';ctx.font='600 24px Georgia,serif';
    ctx.fillText(cutIn.skillName||'',x+116,y+57,width-128);
    ctx.fillStyle=accent;ctx.font='600 10px system-ui,sans-serif';
    ctx.fillText('TUYỆT KỸ',x+116,y+76);
    ctx.restore();
  }

  global.MHGH_Sprites = {
    getImage,
    preloadImages,
    drawRoleFrame,
    bodyScale,
    previewScale,
    drawUnitShadowAndAura,
    drawUnitOverlay,
    drawLootDrops,
    drawFloatingTexts,
    drawWaveBanner,
    drawCutIn,
  };
})(window);
