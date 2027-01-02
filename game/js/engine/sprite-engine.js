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

    // No synthetic permanent aura or readiness ring over native role art.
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

  // Native profile_info from R7's decoded 2.5.5 source, matched by actual portrait resource id.
  const nativeProfiles={"ake5":[790,607,3,196],"aobai5":[614,770,66,2],"azhuhuodong5":[692,639,-78,116],"bailongs1":[750,584,-14,216],"baixiaosheng5":[835,849,0,-98],"baozheng5":[868,868,-78,26],"cengrou5":[801,586,-84,198],"chengkun5":[824,682,-9,108],"chuliuxiang5":[770,625,20,134],"daerbahuodong5":[897,721,-118,68],"daobaifeng5":[718,848,23,-19],"daoshier2":[673,599,-150,189],"daoshiyi2":[536,606,56,206],"dingchunqiu5":[740,932,6,-65],"dongfangbubai5":[838,769,-52,69],"dongfangguniang5":[1006,733,-145,115],"duanyanqing5":[1077,860,-116,48],"duanyu5":[734,725,-146,86],"dugujianshen5":[1019,838,-119,76],"fangyi5":[957,692,-167,109],"feiyunchedian1":[750,584,-14,216],"fengzushi5":[1071,874,-225,174],"fudongtianwan5":[868,1335,0,-539],"fuhongxue5":[963,834,-425,-77],"gaibangdizisan2":[442,612,79,171],"gaochong5":[773,708,0,61],"gongsunce5":[621,552,21,240],"guangkaitudawang5":[940,1055,-104,-249],"guojing5":[836,905,-71,-120],"guoxiang5":[747,800,-82,17],"heibaiqizhu5":[909,929,-86,38],"heiyirener2":[384,572,197,202],"heiyirensan2":[487,496,135,287],"heiyirenyi2":[357,571,125,217],"heshanger3":[660,598,13,191],"hongbangzhu5":[716,606,21,184],"hongjitong5":[800,941,5,4],"huamanlou5":[656,783,87,0],"huangyaoshi5":[637,879,-23,-89],"huawuque5":[751,807,-15,102],"hufei5":[969,850,-103,-60],"jianning5":[765,622,15,180],"jinguoxiaowangye3":[430,547,97,242],"jinlunfawang5":[885,873,-75,-140],"jinmaoshiwang5":[687,644,17,140],"jiumozhi5":[673,829,4,-30],"jiuweihu1":[1047,818,-88,32],"jueyuandashi5":[797,502,-35,242],"laowantong5":[787,822,-28,22],"linchaoying5":[1234,954,-195,-151],"linghuchong5":[979,813,-375,0],"lishunchen5":[1287,922,-342,-159],"liubang5":[770,722,-38,49],"lixunhuan5":[843,585,50,175],"longguis1":[778,593,-15,195],"longshenchonglan5":[806,769,-113,0],"luolongjun5":[1023,976,-237,-133],"luxiaofeng5":[1143,899,-255,-61],"miaorenfeng5":[863,736,-94,103],"mobeigai5":[754,753,-18,111],"modongfangshengzhu5":[662,777,-11,62],"modongxie5":[721,791,-113,77],"moduangongzi5":[740,677,-76,154],"moduguchong5":[1189,761,-338,88],"moguojing5":[836,905,-86,-77],"mohufei5":[783,786,26,82],"molonglinglong5":[978,1041,-212,-136],"monandi5":[412,800,155,0],"moqiaofeng5":[1135,1048,-270,-180],"mowangchongyang5":[763,954,9,-19],"mowuji5":[738,708,-11,122],"moxidu5":[837,684,-28,98],"moyangdiao5":[898,960,-26,-12],"moyegucheng5":[607,581,-10,210],"moyushugongzhu5":[1021,832,-175,62],"muguiying5":[853,613,-171,197],"mujianping5":[769,582,39,196],"murongfu5":[806,861,-49,-79],"nanhaieshen5":[916,812,-150,-15],"ouyangfeng5":[837,684,-28,98],"qiaofeng5":[840,978,-63,-160],"qiuqianren5":[844,630,-88,132],"saodishenseng5":[919,1191,-38,-250],"shandenvwang5":[1309,979,-325,-103],"shanjing5":[1523,1442,-441,-648],"shendiaodaxia5":[751,892,65,7],"shizongdawang5":[746,793,-79,28],"shuanger5":[929,681,-45,122],"shuijing5":[1975,1130,-501,-326],"suquan5":[786,592,4,185],"taijizongshi5":[704,912,30,-113],"wangchaomahan5":[548,631,96,196],"wangchongyang5":[802,979,-70,-106],"xiangyu5":[707,732,-77,41],"xiaobao5":[670,781,24,-14],"xiaolongnv5":[978,1041,-298,-140],"xiaoshiyilang5":[868,777,-13,5],"xiaoyuer5":[560,810,97,0],"xiaozhao5":[808,649,26,178],"xiepaiduguchong5":[1189,761,-338,88],"xiepaidugujianshen5":[1009,908,-128,-15],"xiepaifudongtianwan5":[920,723,-61,74],"xiepaiguojing5":[840,809,60,-15],"xiepaihufei5":[783,786,26,82],"xiepailonglinglong5":[978,1041,-298,-140],"xiepailuolongjun5":[804,788,-124,-11],"xiepaiqiaofeng5":[743,960,-28,-107],"xiepaisaodishenseng5":[1215,1202,-261,-242],"xiepaisuqier5":[1010,937,-66,19],"xiepaiwuji5":[738,708,-11,122],"xiepaiyangguo5":[898,960,-26,-12],"xiepaiyuefei5":[740,840,21,19],"xiepaiyuji5":[811,692,-2,142],"xiepaiyushugongzhu5":[1021,832,-175,62],"xiexiaofeng5":[696,619,81,233],"ximenchuixue5":[1025,808,-26,-13],"xinmoduguchong5":[1189,761,-338,88],"xinrenwoxing5":[652,768,18,30],"xinrenyingying5":[859,897,-152,-115],"xinzhouzhiruo5":[786,786,-74,76],"xuzhu5":[836,897,-109,22],"yangguo5":[898,676,-195,138],"yangsunbao5":[1049,781,-202,-9],"yangtielin5":[669,756,99,-8],"yangxiao5":[715,964,-12,-101],"yannantian5":[797,745,53,81],"yanshisan5":[1308,1087,-82,-184],"yaoyuegongzhu5":[917,647,-52,174],"yeerniang5":[927,842,-125,0],"yegucheng5":[769,815,-10,-23],"yideng5":[602,731,61,54],"yizhiwende5":[887,973,-43,-128],"yuanchengzhi5":[841,751,27,51],"yuebuqun3":[332,561,146,221],"yuebuqun5":[863,721,-95,83],"yuji5":[1022,1061,-131,-4],"yunzhonghe5":[911,805,-85,45],"zhangbaogao5":[833,722,-43,36],"zhanglongzhaohu5":[548,631,96,196],"zhangwuji5":[834,816,-125,-34],"zhanzhao5":[867,766,-36,69],"zhengpaiduguchong5":[1159,741,-263,67],"zhengpaidugujianshen5":[1039,943,-128,-46],"zhengpaifudongtianwan5":[848,697,-20,101],"zhengpaiguojing5":[1044,627,-125,199],"zhengpaihufei5":[777,705,-137,102],"zhengpailonglinglong5":[1730,949,-506,-21],"zhengpailuolongjun5":[804,731,-124,46],"zhengpaiqiaofeng5":[715,956,12,-88],"zhengpaisaodishenseng5":[945,1158,36,-198],"zhengpaisuqier5":[917,937,-61,-19],"zhengpaiwuji5":[671,519,-7,225],"zhengpaiyangguo5":[1054,994,-380,-97],"zhengpaiyuefei5":[740,840,21,19],"zhengpaiyuji5":[936,913,-127,-79],"zhengpaiyushugongzhu5":[549,897,72,39],"zhumengwang5":[1327,1105,-270,-96]};
  const nativeNameFiles={"assets/skillname/anranjiujian.webp":"assets/skillname/Anranjiujian.webp","assets/skillname/anranxiaohunjian.webp":"assets/skillname/Anranxiaohunjian.webp","assets/skillname/baguazhenfeng.webp":"assets/skillname/Baguazhenfeng.webp","assets/skillname/baiyunyijian.webp":"assets/skillname/Baiyunyijian.webp","assets/skillname/bawangbieji.webp":"assets/skillname/Bawangbieji.webp","assets/skillname/beidoujianzhen.webp":"assets/skillname/Beidoujianzhen.webp","assets/skillname/bihaichaosheng.webp":"assets/skillname/Bihaichaosheng.webp","assets/skillname/bimendagou.webp":"assets/skillname/Bimendagou.webp","assets/skillname/bixiebenleijian.webp":"assets/skillname/Bixiebenleijian.webp","assets/skillname/chiyangzhi.webp":"assets/skillname/Chiyangzhi.webp","assets/skillname/chuanxuepiaoyun.webp":"assets/skillname/Chuanxuepiaoyun.webp","assets/skillname/dafengqi.webp":"assets/skillname/Dafengqi.webp","assets/skillname/danwuxufa.webp":"assets/skillname/Danwuxufa.webp","assets/skillname/daozijueyu.webp":"assets/skillname/Daozijueyu.webp","assets/skillname/dinghaishenzhen.webp":"assets/skillname/Dinghaishenzhen.webp","assets/skillname/duanshizhifa.webp":"assets/skillname/Duanshizhifa.webp","assets/skillname/duomingjian.webp":"assets/skillname/Duomingjian.webp","assets/skillname/egoulanlu.webp":"assets/skillname/Egoulanlu.webp","assets/skillname/eshenhuti.webp":"assets/skillname/Eshenhuti.webp","assets/skillname/feilongzaitian.webp":"assets/skillname/Feilongzaitian.webp","assets/skillname/fengwujiutian.webp":"assets/skillname/Fengwujiutian.webp","assets/skillname/fofawubian.webp":"assets/skillname/Fofawubian.webp","assets/skillname/fuguanglueying.webp":"assets/skillname/Fuguanglueying.webp","assets/skillname/gumumojian.webp":"assets/skillname/Gumumojian.webp","assets/skillname/hamashengong.webp":"assets/skillname/Hamashengong.webp","assets/skillname/hanfengxueying.webp":"assets/skillname/Hanfengxueying.webp","assets/skillname/hanmagong.webp":"assets/skillname/Hanmagong.webp","assets/skillname/heibaiqizhen.webp":"assets/skillname/Heibaiqizhen.webp","assets/skillname/hezhuagongji.webp":"assets/skillname/Hezhuagongji.webp","assets/skillname/hongchenyuanwang.webp":"assets/skillname/Hongchenyuanwang.webp","assets/skillname/huakaimanxia.webp":"assets/skillname/Huakaimanxia.webp","assets/skillname/huangquanpotian.webp":"assets/skillname/Huangquanpotian.webp","assets/skillname/huanhunqu.webp":"assets/skillname/Huanhunqu.webp","assets/skillname/huoshizhua.webp":"assets/skillname/Huoshizhua.webp","assets/skillname/jianyujuemin.webp":"assets/skillname/Jianyujuemin.webp","assets/skillname/jianzijuesui.webp":"assets/skillname/Jianzijuesui.webp","assets/skillname/jiayiruyi.webp":"assets/skillname/Jiayiruyi.webp","assets/skillname/jiayishengong.webp":"assets/skillname/Jiayishengong.webp","assets/skillname/jingangyiyangzhi.webp":"assets/skillname/Jingangyiyangzhi.webp","assets/skillname/jingleipotian.webp":"assets/skillname/Jingleipotian.webp","assets/skillname/jinhuhuoche.webp":"assets/skillname/Jinhuhuoche.webp","assets/skillname/jinsheyoushenjian.webp":"assets/skillname/Jinsheyoushenjian.webp","assets/skillname/jiujianguiyi.webp":"assets/skillname/Jiujianguiyi.webp","assets/skillname/jiujianjuebing.webp":"assets/skillname/Jiujianjuebing.webp","assets/skillname/jiujianzhanmie.webp":"assets/skillname/Jiujianzhanmie.webp","assets/skillname/jiuleibisha.webp":"assets/skillname/Jiuleibisha.webp","assets/skillname/jiuyangshengong.webp":"assets/skillname/Jiuyangshengong.webp","assets/skillname/jueyingshuangsha.webp":"assets/skillname/Jueyingshuangsha.webp","assets/skillname/julangtujin.webp":"assets/skillname/Julangtujin.webp","assets/skillname/jushenzhendi.webp":"assets/skillname/Jushenzhendi.webp","assets/skillname/kaifengzhan.webp":"assets/skillname/Kaifengzhan.webp","assets/skillname/kuangdaomozhan.webp":"assets/skillname/Kuangdaomozhan.webp","assets/skillname/kuihuagong.webp":"assets/skillname/Kuihuagong.webp","assets/skillname/kuihuamoxingong.webp":"assets/skillname/Kuihuamoxingong.webp","assets/skillname/kuihuawuyingzhen.webp":"assets/skillname/Kuihuawuyingzhen.webp","assets/skillname/lengyuekuiren.webp":"assets/skillname/Lengyuekuiren.webp","assets/skillname/liaojunfenghuangzhen.webp":"assets/skillname/Liaojunfenghuangzhen.webp","assets/skillname/lieyanshenghuo.webp":"assets/skillname/Lieyanshenghuo.webp","assets/skillname/liumaimojian.webp":"assets/skillname/Liumaimojian.webp","assets/skillname/longwangquan.webp":"assets/skillname/Longwangquan.webp","assets/skillname/longxiangbayagong.webp":"assets/skillname/Longxiangbayagong.webp","assets/skillname/longzhanyuye.webp":"assets/skillname/Longzhanyuye.webp","assets/skillname/longzhanyuye2.webp":"assets/skillname/Longzhanyuye2.webp","assets/skillname/luohanfumo.webp":"assets/skillname/Luohanfumo.webp","assets/skillname/mataqianjun.webp":"assets/skillname/Mataqianjun.webp","assets/skillname/mingyushengong.webp":"assets/skillname/Mingyushengong.webp","assets/skillname/mojianluanshenjue.webp":"assets/skillname/Mojianluanshenjue.webp","assets/skillname/moxiaotiansha.webp":"assets/skillname/Moxiaotiansha.webp","assets/skillname/muyitianxia.webp":"assets/skillname/Muyitianxia.webp","assets/skillname/ninghunjianying.webp":"assets/skillname/Ninghunjianying.webp","assets/skillname/pofuchenzhou.webp":"assets/skillname/Pofuchenzhou.webp","assets/skillname/poxinjian.webp":"assets/skillname/Poxinjian.webp","assets/skillname/qiankundanuoyi.webp":"assets/skillname/Qiankundanuoyi.webp","assets/skillname/qiankunhuti.webp":"assets/skillname/Qiankunhuti.webp","assets/skillname/ruimengluohan.webp":"assets/skillname/Ruimengluohan.webp","assets/skillname/rulaishenzhang.webp":"assets/skillname/Rulaishenzhang.webp","assets/skillname/shalongyouhui.webp":"assets/skillname/Shalongyouhui.webp","assets/skillname/shanbingfenghai.webp":"assets/skillname/Shanbingfenghai.webp","assets/skillname/shashenshi.webp":"assets/skillname/Shashenshi.webp","assets/skillname/shejianxiaohun.webp":"assets/skillname/Shejianxiaohun.webp","assets/skillname/shengdanjiekuaile.webp":"assets/skillname/Shengdanjiekuaile.webp","assets/skillname/shenghuojiaren.webp":"assets/skillname/Shenghuojiaren.webp","assets/skillname/shengjiansijue.webp":"assets/skillname/Shengjiansijue.webp","assets/skillname/shengsixuefu.webp":"assets/skillname/Shengsixuefu.webp","assets/skillname/shenlongbaiwei.webp":"assets/skillname/Shenlongbaiwei.webp","assets/skillname/shenlongbaiwei2.webp":"assets/skillname/Shenlongbaiwei2.webp","assets/skillname/shenlongnu.webp":"assets/skillname/Shenlongnu.webp","assets/skillname/shenlongtuji.webp":"assets/skillname/Shenlongtuji.webp","assets/skillname/shichengliulong.webp":"assets/skillname/Shichengliulong.webp","assets/skillname/shifangjumie.webp":"assets/skillname/Shifangjumie.webp","assets/skillname/shiqiangwuqi.webp":"assets/skillname/Shiqiangwuqi.webp","assets/skillname/shuanglongshoushui.webp":"assets/skillname/Shuanglongshoushui.webp","assets/skillname/shuilongchuhai.webp":"assets/skillname/Shuilongchuhai.webp","assets/skillname/suxinjianjue.webp":"assets/skillname/Suxinjianjue.webp","assets/skillname/taiyishu.webp":"assets/skillname/Taiyishu.webp","assets/skillname/taohuaxiaoshengqu.webp":"assets/skillname/Taohuaxiaoshengqu.webp","assets/skillname/tianhuazhufu.webp":"assets/skillname/Tianhuazhufu.webp","assets/skillname/tianhuojianglin.webp":"assets/skillname/Tianhuojianglin.webp","assets/skillname/tianmidegongji.webp":"assets/skillname/Tianmidegongji.webp","assets/skillname/tianmogong.webp":"assets/skillname/Tianmogong.webp","assets/skillname/tianshenduoluo.webp":"assets/skillname/Tianshenduoluo.webp","assets/skillname/tianwaifeixian.webp":"assets/skillname/Tianwaifeixian.webp","assets/skillname/tiaowuhongyan.webp":"assets/skillname/Tiaowuhongyan.webp","assets/skillname/tiejianchunfeng.webp":"assets/skillname/Tiejianchunfeng.webp","assets/skillname/tieshazhang.webp":"assets/skillname/Tieshazhang.webp","assets/skillname/tiexuezhanshen.webp":"assets/skillname/Tiexuezhanshen.webp","assets/skillname/tulongdaofa.webp":"assets/skillname/Tulongdaofa.webp","assets/skillname/tunshidafa.webp":"assets/skillname/Tunshidafa.webp","assets/skillname/wangunyading.webp":"assets/skillname/Wangunyading.webp","assets/skillname/wangzhepanjue.webp":"assets/skillname/Wangzhepanjue.webp","assets/skillname/wanjianqifa.webp":"assets/skillname/Wanjianqifa.webp","assets/skillname/wanmacangqiong.webp":"assets/skillname/Wanmacangqiong.webp","assets/skillname/weiwudao.webp":"assets/skillname/Weiwudao.webp","assets/skillname/wumufengwu.webp":"assets/skillname/Wumufengwu.webp","assets/skillname/wumushenglong.webp":"assets/skillname/Wumushenglong.webp","assets/skillname/wuwowuxiang.webp":"assets/skillname/Wuwowuxiang.webp","assets/skillname/wuyingmengyan.webp":"assets/skillname/Wuyingmengyan.webp","assets/skillname/wuzhuanxingyi.webp":"assets/skillname/Wuzhuanxingyi.webp","assets/skillname/xianmuhonghuang.webp":"assets/skillname/Xianmuhonghuang.webp","assets/skillname/xianyinshenqu.webp":"assets/skillname/Xianyinshenqu.webp","assets/skillname/xiaohunmozhang.webp":"assets/skillname/Xiaohunmozhang.webp","assets/skillname/xiaolifeidao.webp":"assets/skillname/Xiaolifeidao.webp","assets/skillname/xinxiugudu.webp":"assets/skillname/Xinxiugudu.webp","assets/skillname/xuanwujinzhong2.webp":"assets/skillname/Xuanwujinzhong2.webp","assets/skillname/xuejianfusheng.webp":"assets/skillname/Xuejianfusheng.webp","assets/skillname/xuejianshashen.webp":"assets/skillname/Xuejianshashen.webp","assets/skillname/xueyandaofeng.webp":"assets/skillname/Xueyandaofeng.webp","assets/skillname/xueyupiaoxiang.webp":"assets/skillname/Xueyupiaoxiang.webp","assets/skillname/xunminzhengyin.webp":"assets/skillname/Xunminzhengyin.webp","assets/skillname/yangyuntianjiang.webp":"assets/skillname/Yangyuntianjiang.webp","assets/skillname/yihuajiemu.webp":"assets/skillname/Yihuajiemu.webp","assets/skillname/yijianxilai.webp":"assets/skillname/Yijianxilai.webp","assets/skillname/yiyangzhuanyin.webp":"assets/skillname/Yiyangzhuanyin.webp","assets/skillname/yujianshenlong.webp":"assets/skillname/Yujianshenlong.webp","assets/skillname/yumaojianfa.webp":"assets/skillname/Yumaojianfa.webp","assets/skillname/yunvhuxinfa.webp":"assets/skillname/Yunvhuxinfa.webp","assets/skillname/yunvjianfa.webp":"assets/skillname/Yunvjianfa.webp","assets/skillname/zhengqidao.webp":"assets/skillname/Zhengqidao.webp","assets/skillname/zhimangyiji.webp":"assets/skillname/Zhimangyiji.webp","assets/skillname/zhongjianjuemie.webp":"assets/skillname/Zhongjianjuemie.webp","assets/skillname/taijishenquan.webp":"assets/skillname/taijishenquan.webp"};
  function nativeSkillNamePic(name){return name?nativeNameFiles[('assets/skillname/'+name.replace(/\.png$/i,'.webp')).toLowerCase()]||null:null;}
  // Native particle1.fx (SHA256 089442d55ed452a4515bd9d033cc52ebc33928f9df318bcd67d84729080d7ce0),
  // action ui-1, all three original generators. Separate visual-only layer behind the portrait.
  const ui1Definition={"lp":1,"pos":[0,0,0],"rep":true,"g":[{"sp":[{"t":0,"ot":1,"p":[0,0,0]}],"gb":{"n":1,"lt":2,"bi":0,"rep":true,"reg":true,"L":{"size":{"p1":[[0,1.077]]},"width":{"p1":[[0,1.769]]},"height":{"p1":[[0.002,-0.569]]}}},"pb":{"k":false,"ml":1,"aa":false,"L":{"size":{"p1":[[0,24.077]]},"life":{"p1":[[0.002,-0.07]]}}},"r":{"tex":"assets/particles/native_ui_1/shexian1.webp","sb":770,"db":771,"aa":false,"cw":1,"ch":1},"m":[],"kf":[[0,-9,-35,0,1,1]]},{"sp":[{"t":0,"ot":1,"p":[-20,5,0]}],"gb":{"n":1,"lt":2,"bi":0,"rep":false,"reg":true,"L":{"size":{"p1":[[0,2.231]]},"height":{"p1":[[0.002,-0.568]]}}},"pb":{"k":false,"ml":1,"aa":false,"L":{"size":{"p1":[[0.006,22.923]]},"width":{"p1":[[0,1.3]]},"height":{"p1":[[0.002,-0.538]]},"life":{"p1":[[0,-0.022]]}}},"r":{"tex":"assets/particles/native_ui_1/shexian1.webp","sb":770,"db":772,"aa":false,"cw":1,"ch":1},"m":[],"kf":[[0,0,0,0,1,1]]},{"sp":[{"t":0,"ot":1,"p":[0,0,0]}],"gb":{"n":1,"lt":2,"bi":0,"rep":true,"reg":true,"L":{"size":{"p1":[[0,3]]},"texHeight":{"p1":[[0.004,1.077]]}}},"pb":{"k":false,"ml":1,"aa":false,"L":{"size":{"p1":[[0,24.077]]},"life":{"p1":[[0.002,-0.062]]}}},"r":{"tex":"assets/particles/native_ui_1/shexian.webp","sb":770,"db":772,"aa":false,"cw":1,"ch":1},"m":[],"kf":[[0,-9,-35,0,1,1]]}]};
  let ui1Layer=null,ui1Cut=null,ui1Age=0;
  function preloadCutIn(){
    if(!ui1Layer){
      const surface=document.createElement('canvas');surface.width=640;surface.height=600;
      // Stable local RNG: UI particles do not consume combat random values.
      let seed=173;ui1Layer=new global.MHGH_EazyParticles(surface,640,600,{force2d:true,softAdditive2d:true,random:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}});
      ui1Layer.setDefinitions({'ui-1':ui1Definition});
      ui1Layer.preloadSystem('ui-1');
    }
    return ui1Layer;
  }
  function drawCutInParticles(ctx,cut,enemy){
    const layer=preloadCutIn();
    if(ui1Cut!==cut){
      ui1Cut=cut;ui1Age=0;layer.clear();
      // XML ParticleBg offsets -50/+50, Lua 8198/8561 X-scale 1.8/-1.
      layer.spawn('ui-1',320,300+(enemy?50:-50),{loop:true});
    }
    let dt=Math.max(0,cut.age-ui1Age);while(dt>1e-6){const step=Math.min(.05,dt);layer.update(step);dt-=step;}ui1Age=cut.age;
    layer.render();
    ctx.save();ctx.translate(320,0);ctx.scale(enemy?-1:1.8,1);
    ctx.drawImage(layer.canvas,-320,0);ctx.restore();
  }
  // Cache alpha bounds once per actual name texture. Transparent padding is not
  // the calligraphy; fit visible art within original 100x80 XML name view.
  const skillAlphaBounds=new WeakMap();
  function nameBounds(img){
    if(skillAlphaBounds.has(img))return skillAlphaBounds.get(img);
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
    const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
    const a=x.getImageData(0,0,c.width,c.height).data;
    let l=c.width,r=-1,t=c.height,b=-1;
    for(let y=0;y<c.height;y++)for(let z=0;z<c.width;z++)if(a[(y*c.width+z)*4+3]>0){l=Math.min(l,z);r=Math.max(r,z);t=Math.min(t,y);b=Math.max(b,y);}
    const box=r>=l?[l,t,r-l+1,b-t+1]:[0,0,c.width,c.height];skillAlphaBounds.set(img,box);return box;
  }
  function drawCutIn(ctx,cutIn,W,H){
    if(!cutIn||cutIn.age>=cutIn.dur)return;
    const t=cutIn.age/cutIn.dur,clamp=x=>Math.max(0,Math.min(1,x));
    // XML 114–149; Lua 8274–8342/8644–8709. Compress source entry stages
    // into first half of R20 duration; no combat pause or timing change.
    const portraitT=clamp(t/(.5*3/7)),nameT=clamp((t-.5*3/7)/(.5*4/7));
    const alpha=(1-Math.pow(1-portraitT,3))*clamp((1-t)/.2);
    const lerp=(a,b,k)=>a+(b-a)*k;
    const enemy=cutIn.side===1,portrait=getImage(cutIn.portraitUrl);
    const p=nativeProfiles[cutIn.portraitUrl?.split('/').pop()?.replace('_p1.webp','')];
    const baseX=lerp(enemy?-820:820,enemy?-80:80,1-Math.pow(1-portraitT,4)),baseY=enemy?-260:-180;
    const bx=lerp(enemy?-713:690,enemy?87:-110,Math.pow(portraitT,3)),by=313;
    const nx=lerp(enemy?-100:640,enemy?470:70,1-Math.pow(1-nameT,3)),ny=416.5;
    ctx.save();ctx.beginPath();ctx.rect(0,0,640,600);ctx.clip();ctx.globalAlpha=alpha;
    ctx.fillStyle='rgba(0,0,0,0.533333)';ctx.fillRect(0,0,640,600);
    drawCutInParticles(ctx,cutIn,enemy);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(portrait?.loaded){
      ctx.save();ctx.beginPath();ctx.rect(baseX,baseY,640,620);ctx.clip();
      if(p){const [pw,ph,px,py]=p;
        if(enemy){ctx.translate(baseX+640,baseY);ctx.scale(-1,1);}
        else ctx.translate(baseX,baseY);
        ctx.drawImage(portrait.img,px+60,py,pw,ph);
      }else{
        const f=Math.min(480/portrait.img.width,465/portrait.img.height),pw=portrait.img.width*f,ph=portrait.img.height*f;
        if(enemy){ctx.translate(baseX+640,baseY);ctx.scale(-1,1);}
        else ctx.translate(baseX,baseY);
        ctx.drawImage(portrait.img,0,(620-ph)/2,pw,ph);
      }
      ctx.restore();
    }
    const banner=getImage('assets/ui/skill_name_bg.webp');
    if(banner?.loaded){ctx.save();if(enemy){ctx.translate(bx+663,by);ctx.scale(-1,1);ctx.drawImage(banner.img,0,0,663,247);}else ctx.drawImage(banner.img,bx,by,663,247);ctx.restore();}
    const name=cutIn.namePic?getImage(cutIn.namePic):null;
    ctx.globalAlpha=alpha*nameT;
    if(name?.loaded){const [x,y,w,h]=nameBounds(name.img),f=Math.min((W-140)/w,60/h),nw=w*f,nh=h*f;ctx.drawImage(name.img,x,y,w,h,enemy?nx+100-nw:nx,ny+(80-nh)/2,nw,nh);}
    // Vietnamese localization, distinct from the original graphic.
    ctx.font='bold 26px sans-serif';ctx.textAlign=enemy?'right':'left';ctx.textBaseline='alphabetic';
    ctx.lineWidth=3;ctx.strokeStyle='#160908';ctx.fillStyle='#fff6e0';
    const label=cutIn.skillName||'',tx=enemy?570:70,ty=name?.loaded?529:470;
    const lines=[];let line='';
    for(const word of label.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>500){lines.push(line);line=word;}else line=next;}
    if(line)lines.push(line);
    for(let j=0;j<lines.length;j++){const y=ty+j*28;ctx.strokeText(lines[j],tx,y,500);ctx.fillText(lines[j],tx,y,500);}
    ctx.restore();
  }

  global.MHGH_Sprites = {
    getImage,
    preloadImages,
    drawRoleFrame,
    nativeSkillNamePic,
    preloadCutIn,
    drawUnitShadowAndAura,
    drawUnitOverlay,
    drawLootDrops,
    drawFloatingTexts,
    drawWaveBanner,
    drawCutIn,
  };
})(window);
