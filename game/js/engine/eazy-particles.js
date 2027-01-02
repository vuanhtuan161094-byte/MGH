// js/eazy-particles.js — Hardware WebGL1 EazyParticles Renderer (with 2D Canvas fallback)
// Directly executes the parsed binary particle1..6.fx systems from MHGH.zip!
(function (global) {
  'use strict';

  const BASE_UNIT = 32.0; // Confirmed from libTTMX.so s14 @ 0x496350 = 32.0

  function evalFloatList(vl, t, randSeed) {
    if (!vl || !vl.p1 || vl.p1.length === 0) return null;
    const v1 = sampleCurve1(vl.p1, t);
    let val = v1;
    if (vl.p2 && vl.p2.length > 0) {
      const v2 = sampleCurve1(vl.p2, t);
      val = v1 + (v2 - v1) * randSeed;
    }
    if (vl.var) {
      val += (randSeed * 2 - 1) * vl.var;
    }
    return val;
  }

  function evalColorList(vl, t, randSeed) {
    if (!vl || !vl.p1 || vl.p1.length === 0) return null;
    const c1 = sampleCurve3(vl.p1, t);
    if (vl.p2 && vl.p2.length > 0) {
      const c2 = sampleCurve3(vl.p2, t);
      return [
        c1[0] + (c2[0] - c1[0]) * randSeed,
        c1[1] + (c2[1] - c1[1]) * randSeed,
        c1[2] + (c2[2] - c1[2]) * randSeed,
      ];
    }
    return c1;
  }

  function sampleCurve1(pts, t) {
    const n = pts.length;
    if (n === 1 || t <= pts[0][0]) return pts[0][1];
    if (t >= pts[n - 1][0]) return pts[n - 1][1];
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const dt = b[0] - a[0];
        const f = dt > 1e-6 ? (t - a[0]) / dt : 0;
        return a[1] + (b[1] - a[1]) * f;
      }
    }
    return pts[n - 1][1];
  }

  function sampleCurve3(pts, t) {
    const n = pts.length;
    if (n === 1 || t <= pts[0][0]) return [pts[0][1], pts[0][2], pts[0][3]];
    if (t >= pts[n - 1][0]) return [pts[n - 1][1], pts[n - 1][2], pts[n - 1][3]];
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const dt = b[0] - a[0];
        const f = dt > 1e-6 ? (t - a[0]) / dt : 0;
        return [
          a[1] + (b[1] - a[1]) * f,
          a[2] + (b[2] - a[2]) * f,
          a[3] + (b[3] - a[3]) * f,
        ];
      }
    }
    return [pts[n - 1][1], pts[n - 1][2], pts[n - 1][3]];
  }

  function sampleKeyframe(kfs, t) {
    if (!kfs || kfs.length === 0) return [0, 0, 0, 1, 1];
    const n = kfs.length;
    if (n === 1 || t <= kfs[0][0]) {
      return [kfs[0][1], kfs[0][2], kfs[0][3], kfs[0][4] || 1, kfs[0][5] || 1];
    }
    if (t >= kfs[n - 1][0]) {
      const k = kfs[n - 1];
      return [k[1], k[2], k[3], k[4] || 1, k[5] || 1];
    }
    for (let i = 0; i < n - 1; i++) {
      const a = kfs[i], b = kfs[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const dt = b[0] - a[0];
        const f = dt > 1e-6 ? (t - a[0]) / dt : 0;
        return [
          a[1] + (b[1] - a[1]) * f,
          a[2] + (b[2] - a[2]) * f,
          a[3] + (b[3] - a[3]) * f,
          (a[4] || 1) + ((b[4] || 1) - (a[4] || 1)) * f,
          (a[5] || 1) + ((b[5] || 1) - (a[5] || 1)) * f,
        ];
      }
    }
    const k = kfs[n - 1];
    return [k[1], k[2], k[3], k[4] || 1, k[5] || 1];
  }

  function sampleSpacePos(spaces, genNormT, random=Math.random) {
    if (!spaces || spaces.length === 0) return [0, 0, 0];
    const sp = spaces[Math.floor(random() * spaces.length)];
    const px = sp.p ? sp.p[0] : 0;
    const py = sp.p ? sp.p[1] : 0;
    const pz = sp.p ? sp.p[2] : 0;
    if (sp.t === 0) {
      return [px, py, pz];
    } else if (sp.t === 1 && sp.p1) {
      const f = random();
      return [
        px + (sp.p1[0] - px) * f,
        py + (sp.p1[1] - py) * f,
        pz + (sp.p1[2] - pz) * f,
      ];
    } else if (sp.t === 2 && sp.wh) {
      return [
        px + (random() - 0.5) * sp.wh[0],
        py + (random() - 0.5) * sp.wh[1],
        pz,
      ];
    } else if (sp.t === 3 && sp.rxy) {
      const ang = random() * Math.PI * 2;
      const rad = sp.mt === 1 ? 1.0 : Math.sqrt(random());
      return [
        px + Math.cos(ang) * sp.rxy[0] * rad,
        py + Math.sin(ang) * sp.rxy[1] * rad,
        pz,
      ];
    } else if (sp.t === 4 && sp.path && sp.path.length > 0) {
      const pts = sp.path;
      const idx = Math.min(pts.length - 1, Math.floor(random() * pts.length));
      return [px + pts[idx][0], py + pts[idx][1], pz + pts[idx][2]];
    }
    return [px, py, pz];
  }

  // Rotate 3D point (x, y, z) by (angleV=X, angleH=Y, angle=Z)
  function rot3D(x, y, z, ax, ay, az) {
    // Z rotation (in-plane spin)
    let x1 = x, y1 = y, z1 = z;
    if (az) {
      const c = Math.cos(az), s = Math.sin(az);
      x1 = x * c - y * s;
      y1 = x * s + y * c;
    }
    // X rotation (vertical tilt — creates 3D floor perspective like Go board & Taiji!)
    let x2 = x1, y2 = y1, z2 = z1;
    if (ax) {
      const c = Math.cos(ax), s = Math.sin(ax);
      y2 = y1 * c - z1 * s;
      z2 = y1 * s + z1 * c;
    }
    // Y rotation (horizontal tilt)
    let x3 = x2, y3 = y2, z3 = z2;
    if (ay) {
      const c = Math.cos(ay), s = Math.sin(ay);
      x3 = x2 * c + z2 * s;
      z3 = -x2 * s + z2 * c;
    }
    return [x3, y3, z3];
  }

  class EazyParticleEngine {
    constructor(canvas, logicalW, logicalH, options={}) {
      this.random=options.random||(()=>Math.random());
      this.force2d=!!options.force2d;
      this.softAdditive2d=!!options.softAdditive2d;
      this.softAdditiveTextures=new WeakMap();
      this.canvas = canvas;
      this.logicalW = logicalW || 640;
      this.logicalH = logicalH || 960;
      this.defs = {};
      this.instances = [];
      this.images = new Map();
      this.glTextures = new Map();
      this.useWebGL = false;
      this.gl = null;
      this.ctx2d = null;
      this.quality = 'high';
      this.globalScale = 0.72; // Calibrated to match 640x960 OpenGL viewport

      this._initRenderer();
    }

    _initRenderer() {
      if(this.force2d){this.ctx2d=this.canvas.getContext('2d');return;}
      try {
        const gl = this.canvas.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: true,
          depth: false,
          preserveDrawingBuffer: false,
        }) || this.canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true });
        if (gl) {
          this.gl = gl;
          this._setupWebGL(gl);
          this.useWebGL = true;
          return;
        }
      } catch (_) {}
      this.ctx2d = this.canvas.getContext('2d');
      this.useWebGL = false;
    }

    _setupWebGL(gl) {
      const vsSrc = `
        attribute vec2 aPos;
        attribute vec2 aUv;
        attribute vec4 aCol;
        uniform vec2 uRes;
        varying vec2 vUv;
        varying vec4 vCol;
        void main() {
          vec2 clip = (aPos / uRes) * 2.0 - 1.0;
          gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
          vUv = aUv;
          vCol = aCol;
        }
      `;
      const fsSrc = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform float uAdditive;
        varying vec2 vUv;
        varying vec4 vCol;
        void main() {
          vec4 t = texture2D(uTex, vUv);
          float a = clamp(t.a * vCol.a, 0.0, 1.0);
          vec3 rgb = t.rgb * vCol.rgb * a;
          if (uAdditive > 0.5) {
            float lum = max(rgb.r, max(rgb.g, rgb.b));
            float softA = clamp(lum * 1.15, 0.0, 1.0);
            gl_FragColor = vec4(min(rgb, vec3(softA)), softA);
          } else {
            gl_FragColor = vec4(rgb, a);
          }
        }
      `;
      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(prog);
      gl.useProgram(prog);

      this.prog = prog;
      this.uRes = gl.getUniformLocation(prog, 'uRes');
      this.uTex = gl.getUniformLocation(prog, 'uTex');
      this.uAdditive = gl.getUniformLocation(prog, 'uAdditive');
      this.aPos = gl.getAttribLocation(prog, 'aPos');
      this.aUv = gl.getAttribLocation(prog, 'aUv');
      this.aCol = gl.getAttribLocation(prog, 'aCol');

      this.vbo = gl.createBuffer();
      this.maxQuads = 600;
      this.vdata = new Float32Array(this.maxQuads * 6 * 8); // 6 verts * (x,y,u,v,r,g,b,a)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.vdata.byteLength, gl.DYNAMIC_DRAW);

      gl.enableVertexAttribArray(this.aPos);
      gl.enableVertexAttribArray(this.aUv);
      gl.enableVertexAttribArray(this.aCol);
      const stride = 8 * 4;
      gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);
      gl.vertexAttribPointer(this.aUv, 2, gl.FLOAT, false, stride, 8);
      gl.vertexAttribPointer(this.aCol, 4, gl.FLOAT, false, stride, 16);

      gl.enable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
    }

    setDefinitions(defs) {
      this.defs = defs || {};
    }

    setQuality(q) {
      this.quality = q || 'high';
    }

    resize(pixelW, pixelH, logicalW, logicalH) {
      if (logicalW) this.logicalW = logicalW;
      if (logicalH) this.logicalH = logicalH;
      if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
        this.canvas.width = pixelW;
        this.canvas.height = pixelH;
      }
      if (this.useWebGL && this.gl) {
        this.gl.viewport(0, 0, pixelW, pixelH);
      }
    }

    preloadSystem(name) {
      const def = this.defs[name];
      if (!def || !def.g) return;
      for (let i = 0; i < def.g.length; i++) {
        const tex = def.g[i].r && def.g[i].r.tex;
        if (tex) this._ensureImage(tex);
      }
    }

    _ensureImage(url) {
      if (!url) return null;
      let rec = this.images.get(url);
      if (rec) return rec;
      const img = new Image();
      rec = { img, loaded: false, failed: false };
      this.images.set(url, rec);
      img.onload = () => {
        rec.loaded = true;
        if (this.useWebGL && this.gl) this._uploadTexture(url, img);
      };
      img.onerror = () => { rec.failed = true; };
      img.src = url;
      return rec;
    }

    _uploadTexture(url, img) {
      const gl = this.gl;
      if (!gl || this.glTextures.has(url)) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.glTextures.set(url, tex);
    }

    spawn(name, x, y, opts) {
      const def = this.defs[name];
      if (!def || !def.g) return null;
      opts = opts || {};
      this.preloadSystem(name);

      const flipX = opts.flipX ? -1 : 1;
      const scale = opts.scale != null ? opts.scale : 1.0;
      const loop = opts.loop === true;
      const ecoMul = this.quality === 'eco' ? 0.55 : 1.0;

      const gens = [];
      for (let i = 0; i < def.g.length; i++) {
        const gd = def.g[i];
        const maxNum = Math.max(1, Math.round((gd.gb.n || 1) * ecoMul));
        gens.push({
          def: gd,
          elapsed: 0,
          emitAccum: 0,
          emitted: 0,
          maxNum,
          particles: [],
          done: false,
        });
      }

      const inst = {
        name,
        def,
        x: x + (def.pos ? def.pos[0] * flipX * scale : 0),
        y: y + (def.pos ? def.pos[1] * scale : 0),
        flipX,
        scale,
        loop,
        elapsed: 0,
        gens,
        alive: true,
      };
      this.instances.push(inst);
      return inst;
    }

    clear() {
      this.instances.length = 0;
      if (this.useWebGL && this.gl) {
        this.gl.clearColor(0, 0, 0, 0);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      } else if (this.ctx2d) {
        this.ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    update(dt) {
      if (dt > 0.05) dt = 0.05;
      for (let ii = this.instances.length - 1; ii >= 0; ii--) {
        const inst = this.instances[ii];
        inst.elapsed += dt;
        let anyActive = false;

        for (let gi = 0; gi < inst.gens.length; gi++) {
          const g = inst.gens[gi];
          const gd = g.def;
          const gb = gd.gb;
          const pb = gd.pb;
          const bias = gb.bi || 0;
          const genLife = Math.max(0.02, gb.lt || 0.2);

          g.elapsed += dt;
          const activeTime = g.elapsed - bias;

          // Emit new particles while within [bias, bias + genLife]
          if (activeTime >= 0) {
            const canEmit = (activeTime <= genLife) || gb.rep || inst.loop;
            if (canEmit && g.particles.length < g.maxNum) {
              const gt = gb.rep || inst.loop ? (activeTime % genLife) : Math.min(activeTime, genLife);
              const rateVal = evalFloatList(gb.L.rate, gt, this.random());
              if (rateVal != null && rateVal > 0) {
                g.emitAccum += rateVal * dt;
                const toSpawn = Math.min(g.maxNum - g.particles.length, Math.floor(g.emitAccum));
                if (toSpawn > 0) {
                  g.emitAccum -= toSpawn;
                  for (let k = 0; k < toSpawn; k++) {
                    if (!gb.reg && g.emitted >= g.maxNum) break;
                    this._emitParticle(inst, g, gt);
                  }
                }
              } else if (g.emitted < g.maxNum) {
                // Burst spawn all maxNum particles immediately at bias!
                const burst = g.maxNum - g.emitted;
                for (let k = 0; k < burst; k++) {
                  this._emitParticle(inst, g, gt);
                }
              }
            }
          }

          // Update living particles
          const mods = gd.m || [];
          for (let pi = g.particles.length - 1; pi >= 0; pi--) {
            const p = g.particles[pi];
            p.age += dt;
            if (p.age >= p.life) {
              g.particles.splice(pi, 1);
              continue;
            }
            const t = p.age;
            // Apply modifiers (GenericForce=0, AirFriction=1)
            for (let mi = 0; mi < mods.length; mi++) {
              const m = mods[mi];
              if (m[0] === 0) {
                // force: vals = [fx, fy, fz, strength, massImp] or [strength, massImp, fx, fy, fz]
                const str = m[1] || 0;
                const fx = m[3] || 0, fy = m[4] || 0;
                p.vx += fx * str * dt;
                p.vy += fy * str * dt;
              } else if (m[0] === 1) {
                const fr = Math.max(0, 1 - (m[1] || 0) * dt);
                p.vx *= fr;
                p.vy *= fr;
              }
            }

            // Evaluate ParticleBehaviour curves (using age t in seconds!)
            const pAlpha = evalFloatList(pb.L.alpha, t, p.r1);
            const pCol = evalColorList(pb.L.color, t, p.r2);
            const pSize = evalFloatList(pb.L.size, t, p.r3);
            const pW = evalFloatList(pb.L.width, t, p.r1);
            const pH = evalFloatList(pb.L.height, t, p.r2);
            const pAng = evalFloatList(pb.L.angle, t, p.r3);
            const pSpin = evalFloatList(pb.L.spin, t, p.r1);
            const pSpd = evalFloatList(pb.L.speed, t, p.r2);
            const pAngV = evalFloatList(pb.L.particleAngleV, t, p.r1);
            const pAngH = evalFloatList(pb.L.particleAngleH, t, p.r2);
            const pSpinV = evalFloatList(pb.L.particleSpinV, t, p.r3);
            const pSpinH = evalFloatList(pb.L.particleSpinH, t, p.r1);

            p.alpha = p.bAlpha * (pAlpha != null ? pAlpha : 1);
            p.r = p.bR * (pCol ? pCol[0] : 1);
            p.g = p.bG * (pCol ? pCol[1] : 1);
            p.b = p.bB * (pCol ? pCol[2] : 1);
            p.size = p.bSize * (pSize != null ? pSize : 1);
            p.w = p.bW * (pW != null ? pW : 1);
            p.h = p.bH * (pH != null ? pH : 1);

            const curSpin = pSpin != null ? pSpin : p.bSpin;
            p.spinAngle += curSpin * dt;
            p.angle = p.bAngle + p.spinAngle + (pAng != null ? pAng : 0);

            p.spinVAcc += (pSpinV != null ? pSpinV : p.bSpinV) * dt;
            p.spinHAcc += (pSpinH != null ? pSpinH : p.bSpinH) * dt;
            p.angV = (pAngV != null ? pAngV : p.bAngV) + p.spinVAcc;
            p.angH = (pAngH != null ? pAngH : p.bAngH) + p.spinHAcc;

            const spd = Math.max(0, p.bSpd + (pSpd != null ? pSpd : 0));
            p.x += (p.dirX * spd + p.vx) * dt;
            p.y += (p.dirY * spd + p.vy) * dt;
          }

          if (g.particles.length > 0 || activeTime <= genLife || gb.rep || inst.loop) {
            anyActive = true;
          }
        }

        if (!anyActive || (!inst.loop && inst.elapsed > 4.2)) {
          inst.alive = false;
          this.instances.splice(ii, 1);
        }
      }
    }

    _emitParticle(inst, g, gt) {
      const gd = g.def;
      const gb = gd.gb;
      const pb = gd.pb;
      const r1 = this.random(), r2 = this.random(), r3 = this.random();

      const kf = sampleKeyframe(gd.kf, gt);
      const sp = sampleSpacePos(gd.sp, gt, this.random);
      const life = Math.max(0.05, evalFloatList(gb.L.life, gt, r1) ?? pb.ml ?? 0.6);

      const bAlpha = evalFloatList(gb.L.alpha, gt, r2) ?? 1.0;
      const bCol = evalColorList(gb.L.color, gt, r3) ?? [1, 1, 1];
      const bSize = evalFloatList(gb.L.size, gt, r1) ?? 1.0;
      const bW = evalFloatList(gb.L.width, gt, r2) ?? 1.0;
      const bH = evalFloatList(gb.L.height, gt, r3) ?? 1.0;
      const bAngle = evalFloatList(gb.L.angle, gt, r1) ?? 0.0;
      const bSpin = evalFloatList(gb.L.spin, gt, r2) ?? 0.0;
      const bSpd = evalFloatList(gb.L.speed, gt, r3) ?? 0.0;
      const angH = evalFloatList(gb.L.angleH, gt, r1) ?? 0.0;
      const angV = evalFloatList(gb.L.angleV, gt, r2) ?? 0.0;
      const bAngV = evalFloatList(gb.L.particleAngleV, gt, r1) ?? 0.0;
      const bAngH = evalFloatList(gb.L.particleAngleH, gt, r2) ?? 0.0;
      const bSpinV = evalFloatList(gb.L.particleSpinV, gt, r3) ?? 0.0;
      const bSpinH = evalFloatList(gb.L.particleSpinH, gt, r1) ?? 0.0;

      // Velocity direction in 2D screen plane (with horizontal mirroring for enemy side)
      const moveAngle = angH + angV;
      const dirX = Math.cos(moveAngle) * inst.flipX;
      const dirY = Math.sin(moveAngle);

      const ox = (kf[0] + sp[0]) * inst.flipX * inst.scale;
      const oy = (kf[1] + sp[1]) * inst.scale;

      g.particles.push({
        age: 0,
        life,
        x: inst.x + ox,
        y: inst.y + oy,
        vx: 0, vy: 0,
        dirX, dirY,
        r1, r2, r3,
        bAlpha, alpha: bAlpha,
        bR: bCol[0], bG: bCol[1], bB: bCol[2],
        r: bCol[0], g: bCol[1], b: bCol[2],
        bSize, size: bSize,
        bW, w: bW, bH, h: bH,
        bAngle: (pb.aa ? Math.atan2(dirY, dirX) : bAngle) * inst.flipX,
        angle: bAngle,
        bSpin: bSpin * inst.flipX, spinAngle: 0,
        bSpd: bSpd * inst.scale * 1.4,
        bAngV, angV: bAngV,
        bAngH, angH: bAngH,
        bSpinV, spinVAcc: 0,
        bSpinH, spinHAcc: 0,
        kfSx: kf[3] || 1,
        kfSy: kf[4] || 1,
      });
      g.emitted++;
    }

    render() {
      if (this.useWebGL && this.gl) {
        this._renderWebGL();
      } else if (this.ctx2d) {
        this._render2D();
      }
    }

    _renderWebGL() {
      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (this.instances.length === 0) return;

      gl.useProgram(this.prog);
      gl.uniform2f(this.uRes, this.logicalW, this.logicalH);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(this.uTex, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);

      for (let ii = 0; ii < this.instances.length; ii++) {
        const inst = this.instances[ii];
        for (let gi = 0; gi < inst.gens.length; gi++) {
          const g = inst.gens[gi];
          const plist = g.particles;
          if (plist.length === 0) continue;
          const rend = g.def.r;
          const texUrl = rend.tex;
          if (!texUrl) continue;
          const glTex = this.glTextures.get(texUrl);
          if (!glTex) {
            const rec = this._ensureImage(texUrl);
            if (rec && rec.loaded) this._uploadTexture(texUrl, rec.img);
            continue;
          }

          // Hardware OpenGL premultiplied blend mode matching libTTMX.so without opaque black boxes!
          const isAdditive = (rend.db === 772 || rend.db === 1);
          gl.uniform1f(this.uAdditive, isAdditive ? 1.0 : 0.0);
          if (isAdditive) {
            gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          } else {
            gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          }
          gl.bindTexture(gl.TEXTURE_2D, glTex);

          const cw = Math.max(1, rend.cw || 1);
          const ch = Math.max(1, rend.ch || 1);
          const totalCells = cw * ch;

          let qCount = 0;
          const vd = this.vdata;

          for (let pi = 0; pi < plist.length && qCount < this.maxQuads; pi++) {
            const p = plist[pi];
            if (p.alpha <= 0.004 || p.size <= 0.001) continue;

            // Clamp huge full-screen flash quads gently so they fill smoothly
            const halfW = Math.min(480, 0.5 * BASE_UNIT * p.size * p.w * p.kfSx * inst.scale * this.globalScale);
            const halfH = Math.min(620, 0.5 * BASE_UNIT * p.size * p.h * p.kfSy * inst.scale * this.globalScale);

            const c0 = rot3D(-halfW, -halfH, 0, p.angV, p.angH, p.angle);
            const c1 = rot3D( halfW, -halfH, 0, p.angV, p.angH, p.angle);
            const c2 = rot3D( halfW,  halfH, 0, p.angV, p.angH, p.angle);
            const c3 = rot3D(-halfW,  halfH, 0, p.angV, p.angH, p.angle);

            // Sprite sheet flipbook UV cell
            let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
            if (totalCells > 1) {
              const cell = Math.min(totalCells - 1, Math.floor((p.age / p.life) * totalCells));
              const col = cell % cw;
              const row = Math.floor(cell / cw);
              u0 = col / cw;
              u1 = (col + 1) / cw;
              v0 = row / ch;
              v1 = (row + 1) / ch;
            }
            if (inst.flipX < 0) {
              const tmp = u0; u0 = u1; u1 = tmp;
            }

            const cr = Math.min(1.5, Math.max(0, p.r));
            const cg = Math.min(1.5, Math.max(0, p.g));
            const cb = Math.min(1.5, Math.max(0, p.b));
            const ca = Math.min(1.0, Math.max(0, p.alpha));

            const base = qCount * 48;
            // Tri 1: c0, c1, c2
            vd[base +  0] = p.x + c0[0]; vd[base +  1] = p.y + c0[1]; vd[base +  2] = u0; vd[base +  3] = v0; vd[base +  4] = cr; vd[base +  5] = cg; vd[base +  6] = cb; vd[base +  7] = ca;
            vd[base +  8] = p.x + c1[0]; vd[base +  9] = p.y + c1[1]; vd[base + 10] = u1; vd[base + 11] = v0; vd[base + 12] = cr; vd[base + 13] = cg; vd[base + 14] = cb; vd[base + 15] = ca;
            vd[base + 16] = p.x + c2[0]; vd[base + 17] = p.y + c2[1]; vd[base + 18] = u1; vd[base + 19] = v1; vd[base + 20] = cr; vd[base + 21] = cg; vd[base + 22] = cb; vd[base + 23] = ca;
            // Tri 2: c0, c2, c3
            vd[base + 24] = p.x + c0[0]; vd[base + 25] = p.y + c0[1]; vd[base + 26] = u0; vd[base + 27] = v0; vd[base + 28] = cr; vd[base + 29] = cg; vd[base + 30] = cb; vd[base + 31] = ca;
            vd[base + 32] = p.x + c2[0]; vd[base + 33] = p.y + c2[1]; vd[base + 34] = u1; vd[base + 35] = v1; vd[base + 36] = cr; vd[base + 37] = cg; vd[base + 38] = cb; vd[base + 39] = ca;
            vd[base + 40] = p.x + c3[0]; vd[base + 41] = p.y + c3[1]; vd[base + 42] = u0; vd[base + 43] = v1; vd[base + 44] = cr; vd[base + 45] = cg; vd[base + 46] = cb; vd[base + 47] = ca;
            qCount++;
          }

          if (qCount > 0) {
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, vd.subarray(0, qCount * 48));
            gl.drawArrays(gl.TRIANGLES, 0, qCount * 6);
          }
        }
      }
    }

    // Match existing WebGL soft-alpha convention in the isolated UI layer.
    // Black RGB contributes no light. Normal source-over artwork is unchanged.
    _softAdditiveImage(img){
      if(this.softAdditiveTextures.has(img))return this.softAdditiveTextures.get(img);
      const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
      const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);
      const data=x.getImageData(0,0,c.width,c.height),a=data.data;
      for(let i=0;i<a.length;i+=4){
        const coverage=Math.min(1,Math.max(a[i],a[i+1],a[i+2])/255*1.15);
        if(coverage===0){a[i]=a[i+1]=a[i+2]=a[i+3]=0;continue;}
        a[i]=Math.min(255,Math.round(a[i]/coverage));
        a[i+1]=Math.min(255,Math.round(a[i+1]/coverage));
        a[i+2]=Math.min(255,Math.round(a[i+2]/coverage));
        a[i+3]=Math.round(a[i+3]*coverage);
      }
      x.putImageData(data,0,0);this.softAdditiveTextures.set(img,c);return c;
    }

    _render2D() {
      const ctx = this.ctx2d;
      const sx = this.canvas.width / this.logicalW;
      const sy = this.canvas.height / this.logicalH;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (this.instances.length === 0) return;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);

      for (let ii = 0; ii < this.instances.length; ii++) {
        const inst = this.instances[ii];
        for (let gi = 0; gi < inst.gens.length; gi++) {
          const g = inst.gens[gi];
          const rend = g.def.r;
          const rec = this._ensureImage(rend.tex);
          if (!rec || !rec.loaded) continue;
          const isAdditive = (rend.db === 772 || rend.db === 1);
          const tex=this.softAdditive2d&&isAdditive?this._softAdditiveImage(rec.img):rec.img;
          ctx.globalCompositeOperation = isAdditive ? 'lighter' : 'source-over';
          const cw = Math.max(1, rend.cw || 1);
          const ch = Math.max(1, rend.ch || 1);
          const cellW = rec.img.width / cw;
          const cellH = rec.img.height / ch;
          const totalCells = cw * ch;

          for (let pi = 0; pi < g.particles.length; pi++) {
            const p = g.particles[pi];
            if (p.alpha <= 0.005 || p.size <= 0.001) continue;
            const w = Math.min(960, BASE_UNIT * p.size * p.w * p.kfSx * inst.scale * this.globalScale);
            const h = Math.min(1200, BASE_UNIT * p.size * p.h * p.kfSy * inst.scale * this.globalScale);
            const cell = totalCells > 1 ? Math.min(totalCells - 1, Math.floor((p.age / p.life) * totalCells)) : 0;
            const col = cell % cw, row = Math.floor(cell / cw);
            ctx.save();
            ctx.globalAlpha = Math.min(1, Math.max(0, p.alpha));
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle);
            ctx.scale(inst.flipX * Math.cos(p.angH || 0), Math.cos(p.angV || 0));
            ctx.drawImage(tex, col * cellW, row * cellH, cellW, cellH, -w * 0.5, -h * 0.5, w, h);
            ctx.restore();
          }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  global.MHGH_EazyParticles = EazyParticleEngine;
})(window);
