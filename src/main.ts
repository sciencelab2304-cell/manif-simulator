import { initRapier } from './core/physics';
import { Input } from './core/input';
import { loadSettings, saveSettings } from './core/settings';
import { AudioEngine } from './audio/audio';
import { Game } from './game';
import type { Camp } from './core/context';
import { ctx } from './core/context';
import { isTouch, enterFullscreen } from './core/device';
import { TouchControls } from './ui/touch';
import { showLobby } from './ui/lobby';
import { Net } from './net/net';
import { initMeta, selectedMap } from './ui/meta';
import { lookSpec, rules } from './meta/shop';

const $ = (id: string) => document.getElementById(id)!;
const settings = loadSettings();
let game: Game | null = null;
let audio: AudioEngine | null = null;
const input = new Input(document.body);
document.body.classList.toggle('touch', isTouch);
// no page zoom on phones: double tap (also blocked in CSS) and pinch, which iOS Safari allows despite the viewport tag
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
let lastTap = 0; // older browsers: a second tap within 300 ms on the game controls is not a zoom (they act on pointerdown)
$('hud').addEventListener('touchend', (e) => { if (e.timeStamp - lastTap < 300) e.preventDefault(); lastTap = e.timeStamp; }, { passive: false });

// ------------------------------------------------------------------ settings UI
const sens = $('s-sens') as HTMLInputElement, vol = $('s-vol') as HTMLInputElement, fov = $('s-fov') as HTMLInputElement;
const quality = $('s-quality') as HTMLSelectElement, blood = $('s-blood') as HTMLInputElement, invert = $('s-invert') as HTMLInputElement, third = $('s-third') as HTMLInputElement;
const voice = $('s-voice') as HTMLInputElement;
sens.value = String(settings.sensitivity); vol.value = String(settings.volume); fov.value = String(settings.fov);
quality.value = settings.quality; blood.checked = settings.blood; invert.checked = settings.invertY; third.checked = settings.thirdPerson; voice.checked = settings.voice;
const sync = () => {
  settings.sensitivity = +sens.value; settings.volume = +vol.value; settings.fov = +fov.value;
  settings.quality = quality.value as typeof settings.quality; settings.blood = blood.checked; settings.invertY = invert.checked; settings.thirdPerson = third.checked; settings.voice = voice.checked;
  saveSettings(settings);
  audio?.setVolume(settings.volume);
  if (net.voice) net.voice.on = settings.voice;
};
for (const el of [sens, vol, fov, quality, blood, invert, third, voice]) el.addEventListener('input', sync);

// ------------------------------------------------------------------ menu: name, camp, mode
const net = new Net();
ctx.net = net; // tests reach it through window.__manif before a match
const campButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.camp'));
const modeButtons = ['m-solo', 'm-create', 'm-join'].map((id) => $(id) as HTMLButtonElement);
const pseudo = $('pseudo') as HTMLInputElement, codeInput = $('m-code') as HTMLInputElement;
let camp: Camp = 'protest';
const pickCamp = (c: Camp) => { camp = c; campButtons.forEach((b) => b.classList.toggle('sel', b.dataset.camp === c)); };
const redrawMeta = initMeta(() => camp);
campButtons.forEach((b) => b.addEventListener('click', () => { pickCamp(b.dataset.camp as Camp); redrawMeta(); }));
try { pseudo.value = localStorage.getItem('manif-name') ?? localStorage.getItem('paves-name') ?? ''; } catch { /* ignore */ }
codeInput.value = new URLSearchParams(location.search).get('code') ?? '';
const name = () => { const n = pseudo.value.trim().slice(0, 16) || 'Anonyme'; try { localStorage.setItem('manif-name', n); } catch { /* ignore */ } return n; };
const busy = (b: boolean, msg = '') => { modeButtons.forEach((x) => (x.disabled = b)); $('loading').textContent = msg; };

async function online(how: 'create' | 'join', wanted?: string) {
  const code = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (how === 'join' && code.length < 5) { codeInput.focus(); $('loading').textContent = 'Saisissez le code de la partie.'; return; }
  busy(true, how === 'create' ? 'Création de la partie…' : 'Connexion à la partie…');
  net.looks = { protest: lookSpec('protest'), police: lookSpec('police') };
  net.options = { map: selectedMap(), balanced: false };
  try {
    if (how === 'create') await net.create(name(), camp, wanted); else await net.join(code, name(), camp, (msg) => busy(true, msg));
    busy(false);
    sync();
    showLobby(net, start);
  } catch (e) {
    net.leave();
    busy(false, (e as Error).message || 'Connexion impossible.');
  }
}
modeButtons[0].addEventListener('click', () => start(camp));
modeButtons[1].addEventListener('click', () => online('create'));
modeButtons[2].addEventListener('click', () => online('join'));
codeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') online('join'); });

