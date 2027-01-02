/* Revival Gestion — application de gestion des membres */
(() => {
'use strict';
const CFG = window.REVIVAL_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const plugin = name => { const C = window.Capacitor; if (!C) return null; if (C.Plugins && C.Plugins[name]) return C.Plugins[name]; try { return C.registerPlugin ? C.registerPlugin(name) : null; } catch { return null; } };

/* ---------- utilitaires ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const parseDay = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const daysSince = iso => iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : Infinity;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const fmtDay = s => { const d = parseDay(s); return d ? d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear() : ''; };
const fmtShort = s => { const d = parseDay(s); return d ? d.getDate() + ' ' + MOIS[d.getMonth()] : ''; };
const fmtLong = s => { const d = parseDay(s); return d ? JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()] : ''; };
const fmtTs = iso => { const d = new Date(iso); return d.getDate() + ' ' + MOIS[d.getMonth()] + ' ' + d.getFullYear() + ' · ' + pad(d.getHours()) + 'h' + pad(d.getMinutes()); };
const STATUTS = { nouveau: 'Nouveau venu', suivi: 'En suivi', integre: 'Intégré', inactif: 'Inactif' };
const TYPES = { appel: 'Appel', whatsapp: 'WhatsApp', sms: 'SMS', visite: 'Visite', culte: 'Présent au culte', anniversaire: "Vœux d'anniversaire" };
const ETAPES = [
  ['visite', '1ʳᵉ visite au culte'],
  ['appel', "Appel d'accueil"],
  ['cours', 'Cours des nouveaux'],
  ['bapteme', 'Baptême'],
  ['cellule', 'Cellule de maison'],
  ['service', 'Service / département'],
];
const ICON = {
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  sms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
};

/* ---------- état ---------- */
const S = {
  session: null, me: null, settings: { eglise: 'Réveil spirituel', indic: '225', jours: 7, seuil_absences: 3, salut: '', anniv: '', msg_evang: '', cle_formulaire: '' },
  membres: [], evangelisation: [], eFilter: 'tous', curEv: null, editingEv: null, progImg: null, profiles: [], finances: [], fiFilter: 'tous', fiMois: null, curFin: null, editingFin: null, fiType: 'entree', cellules: [], programmes: [], envois: [], cultes: [], presences: [],
  loaded: false, filter: 'tous', sFilter: 'tous', curMember: null, curProg: null, curCell: null,
  editingId: null, editingProg: null, editingCell: null, confirmFn: null, cultDate: today(), afterContact: null,
};

const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3000); };
const banner = msg => { $('banner').textContent = msg || ''; };
const prenom = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[p.length - 1] : p[0] || ''; };
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
const intl = tel => {
  let d = String(tel || '').trim(); const plus = d.startsWith('+') || d.startsWith('00');
  d = d.replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (plus) return d;
  const ind = String(S.settings.indic || '').replace(/\D/g, '');
  if (ind && d.startsWith(ind) && d.length > 10) return d; return ind + d;
};
const waLink = (tel, msg) => 'https://wa.me/' + intl(tel) + (msg ? '?text=' + encodeURIComponent(msg) : '');
const telLink = tel => 'tel:+' + intl(tel);
const smsLink = (tel, msg) => 'sms:+' + intl(tel) + (msg ? '?body=' + encodeURIComponent(msg) : '');
const fill = (tpl, m, p) => String(tpl || '')
  .replace(/\{prenom\}/g, prenom(m?.nom)).replace(/\{nom\}/g, m?.nom || '')
  .replace(/\{titre\}/g, p?.titre || '').replace(/\{date\}/g, p ? fmtLong(p.date) : '')
  .replace(/\{heure\}/g, p?.heure ? String(p.heure).slice(0, 5).replace(':', 'h') : '').replace(/\{lieu\}/g, p?.lieu || '');
const copy = async (txt, ok) => {
  try { await navigator.clipboard.writeText(txt); toast(ok); }
  catch { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast(ok); } catch { toast('Copie impossible'); } ta.remove(); }
};
const err = (e, fallback) => { console.error(e); toast(e?.message?.includes('duplicate') ? 'Ce numéro existe déjà dans l\'annuaire' : (fallback || 'Erreur : ') + (e?.message || '')); };
const byName = (a, b) => String(a.nom).localeCompare(String(b.nom), 'fr');
const profName = id => S.profiles.find(p => p.id === id)?.nom || '';
const cellName = id => S.cellules.find(c => c.id === id)?.nom || '';
const isAdmin = () => S.me?.role === 'admin';
const isTres = () => S.me?.role === 'tresorier';
const voitFinances = () => isAdmin() || isTres();
const ROLES = { admin: 'Administrateur', tresorier: 'Trésorerie', membre: 'Équipe' };
const lastContact = m => m.dernier_contact || m.cree_le;
const needsFollow = m => m.statut !== 'inactif' && m.statut !== 'integre' && daysSince(lastContact(m)) >= Number(S.settings.jours || 7);
const noContact48 = m => m.statut === 'nouveau' && !m.dernier_contact && daysSince(m.cree_le) >= 2;

function openExt(url) {
  if (NATIVE || url.startsWith('tel:') || url.startsWith('sms:')) { window.location.href = url; return; }
  const w = window.open(url, '_blank', 'noopener'); if (!w) window.location.href = url;
}

/* ---------- statistiques ---------- */
function stepDone(m, k) {
  const p = m.parcours || [];
  if (k === 'visite') return true;
  if (k === 'appel') return p.includes('appel') || !!m.dernier_contact;
  if (k === 'bapteme') return !!m.baptise || p.includes('bapteme');
  if (k === 'cellule') return !!m.cellule_id || p.includes('cellule');
  return p.includes(k);
}
function recentCultes(n) { return [...S.cultes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, n); }
function presentSet(date) { return new Set(S.presences.filter(p => p.culte_date === date).map(p => p.membre_id)); }
function absentees() {
  const n = Number(S.settings.seuil_absences || 3); const cs = recentCultes(n);
  if (cs.length < n) return [];
  const oldest = cs[cs.length - 1].date; const present = new Set(S.presences.filter(p => cs.some(c => c.date === p.culte_date)).map(p => p.membre_id));
  const everPresent = new Set(S.presences.map(p => p.membre_id));
  return S.membres.filter(m => m.statut !== 'inactif' && !present.has(m.id) && everPresent.has(m.id) && String(m.premiere_visite || m.cree_le).slice(0, 10) < oldest);
}
function birthdays(days) {
  const t = parseDay(today()); const out = [];
  for (const m of S.membres) {
    if (!m.naissance) continue; const b = parseDay(m.naissance);
    let next = new Date(t.getFullYear(), b.getMonth(), b.getDate()); if (next < t) next = new Date(t.getFullYear() + 1, b.getMonth(), b.getDate());
    const diff = Math.round((next - t) / 864e5); if (diff <= days) out.push({ m, diff, age: next.getFullYear() - b.getFullYear() });
  }
  return out.sort((a, b) => a.diff - b.diff);
}

/* ---------- navigation ---------- */
const VIEWS = ['accueil', 'membres', 'culte', 'evangelisation', 'programmes', 'suivi', 'cellules', 'equipe', 'formulaire', 'finances'];
function route() {
  let v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'accueil';
  if (v === 'finances' && !voitFinances()) v = 'accueil';
  VIEWS.forEach(x => $('v-' + x).classList.toggle('on', x === v));
  document.querySelectorAll('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  $('fab').hidden = !['accueil', 'membres', 'suivi', 'evangelisation'].includes(v);
  if (v === 'formulaire') renderForm();
  entrer(v);
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
/* joue l'animation d'entrée d'un onglet, une seule fois */
function entrer(v) {
  const el = $('v-' + v); el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  clearTimeout(entrer.t); entrer.t = setTimeout(() => document.querySelectorAll('.view.enter').forEach(x => x.classList.remove('enter')), 1300);
}
/* chiffre qui défile jusqu'à sa valeur, seulement quand elle change */
function compte(id, n, suf = '') {
  const el = $(id); if (el._n === n) return; const de = el._n || 0; el._n = n; cancelAnimationFrame(el._r);
  if (Cine.calme || !S.loaded || document.hidden) { el.textContent = n + suf; return; }
  const t0 = performance.now(); const pas = t => { const p = Math.min(1, Math.max(0, (t - t0) / 1100)); el.textContent = Math.round(de + (n - de) * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) el._r = requestAnimationFrame(pas); };
  el._r = requestAnimationFrame(pas);
}

/* ---------- feuilles ---------- */
const open = id => { $(id).classList.add('on'); document.body.style.overflow = 'hidden'; };
const close = id => { $(id).classList.remove('on'); if (!document.querySelector('.sheet-bg.on')) document.body.style.overflow = ''; };
document.querySelectorAll('.sheet-bg').forEach(bg => bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(bg.id); }));
addEventListener('keydown', e => { if (e.key === 'Escape') { const s = [...document.querySelectorAll('.sheet-bg.on')].pop(); if (s) close(s.id); } });
const ask = (txt, fn, label) => { $('kText').textContent = txt; $('kYes').textContent = label || 'Oui, confirmer'; S.confirmFn = fn; open('shConfirm'); };
$('kYes').addEventListener('click', async () => { close('shConfirm'); const f = S.confirmFn; S.confirmFn = null; if (f) await f(); });

/* ---------- rendu ---------- */
function tagsOf(m) {
  return (m.baptise ? '<span class="tag ok">Baptisé</span>' : '<span class="tag">Non baptisé</span>') +
    (m.statut === 'nouveau' ? '<span class="tag new">Nouveau</span>' : '') +
    (m.source === 'formulaire' && m.statut === 'nouveau' ? '<span class="tag">QR</span>' : '');
}
function personRow(m, o = {}) {
  const sub = o.sub ?? [m.quartier, m.tel].filter(Boolean).map(esc).join(' · ');
  const msg = o.msg ?? fill(S.settings.salut, m);
  return `<div class="person"><button class="av" data-open="${esc(m.id)}" aria-label="Voir ${esc(m.nom)}">${esc(initials(m.nom))}</button>
  <button class="who" data-open="${esc(m.id)}"><b>${esc(m.nom)}</b><span>${sub}</span><br>${o.tags ?? tagsOf(m)}</button>
  <div class="acts"><button class="act" data-call="${esc(m.id)}" aria-label="Appeler ${esc(m.nom)}">${ICON.tel}</button>
  <button class="act wa" data-wa="${esc(m.id)}" data-msg="${esc(msg)}" data-kind="${esc(o.kind || 'whatsapp')}" aria-label="WhatsApp ${esc(m.nom)}">${ICON.wa}</button></div></div>`;
}
function bars(el, entries, empty) {
  const max = Math.max(1, ...entries.map(e => e[1]));
  el.innerHTML = entries.length ? entries.map(([k, v, lab]) => `<div class="row"><span title="${esc(k)}">${esc(k)}</span><div class="track"><div class="fill" style="width:${v / max * 100}%"></div></div><span>${esc(lab ?? v)}</span></div>`).join('') : `<p class="empty">${esc(empty || 'Pas encore de données')}</p>`;
}

function renderHeader() {
  $('hSub').textContent = S.settings.eglise || 'Réveil spirituel';
  $('menuUser').textContent = S.me ? `Connecté : ${S.me.nom || ''}${isAdmin() ? ' · administrateur' : isTres() ? ' · trésorerie' : ''}` : '';
  $('mFin').hidden = !voitFinances();
}

