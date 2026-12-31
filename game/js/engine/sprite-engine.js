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

    // Soft pearl-gold spirit barrier dome (matching real gameplay screenshots!)
    if (unit.side === 0 && !unit.isPet && unit.hp > 0) {
      const cy = unit.y - 54;
      const rad = 52;
      const pulse = 0.88 + 0.12 * Math.sin(time * 3.2 + unit.slot * 1.1);
      const dg = ctx.createRadialGradient(unit.x - 10, cy - 16, 8, unit.x, cy, rad);
      dg.addColorStop(0, `rgba(255, 250, 220, ${0.06 * pulse})`);
      dg.addColorStop(0.68, `rgba(255, 224, 130, ${0.07 * pulse})`);
      dg.addColorStop(0.92, `rgba(255, 240, 175, ${0.14 * pulse})`);
      dg.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(unit.x, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    if (unit.side === 0 && !unit.isPet && unit.rage >= 100 && unit.hp > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 6.5);
      ctx.strokeStyle = `rgba(255, 224, 96, ${0.65 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(unit.x, unit.y + 1, 44 + pulse * 4, 15 + pulse * 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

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
      const bw = 76, bh = 10;
      const bx = unit.x - bw / 2;
      const frames=unit.role?.actions?.standby?.frames||[];
      const tops=frames.map(f=>Math.max(1,-f[5])).sort((a,b)=>a-b);
      const by=unit.y-Math.max(78,Math.min(190,(tops[Math.floor(tops.length/2)]||116)*presentationScale+12));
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
      const sy = unit.y - (unit.side === 1 ? 150 : 122);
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
    const t = cutIn.age / cutIn.dur;
    const enter = Math.min(1, t / 0.16);
    const exit = t > 0.80 ? Math.max(0, 1 - (t - 0.80) / 0.20) : 1;
    const alpha = enter * exit;
    const easeOut = 1 - Math.pow(1 - enter, 3);

    ctx.save();
    ctx.fillStyle = `rgba(6, 8, 18, ${0.68 * alpha})`;
    ctx.fillRect(0, 0, W, H);

    const bandY = 175;
    const bandH = 260;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, bandY + 18);
    ctx.lineTo(W, bandY - 14);
    ctx.lineTo(W, bandY + bandH - 18);
    ctx.lineTo(0, bandY + bandH + 14);
    ctx.closePath();
    ctx.clip();

    const elemColors = {
      fire: ['#4a0808', '#d50000', '#ffab00'],
      water: ['#04213e', '#0091ea', '#84ffff'],
      thunder: ['#063628', '#00c853', '#b9f6ca'],
      light: ['#3e2800', '#ffab00', '#ffff8d'],
      dark: ['#1f0638', '#aa00ff', '#ea80fc'],
    };
    const pal = elemColors[cutIn.elem] || elemColors.water;
    const bgG = ctx.createLinearGradient(0, bandY, W, bandY + bandH);
    bgG.addColorStop(0, pal[0]);
    bgG.addColorStop(0.55, pal[1]);
    bgG.addColorStop(1, pal[0]);
    ctx.globalAlpha = 0.92 * alpha;
    ctx.fillStyle = bgG;
    ctx.fillRect(0, bandY - 20, W, bandH + 40);

    ctx.strokeStyle = pal[2];
    for (let i = 0; i < 24; i++) {
      const ly = bandY + ((i * 17.3) % bandH);
      const lx = ((i * 91 + cutIn.age * 1600) % (W + 260)) - 260;
      const lw = 85 + (i % 5) * 42;
      ctx.globalAlpha = (0.18 + (i % 3) * 0.14) * alpha;
      ctx.lineWidth = 1.5 + (i % 3) * 1.1;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + lw, ly - 5);
      ctx.stroke();
    }

    const pRec = getImage(cutIn.portraitUrl);
    if (pRec && pRec.loaded) {
      const zoom = 1.0 + t * 0.08;
      const drawH = 320 * zoom;
      const drawW = (pRec.img.width / pRec.img.height) * drawH;
      const slideX = cutIn.side === 0
        ? (W * 0.62 - drawW * 0.5) + (1 - easeOut) * 180
        : (W * 0.38 - drawW * 0.5) - (1 - easeOut) * 180;
      ctx.globalAlpha = alpha;
      ctx.drawImage(pRec.img, slideX, bandY - 38, drawW, drawH);
    }
    ctx.restore();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffd740';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, bandY + 18); ctx.lineTo(W, bandY - 14);
    ctx.moveTo(0, bandY + bandH + 14); ctx.lineTo(W, bandY + bandH - 18);
    ctx.stroke();

    const nameY = bandY + bandH - 42;
    const bgBanner = getImage('assets/ui/skill_name_bg.webp');
    if (bgBanner && bgBanner.loaded) {
      ctx.drawImage(bgBanner.img, 18, nameY - 14, W - 36, 94);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillRect(0, nameY - 6, W, 72);
    }

    const nRec = cutIn.namePic ? getImage(cutIn.namePic) : null;
    const nameSlide = (1 - easeOut) * -140;
    if (nRec && nRec.loaded) {
      const targetW = Math.min(520, W - 64);
      const targetH = (nRec.img.height / nRec.img.width) * targetW;
      ctx.drawImage(nRec.img, (W - targetW) * 0.5 + nameSlide, nameY + (66 - targetH) * 0.5, targetW, targetH);
    } else {
      ctx.font = 'italic 900 38px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#250000';
      ctx.lineWidth = 7;
      ctx.strokeText(cutIn.skillName, W * 0.5 + nameSlide, nameY + 42);
      ctx.fillStyle = '#fff3c4';
      ctx.fillText(cutIn.skillName, W * 0.5 + nameSlide, nameY + 42);
    }

    ctx.font = '700 20px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(cutIn.heroName, 26, bandY + 44);
    ctx.fillStyle = '#ffe57f';
    ctx.fillText(cutIn.heroName, 26, bandY + 44);

    ctx.restore();
  }

  global.MHGH_Sprites = {
    getImage,
    preloadImages,
    drawRoleFrame,
    drawUnitShadowAndAura,
    drawUnitOverlay,
    drawLootDrops,
    drawFloatingTexts,
    drawWaveBanner,
    drawCutIn,
  };
})(window);