/** The connection ended: from the lobby, back to the menu; in a match, end screen. */
net.onClosed = (why) => {
  net.leave();
  if (game) { game.showEnd(null, why); return; }
  $('lobby').classList.add('hidden');
  $('menu').classList.remove('hidden');
  busy(false, why);
};

function start(c: Camp) {
  if (game) return;
  sync();
  // online, purchased bonuses are capped, or off in a balanced match; the host chose the map
  rules.multi = net.multi;
  rules.balanced = net.multi && net.options.balanced;
  const map = net.multi ? net.options.map : selectedMap();
  audio = audio ?? new AudioEngine();
  audio.setVolume(settings.volume);
  audio.resume();
  if (isTouch) enterFullscreen(); else input.lock();
  busy(true, 'Construction de la ville… (quelques secondes)');
  $('lobby').classList.add('hidden');
  $('menu').classList.remove('hidden');
  // multiplayer: the menus lead back to the main menu, and the match keeps running behind the pause screen
  $('pause-net').classList.toggle('hidden', !net.multi);
  $('restart').classList.toggle('hidden', net.multi);
  $('again').textContent = net.multi ? 'Rejouer avec le groupe' : 'Rejouer';
  $('switch').textContent = net.multi ? 'Menu principal' : 'Changer de camp';
  // let the browser paint the message before the heavy city generation
  setTimeout(async () => {
    try {
      game = new Game(c, settings, input, audio!, net, map);
      busy(true, 'Préparation des graphismes…');
      await game.warmUp();
      $('menu').classList.add('hidden');
      game.start();
      if (isTouch) new TouchControls(input, c, () => setPaused(true));
      else if (!input.locked) setPaused(true);
    } catch (e) {
      $('loading').textContent = 'Erreur : ' + (e as Error).message;
      console.error(e);
    }
  }, 60);
}

// pause / resume: pointer lock on desktop, the ❚❚ button (or leaving the app) on touch screens
function setPaused(p: boolean) {
  if (!game || ctx.over) return;
  game.setPaused(p);
  $('pause').classList.toggle('hidden', !p);
  if (p) input.reset();
}
input.onLockChange = (locked) => setPaused(!locked);
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
$('resume').addEventListener('click', () => { if (isTouch) { enterFullscreen(); setPaused(false); } else input.lock(); });
$('app').addEventListener('click', () => { if (game && !ctx.over && !isTouch && !input.locked) input.lock(); });
const restart = (c: Camp | null) => {
  net.leave();
  try { if (c && !net.multi) sessionStorage.setItem('manif-autostart', c); else sessionStorage.removeItem('manif-autostart'); } catch { /* ignore */ }
  location.reload();
};
$('restart').addEventListener('click', () => restart(camp));
$('quit').addEventListener('click', () => restart(null));
$('again').addEventListener('click', () => {
  if (!net.multi) restart(camp);
  else if (net.isHost) again();
  else { ($('again') as HTMLButtonElement).disabled = true; $('again').textContent = 'En attente de l\'hôte…'; } // the host's 'again' brings everybody back
});
$('switch').addEventListener('click', () => restart(net.multi ? null : camp === 'police' ? 'protest' : 'police'));
/** Next match with the same group: the host opens the same game again after the reload, the others join it. */
function again() {
  const host = net.isHost;
  if (host) net.broadcast(['again']);
  try { sessionStorage.setItem('manif-again', JSON.stringify({ how: host ? 'create' : 'join', code: net.code, camp })); } catch { /* ignore */ }
  setTimeout(() => restart(null), host ? 300 : 0);
}
net.onAgain = again;
$('l-quit').addEventListener('click', () => restart(null));
window.addEventListener('pagehide', () => net.leave());

// ------------------------------------------------------------------ boot
initRapier().then(() => {
  busy(false, 'Choisissez votre camp, puis jouez seul ou à plusieurs.');
  let auto: string | null = null, next: { how: 'create' | 'join'; code: string; camp: Camp } | null = null;
  try {
    auto = sessionStorage.getItem('manif-autostart'); sessionStorage.removeItem('manif-autostart');
    next = JSON.parse(sessionStorage.getItem('manif-again') ?? 'null'); sessionStorage.removeItem('manif-again');
  } catch { /* ignore */ }
  if (auto === 'protest' || auto === 'police') pickCamp(auto);
  // straight into multiplayer: same group again, or an invite link (?code=…)
  if (next) { pickCamp(next.camp); codeInput.value = next.code; online(next.how, next.code); }
  else if (codeInput.value) online('join');
}).catch((e) => { $('loading').textContent = 'Erreur de chargement : ' + e; });

(window as any).__manif = ctx;
