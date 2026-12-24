import { clock } from './kitchen.js';
import { h } from './dom.js';
const KEY = 'cookbook-timers', box = document.getElementById('timers'), title = () => document.title.replace(/^⏰ [^·]*· /, '');
let list = []; try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* none saved */ }
let audio, lastBeep = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* still works until reload */ } };
const left = t => t.paused ?? (t.end - Date.now()) / 1000;
function beep() {
  if (!audio || audio.state !== 'running') return;
  [0, .22, .44].forEach(d => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2); });
}
const wake = () => { try { audio ??= new AudioContext(); audio.resume(); } catch { /* silent */ } };
document.addEventListener('pointerdown', wake); document.addEventListener('keydown', wake);
export function startTimer(name, seconds, slug) {
  let n = 2, full = name; while (list.some(t => t.name === full)) full = `${name} (${n++})`;
  list.push({ id: crypto.randomUUID(), name: full, end: Date.now() + seconds * 1000, total: seconds, paused: null, slug }); save(); draw();
}
function draw() {
  box.replaceChildren(...list.map(t => {
    const upd = f => () => { f(); save(); draw(); };
    const name = h('input', { value: t.name, 'aria-label': 'Timer name', maxLength: 60, onchange: e => { t.name = e.target.value.trim() || t.name; save(); draw(); }, onkeydown: e => e.key === 'Enter' && e.target.blur() });
    return h('div', { class: 'timer', 'data-id': t.id }, h('div', { class: 't-top' }, name, h('button', { class: 'quiet', 'aria-label': `Remove ${t.name}`, onclick: upd(() => list = list.filter(x => x !== t)) }, '✕')),
      h('div', { class: 't-row' }, h('a', { href: `#/r/${t.slug}`, class: 'time', role: 'timer', 'aria-label': `Open recipe for ${t.name}` }),
        h('button', { class: 'small', 'aria-label': `Add 1 minute to ${t.name}`, onclick: upd(() => { if (t.paused != null) t.paused += 60; else t.end = Math.max(t.end, Date.now()) + 60000; t.total = Math.max(t.total, left(t)); }) }, '+1 min'),
        h('button', { class: 'small pause', onclick: upd(() => { if (left(t) <= 0) list = list.filter(x => x !== t); else if (t.paused != null) { t.end = Date.now() + t.paused * 1000; t.paused = null; } else t.paused = left(t); }) })),
      h('div', { class: 'bar' }, h('i')));
  })); tick();
}
function tick() {
  let ringing = null;
  for (const t of list) {
    const el = box.querySelector(`[data-id="${t.id}"]`), s = left(t); if (!el) continue;
    const done = s <= 0; if (done) ringing = t;
    el.classList.toggle('done', done); el.querySelector('.time').textContent = done ? 'Done!' : clock(s);
    el.querySelector('.pause').textContent = done ? 'Stop' : t.paused != null ? 'Resume' : 'Pause';
    el.querySelector('i').style.width = `${Math.max(0, Math.min(100, 100 - s / t.total * 100))}%`;
  }
  const base = title(); const want = ringing ? `⏰ ${ringing.name} · ${base}` : base; if (document.title !== want) document.title = want;
  if (ringing && Date.now() - lastBeep > 2500) { lastBeep = Date.now(); beep(); }
}
setInterval(tick, 500); draw();