function renderHome() {
  const ms = S.membres, n = ms.length;
  compte('sTotal', n);
  compte('sNew', ms.filter(m => daysSince(m.cree_le) <= 30).length);
  if (n) compte('sBapt', Math.round(ms.filter(m => m.baptise).length / n * 100), ' %'); else { $('sBapt').textContent = '–'; $('sBapt')._n = null; }
  const rel = ms.filter(needsFollow).length; compte('sRel', rel);
  $('dotSuivi').hidden = !rel; $('dotSuivi').textContent = rel > 99 ? '99+' : rel;

  let html = '';
  const late = ms.filter(noContact48);
  if (late.length) html += `<section class="card alert"><h2>Nouveaux pas encore appelés (48 h) <span class="n">${late.length}</span></h2><div class="list">${late.slice(0, 6).map(m => personRow(m, { sub: esc(m.parrain ? 'Parrain : ' + profName(m.parrain) : 'Sans parrain') + ' · arrivé le ' + esc(fmtShort(m.cree_le)) })).join('')}</div>${late.length > 6 ? '<p class="note"><a href="#suivi">Voir tout</a></p>' : ''}</section>`;
  const mine = ms.filter(m => m.parrain === S.me?.id && needsFollow(m));
  if (mine.length) html += `<section class="card"><h2>Mes filleuls à appeler <span class="n">${mine.length}</span></h2><div class="list">${mine.slice(0, 5).map(m => personRow(m)).join('')}</div></section>`;
  const abs = absentees();
  if (abs.length) html += `<section class="card alert"><h2>Absents ${esc(S.settings.seuil_absences)} cultes de suite <span class="n">${abs.length}</span></h2><div class="list">${abs.slice(0, 6).map(m => personRow(m, { msg: `Bonjour ${prenom(m.nom)}, vous nous avez manqué ces derniers dimanches ! Nous espérons que tout va bien pour vous. Nous prions pour vous. Que Dieu vous garde.` })).join('')}</div></section>`;
  const bd = birthdays(7);
  if (bd.length) html += `<section class="card"><h2>Anniversaires de la semaine <span class="n">${bd.length}</span></h2><div class="list">${bd.map(({ m, diff, age }) => personRow(m, { kind: 'anniversaire', msg: fill(S.settings.anniv, m), sub: (diff === 0 ? "<b style='color:var(--fireInk)'>Aujourd'hui</b>" : diff === 1 ? 'Demain' : 'Dans ' + diff + ' jours') + ' · ' + age + ' ans', tags: '' })).join('')}</div></section>`;
  const mois = today().slice(0, 7), evm = S.evangelisation.filter(x => String(x.date_contact).startsWith(mois));
  if (S.evangelisation.length) html += `<section class="card"><h2>Évangélisation ce mois <span class="n">${evm.length}</span></h2><p class="note" style="margin:0 0 10px">${evm.length} personne${evm.length > 1 ? 's' : ''} rencontrée${evm.length > 1 ? 's' : ''} · ${evm.filter(x => x.converti).length} conversion${evm.filter(x => x.converti).length > 1 ? 's' : ''} · ${S.evangelisation.filter(x => x.statut === 'a_suivre').length} à suivre au total</p><a class="btn sm alt" href="#evangelisation">Ouvrir l'évangélisation</a></section>`;
  if (voitFinances()) html = finHome() + html;
  $('homeAlerts').innerHTML = html;

  const up = S.programmes.filter(p => p.date >= today()).sort((a, b) => (a.date + (a.heure || '')).localeCompare(b.date + (b.heure || '')))[0];
  const h = new Date().getHours(); $('bBonjour').textContent = (h < 18 ? 'Bonjour ' : 'Bonsoir ') + prenom(S.me?.nom); $('bInfo').textContent = S.settings.eglise || 'Réveil spirituel';
  $('bProg').hidden = !up;
  if (up) { const j = Math.round((parseDay(up.date) - parseDay(today())) / 864e5); $('bProg').textContent = (j === 0 ? "Aujourd'hui" : j === 1 ? 'Demain' : 'Dans ' + j + ' jours') + ' : ' + up.titre; }
  $('nextProg').innerHTML = up ? `<section class="card next">${up.image_url ? `<img class="affiche" src="${esc(up.image_url)}" alt="Affiche" loading="lazy">` : ''}<div class="meta">Prochain programme · ${esc(fmtLong(up.date))}${up.heure ? ' à ' + esc(String(up.heure).slice(0, 5).replace(':', 'h')) : ''}</div><h3>${esc(up.titre)}</h3><div class="meta">${esc(up.lieu || '')}</div><div class="row-btns" style="margin-top:12px"><button class="btn fire sm" data-diff="${esc(up.id)}">Lancer la diffusion · ${sentCount(up)}/${targets(up).length}</button></div></section>`
    : `<section class="card"><h2>Aucun programme à venir</h2><p class="note" style="margin-bottom:10px">Créez un programme pour prévenir tous les membres par WhatsApp.</p><a class="btn sm" href="#programmes">Créer un programme</a></section>`;

  const rec = [...ms].sort((a, b) => String(b.cree_le).localeCompare(String(a.cree_le))).slice(0, 5);
  $('recent').innerHTML = rec.length ? rec.map(m => personRow(m, { sub: esc(m.quartier || '') + (m.premiere_visite ? ' · venu le ' + esc(fmtShort(m.premiere_visite)) : '') })).join('') : `<p class="empty">${S.loaded ? 'Aucune personne enregistrée. Touchez + pour ajouter le premier nouveau venu.' : 'Chargement…'}</p>`;
  const act = ms.filter(m => m.statut !== 'inactif');
  bars($('funnel'), ETAPES.map(([k, l]) => [l, act.filter(m => stepDone(m, k)).length]));
  const q = {}; ms.forEach(m => { const k = (m.quartier || 'Non renseigné').trim(); q[k] = (q[k] || 0) + 1; });
  bars($('barsQ'), Object.entries(q).sort((a, b) => b[1] - a[1]).slice(0, 10));
  bars($('barsC'), recentCultes(6).reverse().map(c => [fmtShort(c.date), S.presences.filter(p => p.culte_date === c.date).length]), 'Aucun culte pointé. Utilisez l\'onglet Culte.');
}

