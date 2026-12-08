import type { Camp } from '../core/context';
import { save, onSave, persist, resetSave } from '../meta/save';
import { CURRENCY, xpNeeded, grant, matchRewards, type MatchResult } from '../meta/progression';
import { ITEMS, SLOT_FR, owns, buy, toggleEquip, UPGRADES, upgradeCost, buyUpgrade, MULTI_CAP, item, lookSpec, gearOf, type Slot, type Tried } from '../meta/shop';
import { lists, record, type Row } from '../meta/challenges';
import { MAPS, mapById } from '../world/maps';
import { showPreview } from './preview';
import { loadSign, saveSign, signCanvas, SIGN_COLS, SIGN_MAX, type Sign } from '../meta/sign';

/** Menu bar (Pavés d'or, level, XP), shop, challenges, map choice and end-of-match rewards. */
const $ = (id: string) => document.getElementById(id)!;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const coin = (n: number) => `<span class="price"><i class="coin"></i>${n}</span>`;
const CAMP_FR: Record<Camp, string> = { protest: 'Manifestant', police: 'CRS' };

let camp: () => Camp = () => 'protest';

// ------------------------------------------------------------------ map choice (solo and host)
const MAP_KEY = 'manif-map';
let chosenMap = (() => { try { return mapById(localStorage.getItem(MAP_KEY) ?? '').id; } catch { return MAPS[0].id; } })();
export const unlocked = (id: string) => save.level >= mapById(id).level;
export const selectedMap = () => (unlocked(chosenMap) ? chosenMap : MAPS[0].id);
export function chooseMap(id: string) {
  if (!unlocked(id)) return;
  chosenMap = id;
  try { localStorage.setItem(MAP_KEY, id); } catch { /* ignore */ }
  renderMaps();
}
/** Map cards; `onPick` lets the lobby forward the host's choice. */
export function mapCards(selected: string, interactive: boolean) {
  return MAPS.map((m) => {
    const open = unlocked(m.id);
    return `<button class="mapcard${m.id === selected ? ' sel' : ''}" data-map="${m.id}" ${!interactive || !open ? 'disabled' : ''}>
      <b>${m.city}</b><span>${open ? m.desc : `Débloquée au niveau ${m.level}`}</span></button>`;
  }).join('');
}
function renderMaps() { $('maps').innerHTML = mapCards(selectedMap(), true); }

// ------------------------------------------------------------------ menu bar
function renderBar() {
  $('mb-coins').textContent = String(save.coins);
  $('mb-level').textContent = String(save.level);
  ($('mb-xp') as HTMLElement).style.width = `${(save.xp / xpNeeded(save.level)) * 100}%`;
  $('mb-xpt').textContent = `${save.xp} / ${xpNeeded(save.level)} XP`;
  const l = lists();
  $('mb-ch-dot').classList.toggle('hidden', ![...l.daily, ...l.weekly, ...l.achievements].some((r) => r.done && !r.claimed));
  renderMaps();
}

export function initMeta(getCamp: () => Camp) {
  camp = getCamp;
  onSave(renderBar);
  renderBar();
  $('mb-shop').onclick = () => openShop(camp());
  $('mb-ch').onclick = openChallenges;
  $('mb-sign').onclick = openSign;
  $('s-reset').onclick = () => { if (confirm('Effacer toute la progression (Pavés d\'or, niveau, skins, améliorations, défis) ?')) resetSave(); };
  $('maps').onclick = (e) => { const m = (e.target as HTMLElement).closest<HTMLElement>('[data-map]'); if (m) chooseMap(m.dataset.map!); };
  return renderBar;
}

