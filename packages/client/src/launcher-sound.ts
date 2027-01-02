// The sound effects slider inside a game.
//
// The volume itself is the launcher's "Game sounds volume" (av.get().gameVolume), so a change made here is
// saved to the player's account and used in every game. Moving the slider:
//   - changes this game at once (the browser's copy of the settings, which launcher-av.ts listens to),
//   - asks the launcher to save it with { fgl: 1, type: 'av-set', settings: { gameVolume } }.
// Two ways to show it: put sliderHtml() in a menu the game already has, or call gameSound.open() from a
// speaker button. Sliders keep themselves up to date, even when the game redraws its menu.
// Same file in every game repo; the launcher side is public/av.js in Game-Launcher
// (docs/LAUNCHER_SYNC.md, "Audio & video").
import { av } from './launcher-av.js';

const KEY = 'fgl-av';
const STEP = 5;

interface Options {
  /** The game's own sound on/off switch, if it has one. Turning the slider up switches it back on. */
  isOn?: () => boolean;
  setOn?: (on: boolean) => void;
  /** Plays one short effect, so the player hears the new volume when they let go of the slider. */
  sample?: () => void;
}
let opt: Options = {};
let box: HTMLElement | null = null;
let back: HTMLElement | null = null;
/** While a finger is on a slider, older echoes from the launcher must not pull it back. */
let draggedAt = 0;

const volume = () => Math.round(av.get().gameVolume);
const isOn = () => opt.isOn?.() ?? true;
const shown = () => (isOn() ? volume() : 0);

function setVolume(to: number) {
  const gameVolume = Math.max(0, Math.min(100, Math.round(to)));
  if (!Number.isFinite(gameVolume)) return;
  let saved: object = av.get();
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null') ?? saved; } catch { /* keep the settings in memory */ }
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...saved, gameVolume }));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
  } catch { /* storage is off: the launcher's answer changes it */ }
  if (av.inLauncher) window.parent.postMessage({ fgl: 1, type: 'av-set', settings: { gameVolume } }, '*');
}

/** The slider and its percentage. Put it in the game's own settings row, next to a "Sound effects" label. */
function sliderHtml(label = 'Sound effects') {
  const v = shown();
  return `<span class="fgl-vol"><input type="range" min="0" max="100" step="${STEP}" value="${v}" data-fgl-vol aria-label="${label}"><output>${v}%</output></span>`;
}

function paint() {
  const v = shown(), busy = Date.now() - draggedAt < 500;
  document.querySelectorAll<HTMLInputElement>('input[data-fgl-vol]').forEach(i => {
    if (!busy) i.value = String(v);
    const out = i.nextElementSibling;
    if (out) out.textContent = `${i.value}%`;
  });
  const sw = box?.querySelector<HTMLInputElement>('[data-fgl-on]');
  if (sw) sw.checked = isOn();
}

function close() {
  box?.remove();
  box = null;
  back?.focus?.({ preventScroll: true });
  back = null;
}

/** A small pop-up with the slider, for a speaker button. Opens or closes. */
function open() {
  if (box) { close(); return; }
  back = document.activeElement as HTMLElement | null;
  box = document.createElement('div');
  box.className = 'fgl-vol-pop';
  box.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Sound"><header><b>Sound effects</b><button type="button" data-fgl-x aria-label="Close">✕</button></header>
    ${sliderHtml()}
    ${opt.setOn ? `<label><input type="checkbox" data-fgl-on ${isOn() ? 'checked' : ''}> Sounds on in this game</label>` : ''}
    <p>This volume is used in every game.</p><button type="button" data-fgl-more>Microphone, camera and voice volume</button></div>`;
  box.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t === box || t.closest('[data-fgl-x]')) close();
    else if (t.closest('[data-fgl-more]')) { close(); av.open(); }
  });
  document.body.appendChild(box);
  box.querySelector<HTMLInputElement>('[data-fgl-vol]')!.focus({ preventScroll: true });
}

document.addEventListener('input', e => {
  const t = e.target as HTMLInputElement;
  if (!t.matches?.('[data-fgl-vol]')) return;
  draggedAt = Date.now();
  const v = Number(t.value);
  if (v > 0 && !isOn()) opt.setOn?.(true);
  setVolume(v);
  paint();
});
document.addEventListener('change', e => {
  const t = e.target as HTMLInputElement;
  if (t.matches?.('[data-fgl-on]')) { opt.setOn?.(t.checked); paint(); if (t.checked) opt.sample?.(); }
  else if (t.matches?.('[data-fgl-vol]')) { draggedAt = 0; paint(); if (volume() > 0) opt.sample?.(); }
});
// Keys pressed on the slider or in the pop-up move the slider, not the game.
window.addEventListener('keydown', e => {
  if (box && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); return; }
  const t = e.target as HTMLElement;
  if (box?.contains(t) || (t.matches?.('[data-fgl-vol]') && /^(Arrow|Home|End|Page)/.test(e.key))) e.stopImmediatePropagation();
}, true);
av.onChange(paint);

export const gameSound = {
  setup(o: Options) { opt = o; },
  /** Call after the game's own on/off switch changed somewhere else. */
  refresh: paint,
  sliderHtml,
  open,
};

const style = document.createElement('style');
style.textContent = `.fgl-vol{display:inline-flex;align-items:center;gap:10px;min-width:0}
.fgl-vol input{flex:1 1 130px;width:130px;min-width:0;min-height:36px;margin:0;padding:0;touch-action:pan-y}
.fgl-vol output{min-width:3.2em;text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.fgl-vol-pop{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(6,10,16,.45)}
.fgl-vol-pop>div{box-sizing:border-box;width:min(340px,100%);max-height:100%;overflow:auto;padding:16px 18px 18px;border-radius:18px;background:#171c26;color:#f4f6fa;font:500 15px/1.4 system-ui,sans-serif;text-align:left;box-shadow:0 18px 50px rgba(0,0,0,.5),inset 0 0 0 1px rgba(255,255,255,.14)}
.fgl-vol-pop header{display:flex;align-items:center;justify-content:space-between;font-size:18px;margin:0 0 6px;padding:0}
.fgl-vol-pop .fgl-vol{display:flex}
.fgl-vol-pop input{accent-color:#ffb84a}
.fgl-vol-pop label{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;color:inherit;font:inherit}
.fgl-vol-pop label input{width:20px;height:20px;min-height:0;margin:0}
.fgl-vol-pop p{margin:4px 0 12px;color:#aeb7c6;font-size:13.5px}
.fgl-vol-pop button{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.1);color:#f4f6fa;font:600 14.5px system-ui,sans-serif;display:inline-flex;align-items:center;justify-content:center}
.fgl-vol-pop header button{width:44px;padding:0;margin-right:-8px}
.fgl-vol-pop [data-fgl-more]{width:100%}
.fgl-vol-pop button:hover{background:rgba(255,255,255,.18)}.fgl-vol-pop button:focus-visible,.fgl-vol-pop input:focus-visible{outline:3px solid #ffb84a;outline-offset:2px}`;
document.head.appendChild(style);