const FILTERS = [['tous', 'Tous'], ['mes', 'Mes filleuls'], ['nouveau', 'Nouveaux'], ['suivi', 'En suivi'], ['integre', 'Intégrés'], ['nonbapt', 'Non baptisés'], ['bapt', 'Baptisés'], ['sansparrain', 'Sans parrain'], ['sanscellule', 'Sans cellule'], ['inactif', 'Inactifs']];
function matchFilter(m, f) {
  switch (f) {
    case 'tous': return true; case 'bapt': return !!m.baptise; case 'nonbapt': return !m.baptise;
    case 'mes': return m.parrain === S.me?.id; case 'sansparrain': return !m.parrain && m.statut !== 'inactif';
    case 'sanscellule': return !m.cellule_id && m.statut !== 'inactif';
    default: return (m.statut || 'nouveau') === f;
  }
}
function filteredMembers() {
  const q = $('q').value.trim().toLowerCase(), qd = q.replace(/\D/g, ''), fq = $('fQuartier').value, fc = $('fCellule').value;
  return S.membres.filter(m => matchFilter(m, S.filter) && (!fq || (m.quartier || '').trim() === fq) && (!fc || m.cellule_id === fc) &&
    (!q || String(m.nom).toLowerCase().includes(q) || String(m.quartier || '').toLowerCase().includes(q) || (qd.length > 2 && String(m.tel).replace(/\D/g, '').includes(qd)))).sort(byName);
}
function renderSelects() {
  const qs = [...new Set(S.membres.map(m => (m.quartier || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const sq = $('fQuartier'), cq = sq.value;
  sq.innerHTML = '<option value="">Tous quartiers</option>' + qs.map(q => `<option${q === cq ? ' selected' : ''}>${esc(q)}</option>`).join('');
  $('dlQuartiers').innerHTML = qs.map(q => `<option value="${esc(q)}">`).join('');
  const sc = $('fCellule'), cc = sc.value; const cells = [...S.cellules].sort(byName);
  sc.innerHTML = '<option value="">Toutes cellules</option>' + cells.map(c => `<option value="${esc(c.id)}"${c.id === cc ? ' selected' : ''}>${esc(c.nom)}</option>`).join('');
  const team = S.profiles.filter(p => p.approuve).sort(byName);
  const pOpts = '<option value="">— Aucun —</option>' + team.map(p => `<option value="${esc(p.id)}">${esc(p.nom || 'Sans nom')}</option>`).join('');
  const cOpts = '<option value="">— Aucune —</option>' + cells.map(c => `<option value="${esc(c.id)}">${esc(c.nom)}${c.quartier ? ' (' + esc(c.quartier) + ')' : ''}</option>`).join('');
  for (const id of ['mParrain', 'dParrain', 'clResp', 'evPar']) { const el = $(id), v = el.value; el.innerHTML = pOpts; el.value = v; }
  for (const id of ['mCellule', 'dCellule']) { const el = $(id), v = el.value; el.innerHTML = cOpts; el.value = v; }
  $('pCible').innerHTML = [['tous', 'Tous les membres actifs'], ['nouveau', 'Nouveaux venus'], ['suivi', 'En suivi'], ['integre', 'Intégrés'], ['nonbapt', 'Non baptisés'], ['bapt', 'Baptisés']]
    .map(([k, l]) => `<option value="${k}">${l}</option>`).join('') + cells.map(c => `<option value="cell:${esc(c.id)}">Cellule ${esc(c.nom)}</option>`).join('');
}
function renderMembers() {
  $('chips').innerHTML = FILTERS.map(([k, l]) => `<button class="chip${k === S.filter ? ' on' : ''}" data-f="${k}">${l}</button>`).join('');
  const list = filteredMembers();
  $('count').textContent = list.length + ' personne' + (list.length > 1 ? 's' : '');
  $('members').innerHTML = list.length ? list.slice(0, 400).map(m => personRow(m, { sub: [m.quartier, m.tel, cellName(m.cellule_id)].filter(Boolean).map(esc).join(' · ') })).join('') + (list.length > 400 ? '<p class="note">Affinez la recherche pour voir les autres.</p>' : '') : `<p class="empty">${S.loaded ? 'Personne ne correspond.' : 'Chargement…'}</p>`;
}
function renderSuivi() {
  const F = [['tous', 'Tous'], ['mes', 'Mes filleuls'], ['nouveau', 'Nouveaux'], ['48h', 'Pas appelés (48 h)'], ['absents', 'Absents']];
  $('sChips').innerHTML = F.map(([k, l]) => `<button class="chip${k === S.sFilter ? ' on' : ''}" data-sf="${k}">${l}</button>`).join('');
  let list;
  if (S.sFilter === 'absents') list = absentees();
  else if (S.sFilter === '48h') list = S.membres.filter(noContact48);
  else list = S.membres.filter(needsFollow).filter(m => S.sFilter === 'tous' || (S.sFilter === 'mes' ? m.parrain === S.me?.id : m.statut === S.sFilter));
  list.sort((a, b) => (a.statut === 'nouveau' ? 0 : 1) - (b.statut === 'nouveau' ? 0 : 1) || String(lastContact(a)).localeCompare(String(lastContact(b))));
  $('relInfo').textContent = S.sFilter === 'absents' ? `Absents aux ${S.settings.seuil_absences} derniers cultes pointés` : S.sFilter === '48h' ? 'Nouveaux venus jamais contactés depuis 2 jours ou plus' : `Sans contact depuis ${S.settings.jours} jours et plus · ${list.length} personne${list.length > 1 ? 's' : ''}`;
  $('relance').innerHTML = list.length ? list.map(m => personRow(m, { sub: esc(m.quartier || '') + ' · ' + (m.dernier_contact ? 'contact il y a ' + daysSince(m.dernier_contact) + ' j' : 'jamais contacté') + (m.parrain ? ' · ' + esc(profName(m.parrain)) : '') })).join('') : `<p class="empty">${S.loaded ? 'Personne à relancer ici. Gloire à Dieu !' : 'Chargement…'}</p>`;
}

function targets(p) {
  const c = p.cible || 'tous';
  return S.membres.filter(m => m.statut !== 'inactif' && (c === 'tous' ? true : c.startsWith('cell:') ? m.cellule_id === c.slice(5) : matchFilter(m, c))).sort(byName);
}
const sentMap = pid => { const o = {}; S.envois.filter(e => e.programme_id === pid).forEach(e => o[e.membre_id] = e.le); return o; };
const sentCount = p => { const s = sentMap(p.id); return targets(p).filter(m => s[m.id]).length; };
function renderProgs() {
  const t = today();
  const up = S.programmes.filter(p => p.date >= t).sort((a, b) => a.date.localeCompare(b.date));
  const past = S.programmes.filter(p => p.date < t).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const card = p => { const n = targets(p).length, s = sentCount(p);
    return `<button class="prog" data-diff="${esc(p.id)}"><div class="d">${esc(fmtLong(p.date))}${p.heure ? ' · ' + esc(String(p.heure).slice(0, 5).replace(':', 'h')) : ''}</div><h3>${esc(p.titre)}</h3>${p.image_url ? `<img class="affiche" src="${esc(p.image_url)}" alt="Affiche" loading="lazy">` : ''}<span class="note">${esc(p.lieu || '')} · ${s}/${n} prévenus</span><div class="meter"><i style="width:${n ? s / n * 100 : 0}%"></i></div></button>`; };
  $('progs').innerHTML = (up.length ? up.map(card).join('') : `<p class="empty">${S.loaded ? 'Aucun programme à venir.' : 'Chargement…'}</p>`) +
    (past.length ? '<h3 style="font-size:16px;margin:18px 0 8px;color:var(--mute)">Passés</h3>' + past.map(card).join('') : '');
}

function renderCulte() {
  $('cDate').value = S.cultDate;
  const c = S.cultes.find(x => x.date === S.cultDate); $('cLib').value = c?.libelle || '';
  const pres = presentSet(S.cultDate);
  const q = $('cq').value.trim().toLowerCase();
  const list = S.membres.filter(m => m.statut !== 'inactif' && (!q || String(m.nom).toLowerCase().includes(q) || String(m.quartier || '').toLowerCase().includes(q))).sort(byName);
  $('cCount').textContent = pres.size + ' présent' + (pres.size > 1 ? 's' : '') + ' · ' + fmtLong(S.cultDate);
  $('cList').innerHTML = list.length ? list.map(m => `<button class="check${pres.has(m.id) ? ' on' : ''}" data-pres="${esc(m.id)}" aria-pressed="${pres.has(m.id)}"><span class="box">${pres.has(m.id) ? '✓' : ''}</span><span class="who"><b>${esc(m.nom)}</b><span>${esc(m.quartier || '')}${m.statut === 'nouveau' ? ' · nouveau' : ''}</span></span></button>`).join('') : `<p class="empty">${S.loaded ? 'Aucun membre. Ajoutez les nouveaux venus avec le bouton ci-dessus.' : 'Chargement…'}</p>`;
}

function renderCells() {
  const cells = [...S.cellules].sort(byName);
  $('cells').innerHTML = cells.length ? cells.map(c => { const n = S.membres.filter(m => m.cellule_id === c.id && m.statut !== 'inactif').length;
    return `<button class="prog" data-cell="${esc(c.id)}"><div class="d">${esc(c.quartier || 'Quartier non précisé')}${c.jour ? ' · ' + esc(c.jour) : ''}</div><h3>${esc(c.nom)}</h3><span class="note">${n} membre${n > 1 ? 's' : ''}${c.responsable ? ' · Responsable : ' + esc(profName(c.responsable)) : ''}${c.lieu ? ' · ' + esc(c.lieu) : ''}</span></button>`; }).join('') : '<p class="empty">Aucune cellule. Créez-en une par quartier pour suivre les membres de près.</p>';
  const q = {}; S.membres.filter(m => !m.cellule_id && m.statut !== 'inactif').forEach(m => { const k = (m.quartier || 'Non renseigné').trim(); q[k] = (q[k] || 0) + 1; });
  bars($('noCell'), Object.entries(q).sort((a, b) => b[1] - a[1]).slice(0, 12), 'Tout le monde a une cellule.');
}

function renderTeam() {
  $('btnNewUser').hidden = !isAdmin();
  const list = [...S.profiles].sort(byName);
  $('team').innerHTML = list.map(p => { const f = S.membres.filter(m => m.parrain === p.id).length;
    return `<div class="person"><div class="av">${esc(initials(p.nom))}</div><div class="who"><b>${esc(p.nom || 'Sans nom')}${p.id === S.me?.id ? ' (vous)' : ''}</b><span>${esc(p.telephone || '')} · ${f} filleul${f > 1 ? 's' : ''}</span><br><span class="tag${p.role === 'admin' ? ' ok' : ''}">${esc(ROLES[p.role] || 'Équipe')}</span>${p.approuve ? '' : '<span class="tag new">En attente</span>'}</div>
    ${isAdmin() && p.id !== S.me?.id ? `<div class="acts"><button class="act" data-uedit="${esc(p.id)}" aria-label="Gérer ${esc(p.nom)}">${ICON.note}</button></div>` : ''}</div>`; }).join('');
}

function renderDetail() {
  const m = S.membres.find(x => x.id === S.curMember); if (!m) { close('shDetail'); return; }
  $('dNom').textContent = m.nom;
  $('dTags').innerHTML = tagsOf(m) + `<span class="tag">${esc(STATUTS[m.statut || 'nouveau'])}</span>`;
  $('dActs').innerHTML = `<button class="btn sm" data-call="${esc(m.id)}">${ICON.tel} Appeler</button><button class="btn sm wa" data-wa="${esc(m.id)}" data-msg="${esc(fill(S.settings.salut, m))}">${ICON.wa} WhatsApp</button><button class="btn sm alt" data-sms="${esc(m.id)}">${ICON.sms} SMS</button><button class="btn sm alt" data-contact="${esc(m.id)}">${ICON.note} Noter</button>`;
  const cs = recentCultes(8); const pc = cs.filter(c => S.presences.some(p => p.culte_date === c.date && p.membre_id === m.id)).length;
  const rows = [['Téléphone', m.tel], ['Quartier', m.quartier], ['Sexe', m.sexe === 'F' ? 'Femme' : m.sexe === 'H' ? 'Homme' : ''], ['1ʳᵉ visite', fmtDay(m.premiere_visite)], ['Naissance', fmtDay(m.naissance)], ['Invité par', m.invite_par], ['Présence', cs.length ? `${pc} des ${cs.length} derniers cultes` : ''], ['Dernier contact', m.dernier_contact ? fmtTs(m.dernier_contact) : 'Jamais'], ['Notes', m.notes]].filter(r => r[1]);
  $('dInfo').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('dParrain').value = m.parrain || ''; $('dCellule').value = m.cellule_id || '';
  $('dSteps').innerHTML = ETAPES.map(([k, l]) => `<button class="step${stepDone(m, k) ? ' done' : ''}" data-step="${k}"><i>${stepDone(m, k) ? '✓' : ''}</i>${l}</button>`).join('');
  $('dBy').textContent = 'Enregistré le ' + fmtTs(m.cree_le) + (m.source === 'formulaire' ? ' via le formulaire d\'accueil' : m.cree_par ? ' par ' + (profName(m.cree_par) || 'un membre de l\'équipe') : '');
  loadHistory(m.id);
}
async function loadHistory(id) {
  const { data, error } = await sb.from('suivis').select('*').eq('membre_id', id).order('le', { ascending: false }).limit(100);
  if (S.curMember !== id) return;
  if (error) { $('dHist').innerHTML = '<li class="note">Historique indisponible.</li>'; return; }
  $('dHist').innerHTML = data.length ? data.map(s => `<li><b>${esc(TYPES[s.type] || s.type)}</b> <small>${esc(fmtTs(s.le))}${s.par ? ' · ' + esc(profName(s.par)) : ''}</small>${s.note ? '<br>' + esc(s.note) : ''}</li>`).join('') : '<li class="note">Aucun contact noté pour le moment.</li>';
}

function renderDiff() {
  const p = S.programmes.find(x => x.id === S.curProg); if (!p) { close('shDiff'); return; }
  const list = targets(p), env = sentMap(p.id), s = list.filter(m => env[m.id]).length;
  $('xTitle').textContent = p.titre;
  const img = p.image_url || ''; $('xImg').hidden = !img; if (img && $('xImg').src !== img) $('xImg').src = img;
  $('xShare').hidden = !img; $('xLinkWrap').hidden = !img; $('xShareHint').hidden = !img;
  $('xMeta').textContent = fmtLong(p.date) + (p.heure ? ' à ' + String(p.heure).slice(0, 5).replace(':', 'h') : '') + (p.lieu ? ' · ' + p.lieu : '');
  $('xMeter').style.width = (list.length ? s / list.length * 100 : 0) + '%';
  $('xCount').textContent = `${s} sur ${list.length} personnes prévenues`;
  $('xList').innerHTML = list.length ? list.map(m => `<div class="person${env[m.id] ? ' sent' : ''}"><div class="av">${esc(initials(m.nom))}</div><div class="who"><b>${esc(m.nom)}</b><span>${env[m.id] ? 'Envoyé · ' + esc(fmtTs(env[m.id])) : esc(m.tel)}</span></div><div class="acts"><button class="act" data-call="${esc(m.id)}" data-send="${esc(m.id)}" aria-label="Appeler ${esc(m.nom)}">${ICON.tel}</button><button class="act wa" data-send="${esc(m.id)}" data-sendwa="${esc(m.id)}" aria-label="Envoyer à ${esc(m.nom)}">${ICON.wa}</button></div></div>`).join('') : '<p class="empty">Aucun destinataire pour ce choix.</p>';
  const nxt = list.find(m => !env[m.id]); $('xNext').hidden = !nxt;
  if (nxt) $('xNext').innerHTML = ICON.wa + ' Envoyer à ' + esc(prenom(nxt.nom)) + ' →';
}

function renderCellView() {
  const c = S.cellules.find(x => x.id === S.curCell); if (!c) { close('shCellView'); return; }
  $('cvTitle').textContent = c.nom;
  $('cvMeta').textContent = [c.quartier, c.jour, c.lieu, c.responsable ? 'Responsable : ' + profName(c.responsable) : ''].filter(Boolean).join(' · ');
  const ms = S.membres.filter(m => m.cellule_id === c.id).sort(byName);
  $('cvList').innerHTML = ms.length ? ms.map(m => personRow(m)).join('') : '<p class="empty">Aucun membre dans cette cellule.</p>';
  const sug = c.quartier ? S.membres.filter(m => !m.cellule_id && m.statut !== 'inactif' && (m.quartier || '').trim().toLowerCase() === c.quartier.trim().toLowerCase()).sort(byName) : [];
  $('cvSugT').hidden = !sug.length;
  $('cvSug').innerHTML = sug.map(m => `<div class="person"><div class="av">${esc(initials(m.nom))}</div><div class="who"><b>${esc(m.nom)}</b><span>${esc(m.tel)}</span></div><button class="btn sm" data-addcell="${esc(m.id)}">Ajouter</button></div>`).join('');
}

function renderForm() {
  const isA = isAdmin(); $('qrReset').hidden = !isA;
  const cle = S.settings.cle_formulaire;
  if (!cle) { $('qrBox').innerHTML = '<p class="empty">Chargement…</p>'; return; }
  const url = CFG.siteUrl.replace(/\/?$/, '/') + 'accueil.html#' + cle;
  $('qrLink').textContent = url;
  try { const qr = qrcode(0, 'M'); qr.addData(url); qr.make(); $('qrBox').innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); }
  catch { $('qrBox').innerHTML = '<p class="empty">QR code indisponible</p>'; }
}

function renderAll() {
  renderHeader(); renderSelects(); renderHome(); renderMembers(); renderSuivi(); renderProgs(); renderCulte(); renderCells(); renderTeam(); renderEvang(); renderFin();
  if ($('v-formulaire').classList.contains('on')) renderForm();
  if ($('shDetail').classList.contains('on')) renderDetail();
  if ($('shDiff').classList.contains('on')) renderDiff();
  if ($('shCellView').classList.contains('on')) renderCellView();
  if ($('shEvD').classList.contains('on')) renderEvDetail();
  if ($('shFinD').classList.contains('on')) renderFinDetail();
  scheduleNotif();
}
let rT = null; const renderSoon = () => { clearTimeout(rT); rT = setTimeout(renderAll, 60); };

/* ---------- chargement des données ---------- */
const TABLES = {
  membres: () => sb.from('membres').select('*').order('nom').limit(5000),
  profiles: () => sb.from('profiles').select('*'),
  cellules: () => sb.from('cellules').select('*'),
  programmes: () => sb.from('programmes').select('*').order('date', { ascending: false }).limit(200),
  envois: () => sb.from('envois').select('programme_id,membre_id,le').limit(20000),
  cultes: () => sb.from('cultes').select('*').order('date', { ascending: false }).limit(60),
  evangelisation: () => sb.from('evangelisation').select('*').order('date_contact', { ascending: false }).limit(10000),
  finances: async () => { // par pages de 1000 : le solde doit compter toutes les opérations
    const all = []; if (!voitFinances()) return { data: all };
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb.from('finances').select('*').order('date', { ascending: false }).order('cree_le', { ascending: false }).order('id').range(i, i + 999);
      if (error) return { error }; all.push(...data); if (data.length < 1000) return { data: all };
    }
  },
  presences: () => sb.from('presences').select('culte_date,membre_id').gte('culte_date', ymd(new Date(Date.now() - 400 * 864e5))).limit(50000),
};
async function load(t) {
  const { data, error } = await TABLES[t]();
  if (error) { console.error(t, error); banner('Connexion difficile au serveur. Les données affichées peuvent être anciennes.'); return; }
  S[t] = data;
  if (t === 'profiles') { const me = data.find(p => p.id === S.session?.user?.id); if (me) { const avant = S.me?.role; S.me = me; if (S.loaded && avant !== me.role) { await load('finances'); route(); } } }
}
async function loadSettings() { const { data } = await sb.from('parametres').select('*').eq('id', 1).maybeSingle(); if (data) S.settings = data; }
async function loadAll() {
  await Promise.all([loadSettings(), ...Object.keys(TABLES).map(load)]);
  S.loaded = true; banner(''); renderAll();
}
let channel = null; const pending = new Set(); let pT = null;
function subscribe() {
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('revival');
  for (const t of [...Object.keys(TABLES), 'parametres', 'suivis']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => {
      pending.add(t); clearTimeout(pT);
      pT = setTimeout(async () => { const ts = [...pending]; pending.clear();
        await Promise.all(ts.map(x => x === 'parametres' ? loadSettings() : x === 'suivis' ? (S.curMember ? loadHistory(S.curMember) : null) : load(x)));
        renderAll(); }, 300);
    });
  }
  channel.subscribe();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.session && S.loaded) loadAll(); });