/** A full-screen panel with back buttons (an arrow that stays at the top left, and one at the bottom); `onClick` gets the clicked [data-act] element. */
function panel(id: string, html: () => string, onClick: (el: HTMLElement) => void) {
  const screen = $(id), inner = screen.querySelector('.menu-inner')!;
  if (!screen.querySelector('.top-back')) {
    const arrow = document.createElement('button');
    arrow.className = 'ghost top-back'; arrow.textContent = '←'; arrow.title = 'Retour';
    arrow.onclick = () => screen.classList.add('hidden');
    screen.prepend(arrow);
  }
  const draw = () => { inner.innerHTML = html() + '<button class="ghost back" data-act="close">Retour</button>'; };
  (inner as HTMLElement).onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    if (el.dataset.act === 'close') { screen.classList.add('hidden'); return; }
    onClick(el);
    draw();
  };
  draw();
  screen.classList.remove('hidden');
  screen.scrollTop = 0;
  return draw;
}
const wallet = () => `<div class="wallet"><i class="coin"></i><b>${save.coins}</b> ${CURRENCY}</div>`;

// ------------------------------------------------------------------ shop
function openShop(start: Camp) {
  let tab: Camp = start, tried: Tried = {};
  const preview = () => showPreview($('shop-preview') as HTMLCanvasElement, tab, lookSpec(tab, tried), gearOf(tab, tried));
  const card = (id: string) => {
    const i = item(id)!, own = owns(i), on = save.equipped[`${tab}.${i.slot}`] === i.id, trying = tried[i.slot] === i.id;
    const btn = on ? '<button class="ghost" data-act="equip" data-id="' + i.id + '">Retirer</button>'
      : own ? `<button data-act="equip" data-id="${i.id}">Équiper</button>`
      : i.level !== undefined ? `<button disabled>Niveau ${i.level}</button>`
      : `<button data-act="buy" data-id="${i.id}" ${save.coins < i.price! ? 'disabled' : ''}>${coin(i.price!)}</button>`;
    return `<div class="card${on ? ' on' : ''}${trying ? ' try' : ''}" data-act="try" data-id="${i.id}"><i class="sw" style="background:${hex(i.swatch)}"></i><b>${i.name}</b>${btn}</div>`;
  };
  panel('shop', () => `<h2>Boutique</h2>${wallet()}
    <p class="note">Touchez un objet pour l'essayer sur le personnage, faites glisser le personnage pour le tourner.</p>
    <div class="tabs">${(['protest', 'police'] as Camp[]).map((c) => `<button class="${c === tab ? '' : 'ghost'}" data-act="tab" data-camp="${c}">${CAMP_FR[c]}</button>`).join('')}</div>
    ${(Object.keys(SLOT_FR) as Slot[]).map((slot) => `<h3>${SLOT_FR[slot]}</h3><div class="grid">${ITEMS.filter((i) => (i.camp === tab || i.camp === 'all') && i.slot === slot).map((i) => card(i.id)).join('')}</div>`).join('')}
    <h3>Améliorations permanentes</h3>
    <p class="note">Valables dans les deux camps. En ligne, leur effet est plafonné au palier ${MULTI_CAP}, et l'hôte peut les couper (« partie équilibrée »).</p>
    ${UPGRADES.map((u) => {
      const t = save.upgrades[u.id] ?? 0;
      return `<div class="up"><div><b>${u.name}</b><span>${u.desc[tab]}</span><i class="pips">${'●'.repeat(t)}${'○'.repeat(u.tiers - t)}</i></div>
        ${t >= u.tiers ? '<button disabled>Max</button>' : `<button data-act="up" data-id="${u.id}" ${save.coins < upgradeCost(t) ? 'disabled' : ''}>${coin(upgradeCost(t))}</button>`}</div>`;
    }).join('')}`, (el) => {
    const a = el.dataset.act, i = item(el.dataset.id ?? '');
    if (a === 'tab') { tab = el.dataset.camp as Camp; tried = {}; }
    else if (a === 'try' && i) tried[i.slot] = tried[i.slot] === i.id ? undefined : i.id;
    else if (a === 'buy' && i) { buy(i, tab); delete tried[i.slot]; }
    else if (a === 'equip' && i) { toggleEquip(i, tab); delete tried[i.slot]; }
    else if (a === 'up') buyUpgrade(UPGRADES.find((u) => u.id === el.dataset.id)!);
    preview();
  });
  preview();
}

