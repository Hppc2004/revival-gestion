/* Cinématique : photos du ministère en fondu enchaîné, pellicule, visionneuse et ouverture de l'application */
window.Cine = (() => {
  'use strict';
  // nom, légende, point à garder visible (x y) quand la photo est recadrée
  const PHOTOS = [
    ['grace', 'La grâce', '33% 40%'], ['joie', 'La joie', '46% 30%'], ['parole', 'La parole', '40% 22%'], ['louange', 'La louange', '40% 30%'],
    ['priere', 'La prière', '68% 40%'], ['celebration', 'La célébration', '52% 30%'], ['service', 'Le service', '50% 20%'], ['communion', 'La communion', '40% 25%'],
    ['ecoute', 'L’écoute', '56% 70%'], ['adoration', 'L’adoration', '50% 24%'], ['foi', 'La foi', '55% 30%'], ['amitie', 'L’amitié', '50% 68%'], ['famille', 'La famille', '52% 50%'],
  ];
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const eco = !!navigator.connection?.saveData;
  const src = (n, t) => `photos/${n}-${t}.webp`;
  const rolls = new Set();
  let pause = calme || eco; try { pause = pause || localStorage.getItem('rg_cine') === '0'; } catch {}
  const mk = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };

  function roll(el, o = {}) {
    const dur = o.dur || 6500; let i = (o.start || 0) - 1, timer = 0, visible = false, jeton = 0, actif = null, echecs = 0;
    const fond = mk('div', 'cine-fond'); fond.setAttribute('aria-hidden', 'true'); el.prepend(fond);
    const taille = o.taille || 's';
    const charge = k => { const im = new Image(); im.alt = ''; im.src = src(PHOTOS[k][0], taille); return im; };
    async function montre(k) {
      const moi = ++jeton; clearTimeout(timer); k = (k + PHOTOS.length) % PHOTOS.length;
      const im = charge(k);
      try { await im.decode(); echecs = 0; } catch { if (moi === jeton && ++echecs < 4) timer = setTimeout(() => montre(k + 1), 4000); return; }
      if (moi !== jeton) return;
      i = k; im.style.objectPosition = PHOTOS[k][2]; im.className = 'kb' + (k % 4); im.style.setProperty('--d', (dur + 2400) / 1000 + 's');
      fond.append(im); void im.offsetWidth; im.classList.add('on');
      const vieux = actif; actif = im; if (vieux) setTimeout(() => vieux.remove(), 1700);
      o.change?.(PHOTOS[k], k); suite();
    }
    function suite() {
      clearTimeout(timer); if (pause || !visible || document.hidden) return;
      const n = (i + 1) % PHOTOS.length; setTimeout(() => { if (visible && !pause) charge(n); }, dur / 3);
      timer = setTimeout(() => montre(n), dur);
    }
    const etat = () => { el.classList.toggle('fige', pause || !visible || document.hidden); if (visible && !actif) montre(i + 1); else suite(); };
    const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; etat(); }); io.observe(el);
    const r = { etat, montre, va: d => montre(i + d), index: () => i, fin() { jeton++; clearTimeout(timer); io.disconnect(); rolls.delete(r); fond.remove(); } };
    rolls.add(r); return r;
  }
  document.addEventListener('visibilitychange', () => rolls.forEach(r => r.etat()));

  /* bouton pause, commun à toutes les animations de photos */
  const boutons = new Set();
  const dessine = b => { b.innerHTML = pause ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>'; b.setAttribute('aria-label', pause ? 'Animer les photos' : 'Mettre les photos en pause'); };
  function boutonPause(parent) {
    const b = mk('button', 'cine-pause'); b.type = 'button'; dessine(b); boutons.add(b); parent.append(b);
    b.addEventListener('click', e => { e.stopPropagation(); pause = !pause; try { localStorage.setItem('rg_cine', pause ? '0' : '1'); } catch {}
      document.documentElement.classList.toggle('cine-stop', pause); boutons.forEach(dessine); rolls.forEach(r => r.etat()); });
  }
  document.documentElement.classList.toggle('cine-stop', pause);

  /* étincelles */
  function braises(el, n = 14) {
    if (calme) return; const d = mk('div', 'braises'); d.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < n; k++) { const s = document.createElement('i'); s.style.cssText = `left:${Math.random() * 100}%;--t:${6 + Math.random() * 7}s;--r:${-Math.random() * 12}s;--x:${Math.random() * 90 - 45}px;--s:${2 + Math.random() * 4}px`; d.append(s); }
    el.append(d);
  }

  /* visionneuse plein écran */
  function visionneuse(k = 0) {
    const avant = document.activeElement;
    const v = mk('div', 'cine-plein', '<div class="voile"></div><p class="leg" aria-live="polite"></p><button class="prec" aria-label="Photo précédente"></button><button class="suiv" aria-label="Photo suivante"></button><button class="ferme" aria-label="Fermer">×</button>');
    v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Photos du ministère');
    document.body.append(v); document.body.style.overflow = 'hidden';
    const leg = v.querySelector('.leg');
    const r = roll(v, { start: k, taille: 'l', dur: 5500, change: p => { leg.textContent = p[1]; leg.classList.remove('joue'); void leg.offsetWidth; leg.classList.add('joue'); } });
    const fin = () => { r.fin(); v.remove(); document.body.style.overflow = ''; removeEventListener('keydown', touche, true); avant?.focus?.({ preventScroll: true }); };
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(); } else if (e.key === 'ArrowRight') r.va(1); else if (e.key === 'ArrowLeft') r.va(-1);
      else if (e.key === 'Tab') { const b = [...v.querySelectorAll('button')], n = b.indexOf(document.activeElement); e.preventDefault(); b[(n + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); } };
    addEventListener('keydown', touche, true);
    v.querySelector('.prec').onclick = () => r.va(-1); v.querySelector('.suiv').onclick = () => r.va(1); v.querySelector('.ferme').onclick = fin;
    v.querySelector('.ferme').focus();
  }

  /* pellicule qui défile */
  function pellicule(el) {
    const une = copie => PHOTOS.map(([n, l], k) => `<button type="button" data-cine="${k}" ${copie ? 'tabindex="-1" aria-hidden="true"' : `aria-label="Voir la photo : ${l}"`}><img src="${src(n, 't')}" alt="" loading="lazy" height="120"></button>`).join('');
    el.classList.add('pellicule'); el.innerHTML = `<div class="bande">${une(false)}${une(true)}</div>`;
    el.addEventListener('click', e => { const b = e.target.closest('[data-cine]'); if (b) visionneuse(+b.dataset.cine); });
    new IntersectionObserver(es => el.classList.toggle('fige', !es[es.length - 1].isIntersecting)).observe(el);
  }

  /* ouverture de l'application : une fois par session, un toucher la passe */
  function ouverture() {
    if (pause) return; try { if (sessionStorage.getItem('rg_intro')) return; sessionStorage.setItem('rg_intro', '1'); } catch { return; }
    const v = mk('div', 'cine-intro', `<div class="plans">${['louange', 'priere', 'celebration'].map((n, k) => `<img src="${src(n, 's')}" alt="" style="--n:${k};object-position:${PHOTOS.find(p => p[0] === n)[2]}">`).join('')}</div><div class="titre"><span class="halo"></span><img src="icons/logo.png" alt=""><b>Réveil Spirituel</b></div>`);
    v.setAttribute('aria-hidden', 'true'); document.body.append(v); braises(v, 18);
    const fin = () => { if (v.classList.contains('sort')) return; v.classList.add('sort'); setTimeout(() => v.remove(), 750); };
    v.addEventListener('click', fin); setTimeout(fin, 3300);
  }
  return { roll, boutonPause, braises, visionneuse, pellicule, ouverture, calme, PHOTOS };
})();