/* ---------- actions membres ---------- */
async function addContact(id, type, note, statut) {
  const m = S.membres.find(x => x.id === id); if (!m) return;
  const { error } = await sb.from('suivis').insert({ membre_id: id, type, note: note || '', par: S.me?.id });
  if (error) return err(error);
  const patch = {};
  if (statut) patch.statut = statut; else if ((m.statut || 'nouveau') === 'nouveau' && ['appel', 'visite'].includes(type)) patch.statut = 'suivi';
  if (['appel', 'whatsapp', 'visite', 'sms'].includes(type) && !(m.parcours || []).includes('appel')) patch.parcours = [...(m.parcours || []), 'appel'];
  if (Object.keys(patch).length) { patch.maj_le = new Date().toISOString(); const { error: e2 } = await sb.from('membres').update(patch).eq('id', id); if (e2) return err(e2); }
  await load('membres'); renderAll();
}
function askContact(id, type) {
  S.curMember = id; $('cType').value = type; $('cNote').value = ''; $('cStatut').value = '';
  $('cTitle').textContent = 'Comment s\'est passé le contact ?'; open('shContact');
}
function memberAction(id, kind, msg) {
  const m = S.membres.find(x => x.id === id); if (!m) return;
  if (kind === 'call') openExt(telLink(m.tel));
  else if (kind === 'sms') openExt(smsLink(m.tel, fill(S.settings.salut, m)));
  else openExt(waLink(m.tel, msg));
  S.afterContact = { id, type: kind === 'call' ? 'appel' : kind === 'sms' ? 'sms' : (msg && msg === fill(S.settings.anniv, m) ? 'anniversaire' : 'whatsapp'), at: Date.now() };
  if (!NATIVE && kind !== 'call' && kind !== 'sms') setTimeout(() => maybeAskContact(), 900);
}
function maybeAskContact() {
  const a = S.afterContact; if (!a || Date.now() - a.at > 30 * 60e3) return; S.afterContact = null; askContact(a.id, a.type);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(maybeAskContact, 400); });

document.addEventListener('click', e => {
  const t = e.target;
  const sendwa = t.closest('[data-sendwa]'); if (sendwa) { sendTo(sendwa.dataset.sendwa); return; }
  const send = t.closest('[data-send]'); if (send && send.dataset.call) { markSent(send.dataset.send); openExt(telLink(S.membres.find(m => m.id === send.dataset.call)?.tel)); return; }
  const o = t.closest('[data-open]'); if (o) { S.curMember = o.dataset.open; renderDetail(); open('shDetail'); return; }
  const call = t.closest('[data-call]'); if (call) { memberAction(call.dataset.call, 'call'); return; }
  const wa = t.closest('[data-wa]'); if (wa) { memberAction(wa.dataset.wa, 'wa', wa.dataset.msg); return; }
  const sms = t.closest('[data-sms]'); if (sms) { memberAction(sms.dataset.sms, 'sms'); return; }
  const f = t.closest('[data-f]'); if (f) { S.filter = f.dataset.f; renderMembers(); return; }
  const sf = t.closest('[data-sf]'); if (sf) { S.sFilter = sf.dataset.sf; renderSuivi(); return; }
  const d = t.closest('[data-diff]'); if (d) { S.curProg = d.dataset.diff; renderDiff(); open('shDiff'); return; }
  const c = t.closest('[data-contact]'); if (c) { S.curMember = c.dataset.contact; $('cTitle').textContent = 'Noter un contact'; $('cType').value = 'appel'; $('cNote').value = ''; $('cStatut').value = ''; open('shContact'); return; }
  const st = t.closest('[data-step]'); if (st) { toggleStep(st.dataset.step); return; }
  const pr = t.closest('[data-pres]'); if (pr) { togglePresence(pr.dataset.pres, pr); return; }
  const cl = t.closest('[data-cell]'); if (cl) { S.curCell = cl.dataset.cell; renderCellView(); open('shCellView'); return; }
  const ac = t.closest('[data-addcell]'); if (ac) { setMember(ac.dataset.addcell, { cellule_id: S.curCell }); return; }
  const ue = t.closest('[data-uedit]'); if (ue) { manageUser(ue.dataset.uedit); return; }
  const ev = t.closest('[data-ev]'); if (ev) { S.curEv = ev.dataset.ev; renderEvDetail(); open('shEvD'); return; }
  const ec = t.closest('[data-evcall]'); if (ec) { const x = S.evangelisation.find(y => y.id === ec.dataset.evcall); if (x) openExt(telLink(x.tel)); return; }
  const ew = t.closest('[data-evwa]'); if (ew) { const x = S.evangelisation.find(y => y.id === ew.dataset.evwa); if (x) openExt(waLink(x.tel, fill(S.settings.msg_evang, x))); return; }
  const fn = t.closest('[data-finew]'); if (fn) { openFin(null, fn.dataset.finew); return; }
  const fo = t.closest('[data-fin]'); if (fo) { S.curFin = fo.dataset.fin; renderFinDetail(); open('shFinD'); return; }
  const fc = t.closest('[data-fif]'); if (fc) { S.fiFilter = fc.dataset.fif; renderFin(); return; }
  const ef = t.closest('[data-evf]'); if (ef) { S.eFilter = ef.dataset.evf; renderEvang(); return; }
  const et = t.closest('[data-evtog]'); if (et) { toggleEv(et.dataset.evtog); return; }
});

$('fContact').addEventListener('submit', async e => { e.preventDefault(); close('shContact'); await addContact(S.curMember, $('cType').value, $('cNote').value.trim(), $('cStatut').value); toast('Contact enregistré'); });

async function setMember(id, patch) {
  patch.maj_le = new Date().toISOString();
  const { error } = await sb.from('membres').update(patch).eq('id', id); if (error) return err(error);
  await load('membres'); renderAll(); toast('Fiche mise à jour');
}
$('dParrain').addEventListener('change', () => setMember(S.curMember, { parrain: $('dParrain').value || null }));
$('dCellule').addEventListener('change', () => { const v = $('dCellule').value || null; const m = S.membres.find(x => x.id === S.curMember); const p = new Set(m?.parcours || []); if (v) p.add('cellule'); setMember(S.curMember, { cellule_id: v, parcours: [...p] }); });
function toggleStep(k) {
  const m = S.membres.find(x => x.id === S.curMember); if (!m || k === 'visite') return;
  const p = new Set(m.parcours || []); const done = stepDone(m, k); const patch = {};
  if (done) { p.delete(k); if (k === 'bapteme') patch.baptise = false; if (k === 'cellule' && m.cellule_id) { toast('Retirez d\'abord la cellule ci-dessus'); return; } }
  else { p.add(k); if (k === 'bapteme') patch.baptise = true; }
  patch.parcours = [...p];
  if (!done && p.has('service') && p.has('cours') && (patch.baptise ?? m.baptise) && m.cellule_id && m.statut !== 'integre') patch.statut = 'integre';
  setMember(m.id, patch);
}

/* formulaire membre */
function openMember(m, extra = {}) {
  S.editingId = m?.id || null; $('mTitle').textContent = m ? 'Modifier la fiche' : 'Nouvelle personne';
  $('mNom').value = m?.nom || ''; $('mTel').value = m?.tel || ''; $('mQuartier').value = m?.quartier || '';
  (m?.baptise ? $('mBaptOui') : $('mBaptNon')).checked = true; $('mSexe').value = m?.sexe || '';
  $('mVisite').value = m?.premiere_visite || extra.visite || today(); $('mStatut').value = m?.statut || 'nouveau';
  $('mNaiss').value = m?.naissance || ''; $('mInvite').value = m?.invite_par || ''; $('mNotes').value = m?.notes || '';
  $('mParrain').value = m ? (m.parrain || '') : ''; $('mCellule').value = m?.cellule_id || '';
  S.markPresentOn = extra.present || null;
  open('shMember'); setTimeout(() => $('mNom').focus(), 80);
}
$('fab').addEventListener('click', () => location.hash === '#evangelisation' ? openEv(null) : openMember(null));
$('dEdit').addEventListener('click', () => { const m = S.membres.find(x => x.id === S.curMember); if (m) { close('shDetail'); openMember(m); } });
$('dDel').addEventListener('click', () => { const m = S.membres.find(x => x.id === S.curMember); if (m) ask(`Supprimer ${m.nom} de l'annuaire ? Son historique sera aussi supprimé.`, async () => {
  const { error } = await sb.from('membres').delete().eq('id', m.id); if (error) return err(error);
  close('shDetail'); await load('membres'); renderAll(); toast('Fiche supprimée'); }); });
$('fMember').addEventListener('submit', async e => {
  e.preventDefault();
  const nom = $('mNom').value.trim().replace(/\s+/g, ' '), tel = $('mTel').value.trim();
  if (!nom || tel.replace(/\D/g, '').length < 6) return toast('Nom et numéro valide obligatoires');
  const tn = intl(tel); const dup = S.membres.find(m => m.id !== S.editingId && m.tel_norm === tn);
  if (dup) return toast('Ce numéro existe déjà : ' + dup.nom);
  const bapt = $('mBaptOui').checked;
  const data = { nom, tel, tel_norm: tn, quartier: $('mQuartier').value.trim(), baptise: bapt, sexe: $('mSexe').value, premiere_visite: $('mVisite').value || null,
    statut: $('mStatut').value, naissance: $('mNaiss').value || null, invite_par: $('mInvite').value.trim(), notes: $('mNotes').value.trim(),
    parrain: $('mParrain').value || null, cellule_id: $('mCellule').value || null, maj_le: new Date().toISOString() };
  $('mSave').disabled = true;
  try {
    let id = S.editingId;
    if (id) { const { error } = await sb.from('membres').update(data).eq('id', id); if (error) throw error; }
    else {
      data.cree_par = S.me?.id; data.parcours = [...(bapt ? ['bapteme'] : []), ...(data.cellule_id ? ['cellule'] : [])];
      const { data: row, error } = await sb.from('membres').insert(data).select('id').single(); if (error) throw error; id = row.id;
      if (S.markPresentOn) await setPresence(id, S.markPresentOn, true);
    }
    close('shMember'); toast(S.editingId ? 'Fiche mise à jour' : nom + ' ajouté(e) — visible par toute l\'équipe'); $('fMember').reset();
    await load('membres'); renderAll();
  } catch (ex) { err(ex); } finally { $('mSave').disabled = false; }
});

$('q').addEventListener('input', renderMembers); $('fQuartier').addEventListener('change', renderMembers); $('fCellule').addEventListener('change', renderMembers);
$('btnCopyFiltered').addEventListener('click', () => { const l = filteredMembers(); if (!l.length) return toast('Aucun numéro'); copy(l.map(m => '+' + intl(m.tel)).join('\n'), l.length + ' numéros copiés'); });

/* ---------- culte / présences ---------- */
async function ensureCulte(date) {
  if (S.cultes.some(c => c.date === date)) return true;
  const { error } = await sb.from('cultes').upsert({ date, libelle: $('cLib').value.trim() || 'Culte' }); if (error) { err(error); return false; }
  S.cultes.push({ date, libelle: $('cLib').value.trim() || 'Culte' }); return true;
}
async function setPresence(id, date, on) {
  if (!(await ensureCulte(date))) return;
  if (on) { const { error } = await sb.from('presences').upsert({ culte_date: date, membre_id: id, par: S.me?.id }); if (error) return err(error); S.presences.push({ culte_date: date, membre_id: id }); }
  else { const { error } = await sb.from('presences').delete().eq('culte_date', date).eq('membre_id', id); if (error) return err(error); S.presences = S.presences.filter(p => !(p.culte_date === date && p.membre_id === id)); }
}
async function togglePresence(id, el) {
  const on = !el.classList.contains('on'); el.classList.toggle('on', on); el.querySelector('.box').textContent = on ? '✓' : ''; el.setAttribute('aria-pressed', on);
  await setPresence(id, S.cultDate, on);
  const n = presentSet(S.cultDate).size; $('cCount').textContent = n + ' présent' + (n > 1 ? 's' : '') + ' · ' + fmtLong(S.cultDate);
  renderHome();
}
$('cDate').addEventListener('change', () => { S.cultDate = $('cDate').value || today(); renderCulte(); });
$('cLib').addEventListener('change', async () => { if (S.cultes.some(c => c.date === S.cultDate)) { await sb.from('cultes').update({ libelle: $('cLib').value.trim() || 'Culte' }).eq('date', S.cultDate); } });
$('cq').addEventListener('input', renderCulte);
$('cNew').addEventListener('click', () => openMember(null, { visite: S.cultDate, present: S.cultDate }));

