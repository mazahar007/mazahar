// All 3D models for the site, built in code. No outside models or textures.
// makeWorld(THREE, opts) is shared by the page and by the script that renders the still images.

export function makeWorld(THREE, { tex = {} } = {}) {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const span = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const drop = t => { t = clamp(t); const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; };

  /* ---- light: three painted spheres (matcaps), so phones need no lamps or shadows ---- */
  const sphere = shade => {
    const S = 128, px = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let x = (i + .5) / S * 2 - 1, y = (j + .5) / S * 2 - 1, r = Math.hypot(x, y);
      if (r > .995) { x *= .995 / r; y *= .995 / r; r = .995; }
      const c = shade(x, y, Math.sqrt(1 - r * r), r), o = (j * S + i) * 4;
      px[o] = clamp(c[0]) * 255; px[o + 1] = clamp(c[1]) * 255; px[o + 2] = clamp(c[2]) * 255; px[o + 3] = 255;
    }
    const t = new THREE.DataTexture(px, S, S); t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  const lit = (x, y, z, a, b, c) => { const l = Math.hypot(a, b, c); return Math.max(0, (x * a + y * b + z * c) / l); };
  const caps = {
    clay: sphere((x, y, z) => { const k = lit(x, y, z, -.45, .8, .65), s = Math.pow(lit(x, y, z, -.42, .62, .75), 38), b = lit(x, y, z, .9, -.25, .25); const v = .56 + .52 * Math.pow(k, .7); return [v + s * .5 + b * .10, v + s * .5 + b * .03, v * 1.01 + s * .5 + b * .04]; }),
    gloss: sphere((x, y, z, r) => { const k = lit(x, y, z, -.4, .75, .6), win = (x > -.62 && x < -.2 && y > .28 && y < .72) ? .55 : 0, rim = Math.pow(r, 7) * .3, v = .4 + .62 * k; return [v + win + rim * .9, v + win + rim * .6, v + win + rim * .5]; }),
    metal: sphere((x, y, z) => { const b = .5 + .5 * Math.sin(y * 7.5 + x * 1.6 + .6), v = .22 + .5 * b * (.55 + .45 * z) + .35 * Math.pow(lit(x, y, z, -.3, .8, .5), 6); return [v * 1.03, v, v * .96]; }),
    glass: sphere((x, y, z, r) => { const a = Math.pow(lit(x, y, z, -.5, .6, .6), 26), b = Math.pow(lit(x, y, z, .55, -.5, .6), 14), rim = Math.pow(r, 5); return [.03 + a + b * .75 + rim * .22, .06 + a + b * .22 + rim * .42, .09 + a + b * .34 + rim * .5]; })
  };
  const mats = {};
  const M = (color, cap = 'clay') => mats[color + cap] ||= new THREE.MeshMatcapMaterial({ color, matcap: caps[cap] });
  const flat = (map, extra) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...extra });

  /* ---- small kit ---- */
  const C = { ink: '#2b2320', cream: '#fff0d9', red: '#ff4b2b', mango: '#ffae17', mint: '#1fc4a7', pink: '#ff6d9f', blue: '#4b6dff', lime: '#b4dd2b', white: '#ffffff', steel: '#e9e4dd' };
  const G = (...kids) => { const g = new THREE.Group(); kids = kids.filter(Boolean); if (kids.length) g.add(...kids); return g; };
  const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const mesh = (g, m) => new THREE.Mesh(g, m);
  const arc = (x, y, r, a, b, n, open) => Array.from({ length: n + (open ? 0 : 1) }, (_, i) => { const k = a + (b - a) * i / n; return new THREE.Vector2(x + Math.cos(k) * r, y + Math.sin(k) * r); });
  const rr = (w, h, r) => { r = Math.min(r, w / 2 - .001, h / 2 - .001); const x = w / 2 - r, y = h / 2 - r, q = Math.PI / 2; return new THREE.Shape([...arc(x, y, r, 0, q, 6), ...arc(-x, y, r, q, 2 * q, 6), ...arc(-x, -y, r, 2 * q, 3 * q, 6), ...arc(x, -y, r, 3 * q, 4 * q, 6)]); };
  const extrude = (shape, d, b = .04, seg = 7) => { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.001, d - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: seg }); g.translate(0, 0, -d / 2 + b); return g; };
  const box = (w, h, d, m, r = .1, b = .04) => mesh(extrude(rr(w, h, r), d, b), m);
  const cyl = (r1, r2, h, m, s = 40, open = false) => mesh(new THREE.CylinderGeometry(r1, r2, h, s, 1, open), m);
  const barrel = (r1, r2, h, m, s = 48, open = false) => { const c = cyl(r1, r2, h, m, s, open); c.rotation.x = Math.PI / 2; return G(c); };
  const ring = (R, r, m, s = 48) => mesh(new THREE.TorusGeometry(R, r, 12, s), m);
  const lathe = (pts, m, s = 40) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s), m);
  const poly = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return s; };
  const roundTri = (R, r) => new THREE.Shape([0, 1, 2].flatMap(i => { const a = i * TAU / 3; return arc(Math.cos(a) * (R - r), Math.sin(a) * (R - r), r, a - Math.PI / 3, a + Math.PI / 3, 8); }));
  const play = (R, d, m) => mesh(extrude(roundTri(R, R * .22), d, d * .22), m);
  const filmReel = (R, d, m, core, n = 5, phase = .3, hole = .235) => {
    const s = new THREE.Shape(arc(0, 0, R, 0, TAU, 56, true));
    for (let i = 0; i < n; i++) { const a = i * TAU / n + phase; s.holes.push(new THREE.Path(arc(Math.cos(a) * R * .58, Math.sin(a) * R * .58, R * hole, TAU, 0, 24, true))); }
    const plate = extrude(s, d * .22, d * .05, 28), hub = barrel(R * .9, R * .9, d * .5, M(C.ink), 40);
    return G(at(mesh(plate, m), 0, 0, d * .4), at(mesh(plate, m), 0, 0, -d * .4), hub, barrel(R * .16, R * .16, d * 1.15, core, 24));
  };

  /* ---- the movie camera ---- */
  const iris = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { open: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `precision highp float;varying vec2 p;uniform float open;
      void main(){float t=open*.66,best=-9.,id=0.,al=0.;float sw=open*1.1;
      for(int i=0;i<9;i++){float a=float(i)*.698132+sw;vec2 n=vec2(cos(a),sin(a));float d=dot(p,n);if(d>best){best=d;id=float(i);al=dot(p,vec2(-n.y,n.x));}}
      if(best<t)discard;
      float v=.17+.13*smoothstep(-.45,.45,al)+.05*mod(id,2.);v+=.3*(1.-smoothstep(0.,.018,best-t));
      gl_FragColor=vec4(v*1.05,v*.95,v*.9,1.);}`
  });
  // the picture inside the lens: pixels go out exactly as filmed; zoom fits the whole frame to the window
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex.reel || null }, zoom: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'precision highp float;varying vec2 u;uniform sampler2D map;uniform float zoom;void main(){gl_FragColor=vec4(texture2D(map,clamp((u-.5)/zoom+.5,.004,.996)).rgb,1.);}'
  });
  function movieCamera() {
    const body = box(1.25, 1.62, 2.3, M(C.cream), .2, .07);
    const g = G(body,
      at(box(1.31, .26, 2.34, M(C.red), .08, .03), 0, -.34),
      at(box(.9, .5, .3, M(C.ink), .14), 0, .12, -1.22),
      at(barrel(.2, .26, .34, M(C.ink)), .28, .42, -1.3));
    [[.55, .62], [-.62, .74]].forEach(([z, R]) => { const r = filmReel(R, .42, M(C.cream), M(C.mango, 'gloss')); r.name = 'spin'; g.add(at(G(r), 0, .86 + R * .92, z, 0, Math.PI / 2)); });
    // handle, crank and buttons on the side
    g.add(at(barrel(.3, .3, .1, M(C.ink)), .68, .22, -.35, 0, Math.PI / 2), at(box(.08, .5, .1, M(C.steel, 'metal'), .03, .02), .8, .4, -.35), at(mesh(new THREE.SphereGeometry(.12, 20, 14), M(C.mango, 'gloss')), .86, .64, -.35));
    [C.red, C.mango, C.mint].forEach((c, i) => g.add(at(barrel(.07, .07, .08, M(c, 'gloss'), 20), .66, .42, .75 - i * .22, 0, Math.PI / 2)));
    g.add(at(barrel(.36, .36, .12, M(C.ink)), 0, -.88, 0, Math.PI / 2));
    // lens
    const L = G(
      barrel(.74, .74, .16, M(C.ink), 56),
      at(barrel(.68, .68, .86, M(C.ink), 56, true), 0, 0, .42),
      at(ring(.69, .05, M(C.mango, 'gloss')), 0, 0, .28), at(ring(.69, .035, M(C.steel, 'metal')), 0, 0, .56),
      at(ring(.7, .075, M(C.ink, 'gloss'), 64), 0, 0, .86));
    for (let i = 0; i < 36; i++) { const a = i * TAU / 36; L.add(at(box(.05, .05, .13, M('#3a302c'), .01, .008), Math.cos(a) * .69, Math.sin(a) * .69, .42, 0, 0, a)); }
    const inner = barrel(.655, .655, .8, new THREE.MeshBasicMaterial({ color: '#120d0b', side: THREE.BackSide }), 56, true); L.add(at(inner, 0, 0, .44));
    const scr = mesh(new THREE.CircleGeometry(.65, 56), screenMat); { const uv = scr.geometry.attributes.uv, p = scr.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + p.getX(i) / .66, .5 + p.getY(i) / .37125); }
    L.add(at(scr, 0, 0, .1)); scr.name = 'screen';
    const blades = mesh(new THREE.CircleGeometry(.65, 56), iris); L.add(at(blades, 0, 0, .3));
    const glassMat = new THREE.MeshMatcapMaterial({ matcap: caps.glass, transparent: true, opacity: .62, blending: THREE.AdditiveBlending, depthWrite: false });
    const dome = mesh(new THREE.SphereGeometry(1.12, 40, 16, 0, TAU, 0, .605), glassMat); L.add(at(dome, 0, 0, -.18, Math.PI / 2));
    at(L, 0, .05, 1.2); g.add(L);
    g.userData = { lens: L, glassMat };
    return g;
  }

  /* ---- six service objects, each about 2 units tall, standing on y = 0 ---- */
  const strip = (w, h, d, a, b, n) => { const g = G(box(w, h, d, M(a), .05, .02)); for (let i = 0; i < n; i++) g.add(at(mesh(extrude(poly([[-.12, -h / 2 + .01], [.1, -h / 2 + .01], [.22, h / 2 - .01], [0, h / 2 - .01]]), d + .02, 0), M(b)), -w / 2 + .3 + i * (w - .4) / (n - 1) - .05, 0)); return g; };
  function clapper() {
    const arm = G(at(strip(2.3, .34, .22, C.ink, C.cream, 5), 1.05, .17)); at(arm, -1.05, 1.72, 0, 0, 0, .38); arm.name = 'arm';
    const g = G(at(box(2.3, 1.4, .24, M(C.ink), .1), 0, .72), at(strip(2.3, .3, .26, C.ink, C.cream, 5), 0, 1.56), arm, at(cyl(.1, .1, .34, M(C.steel, 'metal'), 20), -1.02, 1.7, 0, Math.PI / 2));
    g.add(at(play(.42, .16, M(C.red, 'gloss')), .06, .74, .2));
    [-.8, .82].forEach(x => g.add(at(box(.34, .1, .05, M(C.cream), .03, .01), x, 1.18, .13), at(box(.34, .1, .05, M(C.mango), .03, .01), x, .3, .13)));
    return g;
  }
  function scissors() {
    const blade = s => { const b = mesh(extrude(poly([[-.13, -.1], [.13, -.1], [.1, 1.05], [.0 + .02 * s, 1.42], [-.1, 1.05]]), .07, .02), M(C.steel, 'metal')); const h = at(ring(.33, .1, M(s > 0 ? C.red : C.ink, 'gloss'), 40), .2 * s, -.62, 0, 0, 0, 0); h.scale.y = 1.25; const n = at(box(.16, .5, .1, M(s > 0 ? C.red : C.ink, 'gloss'), .06), .05 * s, -.2, 0, 0, 0, .25 * s); return G(b, h, n); };
    const a = at(blade(1), 0, 0, .05), b = at(blade(-1), 0, 0, -.05); a.name = 'cutA'; b.name = 'cutB'; a.rotation.z = -.3; b.rotation.z = .3;
    const s = at(G(a, b, at(barrel(.09, .09, .26, M(C.mango, 'gloss'), 20), 0, 0, 0)), .1, 1.05, .22, 0, 0, -.22);
    const film = G(); for (let i = 0; i < 5; i++) { const f = G(box(.78, .74, .06, M(C.ink), .04, .015), at(box(.56, .42, .07, M([C.red, C.mango, C.cream, C.mint, C.pink][i]), .03, .012), 0, 0, .012)); for (let k = 0; k < 4; k++) f.add(at(box(.09, .07, .07, M(C.cream), .015, .008), -.28 + k * .187, .295, .012), at(box(.09, .07, .07, M(C.cream), .015, .008), -.28 + k * .187, -.295, .012)); film.add(at(f, -1.66 + i * .8, 1.62 + (i > 2 ? .16 : 0) + (i > 2 ? (i - 2) * .06 : 0), -.12 - Math.abs(i - 2) * .12, 0, (2 - i) * .16, i > 2 ? .14 : 0)); }
    return G(film, s);
  }
  function magnifier() {
    const lens = mesh(new THREE.CircleGeometry(.62, 48), new THREE.MeshMatcapMaterial({ matcap: caps.glass, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    const mag = at(G(ring(.68, .12, M(C.red, 'gloss'), 56), lens, at(cyl(.1, .1, .3, M(C.steel, 'metal'), 20), 0, -.92), at(cyl(.15, .18, .9, M(C.ink, 'gloss'), 24), 0, -1.45)), .42, 1.5, .55, 0, 0, .55); mag.name = 'mag';
    const bars = [.5, .85, 1.25, 1.8].map((h, i) => at(box(.42, h, .42, M([C.mango, C.pink, C.blue, C.red][i]), .08), -1.15 + i * .56, h / 2, -.25));
    return G(...bars, at(play(.3, .16, M(C.cream, 'gloss')), .32, 1.56, .28), mag);
  }
  function megaphone() {
    const horn = lathe([[.2, 0], [.26, .3], [.42, .75], [.72, 1.2], [.98, 1.42], [.93, 1.42], [.66, 1.16], [.36, .72], [.16, .3]], M(C.blue)); horn.material = new THREE.MeshMatcapMaterial({ color: C.blue, matcap: caps.clay, side: THREE.DoubleSide });
    const h = at(G(horn, at(ring(.97, .06, M(C.cream, 'gloss'), 48), 0, 1.42, 0, Math.PI / 2), at(cyl(.24, .24, .5, M(C.cream), 32), 0, -.22), at(cyl(.18, .15, .16, M(C.ink), 28), 0, -.54), at(mesh(new THREE.SphereGeometry(.2, 24, 16), M(C.mango, 'gloss')), 0, .95)), -.4, 1.05, 0, 0, 0, -1.2);
    const grip = at(box(.24, .85, .24, M(C.ink), .09), -.42, .5, 0, 0, 0, -.2);
    const hearts = [[1.55, 1.75, .1, .3, C.red], [1.5, .75, .3, .24, C.mango], [1.95, 1.25, -.2, .2, C.cream]].map(([x, y, z, s, c]) => { const b = G(box(1, .72, .22, M(c, 'gloss'), .3, .06), at(mesh(extrude(poly([[-.12, 0], [.12, 0], [-.16, -.26]]), .18, .03), M(c, 'gloss')), -.2, -.3)); b.scale.setScalar(s * 1.8); b.name = 'bob'; return at(b, x, y, z, 0, -.2); });
    return G(h, grip, ...hearts);
  }
  function calendar() {
    const g = G(at(box(2, 1.9, .3, M(C.cream), .14), 0, .98), at(box(2.02, .46, .32, M(C.red), .13), 0, 1.72));
    [-.55, .55].forEach(x => g.add(at(ring(.13, .045, M(C.steel, 'metal'), 28), x, 1.98, 0, 0, Math.PI / 2)));
    const cols = [C.mint, C.mango, C.pink, C.blue]; for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const on = (r * 5 + c) % 3 !== 1; const b = at(box(.27, .27, on ? .16 : .07, M(on ? cols[(r + c) % 4] : '#e4d3b8', on ? 'gloss' : 'clay'), .07, .02), -.7 + c * .35, 1.24 - r * .37, .17); b.name = on ? 'pop' : ''; g.add(b); }
    const pen = at(G(cyl(.09, .09, 1.3, M(C.mango), 6), at(cyl(.09, .02, .24, M(C.cream), 6), 0, -.77), at(cyl(.1, .1, .16, M(C.pink), 20), 0, .72)), 1.05, 1.0, .5, .25, 0, -.5); pen.name = 'bob'; g.add(pen); return g;
  }
  function gear(R, n, d, m) { const s = new THREE.Shape(), k = TAU / n; for (let i = 0; i < n; i++) { const a = i * k; [[0, R * .8], [.16, R], [.42, R], [.58, R * .8]].forEach(([f, r], j) => { const x = Math.cos(a + f * k) * r, y = Math.sin(a + f * k) * r; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); } s.closePath(); s.holes.push(new THREE.Path(arc(0, 0, R * .3, TAU, 0, 20, true))); return mesh(extrude(s, d, .03), m); }
  function robot() {
    const head = G(box(1.5, 1.1, 1, M(C.cream), .3, .1), at(box(1.18, .66, .1, M(C.ink, 'gloss'), .2, .04), 0, -.02, .5), at(cyl(.03, .03, .3, M(C.steel, 'metal'), 12), 0, .68), at(mesh(new THREE.SphereGeometry(.12, 20, 14), M(C.red, 'gloss')), 0, .88));
    [-.28, .28].forEach(x => { const e = at(barrel(.13, .13, .06, M(C.mint, 'gloss'), 28), x, .04, .57); e.name = 'eye'; head.add(e); });
    head.add(at(ring(.15, .028, M(C.mint, 'gloss'), 24), 0, -.12, .55)); head.children.at(-1).geometry = new THREE.TorusGeometry(.13, .028, 10, 20, Math.PI); head.children.at(-1).rotation.z = Math.PI;
    [-.84, .84].forEach(x => head.add(at(barrel(.22, .22, .2, M(C.red), 28), x, 0, 0, 0, Math.PI / 2)));
    at(head, 0, 1.52); head.name = 'nod';
    const g1 = at(gear(.55, 10, .24, M(C.mango)), 1.25, .55, -.1), g2 = at(gear(.38, 8, .24, M(C.pink)), -1.15, .42, .15); g1.name = 'gear'; g2.name = 'gearB';
    return G(head, at(box(1.05, .8, .75, M(C.red), .2, .08), 0, .44), at(play(.22, .1, M(C.cream, 'gloss')), .03, .46, .4), g1, g2);
  }

  /* ---- stages ---- */
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .02, 80);
  const names = root => { const m = {}; root.traverse(o => { if (o.name) (m[o.name] ||= []).push(o); }); return m; };

  // 1. hero: the camera and loose props floating round the portrait
  const cam = movieCamera(), camRig = G(cam);
  const loose = [
    [clapper(), -3.3, 1.35, .2, .52, .15, .5, .12], [at(filmReel(.7, .3, M(C.cream), M(C.mango, 'gloss')), 0, 0, 0), -2.05, -.05, .9, .75, .3, .6, 0],
    [play(.55, .34, M(C.mango, 'gloss')), 1.75, 1.75, -.4, .85, .1, -.35, .2], [G(at(ring(.3, .12, M(C.mint, 'gloss')), 0, 0)), -1.55, 1.95, -.5, .8, .6, .5, 0],
    [box(.62, 1.05, .1, M(C.ink), .14), -3.5, -.45, .4, .95, .1, -.5, -.2], [mesh(new THREE.SphereGeometry(.24, 24, 18), M(C.pink, 'gloss')), 3.6, 1.55, .2, 1, 0, 0, 0]
  ].map(([o, x, y, z, s, rx, ry, rz]) => { const g = G(o); g.scale.setScalar(s); at(g, x, y, z, rx, ry, rz); g.userData = { x, y, z, rx, ry, rz }; return g; });
  loose[4].children[0].add(at(play(.17, .08, M(C.red, 'gloss')), .02, 0, .08));
  const hero = G(camRig, ...loose), heroN = names(cam);

  // 2. services: six objects standing on a giant film reel
  const made = [clapper, scissors, magnifier, megaphone, calendar, robot].map(f => { const o = f(), g = G(o); return g; });
  const madeN = made.map(names), table = G(), RAD = 4.3;
  const disc = at(filmReel(5.9, .5, M(C.cream), M(C.mango, 'gloss'), 6, 0, .15), 0, -.33, 0, -Math.PI / 2); table.add(disc);
  made.forEach((o, i) => { const a = i * TAU / 6; at(o, Math.sin(a) * RAD, 0, Math.cos(a) * RAD, 0, a); table.add(o); });
  const services = G(table);

  // 3. process: four layers land on each other and make one video
  const layerCol = ['#c3e63c', C.pink, C.mango, C.mint];
  const layers = layerCol.map((c, i) => { const top = mesh(new THREE.ShapeGeometry(rr(2.86, 2.06, .2), 8), flat(tex['step' + i] || null, tex['step' + i] ? {} : { color: C.cream })); const uv = top.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 2.86 + .5, uv.getY(k) / 2.06 + .5); return G(at(box(3.2, 2.4, .46, M(c), .32, .09), 0, 0, 0, -Math.PI / 2), at(top, 0, .236, 0, -Math.PI / 2)); });
  const crown = play(.62, .4, M(C.red, 'gloss')), process = G(...layers, G(crown)); const crownG = process.children.at(-1);

  // 4. packages: one tape for each monthly video
  const tape = c => G(at(box(1.9, 1.14, .3, M(C.ink), .07, .025), 0, 0, 0, -Math.PI / 2), at(box(1.6, .5, .02, M(c), .05, .004), 0, .155, .2, -Math.PI / 2), at(box(1.5, .2, .02, M(c), .03, .004), 0, 0, .575), ...[-.4, .4].map(x => at(cyl(.17, .17, .03, M(C.cream), 24), x, .155, -.24)));
  const tapeCols = [C.red, C.mango, C.mint, C.pink, C.cream, C.blue], tapes = [];
  for (let i = 0; i < 12; i++) { const t = tape(tapeCols[i % 6]), two = i >= 6; const g = G(t); g.userData = { x: two ? 1.02 : -1.02, y: (i % 6) * .31 + .15, ry: ((i * 37) % 11 - 5) * .035, i }; tapes.push(g); }
  for (let i = 0; i < 4; i++) tapes[i].userData.solo = i * .31 + .15;
  const phone = G(box(.8, 1.5, .14, M(C.ink, 'gloss'), .16, .04), at(box(.68, 1.32, .03, M(C.red), .1, .008), 0, 0, .07), at(play(.2, .08, M(C.cream, 'gloss')), .02, 0, .12)), bot = robot(); bot.scale.setScalar(.62); phone.scale.setScalar(.9);
  const plate = G(at(cyl(2.75, 2.75, .16, M(C.cream), 72), 0, -.08), at(cyl(2.3, 2.5, .2, M(C.ink), 72), 0, -.26));
  const pile = G(plate, ...tapes, phone, bot), botN = names(bot);

  const stages = { hero, services, process, pile };
  Object.values(stages).forEach(s => { s.visible = false; scene.add(s); });
  let aspect = 1, narrow = false, vw = 1, vh = 1;
  const resize = (w, h) => { vw = w; vh = h; aspect = w / h; narrow = aspect < .9; camera.aspect = aspect; camera.updateProjectionMatrix(); };

  // s = { stage, p (0..1 through the stage), t (seconds), mx, my (pointer -1..1), index, pack, since }
  function update(s) {
    for (const k in stages) stages[k].visible = k === s.stage;
    const { p = 0, t = 0, mx = 0, my = 0 } = s;
    camera.rotation.set(0, 0, 0); camera.up.set(0, 1, 0); camera.clearViewOffset(); if (s.lift && s.stage !== 'hero') camera.setViewOffset(vw, vh, 0, vh * s.lift, vw, vh); // short phones: move the models up
    if (s.stage === 'hero') {
      const turn = span(p, .06, .42), dive = span(p, .4, .92), out = span(p, .02, .34), k = narrow ? .56 : clamp(aspect / 1.7, .72, 1);
      const home = narrow ? [.62, -.55, 0] : [2.65 * k + .1, -.2, 0];
      camRig.position.set(home[0] * (1 - turn), (home[1] + Math.sin(t * .9) * .06) * (1 - turn), 0);
      camRig.rotation.set((.12 + my * .06) * (1 - turn), (-.62 + mx * .12) * (1 - turn), .06 * (1 - turn));
      const cs = narrow ? .42 : k * .98; camRig.scale.setScalar(cs + (1 - cs) * turn);
      cam.position.y = -.05 * turn;
      const z0 = 10.5, z1 = 1.2 + .1 + .575; camera.position.set(0, 0, z0 + (z1 - z0) * (1 - Math.pow(1 - dive, 1.6)));
      iris.uniforms.open.value = .32 + .1 * Math.sin(t * .7) * (1 - turn) + .72 * span(p, .46, .74);
      screenMat.uniforms.zoom.value = 1 + (Math.min(1, aspect * .5) - 1) * span(p, .55, .9);
      cam.userData.glassMat.opacity = .62 * (1 - span(p, .6, .78)); cam.userData.lens.rotation.z = -turn * 1.2; heroN.screen[0].rotation.z = turn * 1.2;
      (heroN.spin || []).forEach((r, i) => r.rotation.z = -t * (.5 + i * .15) - p * 9);
      loose.forEach((g, i) => { const u = g.userData, f = 1 + out * 1.7; g.visible = out < .98; const sx = narrow ? .34 : k; g.position.set(u.x * sx * f, (u.y * (narrow ? 1.05 : 1) + Math.sin(t * .8 + i * 1.7) * .09) * (1 + out * .8), u.z + out * 3.5); g.rotation.set(u.rx + my * .15 + Math.sin(t * .5 + i) * .12, u.ry + mx * .3 + t * (i === 3 ? .6 : 0) + out * 2, u.rz + Math.sin(t * .6 + i * 2) * .1); g.scale.setScalar([.52, .75, .85, .8, .95, 1][i] * (narrow ? .5 : k)); });
    }
    if (s.stage === 'services') {
      const f = s.turn || 0; table.rotation.y = -f * TAU / 6;
      disc.rotation.z = 0;
      const cz = narrow ? 21.5 : 11.6; camera.position.set(0, narrow ? 3.6 : 2.25, cz); camera.lookAt(0, narrow ? -.75 : .95, 0); camera.rotateY(mx * -.025); camera.rotateX(my * .015);
      made.forEach((o, i) => { let d = Math.abs((((f - i) % 6) + 9) % 6 - 3); const near = clamp(1 - d), g = o.children[0]; o.scale.setScalar(.62 + .5 * ease(near)); g.position.y = ease(near) * (.16 + Math.sin(t * 1.4) * .05); g.rotation.y = near * (Math.sin(t * .7) * .28 + mx * .35); });
      const N = madeN, q = Math.sin(t * 2.2); N[0].arm[0].rotation.z = .1 + .34 * Math.abs(Math.sin(t * 1.3)); const cut = .2 + .16 * q; N[1].cutA[0].rotation.z = -cut; N[1].cutB[0].rotation.z = cut; N[2].mag[0].position.x = .42 + Math.sin(t) * .28;
      N[3].bob.forEach((b, i) => b.position.y = [1.75, .75, 1.25][i] + Math.sin(t * 1.8 + i * 2) * .1); N[4].bob[0].rotation.z = -.5 + Math.sin(t * 2) * .12; N[4].pop.forEach((b, i) => b.position.z = .17 + .07 * Math.max(0, Math.sin(t * 2.4 - i * .5)));
      N[5].gear[0].rotation.z = t * .8; N[5].gearB[0].rotation.z = -t * 1.1; N[5].nod[0].rotation.set(Math.sin(t * 1.1) * .06, Math.sin(t * .8) * .25, 0); const blink = Math.sin(t * 1.7) > .985 ? .1 : 1; N[5].eye.forEach(e => e.scale.y = blink);
    }
    if (s.stage === 'process') {
      const sc = narrow ? .6 : 1.12; process.scale.setScalar(sc); process.position.set(narrow ? 0 : 1.75 * clamp(aspect / 1.6, .5, 1), narrow ? .7 : -.15, 0); process.rotation.set(0, -.62 + p * .9 + mx * .1, 0);
      camera.position.set(0, 5.2, 9.4); camera.lookAt(0, .55, 0);
      layers.forEach((g, i) => { const k = i ? drop(clamp((p - (.02 + i * .235 - .09)) / .17)) : 1; g.visible = i === 0 || k > 0; g.position.y = -1.1 + i * .5 + (1 - k) * 4.6; g.rotation.set((1 - k) * .25, (1 - k) * .7 + (i % 2 ? .05 : -.04), 0); });
      const c = drop(clamp((p - .84) / .13)); crownG.visible = c > 0; crownG.position.set(0, 1.24 + (1 - c) * 4, 0); crown.rotation.set(-.3, -process.rotation.y + Math.sin(t * .9) * .4, 0); crown.scale.setScalar(.9);
    }
    if (s.stage === 'pile') {
      const n = s.pack || 0, e = s.since ?? 9; pile.scale.setScalar(narrow ? .47 : 1); pile.position.set(narrow ? 0 : 1.9 * clamp(aspect / 1.6, .5, 1), narrow ? .75 : -1.0, 0); pile.rotation.y = -.42 + mx * .2 + Math.sin(t * .4) * .1;
      camera.position.set(0, 2.5, 10.4); camera.lookAt(0, narrow ? .4 : .15, 0);
      tapes.forEach((g, i) => { const u = g.userData, on = i < (n ? 12 : 4), k = drop(clamp((e - i * .055) / .62)), solo = !n; g.visible = on && e > i * .055; g.position.set(solo ? 0 : u.x, (solo ? u.solo : u.y) + (1 - k) * 4.5, n === 2 ? -.35 : 0); g.rotation.y = u.ry * (solo ? 1.6 : 1); g.rotation.z = (1 - k) * .3; });
      const kb = drop(clamp((e - .75) / .6)), kp = drop(clamp((e - .9) / .6)); bot.visible = phone.visible = n === 2 && e > .75; bot.position.set(-.62, (1 - kb) * 4, 1.35); bot.rotation.y = .25; phone.position.set(1.35, .72 + (1 - kp) * 4, 1.25); phone.rotation.set(-.12, -.25, 0);
      botN.gear[0].rotation.z = t; botN.gearB[0].rotation.z = -t * 1.3; botN.nod[0].rotation.y = Math.sin(t) * .3;
    }
  }
  return { scene, camera, update, resize, screenMat, made, cam, stages, layers, caps };
}
