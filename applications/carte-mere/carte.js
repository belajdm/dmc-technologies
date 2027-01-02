import * as THREE from '../../assets/vendor/three/three.module.min.js';

// Applications posées sur la carte mère. x, z en unités de carte (carte : 26 × 16).
const APPS = [
  { id: 'arbre', nom: 'Arbre généalogique', type: 'APPLICATION WEB', ref: 'DMC-APP-01', x: -8.2, z: -3.6, w: 4.2, d: 2.6, couleur: '#3cd07a', icone: 'arbre',
    texte: "Construisez l'arbre de votre famille sur un grand tableau blanc, ajoutez photos et dates, puis partagez-le avec vos proches.",
    ouvrir: 'https://arbre.dmc-technologies.fr', ancre: '#arbre' },
  { id: 'prolien', nom: 'ProLien', type: 'PAGE PRO · QR CODE', ref: 'DMC-APP-02', x: 8.2, z: -3.6, w: 4.2, d: 2.6, couleur: '#0dc9f8', icone: 'qr',
    texte: 'Votre page professionnelle et son QR code : vos clients vous retrouvent en un scan et vous appellent, vous écrivent ou enregistrent votre contact.',
    ouvrir: 'https://prolien.dmc-technologies.fr', ancre: '#prolien' },
  { id: 'crypto', nom: 'Acheter des cryptomonnaies', type: 'RAMPE CRYPTO · AVEC STRIPE', ref: 'DMC-APP-03', x: -8.2, z: 4.1, w: 4.2, d: 2.6, couleur: '#c9a24a', icone: 'crypto',
    texte: 'Bitcoin, Ethereum, Solana ou USDC par carte bancaire, Apple Pay ou Google Pay, avec Stripe. Réservé aux résidents de l’UE et des États-Unis.',
    ouvrir: null, ancre: '#crypto', action: 'Acheter' },
  { id: 'libre1', nom: 'Emplacement libre', type: 'BIENTÔT', ref: 'SLOT-04', x: 8.2, z: 4.1, w: 4.2, d: 2.6, couleur: '#5c7a86', icone: 'libre', libre: true,
    texte: "D'autres applications arrivent. Vous avez un besoin précis pour votre famille, votre association ou votre entreprise ? Parlons-en.",
    ouvrir: 'mailto:contact@dmc-technologies.fr', ancre: null, action: 'Nous contacter' }
];

const section = document.getElementById('carte');
const canvas = document.getElementById('cm-canvas');
const etiquettes = document.getElementById('cm-etiquettes');
const intro = document.getElementById('cm-intro'), detail = document.getElementById('cm-detail');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl = null;
try { gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); } catch (e) { gl = null; }
if (!gl || reduit) section.classList.add('statique'); else demarrer();