/* ---------- programmes / diffusion ---------- */
async function markSent(mid) {
  const p = S.programmes.find(x => x.id === S.curProg); if (!p) return; if (sentMap(p.id)[mid]) return;
  const { error } = await sb.from('envois').upsert({ programme_id: p.id, membre_id: mid, par: S.me?.id }); if (error) return err(error);
  S.envois.push({ programme_id: p.id, membre_id: mid, le: new Date().toISOString() }); renderDiff(); renderProgs(); renderHome();
}
function progMsg(p, m) { let t = fill(p.message, m, p); if (p.image_url && $('xLink').checked) t += '\n\nAffiche : ' + p.image_url; return t; }
function sendTo(mid) {
  const p = S.programmes.find(x => x.id === S.curProg), m = S.membres.find(x => x.id === mid); if (!p || !m) return;
  openExt(waLink(m.tel, progMsg(p, m))); markSent(mid);
}
$('xNext').addEventListener('click', () => { const p = S.programmes.find(x => x.id === S.curProg); if (!p) return; const env = sentMap(p.id); const m = targets(p).find(x => !env[x.id]); if (m) sendTo(m.id); });
$('xCopyMsg').addEventListener('click', () => { const p = S.programmes.find(x => x.id === S.curProg); if (p) copy(fill(p.message, { nom: '' }, p).replace(/\s+!/g, ' !').replace(/Bonjour\s+!/, 'Bonjour !'), 'Message copié : collez-le dans votre liste de diffusion WhatsApp'); });
$('xCopyNums').addEventListener('click', () => { const p = S.programmes.find(x => x.id === S.curProg); if (p) copy(targets(p).map(m => '+' + intl(m.tel)).join('\n'), 'Numéros copiés'); });
$('xEdit').addEventListener('click', () => { const p = S.programmes.find(x => x.id === S.curProg); if (p) openProg(p); });
function openProg(p) {
  S.editingProg = p?.id || null; $('pTitle').textContent = p ? 'Modifier le programme' : 'Nouveau programme';
  $('pNom').value = p?.titre || ''; $('pDate').value = p?.date || ''; $('pHeure').value = p?.heure ? String(p.heure).slice(0, 5) : ''; $('pLieu').value = p?.lieu || ''; $('pCible').value = p?.cible || 'tous';
  $('pMsg').value = p?.message || 'Bonjour {prenom} ! Vous êtes invité(e) à notre programme « {titre} » ce {date} à {heure}, {lieu}. Venez avec un cœur ouvert, Dieu a quelque chose pour vous ! Que Dieu vous bénisse.';
  S.progImg = { file: null, url: p?.image_url || '', removed: false }; showProgImg();
  $('pDel').hidden = !p; open('shProg');
}
$('btnNewProg').addEventListener('click', () => openProg(null));
$('pDel').addEventListener('click', () => { const id = S.editingProg; ask('Supprimer ce programme ?', async () => {
  const { error } = await sb.from('programmes').delete().eq('id', id); if (error) return err(error);
  close('shProg'); close('shDiff'); await load('programmes'); renderAll(); toast('Programme supprimé'); }); });
$('fProg').addEventListener('submit', async e => {
  e.preventDefault();
  const data = { titre: $('pNom').value.trim(), date: $('pDate').value, heure: $('pHeure').value, lieu: $('pLieu').value.trim(), cible: $('pCible').value, message: $('pMsg').value };
  const btn = e.submitter || $('fProg').querySelector('[type=submit]'); btn.disabled = true;
  try {
    if (S.progImg?.file) { toast('Envoi de l\'affiche…'); data.image_url = await uploadAffiche(S.progImg.file); }
    else if (S.progImg?.removed) data.image_url = '';
  } catch (ex) { btn.disabled = false; return err(ex, 'Affiche non envoyée : '); }
  btn.disabled = false;
  let id = S.editingProg;
  if (id) { const { error } = await sb.from('programmes').update(data).eq('id', id); if (error) return err(error); }
  else { data.cree_par = S.me?.id; const { data: r, error } = await sb.from('programmes').insert(data).select('id').single(); if (error) return err(error); id = r.id; }
  close('shProg'); await load('programmes'); renderAll(); toast('Programme enregistré');
  S.curProg = id; renderDiff(); open('shDiff');
});

/* ---------- cellules ---------- */
function openCell(c) {
  S.editingCell = c?.id || null; $('clTitle').textContent = c ? 'Modifier la cellule' : 'Nouvelle cellule';
  $('clNom').value = c?.nom || ''; $('clQuartier').value = c?.quartier || ''; $('clResp').value = c?.responsable || ''; $('clJour').value = c?.jour || ''; $('clLieu').value = c?.lieu || '';
  $('clDel').hidden = !c; open('shCell');
}
$('btnNewCell').addEventListener('click', () => openCell(null));
$('cvEdit').addEventListener('click', () => { const c = S.cellules.find(x => x.id === S.curCell); if (c) openCell(c); });
$('cvCopy').addEventListener('click', () => { const ms = S.membres.filter(m => m.cellule_id === S.curCell); copy(ms.map(m => '+' + intl(m.tel)).join('\n'), ms.length + ' numéros copiés'); });
$('clDel').addEventListener('click', () => { const id = S.editingCell; ask('Supprimer cette cellule ? Les membres resteront dans l\'annuaire, sans cellule.', async () => {
  const { error } = await sb.from('cellules').delete().eq('id', id); if (error) return err(error);
  close('shCell'); close('shCellView'); await Promise.all([load('cellules'), load('membres')]); renderAll(); toast('Cellule supprimée'); }); });
$('fCell').addEventListener('submit', async e => {
  e.preventDefault();
  const data = { nom: $('clNom').value.trim(), quartier: $('clQuartier').value.trim(), responsable: $('clResp').value || null, jour: $('clJour').value.trim(), lieu: $('clLieu').value.trim() };
  const q = S.editingCell ? sb.from('cellules').update(data).eq('id', S.editingCell) : sb.from('cellules').insert(data);
  const { error } = await q; if (error) return err(error);
  close('shCell'); await load('cellules'); renderAll(); toast('Cellule enregistrée');
});

/* ---------- équipe ---------- */
async function callFn(body) {
  const { data, error } = await sb.functions.invoke('comptes', { body });
  if (error) { let msg = error.message; try { const j = await error.context.json(); msg = j.erreur || msg; } catch {} throw new Error(msg); }
  if (data?.erreur) throw new Error(data.erreur); return data;
}
$('btnNewUser').addEventListener('click', () => { $('fUser').reset(); $('uErr').textContent = ''; $('uPwd').value = Math.random().toString(36).slice(2, 8); open('shUser'); });
$('fUser').addEventListener('submit', async e => {
  e.preventDefault(); $('uBtn').disabled = true; $('uErr').textContent = '';
  try {
    await callFn({ action: 'creer', nom: $('uNom').value.trim(), telephone: $('uTel').value.trim(), mot_de_passe: $('uPwd').value, role: $('uRole').value });
    const msg = `Bienvenue dans l'équipe ! Installez Revival Gestion : ${CFG.siteUrl}\nIdentifiant : ${$('uTel').value.trim()}\nMot de passe : ${$('uPwd').value}`;
    close('shUser'); await load('profiles'); renderAll();
    const tel = $('uTel').value.trim();
    ask('Compte créé ! Envoyer les identifiants par WhatsApp à ' + $('uNom').value.trim() + ' ?', async () => openExt(waLink(tel, msg)), 'Envoyer par WhatsApp');
  } catch (ex) { $('uErr').textContent = ex.message; } finally { $('uBtn').disabled = false; }
});
function manageUser(id) {
  const p = S.profiles.find(x => x.id === id); if (!p) return;
  S.curUser = id; $('umName').textContent = p.nom || 'Membre';
  $('umInfo').textContent = (p.telephone || '') + ' · ' + (ROLES[p.role] || 'Équipe') + (p.approuve ? '' : ' · en attente');
  $('umRole').value = p.role; $('umOk').hidden = p.approuve;
  open('shUserManage');
}
$('umRole').addEventListener('change', () => {
  const p = S.profiles.find(x => x.id === S.curUser), role = $('umRole').value; if (!p) return; close('shUserManage');
  const quoi = { admin: 'Il ou elle pourra tout gérer et voir les finances.', tresorier: 'Il ou elle pourra saisir les entrées et les dépenses.', membre: 'Il ou elle n\'aura pas accès aux finances.' }[role];
  ask(`Donner le rôle « ${ROLES[role]} » à ${p.nom} ? ${quoi}`, async () => {
    const { error } = await sb.from('profiles').update({ role }).eq('id', p.id); if (error) return err(error);
    await load('profiles'); renderAll(); toast('Rôle modifié');
  });
});
$('umOk').addEventListener('click', async () => {
  const p = S.profiles.find(x => x.id === S.curUser); if (!p) return; close('shUserManage');
  const { error } = await sb.from('profiles').update({ approuve: true }).eq('id', p.id); if (error) return err(error);
  await load('profiles'); renderAll(); toast('Accès validé');
});
$('umPwd').addEventListener('click', async () => {
  const p = S.profiles.find(x => x.id === S.curUser); if (!p) return; close('shUserManage');
  const pwd = Math.random().toString(36).slice(2, 8);
  try { await callFn({ action: 'mot_de_passe', id: p.id, mot_de_passe: pwd });
    ask(`Nouveau mot de passe de ${p.nom} : ${pwd}`, async () => openExt(waLink(p.telephone, `Votre nouveau mot de passe Revival Gestion : ${pwd}`)), 'Envoyer par WhatsApp');
  } catch (ex) { toast(ex.message); }
});
$('umDel').addEventListener('click', () => {
  const p = S.profiles.find(x => x.id === S.curUser); if (!p) return; close('shUserManage');
  ask(`Supprimer le compte de ${p.nom} ? Les fiches qu'il a créées restent.`, async () => { try { await callFn({ action: 'supprimer', id: p.id }); await load('profiles'); renderAll(); toast('Compte supprimé'); } catch (ex) { toast(ex.message); } });
});

/* ---------- paramètres ---------- */
$('mSettings').addEventListener('click', () => {
  close('shMenu'); const s = S.settings;
  $('sEglise').value = s.eglise || ''; $('sIndic').value = s.indic || ''; $('sJours').value = s.jours || 7; $('sAbs').value = s.seuil_absences || 3; $('sSalut').value = s.salut || ''; $('sAnniv').value = s.anniv || ''; $('sEvang').value = s.msg_evang || '';
  let pref = true; try { pref = localStorage.getItem('rg_notif') !== '0'; } catch {}
  $('sNotif').checked = pref; $('sNotif').parentElement.hidden = !NATIVE;
  const a = isAdmin(); ['sEglise', 'sIndic', 'sJours', 'sAbs', 'sSalut', 'sAnniv', 'sEvang'].forEach(i => $(i).disabled = !a); $('sAdminOnly').hidden = a;
  open('shSet');
});
$('fSet').addEventListener('submit', async e => {
  e.preventDefault();
  try { localStorage.setItem('rg_notif', $('sNotif').checked ? '1' : '0'); } catch {}
  if (isAdmin()) {
    const data = { eglise: $('sEglise').value.trim(), indic: $('sIndic').value.replace(/\D/g, ''), jours: Math.max(1, +$('sJours').value || 7), seuil_absences: Math.max(2, +$('sAbs').value || 3), salut: $('sSalut').value, anniv: $('sAnniv').value, msg_evang: $('sEvang').value };
    const { error } = await sb.from('parametres').update(data).eq('id', 1); if (error) return err(error);
    await loadSettings();
  }
  close('shSet'); renderAll(); toast('Paramètres enregistrés');
});
$('qrCopy').addEventListener('click', () => copy($('qrLink').textContent, 'Lien du formulaire copié'));
$('qrPrint').addEventListener('click', () => window.print());
$('qrReset').addEventListener('click', () => ask('Changer la clé ? L\'ancien QR code ne fonctionnera plus.', async () => {
  const cle = Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join('');
  const { error } = await sb.from('parametres').update({ cle_formulaire: cle }).eq('id', 1); if (error) return err(error);
  await loadSettings(); renderForm(); toast('Nouveau QR code prêt');
}));