// ------------------------------------------------------------------ placard
function openSign() {
  let sign: Sign = loadSign();
  const paint = () => { const c = $('sign-preview') as HTMLCanvasElement; c.getContext('2d')!.drawImage(signCanvas(sign), 0, 0); };
  const attr = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  panel('sign', () => `<h2>Ma pancarte</h2>
    <p class="note">En manifestant, vous la portez au-dessus de la tête et les autres joueurs la voient en ligne. En jeu, [I] la brandit devant vous avec un slogan. Texte vide : pas de pancarte.</p>
    <canvas id="sign-preview" width="512" height="384"></canvas>
    <input id="sign-text" maxlength="${SIGN_MAX}" placeholder="Votre slogan" value="${attr(sign[0])}" autocomplete="off" spellcheck="false">
    <div class="sign-cols">${SIGN_COLS.map(([n, bg, fg], i) => `<button class="${i === sign[1] ? 'sel' : ''}" data-act="col" data-c="${i}" style="background:${bg};color:${fg}">${n}</button>`).join('')}</div>`,
  (el) => { sign = [sign[0], +el.dataset.c!]; saveSign(sign); queueMicrotask(paint); });
  $('sign').oninput = () => { sign = [($('sign-text') as HTMLInputElement).value, sign[1]]; saveSign(sign); paint(); };
  paint();
}

// ------------------------------------------------------------------ challenges
function openChallenges() {
  const row = (r: Row, k: number) => `<div class="ch${r.claimed ? ' claimed' : ''}"><div><b>${r.c.text}</b>
    <div class="bar"><div style="width:${(r.progress / r.c.goal) * 100}%"></div></div><span>${r.c.metric === 'survive' ? `${Math.floor(r.progress / 60)} / ${r.c.goal / 60} min` : `${r.progress} / ${r.c.goal}`}</span></div>
    ${r.claimed ? '<button disabled>Récupéré</button>' : `<button data-act="claim" data-k="${k}" ${r.done ? '' : 'disabled'}>${coin(r.c.reward)}</button>`}</div>`;
  let rows: Row[] = [];
  panel('challenges', () => {
    const l = lists();
    rows = [...l.daily, ...l.weekly, ...l.achievements];
    let k = 0;
    const section = (title: string, list: Row[]) => `<h3>${title}</h3>${list.map((r) => row(r, k++)).join('')}`;
    return `<h2>Défis</h2>${wallet()}${section('Quotidiens · renouvelés à minuit', l.daily)}${section('De la semaine · renouvelés le lundi', l.weekly)}${section('Succès', l.achievements)}`;
  }, (el) => {
    const coins = rows[+el.dataset.k!]?.claim() ?? 0;
    if (coins) grant(coins, Math.round(coins / 2));
  });
}

// ------------------------------------------------------------------ end of match
export function showEndRewards(r: MatchResult) {
  const { lines, coins, xp } = matchRewards(r);
  const done = record(r);
  const news = grant(coins, xp);
  const box = $('end-rewards');
  box.innerHTML = `<div class="gain">+${coins} <i class="coin"></i> ${CURRENCY} · +${xp} XP</div>
      <ul>${lines.map(([k, v]) => `<li><span>${k}</span><b>+${v}</b></li>`).join('')}</ul>
      <div class="lvl">Niveau ${save.level}<div class="xpbar"><div style="width:${(save.xp / xpNeeded(save.level)) * 100}%"></div></div>${save.xp} / ${xpNeeded(save.level)} XP</div>
      ${[...news, ...done.map((d) => `Défi réussi : ${d} (récompense dans « Défis »)`)].map((n) => `<p class="news">${n}</p>`).join('')}`;
}