function demarrer() {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#061218');
  scene.fog = new THREE.Fog('#061218', 30, 70);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  const W = 26, D = 16, PX = 80; // résolution de la texture : 80 px par unité
  const enPx = (x, z) => [(x + W / 2) * PX, (z + D / 2) * PX];

  // ---------- Pistes : routage en angles droits avec chanfreins, du processeur vers chaque application ----------
  const pistes = [];
  function route(ax, az, bx, bz, decal) {
    const mx = ax + (bx - ax) * 0.45 + decal * 0.35;
    const pts = [[ax, az], [mx - Math.sign(bx - ax) * 0.6, az], [mx, az + Math.sign(bz - az) * 0.6], [mx, bz - Math.sign(bz - az) * 0.6], [mx + Math.sign(bx - ax) * 0.6, bz], [bx, bz]];
    return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01);
  }
  APPS.forEach(a => {
    const bordX = a.x - Math.sign(a.x) * a.w / 2;
    for (let k = -2; k <= 2; k++) {
      const sx = Math.sign(a.x) * 1.9, sz = k * 0.42 + (a.z > 0 ? 0.3 : -0.3);
      pistes.push({ app: a.id, pts: route(sx, sz, bordX, a.z + k * 0.38, k), libre: a.libre });
    }
  });
  // Pistes décoratives vers les bords
  for (let k = 0; k < 14; k++) {
    const haut = k % 2 === 0, x0 = -5 + k * 0.75;
    pistes.push({ deco: true, pts: [[x0 * 0.35, haut ? -1.9 : 1.9], [x0 * 0.35, haut ? -4 - (k % 3) : 4 + (k % 3)], [x0, haut ? -5.2 - (k % 3) : 5.2 + (k % 3)], [x0, haut ? -7.6 : 7.6]] });
  }

  // ---------- Texture de la carte (dessinée une fois) ----------
  const cv = document.createElement('canvas'); cv.width = W * PX; cv.height = D * PX;
  const cx = cv.getContext('2d');
  const emis = document.createElement('canvas'); emis.width = cv.width; emis.height = cv.height;
  const ex = emis.getContext('2d');
  const fond = cx.createRadialGradient(cv.width / 2, cv.height / 2, 50, cv.width / 2, cv.height / 2, cv.width * 0.6);
  fond.addColorStop(0, '#0f3038'); fond.addColorStop(1, '#0a1c22');
  cx.fillStyle = fond; cx.fillRect(0, 0, cv.width, cv.height);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, emis.width, emis.height);
  // Trame fine
  cx.strokeStyle = 'rgba(13,201,248,.05)'; cx.lineWidth = 1;
  for (let x = 0; x < cv.width; x += PX / 2) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, cv.height); cx.stroke(); }
  for (let y = 0; y < cv.height; y += PX / 2) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(cv.width, y); cx.stroke(); }
  // Pistes
  pistes.forEach(p => {
    [cx, ex].forEach((c, i) => {
      c.beginPath(); p.pts.forEach((q, j) => { const [u, v] = enPx(q[0], q[1]); j ? c.lineTo(u, v) : c.moveTo(u, v); });
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.lineWidth = p.deco ? 5 : 7;
      c.strokeStyle = i === 0 ? (p.deco ? 'rgba(201,162,74,.35)' : (p.libre ? 'rgba(120,150,160,.35)' : 'rgba(201,162,74,.75)')) : (p.deco ? 'rgba(13,201,248,.12)' : (p.libre ? 'rgba(13,201,248,.08)' : 'rgba(13,201,248,.35)'));
      c.stroke();
      const [u, v] = enPx(...p.pts[p.pts.length - 1]);
      c.beginPath(); c.arc(u, v, p.deco ? 7 : 9, 0, Math.PI * 2); c.fillStyle = i === 0 ? '#c9a24a' : 'rgba(13,201,248,.4)'; c.fill();
    });
  });
  // Vias
  for (let k = 0; k < 260; k++) {
    const u = Math.random() * cv.width, v = Math.random() * cv.height;
    const x = u / PX - W / 2, z = v / PX - D / 2;
    if (Math.abs(x) < 2.6 && Math.abs(z) < 2.6) continue;
    if (APPS.some(a => Math.abs(x - a.x) < a.w / 2 + 0.3 && Math.abs(z - a.z) < a.d / 2 + 0.3)) continue;
    cx.beginPath(); cx.arc(u, v, 5, 0, Math.PI * 2); cx.fillStyle = 'rgba(201,162,74,.45)'; cx.fill();
    cx.beginPath(); cx.arc(u, v, 2, 0, Math.PI * 2); cx.fillStyle = '#071418'; cx.fill();
  }
  // Sérigraphie
  cx.fillStyle = 'rgba(241,245,246,.55)'; cx.font = '700 34px Inter, Arial, sans-serif';
  cx.fillText('DMC TECHNOLOGIES · CARTE APPLICATIONS · REV 2027', 60, cv.height - 50);
  cx.font = '600 24px Inter, Arial, sans-serif'; cx.fillStyle = 'rgba(241,245,246,.35)';
  APPS.forEach(a => { const [u, v] = enPx(a.x - a.w / 2, a.z + a.d / 2 + 0.55); cx.fillText(a.ref, u, v); cx.strokeStyle = 'rgba(241,245,246,.25)'; cx.lineWidth = 2; cx.setLineDash(a.libre ? [12, 10] : []); const [u1, v1] = enPx(a.x - a.w / 2 - 0.2, a.z - a.d / 2 - 0.2); cx.strokeRect(u1, v1, (a.w + 0.4) * PX, (a.d + 0.4) * PX); cx.setLineDash([]); });
  const texCarte = new THREE.CanvasTexture(cv); texCarte.colorSpace = THREE.SRGBColorSpace; texCarte.anisotropy = 8;
  const texEmis = new THREE.CanvasTexture(emis); texEmis.colorSpace = THREE.SRGBColorSpace;
  const carteMat = new THREE.MeshStandardMaterial({ map: texCarte, emissiveMap: texEmis, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.9, roughness: 0.6, metalness: 0.2 });
  const carte = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, D), [new THREE.MeshStandardMaterial({ color: '#0a1c22' }), new THREE.MeshStandardMaterial({ color: '#0a1c22' }), carteMat, new THREE.MeshStandardMaterial({ color: '#05100f' }), new THREE.MeshStandardMaterial({ color: '#0a1c22' }), new THREE.MeshStandardMaterial({ color: '#0a1c22' })]);
  carte.position.y = -0.15; scene.add(carte);

  scene.add(new THREE.HemisphereLight(0x9fd8ea, 0x061218, 0.9));
  const soleil = new THREE.DirectionalLight(0xffffff, 1.6); soleil.position.set(-8, 18, 10); scene.add(soleil);
  const lumCpu = new THREE.PointLight(0x0dc9f8, 18, 12, 1.8); lumCpu.position.set(0, 2.2, 0); scene.add(lumCpu);

  function texte(c, l1, l2, couleur, icone) {
    const t = document.createElement('canvas'); t.width = 512; t.height = 320; const g = t.getContext('2d');
    g.fillStyle = '#10181b'; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 3; g.strokeRect(10, 10, 492, 300);
    g.fillStyle = couleur; g.beginPath(); g.arc(40, 40, 9, 0, Math.PI * 2); g.fill();
    dessinerIcone(g, icone, 256, 130, couleur);
    g.fillStyle = '#f1f5f6'; g.font = '800 38px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(l1, 256, 250, 470);
    g.fillStyle = 'rgba(241,245,246,.5)'; g.font = '600 22px Inter, Arial, sans-serif'; g.fillText(l2, 256, 286);
    const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
  }
  function dessinerIcone(g, nom, x, y, c) {
    g.save(); g.translate(x, y); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round';
    if (nom === 'arbre') { g.beginPath(); g.moveTo(0, 60); g.lineTo(0, -10); g.moveTo(0, 20); g.lineTo(-38, -6); g.moveTo(0, 8); g.lineTo(36, -20); g.stroke(); [[0, -34], [-44, -20], [42, -36]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 18, 0, Math.PI * 2); g.fill(); }); }
    else if (nom === 'qr') { const s = 14; [[-3, -3], [1, -3], [-3, 1]].forEach(([a, b]) => { g.strokeRect(a * s, b * s, 2 * s, 2 * s); g.fillRect(a * s + 7, b * s + 7, 2 * s - 14, 2 * s - 14); }); [[1, 1], [2, 2], [1, 2], [2, 1.5]].forEach(([a, b]) => g.fillRect(a * s + 4, b * s + 4, 10, 10)); }
    else if (nom === 'crypto') { g.beginPath(); g.arc(0, 0, 48, 0, Math.PI * 2); g.stroke(); g.font = '800 64px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₿', 2, 4); }
    else { g.setLineDash([10, 10]); g.strokeRect(-46, -40, 92, 80); g.setLineDash([]); g.font = '800 56px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', 0, 2); }
    g.restore();
  }

  // ---------- Composants (applications) ----------
  const puces = [];
  const matBroche = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 });
  APPS.forEach(a => {
    const grp = new THREE.Group(); grp.position.set(a.x, 0, a.z);
    const h = a.libre ? 0.12 : 0.42;
    const cotes = new THREE.MeshStandardMaterial({ color: '#12191c', roughness: 0.5, metalness: 0.3 });
    const dessus = new THREE.MeshStandardMaterial({ map: texte(null, a.libre ? 'Bientôt' : a.nom.replace('Acheter des ', '').replace(/^./, m => m.toUpperCase()), a.ref, a.couleur, a.icone), roughness: 0.45, transparent: !!a.libre, opacity: a.libre ? 0.55 : 1 });
    const boitier = new THREE.Mesh(new THREE.BoxGeometry(a.w, h, a.d), [cotes, cotes, dessus, cotes, cotes, cotes]);
    boitier.position.y = h / 2 + 0.05; grp.add(boitier);
    if (!a.libre) {
      const n = 14, g = new THREE.BoxGeometry(0.1, 0.08, 0.3);
      const inst = new THREE.InstancedMesh(g, matBroche, n * 2), m = new THREE.Matrix4();
      for (let k = 0; k < n; k++) { const x = -a.w / 2 + 0.2 + k * (a.w - 0.4) / (n - 1); m.makeTranslation(x, 0.06, -a.d / 2 - 0.1); inst.setMatrixAt(k, m); m.makeTranslation(x, 0.06, a.d / 2 + 0.1); inst.setMatrixAt(n + k, m); }
      grp.add(inst);
    }
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(a.w + 1.6, a.d + 1.6), new THREE.MeshBasicMaterial({ color: a.couleur, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.02; grp.add(halo);
    scene.add(grp); puces.push({ a, grp, boitier, halo, h, lev: 0 });
  });

  // ---------- Processeur central qui tourne ----------
  const cpu = new THREE.Group(); scene.add(cpu);
  const socle = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 4.2), new THREE.MeshStandardMaterial({ color: '#1a2428', metalness: 0.4, roughness: 0.6 }));
  socle.position.y = 0.06; scene.add(socle);
  {
    const n = 18, g = new THREE.BoxGeometry(0.08, 0.06, 0.34), inst = new THREE.InstancedMesh(g, matBroche, n * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1);
    let i = 0;
    for (let k = 0; k < n; k++) {
      const t = -1.55 + k * 3.1 / (n - 1);
      [[t, -1.75, 0], [t, 1.75, 0], [-1.75, t, Math.PI / 2], [1.75, t, Math.PI / 2]].forEach(([x, z, r]) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); m.compose(new THREE.Vector3(x, 0.15, z), q, e); inst.setMatrixAt(i++, m); });
    }
    scene.add(inst);
  }
  const cpuTex = (() => {
    const t = document.createElement('canvas'); t.width = t.height = 512; const g = t.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#1c2a30'); gr.addColorStop(1, '#0d1519'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(201,162,74,.7)'; g.lineWidth = 6; g.strokeRect(24, 24, 464, 464);
    g.fillStyle = '#f1f5f6'; g.font = '800 104px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('DMC', 256, 250);
    g.fillStyle = '#0dc9f8'; g.font = '700 34px Inter, Arial, sans-serif'; g.fillText('CORE · 2027', 256, 312);
    g.fillStyle = 'rgba(241,245,246,.4)'; g.font = '600 22px Inter, Arial, sans-serif'; g.fillText('FRANCE · CENTRAFRIQUE · CÔTE D’IVOIRE', 256, 372);
    g.fillStyle = '#c9a24a'; g.beginPath(); g.moveTo(60, 70); g.lineTo(90, 70); g.lineTo(60, 100); g.fill();
    const x = new THREE.CanvasTexture(t); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x;
  })();
  const cpuCote = new THREE.MeshStandardMaterial({ color: '#2a363b', metalness: 0.7, roughness: 0.35 });
  const puceCpu = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.5, 3.3), [cpuCote, cpuCote, new THREE.MeshStandardMaterial({ map: cpuTex, metalness: 0.5, roughness: 0.35, emissive: '#0dc9f8', emissiveIntensity: 0.05 }), cpuCote, cpuCote, cpuCote]);
  puceCpu.position.y = 0.42; cpu.add(puceCpu);
  // Anneaux lumineux qui tournent autour du processeur
  const anneaux = [];
  [[2.55, 0.05, '#0dc9f8', 0.9], [2.9, 0.03, '#c9a24a', 0.6]].forEach(([r, e, c, o]) => {
    const an = new THREE.Mesh(new THREE.TorusGeometry(r, e, 8, 96, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending }));
    an.rotation.x = -Math.PI / 2; an.position.y = 0.5; scene.add(an); anneaux.push(an);
  });
  const lueurTex = (() => { const t = document.createElement('canvas'); t.width = t.height = 128; const g = t.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(13,201,248,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(t); })();
  const lueurCpu = new THREE.Sprite(new THREE.SpriteMaterial({ map: lueurTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
  lueurCpu.scale.set(9, 9, 1); lueurCpu.position.y = 0.2; scene.add(lueurCpu);

  // ---------- Décor : condensateurs, mémoire ----------
  {
    const mat = new THREE.MeshStandardMaterial({ color: '#1d3b45', metalness: 0.6, roughness: 0.4 });
    const capot = new THREE.MeshStandardMaterial({ color: '#b9c6cb', metalness: 0.8, roughness: 0.3 });
    [[-3.4, -3.2], [-2.6, -3.4], [3.2, 3.3], [2.4, 3.5], [3.6, -3.1], [-3.3, 3.4], [0, -6.6], [-1, -6.6], [1, 6.6], [12, 0], [-12, 0], [12, -1.2], [-12, 1.2]].forEach(([x, z]) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 20), [mat, capot, mat]); c.position.set(x, 0.45, z); scene.add(c);
    });
    const ram = new THREE.MeshStandardMaterial({ color: '#0f2a33', roughness: 0.5 });
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(7, 0.9, 0.22), ram); r.position.set(0, 0.45, -7.2 + k * 0.001 + (k - 1) * 0.0); r.position.z = -7.05; r.position.x = -4 + k * 4; r.scale.x = 0.45; scene.add(r); }
  }

  // ---------- Impulsions de données le long des pistes ----------
  const impulsions = [];
  const sprTex = lueurTex;
  pistes.filter(p => !p.deco).forEach((p, i) => {
    const pts3 = p.pts.map(([x, z]) => new THREE.Vector3(x, 0.08, z));
    const longueurs = [0]; for (let k = 1; k < pts3.length; k++) longueurs.push(longueurs[k - 1] + pts3[k].distanceTo(pts3[k - 1]));
    const a = APPS.find(x => x.id === p.app);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprTex, color: new THREE.Color(p.libre ? '#5c7a86' : a.couleur), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(0.9, 0.9, 1); scene.add(s);
    impulsions.push({ pts3, longueurs, total: longueurs[longueurs.length - 1], t: Math.random(), v: 0.18 + Math.random() * 0.12, s, app: p.app, libre: p.libre });
  });
  const v0 = new THREE.Vector3();
  function surPiste(o, t) {
    const d = t * o.total; let k = 1; while (k < o.longueurs.length - 1 && o.longueurs[k] < d) k++;
    const a = o.pts3[k - 1], b = o.pts3[k], f = (d - o.longueurs[k - 1]) / Math.max(1e-6, o.longueurs[k] - o.longueurs[k - 1]);
    return v0.lerpVectors(a, b, f);
  }

  // ---------- Étiquettes HTML ----------
  puces.forEach(p => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cm-puce' + (p.a.libre ? ' libre' : ''); b.style.setProperty('--c', p.a.couleur);
    b.innerHTML = `<strong><i></i>${esc(p.a.libre ? 'Emplacement libre' : p.a.nom)}</strong><span>${esc(p.a.type)}</span>`;
    b.setAttribute('aria-label', `${p.a.nom} : afficher le détail`);
    b.addEventListener('click', () => ouvrir(p)); etiquettes.appendChild(b); p.btn = b;
    b.addEventListener('mouseenter', () => p.survol = true); b.addEventListener('mouseleave', () => p.survol = false);
  });

  // ---------- Caméra ----------
  let lacet = 0, lacetCible = 0, enGlisse = false, xPrec = 0, deplace = 0, auto = true;
  const etat = { mode: 'vue', t: 1, de: null, vers: null, duree: 1.4, puce: null };
  const camPos = new THREE.Vector3(), camVise = new THREE.Vector3();
  function vueGenerale(o, v) {
    const mob = window.innerWidth < 760;
    // Sur mobile, on regarde la carte dans sa longueur (de côté) pour qu'elle tienne dans l'écran vertical
    if (mob) { o.set(24, 34, Math.sin(lacet) * 5); v.set(7, 0, 0); }
    else { const d = 24, h = 20; o.set(Math.sin(lacet) * d, h, Math.cos(lacet) * d); v.set(0, 0, 0.8); }
  }
  function vuePuce(p, o, v) {
    const mob = window.innerWidth < 760;
    o.set(p.a.x * 0.82, mob ? 9 : 6.2, p.a.z + (mob ? 7.5 : 5.2)); v.set(p.a.x, 0.3, p.a.z + (mob ? 1.2 : 0));
  }
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function transition(p, v, duree) { etat.de = { p: camPos.clone(), v: camVise.clone() }; etat.vers = { p: p.clone(), v: v.clone() }; etat.t = 0; etat.duree = duree; }
  function ouvrir(p) {
    etat.mode = 'puce'; etat.puce = p; auto = false;
    const o = new THREE.Vector3(), v = new THREE.Vector3(); vuePuce(p, o, v); transition(o, v, 1.3);
    intro.hidden = true; detail.hidden = false; section.classList.add('zoom');
    document.getElementById('cm-type').textContent = p.a.type;
    document.getElementById('cm-nom').textContent = p.a.nom;
    document.getElementById('cm-texte').textContent = p.a.texte;
    const actions = document.getElementById('cm-actions'); actions.innerHTML = '';
    if (p.a.ouvrir) { const a = document.createElement('a'); a.className = 'cm-btn'; a.href = p.a.ouvrir; if (!p.a.ouvrir.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener'; } a.textContent = p.a.action || "Ouvrir l'application"; actions.appendChild(a); }
    if (p.a.ancre) { const a = document.createElement('a'); a.className = p.a.ouvrir ? 'cm-btn cm-btn-2' : 'cm-btn'; a.href = p.a.ancre; a.textContent = p.a.action && !p.a.ouvrir ? p.a.action : 'En savoir plus'; actions.appendChild(a); }
    puces.forEach(x => x.btn.classList.toggle('attenue', x !== p));
    setTimeout(() => { const f = actions.querySelector('a'); if (f) f.focus({ preventScroll: true }); }, 1350);
  }
  function fermer() {
    if (etat.mode !== 'puce') return;
    etat.mode = 'vue'; auto = true; const o = new THREE.Vector3(), v = new THREE.Vector3(); vueGenerale(o, v); transition(o, v, 1.2);
    intro.hidden = false; detail.hidden = true; section.classList.remove('zoom');
    puces.forEach(x => x.btn.classList.remove('attenue'));
    if (etat.puce) etat.puce.btn.focus({ preventScroll: true });
  }
  document.getElementById('cm-retour').addEventListener('click', fermer);
  section.addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });

  const ray = new THREE.Raycaster(), souris = new THREE.Vector2();
  function toucher(e) {
    const r = canvas.getBoundingClientRect(); souris.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(souris, camera); let best = null, dmin = 1e9;
    puces.forEach(p => { const h = ray.intersectObject(p.grp, true)[0]; if (h && h.distance < dmin) { dmin = h.distance; best = p; } });
    return best;
  }
  canvas.addEventListener('pointerdown', e => { enGlisse = true; xPrec = e.clientX; deplace = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (enGlisse && etat.mode === 'vue') { const dx = e.clientX - xPrec; deplace += Math.abs(dx); lacetCible = Math.max(-0.7, Math.min(0.7, lacetCible - dx * 0.004)); xPrec = e.clientX; auto = false; }
    if (!enGlisse) { const p = toucher(e); canvas.style.cursor = p ? 'pointer' : 'grab'; puces.forEach(x => x.survolC = x === p); }
  });
  canvas.addEventListener('pointerup', e => { enGlisse = false; if (deplace < 6) { const p = toucher(e); if (p) ouvrir(p); else if (etat.mode === 'puce') fermer(); } });
  canvas.addEventListener('pointercancel', () => { enGlisse = false; });

  function taille() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 760 ? 52 : 42;
    if (w >= 1000) camera.setViewOffset(w, h, -w * 0.2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', taille); taille(); vueGenerale(camPos, camVise);

  let visible = true, derniere = performance.now(), temps = 0;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(section);
  const v3 = new THREE.Vector3();
  function placer(el, p) {
    v3.copy(p).project(camera); const w = section.clientWidth, h = section.clientHeight;
    const x = (v3.x * .5 + .5) * w, y = (-v3.y * .5 + .5) * h;
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; el.style.visibility = v3.z > 1 ? 'hidden' : 'visible';
  }
  function boucle(now) {
    requestAnimationFrame(boucle);
    const dt = Math.min((now - derniere) / 1000, 0.05); derniere = now;
    if (!visible || document.hidden) return;
    temps += dt;
    if (auto && etat.mode === 'vue') lacetCible = Math.sin(temps * 0.12) * 0.32;
    lacet += (lacetCible - lacet) * Math.min(1, dt * 3);
    if (etat.t < 1) {
      etat.t = Math.min(1, etat.t + dt / etat.duree); const k = ease(etat.t);
      camPos.lerpVectors(etat.de.p, etat.vers.p, k); camVise.lerpVectors(etat.de.v, etat.vers.v, k);
    } else if (etat.mode === 'vue') vueGenerale(camPos, camVise);
    camera.position.copy(camPos); camera.lookAt(camVise);

    puceCpu.rotation.y = temps * 0.35;
    anneaux[0].rotation.z = temps * 0.9; anneaux[1].rotation.z = -temps * 0.55;
    lueurCpu.material.opacity = 0.45 + Math.sin(temps * 2) * 0.1;
    lumCpu.intensity = 16 + Math.sin(temps * 2) * 4;

    puces.forEach(p => {
      const actif = p.survol || p.survolC || (etat.mode === 'puce' && etat.puce === p);
      p.lev += ((actif ? 0.45 : 0) - p.lev) * Math.min(1, dt * 8);
      p.boitier.position.y = p.h / 2 + 0.05 + p.lev;
      p.halo.material.opacity += ((actif ? 0.35 : 0.1) - p.halo.material.opacity) * Math.min(1, dt * 6);
    });
    impulsions.forEach(o => {
      const actif = etat.mode === 'puce' ? etat.puce.a.id === o.app : true;
      o.t = (o.t + dt * o.v * (actif ? 1.6 : 0.5)) % 1;
      o.s.position.copy(surPiste(o, o.t));
      o.s.material.opacity = (o.libre ? 0.35 : 1) * Math.sin(o.t * Math.PI) * (actif ? 1 : 0.35);
    });
    puces.forEach(p => placer(p.btn, v3.set(p.a.x, p.h + 0.6 + p.lev, p.a.z - p.a.d / 2)));
    renderer.render(scene, camera);
  }
  requestAnimationFrame(boucle);
}
