import * as THREE from '../../assets/vendor/three/three.module.min.js';

const data = window.DMC_COMMUNAUTES, icons = window.DMC_ICONS;
const section = document.getElementById('ocean');
const canvas = document.getElementById('oc-canvas');
const etiquettes = document.getElementById('oc-etiquettes');
const liens = document.getElementById('oc-liens');
const intro = document.getElementById('oc-intro'), detail = document.getElementById('oc-detail');
const profondeur = document.getElementById('oc-profondeur');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Liste accessible (toujours présente : SEO, lecteurs d'écran, secours) ----------
document.getElementById('oc-grille').innerHTML = data.map(p =>
  `<article class="oc-carte"><h3><i style="background:${p.dot};box-shadow:0 0 10px ${p.dot}"></i>${esc(p.name)}</h3><p>${esc(p.desc)}</p><ul id="oc-ul-${p.id}">` +
  p.channels.map((c, k) => `<li${k >= 5 ? ' class="oc-en-plus" hidden' : ''}><a href="${esc(c.href)}" target="_blank" rel="noopener">${icons[c.k] || ''}<span class="n">${esc(c.label)}</span><span class="c">${esc(c.cta)}</span></a></li>`).join('') +
  `</ul>` + (p.channels.length > 5 ? `<button type="button" class="oc-plus" aria-expanded="false" aria-controls="oc-ul-${p.id}" data-n="${p.channels.length - 5}">Afficher ${p.channels.length - 5} de plus</button>` : '') +
  `</article>`).join('');
document.querySelectorAll('.oc-plus').forEach(b => b.addEventListener('click', () => {
  const ouvert = b.getAttribute('aria-expanded') === 'true', ul = document.getElementById(b.getAttribute('aria-controls'));
  ul.querySelectorAll('.oc-en-plus').forEach(li => { li.hidden = ouvert; });
  b.setAttribute('aria-expanded', String(!ouvert));
  b.textContent = ouvert ? `Afficher ${b.dataset.n} de plus` : 'Afficher moins';
  if (!ouvert) { const a = ul.querySelectorAll('.oc-en-plus a')[0]; if (a) a.focus(); }
}));


{
  const g = document.getElementById('oc-grille'), pr = document.getElementById('oc-prec'), sv = document.getElementById('oc-suiv');
  const maj = () => { pr.disabled = g.scrollLeft < 8; sv.disabled = g.scrollLeft + g.clientWidth > g.scrollWidth - 8; };
  const pas = () => (g.firstElementChild ? g.firstElementChild.offsetWidth + 20 : 340);
  pr.addEventListener('click', () => g.scrollBy({ left: -pas(), behavior: 'smooth' }));
  sv.addEventListener('click', () => g.scrollBy({ left: pas(), behavior: 'smooth' }));
  g.addEventListener('scroll', maj, { passive: true }); window.addEventListener('resize', maj); maj();
}

const reduit = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let gl = null;
try { gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); } catch (e) { gl = null; }
if (!gl || reduit) { section.classList.add('statique'); }
else demarrer();