/* ---------- export / import ---------- */
const csvCell = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
$('mExport').addEventListener('click', async () => {
  close('shMenu');
  const head = ['Nom', 'Téléphone', 'Quartier', 'Baptisé', 'Sexe', 'Statut', '1re visite', 'Naissance', 'Invité par', 'Parrain', 'Cellule', 'Dernier contact', 'Notes'];
  const rows = [...S.membres].sort(byName).map(m => [m.nom, '+' + intl(m.tel), m.quartier, m.baptise ? 'oui' : 'non', m.sexe, STATUTS[m.statut || 'nouveau'], m.premiere_visite, m.naissance, m.invite_par, profName(m.parrain), cellName(m.cellule_id), m.dernier_contact ? m.dernier_contact.slice(0, 10) : '', m.notes]);
  saveCsv('annuaire-revival-' + today() + '.csv', [head, ...rows]);
});
async function saveCsv(name, table) {
  const csv = '\ufeff' + table.map(r => r.map(csvCell).join(';')).join('\r\n');
  if (NATIVE && plugin('Filesystem') && plugin('Share')) {
    try {
      const r = await plugin('Filesystem').writeFile({ path: name, data: csv, directory: 'CACHE', encoding: 'utf8' });
      await plugin('Share').share({ title: name, url: r.uri }); return;
    } catch (ex) { console.warn(ex); }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast('Fichier exporté');
}
$('fImport').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; close('shMenu');
  const txt = (await f.text()).replace(/^\ufeff/, ''); const sep = txt.split('\n')[0].includes(';') ? ';' : ',';
  const lines = txt.split(/\r?\n/).filter(l => l.trim()); const known = new Set(S.membres.map(m => m.tel_norm)); const rows = []; let skip = 0;
  lines.forEach((l, i) => { const c = l.split(sep).map(x => x.trim().replace(/^"|"$/g, '')); if (i === 0 && /nom/i.test(c[0])) return;
    const tn = intl(c[1]); if (!c[0] || (c[1] || '').replace(/\D/g, '').length < 6 || known.has(tn)) { skip++; return; } known.add(tn);
    rows.push({ nom: c[0], tel: c[1], tel_norm: tn, quartier: c[2] || '', baptise: /^(o|oui|y|yes|1|x)/i.test(c[3] || ''), parcours: /^(o|oui|y|yes|1|x)/i.test(c[3] || '') ? ['bapteme'] : [], statut: 'suivi', cree_par: S.me?.id, source: 'import' }); });
  for (let i = 0; i < rows.length; i += 200) { const { error } = await sb.from('membres').insert(rows.slice(i, i + 200)); if (error) return err(error); }
  await load('membres'); renderAll(); toast(`${rows.length} ajouté(s), ${skip} ignoré(s)`);
});

/* ---------- installation ---------- */
let deferredPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('mInstall').hidden = false; });
$('mInstall').addEventListener('click', async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('mInstall').hidden = true; });
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
$('iosHint').hidden = !isIOS || NATIVE;
if ('serviceWorker' in navigator && !NATIVE && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- notifications (application Android) ---------- */
let notifDone = '';
async function scheduleNotif() {
  if (!NATIVE || !S.loaded) return; const LN = plugin('LocalNotifications'); if (!LN) return;
  let pref = true; try { pref = localStorage.getItem('rg_notif') !== '0'; } catch {}
  const rel = S.membres.filter(needsFollow).length, bd = birthdays(0).length, late = S.membres.filter(noContact48).length;
  const body = [rel && `${rel} personne${rel > 1 ? 's' : ''} à relancer`, late && `${late} nouveau${late > 1 ? 'x' : ''} pas encore appelé${late > 1 ? 's' : ''}`, bd && `${bd} anniversaire${bd > 1 ? 's' : ''} aujourd'hui`].filter(Boolean).join(' · ') || 'Prenez des nouvelles de vos frères et sœurs aujourd\'hui.';
  const key = pref + body; if (key === notifDone) return; notifDone = key;
  try {
    await LN.cancel({ notifications: [{ id: 1 }] });
    if (!pref) return;
    const perm = await LN.checkPermissions(); if (perm.display !== 'granted') { const r = await LN.requestPermissions(); if (r.display !== 'granted') return; }
    await LN.schedule({ notifications: [{ id: 1, title: 'Revival Gestion', body, schedule: { on: { hour: 8, minute: 0 }, allowWhileIdle: true } }] });
  } catch (ex) { console.warn('notif', ex); }
}

/* ---------- menu, mot de passe, déconnexion ---------- */
$('btnMenu').addEventListener('click', () => open('shMenu'));
$('mLogout').addEventListener('click', async () => { close('shMenu'); await sb.auth.signOut(); });
$('bLogout2').addEventListener('click', async () => { await sb.auth.signOut(); });
$('mPwd').addEventListener('click', () => { close('shMenu'); $('pwNew').value = ''; $('pwErr').textContent = ''; open('shPwd'); });
$('fPwd').addEventListener('submit', async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: $('pwNew').value }); if (error) { $('pwErr').textContent = error.message; return; } close('shPwd'); toast('Mot de passe changé'); });


/* ---------- affiches des programmes ---------- */
function showProgImg() {
  const im = S.progImg || {}; const src = im.file ? URL.createObjectURL(im.file) : (im.removed ? '' : im.url);
  $('pImgPrev').hidden = !src; if (src) $('pImgPrev').src = src; $('pImgDel').hidden = !src;
}
$('pImg').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { S.progImg.file = await shrinkImage(f, 1600, 0.85); S.progImg.removed = false; showProgImg(); }
  catch { toast('Image illisible, essayez une autre.'); }
});
$('pImgDel').addEventListener('click', () => { S.progImg.file = null; S.progImg.removed = true; showProgImg(); });
function shrinkImage(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const r = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error('conversion')), 'image/jpeg', q); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); }; img.src = url;
  });
}
async function uploadAffiche(blob) {
  const path = today() + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + '.jpg';
  const { error } = await sb.storage.from('affiches').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return sb.storage.from('affiches').getPublicUrl(path).data.publicUrl;
}
$('xShare').addEventListener('click', async () => {
  const p = S.programmes.find(x => x.id === S.curProg); if (!p?.image_url) return;
  const text = fill(p.message, { nom: '' }, p).replace(/\s+!/g, ' !').replace(/Bonjour\s+!/, 'Bonjour !');
  try {
    const blob = await (await fetch(p.image_url)).blob();
    if (NATIVE && plugin('Filesystem') && plugin('Share')) {
      const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
      const w = await plugin('Filesystem').writeFile({ path: 'affiche.jpg', data: b64, directory: 'CACHE' });
      await plugin('Share').share({ title: p.titre, text, files: [w.uri] }); return;
    }
    const file = new File([blob], 'affiche.jpg', { type: blob.type || 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: p.titre }); return; }
  } catch (ex) { if (ex?.name === 'AbortError') return; console.warn(ex); }
  copy(text + '\n\nAffiche : ' + p.image_url, 'Partage d\'image impossible ici : message et lien de l\'affiche copiés');
});