function demarrer() {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const CIEL = new THREE.Color('#050d14'), ABYSSE = new THREE.Color('#032c42');
  scene.background = CIEL.clone();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

  // ---------- Textures ----------
  function halo(c1) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, c1); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const haloBlanc = halo('rgba(180,230,255,.55)');

  // ---------- Ciel étoilé ----------
  let etoiles;
  {
    const n = 2600, pos = new Float32Array(n * 3), tail = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = Math.random(), v = Math.random() * 0.95 + 0.03;
      const th = u * Math.PI * 2, ph = Math.acos(1 - v);
      const r = 180; pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.cos(ph) - 6; pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      tail[i] = Math.random();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('t', new THREE.BufferAttribute(tail, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uTemps: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
      vertexShader: `attribute float t;uniform float uTemps;uniform float uPx;varying float vA;void main(){vA=.45+.55*sin(uTemps*(.6+t*1.6)+t*40.);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=(1.+t*1.8)*uPx;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(.85,.93,1.),vA*(1.-d*2.));}`
    });
    etoiles = new THREE.Points(g, m); scene.add(etoiles);
  }

  // ---------- Lune / étoile DMC à l'horizon ----------
  const lune = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo('rgba(13,201,248,.5)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  lune.position.set(-40, 26, -120); lune.scale.set(46, 46, 1); scene.add(lune);
  const DIR_LUNE = new THREE.Vector3(-40, 26, -120).normalize();

  // ---------- Mer ----------
  const merMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, fog: false,
    uniforms: { uTemps: { value: 0 }, uLune: { value: DIR_LUNE }, uSous: { value: 0 } },
    vertexShader: `uniform float uTemps;varying vec3 vMonde;
      float h(vec2 p){return .18*sin(p.x*.35+uTemps*.7)+.12*sin(p.y*.5-uTemps*.9)+.07*sin((p.x+p.y)*.9+uTemps*1.3);}
      void main(){vec3 p=position;vec4 w=modelMatrix*vec4(p,1.);w.y+=h(w.xz);vMonde=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform vec3 uLune;uniform float uTemps;uniform float uSous;varying vec3 vMonde;
      void main(){vec3 n=normalize(cross(dFdx(vMonde),dFdy(vMonde)));if(n.y<0.)n=-n;vec3 v=normalize(cameraPosition-vMonde);float dist=length(cameraPosition-vMonde);
      if(gl_FrontFacing){float fr=pow(1.-max(dot(n,v),0.),3.);vec3 c=mix(vec3(.012,.05,.075),vec3(.06,.16,.24),fr);
        vec3 r=reflect(-v,n);float s=pow(max(dot(r,uLune),0.),180.)*2.2+pow(max(dot(r,uLune),0.),24.)*.25;c+=vec3(.45,.85,1.)*s;
        float brille=step(.995,fract(sin(dot(floor(vMonde.xz*3.),vec2(12.9,78.2)))*43758.5+uTemps*.15));c+=vec3(.5,.8,1.)*brille*.35*fr;
        float a=mix(.8,1.,smoothstep(20.,90.,dist));c=mix(c,vec3(.02,.05,.08),smoothstep(40.,150.,dist));gl_FragColor=vec4(c,a);}
      else{float k=.5+.5*sin(vMonde.x*1.3+uTemps)*sin(vMonde.z*1.1-uTemps*.8);vec3 c=mix(vec3(.02,.2,.3),vec3(.25,.6,.7),k*.45);c=mix(c,vec3(.01,.17,.26),smoothstep(6.,40.,dist));gl_FragColor=vec4(c,.92);}}`
  });
  const mer = new THREE.Mesh(new THREE.PlaneGeometry(320, 320, 220, 220), merMat);
  mer.rotation.x = -Math.PI / 2; mer.renderOrder = 2; scene.add(mer);
  scene.fog = new THREE.FogExp2(0x032c42, 0);

  // ---------- Lumières ----------
  scene.add(new THREE.HemisphereLight(0x6fb6d6, 0x041018, 0.85));
  const lumLune = new THREE.DirectionalLight(0xbfe8ff, 1.1); lumLune.position.copy(DIR_LUNE).multiplyScalar(50); scene.add(lumLune);

  // ---------- Îles ----------
  const rayon = 9.5, iles = [], miroirs = [];
  function rocher(r, graine) {
    const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const bruit = 1 + 0.18 * Math.sin(v.x * 3.1 + graine) * Math.cos(v.z * 2.7 + graine * 2) + 0.1 * Math.sin(v.y * 5 + graine);
      v.multiplyScalar(bruit);
      if (v.y > 0) v.y *= 0.28; else v.y *= 1.35;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  }
  function fabriquerIle(p, i, centre) {
    const grp = new THREE.Group(), couleur = new THREE.Color(p.dot);
    const r = centre ? 1.9 : 1.35 + Math.min(p.channels.length, 9) * 0.06;
    const roche = new THREE.Mesh(rocher(r, i * 1.7 + 0.3), new THREE.MeshStandardMaterial({ color: 0x1b2c33, roughness: 0.95, flatShading: true }));
    grp.add(roche);
    const sol = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.98, 0.16, 28), new THREE.MeshStandardMaterial({ color: 0x0f2a24, roughness: 0.8, emissive: couleur, emissiveIntensity: 0.12 }));
    sol.position.y = r * 0.25; grp.add(sol);
    // Végétation stylisée : petites pointes lumineuses
    const n = 7 + p.channels.length * 2;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r * 0.75, h = 0.25 + Math.random() * 0.5;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.09 + Math.random() * 0.06, h, 5), new THREE.MeshStandardMaterial({ color: 0x174a3a, emissive: couleur, emissiveIntensity: 0.25, flatShading: true }));
      c.position.set(Math.cos(a) * d, r * 0.25 + h / 2 + 0.06, Math.sin(a) * d); grp.add(c);
    }
    let phare = null, faisceau = null;
    if (centre) {
      phare = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 16), new THREE.MeshStandardMaterial({ color: 0xe9f2f5, roughness: 0.5 }));
      phare.position.y = r * 0.25 + 1.2; grp.add(phare);
      const lanterne = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe7a8 }));
      lanterne.position.y = r * 0.25 + 2.45; grp.add(lanterne);
      const coneG = new THREE.ConeGeometry(1.6, 14, 24, 1, true); coneG.translate(0, -7, 0); coneG.rotateZ(Math.PI / 2);
      faisceau = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      faisceau.position.y = lanterne.position.y; grp.add(faisceau);
    }
    const balise = new THREE.Mesh(new THREE.OctahedronGeometry(centre ? 0.32 : 0.36, 0), new THREE.MeshBasicMaterial({ color: couleur }));
    balise.position.y = r * 0.25 + (centre ? 3.05 : 1.35); grp.add(balise);
    const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(p.dot), color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lueur.scale.set(3.2, 3.2, 1); lueur.position.copy(balise.position); grp.add(lueur);
    const pl = new THREE.PointLight(couleur, 6, 9, 1.6); pl.position.copy(balise.position); grp.add(pl);
    return { grp, balise, lueur, faisceau, r };
  }

  const centre = fabriquerIle({ dot: '#c9e9ff', channels: [] , name: 'DMC' }, 99, true);
  centre.grp.position.set(0, 0.15, 0); scene.add(centre.grp);
  data.forEach((p, i) => {
    const ang = -Math.PI / 2 + (i / data.length) * Math.PI * 2 + 0.35;
    const o = fabriquerIle(p, i, false);
    o.grp.position.set(Math.cos(ang) * rayon, 0.2, Math.sin(ang) * rayon);
    o.ang = ang; o.p = p; o.i = i; o.phase = Math.random() * 6;
    scene.add(o.grp); iles.push(o);
    // Reflet inversé, atténué sous la surface de la mer semi-transparente
    const m = o.grp.clone(); m.scale.y = -1; m.traverse(x => { if (x.material) { x.material = x.material.clone(); x.material.transparent = true; x.material.opacity = 0.45; x.material.depthWrite = false; } x.renderOrder = -1; if (x.isPointLight) x.intensity = 0; });
    scene.add(m); miroirs.push({ m, o });
  });

  // ---------- Liens lumineux île ↔ phare ----------
  const signaux = [];
  iles.forEach(o => {
    const a = new THREE.Vector3(0, 3.4, 0), b = o.grp.position.clone().add(new THREE.Vector3(0, o.r * 0.25 + 1.35, 0));
    const mil = a.clone().lerp(b, 0.5); mil.y += 2.4;
    const courbe = new THREE.QuadraticBezierCurve3(a, mil, b);
    const ligne = new THREE.Line(new THREE.BufferGeometry().setFromPoints(courbe.getPoints(48)), new THREE.LineBasicMaterial({ color: new THREE.Color(o.p.dot), transparent: true, opacity: 0.35 }));
    scene.add(ligne);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloBlanc, color: new THREE.Color(o.p.dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(0.7, 0.7, 1); scene.add(s);
    signaux.push({ courbe, s, t: Math.random(), ligne });
  });

  // ---------- Monde sous-marin ----------
  const sousMarin = new THREE.Group(); scene.add(sousMarin);
  const bullesN = 500, bullesPos = new Float32Array(bullesN * 3), bullesV = new Float32Array(bullesN);
  for (let i = 0; i < bullesN; i++) { bullesPos[i * 3] = (Math.random() - .5) * 40; bullesPos[i * 3 + 1] = -Math.random() * 14 - 0.5; bullesPos[i * 3 + 2] = (Math.random() - .5) * 40; bullesV[i] = 0.2 + Math.random() * 0.6; }
  const bullesG = new THREE.BufferGeometry(); bullesG.setAttribute('position', new THREE.BufferAttribute(bullesPos, 3));
  const bulles = new THREE.Points(bullesG, new THREE.PointsMaterial({ map: haloBlanc, size: 0.16, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9fe6ff }));
  sousMarin.add(bulles);
  // Rayons de lumière descendant de la surface
  for (let k = 0; k < 7; k++) {
    const g = new THREE.PlaneGeometry(1.2 + Math.random() * 1.5, 18);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.set((Math.random() - .5) * 20, -8, (Math.random() - .5) * 20); m.rotation.z = (Math.random() - .5) * 0.5; m.userData.rayon = true;
    sousMarin.add(m);
  }
  sousMarin.visible = false;
  let orbes = [];

  // ---------- Étiquettes HTML des îles ----------
  iles.forEach(o => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'oc-ile'; b.style.setProperty('--c', o.p.dot);
    b.innerHTML = `<strong><i style="color:${o.p.dot};background:${o.p.dot}"></i>${esc(o.p.name)}</strong><span>${esc(o.p.short)} · ${o.p.channels.length} ${o.p.channels.length > 1 ? 'canaux' : 'canal'}</span>`;
    b.setAttribute('aria-label', `${o.p.name} : plonger pour voir ses ${o.p.channels.length} canaux`);
    b.addEventListener('click', () => plonger(o)); etiquettes.appendChild(b); o.btn = b;
  });

  // ---------- Caméra et interactions ----------
  let lacet = 0.25, lacetCible = 0.25, auto = true, enGlisse = false, xPrec = 0, yDepart = 0, deplace = 0;
  const etat = { mode: 'surface', ile: null, t: 1, de: null, vers: null };
  const camPos = new THREE.Vector3(), camVise = new THREE.Vector3();
  function vueSurface(out, vise) {
    const d = window.innerWidth < 760 ? 25 : 26;
    out.set(Math.sin(lacet) * d, 7.2, Math.cos(lacet) * d); vise.set(0, 0.6, 0);
  }
  function vueSousIle(o, out, vise) {
    const P = o.grp.position, ext = new THREE.Vector3(P.x, 0, P.z).normalize(), n = ext.clone().negate();
    const U = new THREE.Vector3(P.x, -3.8, P.z);
    const mob = window.innerWidth < 760;
    out.copy(U).addScaledVector(ext, mob ? 10 : 10.5).setY(-3.2); vise.copy(U).setY(mob ? -4.6 : -3.3);
    return { U, n: ext, ctrl: new THREE.Vector3(P.x, 0, P.z).multiplyScalar(1.9).setY(7) };
  }
  canvas.addEventListener('pointerdown', e => { enGlisse = true; auto = false; xPrec = e.clientX; yDepart = e.clientY; deplace = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (enGlisse && etat.mode === 'surface') { const dx = e.clientX - xPrec; deplace += Math.abs(dx); lacetCible -= dx * 0.005; xPrec = e.clientX; }
    survol(e);
  });
  canvas.addEventListener('pointerup', e => { enGlisse = false; if (deplace < 6 && etat.mode === 'surface') { const o = toucher(e); if (o) plonger(o); } });
  canvas.addEventListener('pointercancel', () => { enGlisse = false; });
  const ray = new THREE.Raycaster(), souris = new THREE.Vector2();
  function toucher(e) {
    const r = canvas.getBoundingClientRect(); souris.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(souris, camera);
    let meilleur = null, dmin = 1e9;
    iles.forEach(o => { const h = ray.intersectObject(o.grp, true)[0]; if (h && h.distance < dmin) { dmin = h.distance; meilleur = o; } });
    return meilleur;
  }
  function survol(e) { if (etat.mode !== 'surface' || enGlisse) return; const o = toucher(e); canvas.style.cursor = o ? 'pointer' : 'grab'; iles.forEach(x => x.survol = x === o); }

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function transition(versPos, versVise, duree) {
    etat.de = { p: camPos.clone(), v: camVise.clone() }; etat.vers = { p: versPos.clone(), v: versVise.clone() }; etat.t = 0; etat.duree = duree;
  }
  function plonger(o) {
    if (etat.mode !== 'surface') return;
    etat.mode = 'descente'; etat.ile = o; auto = false;
    const p = new THREE.Vector3(), v = new THREE.Vector3(); const { U, n, ctrl } = vueSousIle(o, p, v);
    creerOrbes(o, U, n); etat.ctrl = ctrl;
    transition(p, v, 2.4);
    section.classList.add('plonge');
    intro.hidden = true; detail.hidden = false;
    document.getElementById('oc-tag').textContent = o.p.tag;
    document.getElementById('oc-nom').textContent = o.p.name;
    document.getElementById('oc-desc').textContent = o.p.desc;
    iles.forEach(x => { x.btn.classList.add('cache'); x.btn.tabIndex = -1; });
  }
  function remonter() {
    if (etat.mode !== 'fond') return;
    etat.mode = 'montee';
    const p = new THREE.Vector3(), v = new THREE.Vector3(); vueSurface(p, v); transition(p, v, 2.1);
    liens.querySelectorAll('.oc-lien').forEach(a => { a.classList.add('cache'); a.tabIndex = -1; });
    section.classList.remove('plonge'); detail.hidden = true; intro.hidden = false;
    const btn = etat.ile && etat.ile.btn; setTimeout(() => { if (btn) btn.focus({ preventScroll: true }); }, 1900);
  }
  document.getElementById('oc-remonter').addEventListener('click', remonter);
  section.addEventListener('keydown', e => { if (e.key === 'Escape') remonter(); });

  function creerOrbes(o, U, n) {
    orbes.forEach(x => sousMarin.remove(x.grp)); orbes = []; liens.innerHTML = '';
    const droite = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize();
    const N = o.p.channels.length, R = N === 1 ? 0 : Math.min(2.5, 1.05 + N * 0.16), mob = window.innerWidth < 760;
    o.p.channels.forEach((c, k) => {
      const a = Math.PI / 2 - (k / N) * Math.PI * 2;
      let pos;
      if (mob) { const col = N === 1 ? 0 : (k % 2 ? 1 : -1), rang = Math.floor(k / 2), rangs = Math.ceil(N / 2); pos = U.clone().addScaledVector(droite, col * 1.05).add(new THREE.Vector3(0, ((rangs - 1) / 2 - rang) * 1.05, 0)); }
      else pos = U.clone().addScaledVector(droite, Math.cos(a) * R * 1.35).add(new THREE.Vector3(0, Math.sin(a) * R * 0.95, 0));
      const couleur = new THREE.Color({ wa: '#3cd07a', li: '#0dc9f8', tt: '#f1f5f6', ig: '#e1306c', th: '#f1f5f6', fb: '#4a8dff', yt: '#ff5a5a', pod: '#3cd07a', web: '#c9a24a' }[c.k] || '#0dc9f8');
      const grp = new THREE.Group(); grp.position.copy(pos);
      const coeur = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), new THREE.MeshBasicMaterial({ color: couleur }));
      const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloBlanc, color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      lueur.scale.set(1.5, 1.5, 1); grp.add(coeur, lueur);
      // Fil lumineux vers l'île, comme une méduse suspendue
      const fil = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, o.grp.position.y - 1.2 - pos.y, 0)]), new THREE.LineBasicMaterial({ color: couleur, transparent: true, opacity: 0.25 }));
      grp.add(fil);
      sousMarin.add(grp);
      const el = document.createElement('a'); el.className = 'oc-lien cache'; el.tabIndex = -1; el.href = c.href; el.target = '_blank'; el.rel = 'noopener';
      el.innerHTML = `<span class="oc-ico">${icons[c.k] || ''}</span><span><b>${esc(c.label)}</b><small>${esc(c.note)}</small></span><em>${esc(c.cta)}</em>`;
      liens.appendChild(el);
      orbes.push({ grp, el, base: pos.clone(), phase: k * 1.3 });
    });
  }

  // ---------- Boucle ----------
  function taille() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 760 ? 62 : 50;
    if (w >= 1000) camera.setViewOffset(w, h, -w * 0.17, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', taille); taille();
  vueSurface(camPos, camVise);

  let visible = true, derniere = performance.now(), temps = 0;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.01 }).observe(section);
  const v3 = new THREE.Vector3();
  function placer(el, p, marge) {
    v3.copy(p).project(camera);
    const w = section.clientWidth, h = section.clientHeight;
    const x = (v3.x * 0.5 + 0.5) * w, y = (-v3.y * 0.5 + 0.5) * h;
    const dehors = v3.z > 1 || x < -marge || x > w + marge || y < -marge || y > h + marge;
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,${el.classList.contains('oc-ile') ? '-100%' : '-50%'})`;
    el.style.visibility = dehors ? 'hidden' : 'visible';
  }

  function boucle(now) {
    requestAnimationFrame(boucle);
    const dt = Math.min((now - derniere) / 1000, 0.05); derniere = now;
    if (!visible || document.hidden) return;
    temps += dt;
    merMat.uniforms.uTemps.value = temps;
    etoiles.material.uniforms.uTemps.value = temps;

    if (auto && etat.mode === 'surface') lacetCible += dt * 0.035;
    lacet += (lacetCible - lacet) * Math.min(1, dt * 4);

    if (etat.t < 1) {
      etat.t = Math.min(1, etat.t + dt / etat.duree);
      const k = ease(etat.t);
      // Courbe de Bézier : on s'élève au-dessus de l'île, côté large, puis on plonge (sans traverser le phare)
      const a = etat.de.p, c = etat.ctrl, b = etat.vers.p, u = 1 - k;
      camPos.set(u * u * a.x + 2 * u * k * c.x + k * k * b.x, u * u * a.y + 2 * u * k * c.y + k * k * b.y, u * u * a.z + 2 * u * k * c.z + k * k * b.z);
      camVise.lerpVectors(etat.de.v, etat.vers.v, ease(Math.min(1, k * 1.15)));
      if (etat.t >= 1) {
        if (etat.mode === 'descente') { etat.mode = 'fond'; liens.querySelectorAll('.oc-lien').forEach((a, i) => setTimeout(() => { a.classList.remove('cache'); a.tabIndex = 0; }, i * 70)); document.getElementById('oc-remonter').focus({ preventScroll: true }); }
        if (etat.mode === 'montee') { etat.mode = 'surface'; iles.forEach(x => { x.btn.classList.remove('cache'); x.btn.tabIndex = 0; }); auto = true; }
      }
    } else if (etat.mode === 'surface') vueSurface(camPos, camVise);

    const sous = camPos.y < 0.05;
    sousMarin.visible = sous || etat.mode === 'fond' || etat.mode === 'descente';
    miroirs.forEach(x => x.m.visible = !sous);
    scene.background.lerp(sous ? ABYSSE : CIEL, Math.min(1, dt * 5));
    scene.fog.density += ((sous ? 0.055 : 0) - scene.fog.density) * Math.min(1, dt * 5);
    etoiles.visible = lune.visible = !sous;
    const prof = Math.max(0, Math.round(-camPos.y * 12));
    profondeur.textContent = prof > 0 ? `Profondeur −${prof} m` : 'Surface';

    camera.position.copy(camPos); camera.lookAt(camVise);

    iles.forEach(o => {
      o.grp.position.y = 0.2 + Math.sin(temps * 0.6 + o.phase) * 0.12;
      o.balise.rotation.y += dt * 0.8; o.balise.position.y += Math.sin(temps * 1.4 + o.phase) * 0.002;
      const s = (o.survol ? 4.4 : 3.2) + Math.sin(temps * 2 + o.phase) * 0.25; o.lueur.scale.set(s, s, 1);
    });
    miroirs.forEach(({ m, o }) => { m.position.set(o.grp.position.x, -o.grp.position.y, o.grp.position.z); });
    centre.grp.position.y = 0.15 + Math.sin(temps * 0.5) * 0.08;
    if (centre.faisceau) centre.faisceau.rotation.y = temps * 0.6;
    signaux.forEach(s => { s.t = (s.t + dt * 0.22) % 1; s.s.position.copy(s.courbe.getPoint(s.t)); s.s.material.opacity = Math.sin(s.t * Math.PI); });

    if (sousMarin.visible) {
      const p = bullesG.attributes.position;
      for (let i = 0; i < bullesN; i++) { let y = p.getY(i) + bullesV[i] * dt; if (y > -0.3) y = -14; p.setY(i, y); }
      p.needsUpdate = true;
      orbes.forEach(x => { x.grp.position.y = x.base.y + Math.sin(temps * 0.9 + x.phase) * 0.12; x.grp.position.x = x.base.x + Math.sin(temps * 0.5 + x.phase) * 0.05; });
    }

    if (etat.mode === 'surface' || etat.mode === 'montee') iles.forEach(o => placer(o.btn, v3.set(0, 0, 0).add(o.grp.position).add(new THREE.Vector3(0, o.r * 0.25 + 2.1, 0)), 80));
    if (etat.mode === 'fond' || etat.mode === 'descente') orbes.forEach(x => placer(x.el, x.grp.position.clone().add(new THREE.Vector3(0, -0.62, 0)), 120));

    renderer.render(scene, camera);
  }
  requestAnimationFrame(boucle);
}