/* ---------- évangélisation ---------- */
const EV_STATUTS = { a_suivre: 'À suivre', suivi: 'En suivi', venu: 'Venu(e) à l\'église', injoignable: 'Injoignable' };
const EV_FILTERS = [['tous', 'Tous'], ['mes', 'Mes contacts'], ['conv', 'Convertis'], ['nonconv', 'Non convertis'], ['bapt', 'Baptisés'], ['nonbapt', 'Non baptisés'], ['a_suivre', 'À suivre'], ['suivi', 'En suivi'], ['venu', 'Venus à l\'église'], ['injoignable', 'Injoignables']];
function evMatch(x, f) {
  switch (f) { case 'tous': return true; case 'mes': return x.evangeliste === S.me?.id; case 'conv': return !!x.converti; case 'nonconv': return !x.converti;
    case 'bapt': return !!x.baptise; case 'nonbapt': return !x.baptise; default: return x.statut === f; }
}
function evTags(x) {
  return (x.converti ? '<span class="tag conv">Converti</span>' : '<span class="tag">Non converti</span>') + (x.baptise ? '<span class="tag ok">Baptisé</span>' : '<span class="tag">Non baptisé</span>') +
    `<span class="tag${x.statut === 'venu' ? ' ok' : x.statut === 'a_suivre' ? ' new' : ''}">${esc(EV_STATUTS[x.statut] || x.statut)}</span>`;
}
function evFiltered() {
  const q = $('eq').value.trim().toLowerCase(), qd = q.replace(/\D/g, ''), fq = $('eQuartier').value, fs = $('eSortie').value;
  return S.evangelisation.filter(x => evMatch(x, S.eFilter) && (!fq || (x.quartier || '').trim() === fq) && (!fs || (x.sortie || '').trim() === fs) &&
    (!q || String(x.nom).toLowerCase().includes(q) || String(x.quartier || '').toLowerCase().includes(q) || String(x.sortie || '').toLowerCase().includes(q) || (qd.length > 2 && String(x.tel).replace(/\D/g, '').includes(qd))));
}
function renderEvang() {
  const all = S.evangelisation;
  $('eTotal').textContent = all.length; $('eConv').textContent = all.filter(x => x.converti).length;
  $('eBapt').textContent = all.filter(x => x.baptise).length; $('eVenu').textContent = all.filter(x => x.statut === 'venu').length;
  const qs = [...new Set(all.map(x => (x.quartier || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const ss = [...new Set(all.map(x => (x.sortie || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const sq = $('eQuartier'), cq = sq.value; sq.innerHTML = '<option value="">Tous quartiers</option>' + qs.map(q => `<option${q === cq ? ' selected' : ''}>${esc(q)}</option>`).join('');
  const so = $('eSortie'), cs = so.value; so.innerHTML = '<option value="">Toutes sorties</option>' + ss.map(q => `<option${q === cs ? ' selected' : ''}>${esc(q)}</option>`).join('');
  $('dlSorties').innerHTML = ss.map(q => `<option value="${esc(q)}">`).join('');
  const dq = new Set([...$('dlQuartiers').options].map(o => o.value)); qs.forEach(q => { if (!dq.has(q)) $('dlQuartiers').insertAdjacentHTML('beforeend', `<option value="${esc(q)}">`); });
  $('eChips').innerHTML = EV_FILTERS.map(([k, l]) => `<button class="chip${k === S.eFilter ? ' on' : ''}" data-evf="${k}">${l}</button>`).join('');
  const list = evFiltered();
  $('eCount').textContent = list.length + ' personne' + (list.length > 1 ? 's' : '');
  $('eList').innerHTML = list.length ? list.slice(0, 400).map(x => `<div class="person"><button class="av" data-ev="${esc(x.id)}" aria-label="Voir ${esc(x.nom)}">${esc(initials(x.nom))}</button>
    <button class="who" data-ev="${esc(x.id)}"><b>${esc(x.nom)}</b><span>${[x.quartier, x.tel, fmtShort(x.date_contact)].filter(Boolean).map(esc).join(' · ')}</span><br>${evTags(x)}</button>
    <div class="acts">${x.tel ? `<button class="act" data-evcall="${esc(x.id)}" aria-label="Appeler ${esc(x.nom)}">${ICON.tel}</button><button class="act wa" data-evwa="${esc(x.id)}" aria-label="WhatsApp ${esc(x.nom)}">${ICON.wa}</button>` : ''}</div></div>`).join('') + (list.length > 400 ? '<p class="note">Affinez la recherche pour voir les autres.</p>' : '')
    : `<p class="empty">${S.loaded ? (all.length ? 'Personne ne correspond.' : 'Aucune personne recensée. Touchez « + Âme gagnée » après chaque sortie d\'évangélisation.') : 'Chargement…'}</p>`;
  const cnt = f => { const o = {}; all.forEach(x => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10); };
  bars($('eBarsQ'), cnt(x => (x.quartier || 'Non renseigné').trim()));
  bars($('eBarsP'), cnt(x => profName(x.evangeliste) || 'Non renseigné'));
  bars($('eBarsS'), cnt(x => (x.sortie || 'Non renseignée').trim()));
  const months = {}; all.forEach(x => { const k = String(x.date_contact).slice(0, 7); months[k] = months[k] || [0, 0]; months[k][0]++; if (x.converti) months[k][1]++; });
  bars($('eBarsM'), Object.keys(months).sort().slice(-6).map(k => { const d = parseDay(k + '-01'); return [MOIS[d.getMonth()] + ' ' + d.getFullYear(), months[k][0], months[k][0] + (months[k][1] ? ' (' + months[k][1] + ' conv.)' : '')]; }));
}
function renderEvDetail() {
  const x = S.evangelisation.find(y => y.id === S.curEv); if (!x) { close('shEvD'); return; }
  $('evdNom').textContent = x.nom; $('evdTags').innerHTML = evTags(x);
  $('evdActs').innerHTML = x.tel ? `<button class="btn sm" data-evcall="${esc(x.id)}">${ICON.tel} Appeler</button><button class="btn sm wa" data-evwa="${esc(x.id)}">${ICON.wa} WhatsApp</button>` : '<p class="note">Pas de numéro enregistré.</p>';
  const rows = [['Téléphone', x.tel], ['Quartier', x.quartier], ['Sexe', x.sexe === 'F' ? 'Femme' : x.sexe === 'H' ? 'Homme' : ''], ['Rencontré le', fmtDay(x.date_contact)], ['Sortie', x.sortie], ['Évangéliste', profName(x.evangeliste)], ['Dernier contact', x.dernier_contact ? fmtTs(x.dernier_contact) : ''], ['Notes', x.notes]].filter(r => r[1]);
  $('evdInfo').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  $('evdToggles').innerHTML = `<button class="step${x.converti ? ' done' : ''}" data-evtog="converti"><i>${x.converti ? '✓' : ''}</i>Converti(e) : a accepté Jésus</button><button class="step${x.baptise ? ' done' : ''}" data-evtog="baptise"><i>${x.baptise ? '✓' : ''}</i>Baptisé(e)</button>`;
  const m = x.membre_id && S.membres.find(y => y.id === x.membre_id);
  $('evdTransfer').innerHTML = m ? `<button class="btn sm alt" data-open="${esc(m.id)}">Voir sa fiche de membre</button>` : `<button class="btn sm fire" id="evdToMember">Est venu(e) à l'église : ajouter aux membres</button>`;
  const h = [...(x.historique || [])].reverse();
  $('evdHist').innerHTML = h.length ? h.map(s => `<li><b>${esc(TYPES[s.type] || s.type)}</b> <small>${esc(fmtTs(s.le))}${s.par ? ' · ' + esc(profName(s.par)) : ''}</small>${s.note ? '<br>' + esc(s.note) : ''}</li>`).join('') : '<li class="note">Aucun suivi noté.</li>';
  $('evdBy').textContent = 'Enregistré le ' + fmtTs(x.cree_le) + (x.cree_par ? ' par ' + (profName(x.cree_par) || 'un membre de l\'équipe') : '');
}
async function setEv(id, patch, msg) {
  patch.maj_le = new Date().toISOString();
  const { error } = await sb.from('evangelisation').update(patch).eq('id', id); if (error) return err(error);
  await load('evangelisation'); renderAll(); if (msg) toast(msg);
}
function toggleEv(k) { const x = S.evangelisation.find(y => y.id === S.curEv); if (x) setEv(x.id, { [k]: !x[k] }, 'Mis à jour'); }
$('fEvNote').addEventListener('submit', async e => {
  e.preventDefault(); const x = S.evangelisation.find(y => y.id === S.curEv); if (!x) return;
  const entry = { le: new Date().toISOString(), type: $('evnType').value, note: $('evnNote').value.trim(), par: S.me?.id };
  const patch = { historique: [...(x.historique || []), entry].slice(-100), dernier_contact: entry.le };
  const st = $('evnStatut').value; if (st) patch.statut = st; else if (x.statut === 'a_suivre') patch.statut = 'suivi';
  await setEv(x.id, patch, 'Suivi enregistré'); $('evnNote').value = ''; $('evnStatut').value = '';
});
document.addEventListener('click', async e => {
  if (!e.target.closest('#evdToMember')) return;
  const x = S.evangelisation.find(y => y.id === S.curEv); if (!x) return;
  if (!x.tel || x.tel.replace(/\D/g, '').length < 6) return toast('Ajoutez d\'abord son numéro de téléphone (Modifier).');
  const tn = intl(x.tel); let m = S.membres.find(y => y.tel_norm === tn);
  if (!m) {
    const { data, error } = await sb.from('membres').insert({ nom: x.nom, tel: x.tel, tel_norm: tn, quartier: x.quartier || '', baptise: !!x.baptise, sexe: x.sexe || '', statut: 'nouveau', premiere_visite: today(),
      invite_par: profName(x.evangeliste) ? 'Évangélisation (' + profName(x.evangeliste) + ')' : 'Évangélisation', notes: x.notes || '', parrain: x.evangeliste || null, parcours: x.baptise ? ['bapteme'] : [], source: 'evangelisation', cree_par: S.me?.id }).select('*').single();
    if (error) return err(error); m = data;
  }
  await setEv(x.id, { membre_id: m.id, statut: 'venu' }, x.nom + ' est maintenant dans l\'annuaire des membres');
  await load('membres'); renderAll();
});
function openEv(x) {
  S.editingEv = x?.id || null; $('evTitle').textContent = x ? 'Modifier la fiche' : 'Nouvelle personne évangélisée';
  $('evNom').value = x?.nom || ''; $('evTel').value = x?.tel || ''; $('evQuartier').value = x?.quartier || '';
  (x?.converti ? $('evConvOui') : $('evConvNon')).checked = true; (x?.baptise ? $('evBaptOui') : $('evBaptNon')).checked = true;
  $('evSexe').value = x?.sexe || ''; $('evDate').value = x?.date_contact || S.lastEvDate || today();
  $('evSortie').value = x ? (x.sortie || '') : (S.lastEvSortie || ''); $('evPar').value = x ? (x.evangeliste || '') : (S.me?.id || '');
  $('evStatut').value = x?.statut || 'a_suivre'; $('evNotes').value = x?.notes || '';
  $('evSaveNext').hidden = !!x; open('shEv'); setTimeout(() => $('evNom').focus(), 80);
}
$('evAdd').addEventListener('click', () => openEv(null));
$('evdEdit').addEventListener('click', () => { const x = S.evangelisation.find(y => y.id === S.curEv); if (x) { close('shEvD'); openEv(x); } });
$('evdDel').addEventListener('click', () => { const x = S.evangelisation.find(y => y.id === S.curEv); if (x) ask(`Supprimer ${x.nom} de la liste d'évangélisation ?`, async () => {
  const { error } = await sb.from('evangelisation').delete().eq('id', x.id); if (error) return err(error);
  close('shEvD'); await load('evangelisation'); renderAll(); toast('Fiche supprimée'); }); });
async function saveEv(again) {
  const nom = $('evNom').value.trim().replace(/\s+/g, ' '), tel = $('evTel').value.trim();
  if (nom.length < 2) return toast('Indiquez le nom');
  const tn = tel.replace(/\D/g, '').length >= 6 ? intl(tel) : null;
  if (tn) { const d = S.evangelisation.find(y => y.id !== S.editingEv && y.tel_norm === tn); if (d) return toast('Ce numéro est déjà enregistré : ' + d.nom); }
  const data = { nom, tel, tel_norm: tn, quartier: $('evQuartier').value.trim(), converti: $('evConvOui').checked, baptise: $('evBaptOui').checked, sexe: $('evSexe').value,
    date_contact: $('evDate').value || today(), sortie: $('evSortie').value.trim(), evangeliste: $('evPar').value || null, statut: $('evStatut').value, notes: $('evNotes').value.trim(), maj_le: new Date().toISOString() };
  $('evSave').disabled = $('evSaveNext').disabled = true;
  try {
    if (S.editingEv) { const { error } = await sb.from('evangelisation').update(data).eq('id', S.editingEv); if (error) throw error; }
    else { data.cree_par = S.me?.id; const { error } = await sb.from('evangelisation').insert(data); if (error) throw error; }
    S.lastEvDate = data.date_contact; S.lastEvSortie = data.sortie;
    const member = tn && !S.editingEv && S.membres.find(m => m.tel_norm === tn);
    toast(S.editingEv ? 'Fiche mise à jour' : nom + ' enregistré(e)' + (member ? ' — déjà membre de l\'église' : ''));
    await load('evangelisation'); renderAll();
    if (again) { S.editingEv = null; openEv(null); } else close('shEv');
  } catch (ex) { err(ex); } finally { $('evSave').disabled = $('evSaveNext').disabled = false; }
}
$('fEv').addEventListener('submit', e => { e.preventDefault(); saveEv(false); });
$('evSaveNext').addEventListener('click', () => { if ($('fEv').reportValidity()) saveEv(true); });
$('eq').addEventListener('input', renderEvang); $('eQuartier').addEventListener('change', renderEvang); $('eSortie').addEventListener('change', renderEvang);
$('eCopy').addEventListener('click', () => { const l = evFiltered().filter(x => x.tel); if (!l.length) return toast('Aucun numéro'); copy(l.map(x => '+' + intl(x.tel)).join('\n'), l.length + ' numéros copiés'); });
$('evExport').addEventListener('click', () => {
  const head = ['Nom', 'Téléphone', 'Quartier', 'Converti', 'Baptisé', 'Sexe', 'Date', 'Sortie', 'Évangéliste', 'Statut', 'Dernier contact', 'Notes'];
  const rows = evFiltered().map(x => [x.nom, x.tel ? '+' + intl(x.tel) : '', x.quartier, x.converti ? 'oui' : 'non', x.baptise ? 'oui' : 'non', x.sexe, x.date_contact, x.sortie, profName(x.evangeliste), EV_STATUTS[x.statut], x.dernier_contact ? x.dernier_contact.slice(0, 10) : '', x.notes]);
  saveCsv('evangelisation-revival-' + today() + '.csv', [head, ...rows]);
});

/* ---------- trésorerie ---------- */
const SOLDE_DEPART = 'Solde de départ';
const FI_CATS = {
  entree: ['Dîmes', 'Offrandes', 'Actions de grâce', 'Dons', 'Cotisations', 'Vente', SOLDE_DEPART],
  depense: ['Loyer', 'Électricité et eau', 'Transport', 'Sonorisation et matériel', 'Évangélisation', 'Aide sociale', 'Invités et orateurs', 'Programmes et événements', 'Communication', 'Entretien'],
};
const FI_MODES = { especes: 'Espèces', mobile: 'Mobile Money', virement: 'Virement', cheque: 'Chèque' };
const nf = n => String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const fcfa = n => (n < 0 ? '−' : '') + nf(n) + '\u00a0F';
const fiSum = (l, t) => l.reduce((s, x) => s + (x.type === t ? Number(x.montant) : 0), 0);
const fiValid = () => S.finances.filter(x => !x.annule);
const fiSolde = () => fiSum(fiValid(), 'entree') - fiSum(fiValid(), 'depense');
const fiFlux = l => l.filter(x => x.categorie !== SOLDE_DEPART); // le solde de départ n'est pas une recette
const moisNom = k => { const d = parseDay(k + '-01'); const s = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
function finHome() {
  const k = today().slice(0, 7), l = fiFlux(fiValid()).filter(x => x.date.startsWith(k));
  return `<section class="card"><h2>Trésorerie</h2><div class="fi-home"><div><span>Solde actuel</span><b>${fcfa(fiSolde())}</b></div><div><span>Entrées du mois</span><b class="in">${fcfa(fiSum(l, 'entree'))}</b></div><div><span>Dépenses du mois</span><b class="out">${fcfa(fiSum(l, 'depense'))}</b></div></div><a class="btn sm alt" href="#finances">Voir le détail</a></section>`;
}
function fiPeriode() { return S.finances.filter(x => !S.fiMois || x.date.startsWith(S.fiMois)); }
function fiListe() {
  const q = $('fiq').value.trim().toLowerCase();
  return fiPeriode().filter(x => (S.fiFilter === 'tous' || (S.fiFilter === 'annule' ? x.annule : x.type === S.fiFilter && !x.annule)) &&
    (!q || [x.categorie, x.libelle, x.tiers, FI_MODES[x.mode], String(x.montant)].some(v => String(v).toLowerCase().includes(q))));
}
function renderFin() {
  if (!voitFinances()) { $('fiList').innerHTML = ''; return; }
  if (S.fiMois === null) S.fiMois = today().slice(0, 7);
  $('fiAdd').hidden = !isTres(); $('fiRO').hidden = isTres();
  const s = fiSolde(); $('fiSolde').textContent = S.loaded ? fcfa(s) : '–'; $('fiSolde').classList.toggle('out', s < 0);
  const last = S.finances.reduce((m, x) => x.maj_le > m ? x.maj_le : m, ''); $('fiSoldeD').textContent = last ? 'Dernière mise à jour : ' + fmtTs(last) : 'Aucune opération enregistrée';
  const ms = [...new Set([today().slice(0, 7), S.fiMois, ...S.finances.map(x => x.date.slice(0, 7))].filter(Boolean))].sort().reverse();
  const ys = [...new Set(ms.map(m => m.slice(0, 4)))];
  $('fiMois').innerHTML = ms.map(m => `<option value="${m}">${esc(moisNom(m))}</option>`).join('') + ys.map(y => `<option value="${y}">Année ${y}</option>`).join('') + '<option value="">Depuis le début</option>';
  $('fiMois').value = S.fiMois;
  const per = fiFlux(fiPeriode().filter(x => !x.annule)), i = fiSum(per, 'entree'), o = fiSum(per, 'depense');
  $('fiIn').textContent = fcfa(i); $('fiOut').textContent = fcfa(o); $('fiRes').textContent = fcfa(i - o);
  const cat = t => { const c = {}; per.filter(x => x.type === t).forEach(x => c[x.categorie] = (c[x.categorie] || 0) + Number(x.montant)); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, fcfa(v)]); };
  bars($('fiBarsIn'), cat('entree'), 'Aucune entrée sur cette période'); bars($('fiBarsOut'), cat('depense'), 'Aucune dépense sur cette période');
  const now = parseDay(today()), six = [5, 4, 3, 2, 1, 0].map(n => ymd(new Date(now.getFullYear(), now.getMonth() - n, 1)).slice(0, 7));
  const evo = six.map(k => { const l = fiFlux(fiValid()).filter(x => x.date.startsWith(k)); return [k, fiSum(l, 'entree'), fiSum(l, 'depense')]; }), max = Math.max(1, ...evo.flatMap(e => e.slice(1)));
  $('fiEvo').innerHTML = evo.map(([k, a, b]) => `<div class="fi-evo"><b>${esc(moisNom(k))}</b><div class="in"><i style="width:${a / max * 100}%"></i></div><span>+ ${fcfa(a)}</span><div class="out"><i style="width:${b / max * 100}%"></i></div><span>− ${fcfa(b)}</span></div>`).join('');
  $('fiChips').innerHTML = [['tous', 'Toutes'], ['entree', 'Entrées'], ['depense', 'Dépenses'], ['annule', 'Annulées']].map(([k, l]) => `<button class="chip${k === S.fiFilter ? ' on' : ''}" data-fif="${k}">${l}</button>`).join('');
  const list = fiListe(); $('fiCount').textContent = list.length + ' opération' + (list.length > 1 ? 's' : '');
  $('fiList').innerHTML = list.length ? list.slice(0, 400).map(x => `<button class="person fi-op${x.annule ? ' annule' : ''}" data-fin="${esc(x.id)}"><span class="who"><b>${esc(x.categorie)}</b><span>${[fmtShort(x.date), x.libelle, x.tiers].filter(Boolean).map(esc).join(' · ')}</span>${x.annule ? '<br><span class="tag new">Annulée</span>' : x.historique?.length ? '<br><span class="tag">Corrigée</span>' : ''}</span><b class="amt ${x.type === 'entree' ? 'in' : 'out'}">${x.type === 'entree' ? '+' : '−'} ${fcfa(x.montant)}</b></button>`).join('') + (list.length > 400 ? '<p class="note">Choisissez une période plus courte pour voir les autres.</p>' : '')
    : `<p class="empty">${!S.loaded ? 'Chargement…' : S.finances.length ? 'Aucune opération ne correspond.' : isTres() ? 'Commencez par « + Entrée », catégorie « Solde de départ », avec l\'argent déjà en caisse.' : 'Aucune opération saisie par la trésorerie pour le moment.'}</p>`;
}
function renderFinDetail() {
  const x = S.finances.find(y => y.id === S.curFin); if (!x) { close('shFinD'); return; }
  $('fidT').textContent = (x.type === 'entree' ? 'Entrée : ' : 'Dépense : ') + fcfa(x.montant);
  const rows = [['Statut', x.annule ? 'Annulée : ' + x.motif_annulation : ''], ['Catégorie', x.categorie], ['Date', fmtDay(x.date)], ['Paiement', FI_MODES[x.mode]], [x.type === 'entree' ? 'Reçu de' : 'Payé à', x.tiers], ['Motif', x.libelle], ['Saisie', fmtTs(x.cree_le) + (x.cree_par && profName(x.cree_par) ? ' par ' + profName(x.cree_par) : '')]].filter(r => r[1]);
  $('fidInfo').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  const h = [...(x.historique || [])].reverse(); $('fidHistW').hidden = !h.length;
  $('fidHist').innerHTML = h.map(e => `<li><b>${e.action === 'annulation' ? 'Annulée' : 'Modifiée'}</b> <small>${esc(fmtTs(e.le))}${profName(e.par) ? ' · ' + esc(profName(e.par)) : ''}</small><br>Avant : ${esc([e.avant.type === 'entree' ? 'Entrée' : 'Dépense', fcfa(e.avant.montant), e.avant.categorie, fmtDay(e.avant.date), FI_MODES[e.avant.mode], e.avant.tiers, e.avant.libelle].filter(Boolean).join(' · '))}</li>`).join('');
  $('fidActs').hidden = !isTres() || x.annule;
  if (S.finShown !== x.id) { S.finShown = x.id; $('fFinX').hidden = true; $('fixMotif').value = ''; }
}
function openFin(x, type) {
  if (!isTres()) return; const t = S.fiType = x?.type || type; S.editingFin = x?.id || null;
  $('fiTitle').textContent = (x ? 'Modifier ' : 'Nouvelle ') + (x ? (t === 'entree' ? 'l\'entrée' : 'la dépense') : (t === 'entree' ? 'entrée' : 'dépense'));
  const cats = [...new Set([...FI_CATS[t], ...S.finances.filter(y => y.type === t).map(y => y.categorie)])];
  $('fiCat').innerHTML = '<option value="">Choisir…</option>' + cats.map(c => `<option>${esc(c)}</option>`).join('') + '<option value="*">Autre…</option>';
  $('fiCat').value = x?.categorie || ''; $('fiAutre').value = ''; fiAutre();
  $('fiMontant').value = x ? nf(x.montant) : ''; $('fiDate').value = x?.date || today(); $('fiMode').value = x?.mode || 'especes';
  $('fiTiersL').textContent = t === 'entree' ? 'Reçu de' : 'Payé à'; $('fiTiers').value = x?.tiers || ''; $('fiLib').value = x?.libelle || '';
  open('shFin'); setTimeout(() => $('fiMontant').focus(), 80);
}
function fiAutre() { const a = $('fiCat').value === '*'; $('fiAutreW').hidden = !a; $('fiAutre').required = a; }
$('fiCat').addEventListener('change', fiAutre);
$('fiMontant').addEventListener('input', () => { const d = $('fiMontant').value.replace(/\D/g, '').slice(0, 12); $('fiMontant').value = d ? nf(+d) : ''; });
$('fFin').addEventListener('submit', async e => {
  e.preventDefault(); const montant = +$('fiMontant').value.replace(/\D/g, ''); if (!montant) return toast('Indiquez le montant');
  const categorie = ($('fiCat').value === '*' ? $('fiAutre').value : $('fiCat').value).trim(); if (!categorie) return toast('Choisissez une catégorie');
  if ($('fiDate').value > today()) return toast('La date ne peut pas être dans le futur');
  const data = { type: S.fiType, montant, categorie, date: $('fiDate').value, mode: $('fiMode').value, tiers: $('fiTiers').value.trim(), libelle: $('fiLib').value.trim() };
  $('fiSave').disabled = true;
  try {
    const { data: r, error } = await (S.editingFin ? sb.from('finances').update(data).eq('id', S.editingFin) : sb.from('finances').insert(data)).select('id');
    if (error) throw error; if (!r.length) throw new Error('accès refusé');
    close('shFin'); if (S.fiMois && !data.date.startsWith(S.fiMois)) S.fiMois = data.date.slice(0, 7);
    await load('finances'); renderAll(); toast((data.type === 'entree' ? 'Entrée' : 'Dépense') + ' enregistrée : ' + fcfa(montant));
  } catch (ex) { err(ex, 'Non enregistré : '); } finally { $('fiSave').disabled = false; }
});
$('fidEdit').addEventListener('click', () => { const x = S.finances.find(y => y.id === S.curFin); if (x) { close('shFinD'); openFin(x); } });
$('fidCancel').addEventListener('click', () => { $('fFinX').hidden = false; $('fixMotif').focus(); });
$('fFinX').addEventListener('submit', async e => {
  e.preventDefault(); const motif = $('fixMotif').value.trim(); if (!motif) return toast('Indiquez le motif');
  const { data, error } = await sb.from('finances').update({ annule: true, motif_annulation: motif }).eq('id', S.curFin).select('id');
  if (error || !data.length) return err(error || new Error('accès refusé'), 'Non annulée : ');
  close('shFinD'); await load('finances'); renderAll(); toast('Opération annulée');
});
$('fiMois').addEventListener('change', () => { S.fiMois = $('fiMois').value; renderFin(); });
$('fiq').addEventListener('input', renderFin);
$('fiExport').addEventListener('click', () => {
  const txt = v => /^[=+\-@]/.test(v) ? "'" + v : v; // évite qu'Excel lise un texte comme une formule
  const head = ['Date', 'Type', 'Catégorie', 'Entrée', 'Dépense', 'Paiement', 'Reçu de / Payé à', 'Motif', 'Statut', 'Motif d\'annulation', 'Saisi par'];
  const rows = [...fiListe()].reverse().map(x => [x.date, x.type === 'entree' ? 'Entrée' : 'Dépense', txt(x.categorie), x.type === 'entree' ? x.montant : '', x.type === 'depense' ? x.montant : '', FI_MODES[x.mode], txt(x.tiers), txt(x.libelle), x.annule ? 'Annulée' : 'Valide', txt(x.motif_annulation), txt(profName(x.cree_par))]);
  if (!rows.length) return toast('Aucune opération à exporter');
  saveCsv('tresorerie-' + (S.fiMois || 'complet') + '.csv', [head, ...rows]);
});

/* ---------- photos du ministère ---------- */
Cine.ouverture();
const decor = $('authDecor'); Cine.roll(decor, { taille: 'l', dur: 6000 }); Cine.braises(decor); Cine.boutonPause(decor);
const bandeau = Cine.roll($('bandeau'), { start: 1, change: p => { const l = $('bLeg'); l.textContent = p[1]; l.classList.remove('joue'); void l.offsetWidth; l.classList.add('joue'); } });
Cine.boutonPause($('bandeau')); Cine.pellicule($('pellicule'));
$('bVoir').addEventListener('click', () => Cine.visionneuse(Math.max(0, bandeau.index())));

/* ---------- authentification ---------- */
function showAuth(panel, msg) {
  $('appScreen').hidden = true; $('authScreen').hidden = false; document.body.classList.remove('app');
  ['pLogin', 'pBoot', 'pWait'].forEach(p => $(p).hidden = p !== panel); $('authMsg').textContent = msg || '';
}
async function showLoginOrBoot() {
  showAuth(null, 'Chargement…');
  const [{ data: hasAdmin, error }, { data: nom }] = await Promise.all([sb.rpc('a_un_admin'), sb.rpc('nom_eglise')]);
  if (nom) $('authEglise').textContent = nom;
  if (error) { showAuth('pLogin', 'Serveur injoignable. Vérifiez votre connexion internet.'); return; }
  showAuth(hasAdmin ? 'pLogin' : 'pBoot', '');
}
$('fLogin').addEventListener('submit', async e => {
  e.preventDefault(); $('lErr').textContent = ''; $('lBtn').disabled = true;
  try {
    const { data: email, error: e1 } = await sb.rpc('identifiant_connexion', { p: $('lId').value.trim() }); if (e1) throw e1;
    const { error } = await sb.auth.signInWithPassword({ email, password: $('lPwd').value });
    if (error) throw new Error(/invalid/i.test(error.message) ? 'Numéro ou mot de passe incorrect' : error.message);
  } catch (ex) { $('lErr').textContent = ex.message; } finally { $('lBtn').disabled = false; }
});
$('fBoot').addEventListener('submit', async e => {
  e.preventDefault(); $('bErr').textContent = ''; $('bBtn').disabled = true;
  try {
    await callFn({ action: 'creer', nom: $('bNom').value.trim(), telephone: $('bTel').value.trim(), mot_de_passe: $('bPwd').value });
    const { data: email } = await sb.rpc('identifiant_connexion', { p: $('bTel').value.trim() });
    const { error } = await sb.auth.signInWithPassword({ email, password: $('bPwd').value }); if (error) throw error;
  } catch (ex) { $('bErr').textContent = ex.message; } finally { $('bBtn').disabled = false; }
});

let started = false;
async function enter(session) {
  S.session = session;
  const { data: me } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  if (!me || !me.approuve) { showAuth('pWait', ''); return; }
  S.me = me;
  $('authScreen').hidden = true; $('appScreen').hidden = false; document.body.classList.add('app');
  if (isTres() && !location.hash) history.replaceState(null, '', '#finances');
  route(); renderAll();
  if (!started) { started = true; }
  await loadAll(); subscribe();
  const vue = document.querySelector('.view.on'); if (vue) entrer(vue.id.slice(2));
}
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'SIGNED_OUT' || !session) { S.session = null; S.me = null; S.loaded = false; S.finances = []; if (channel) { sb.removeChannel(channel); channel = null; } showLoginOrBoot(); return; }
  if (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') { if (S.session?.user?.id !== session.user.id || !S.loaded) setTimeout(() => enter(session), 0); else S.session = session; }
  if (ev === 'TOKEN_REFRESHED') S.session = session;
});
if (NATIVE && plugin('App')) plugin('App').addListener('appStateChange', st => { if (st.isActive) { setTimeout(maybeAskContact, 500); if (S.loaded) loadAll(); } });
})();
