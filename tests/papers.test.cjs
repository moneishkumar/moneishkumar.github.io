'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/papers.js'), 'utf8');

function run(options = {}) {
  const events = {};
  const frames = [];
  const images = [{ events: {}, addEventListener(k, fn) { this.events[k] = fn; } }];
  const cards = Array.from({ length: options.empty ? 0 : 8 }, (_, i) => ({
    id: i, top: 190 + i * 280, bottom: 430 + i * 280, children: [], classes: new Set(),
    getBoundingClientRect() { return { top: this.top, bottom: this.bottom }; },
    contains(el) { return el.card === this; },
    classList: { toggle(k, selected) { if (selected) cards[i].classes.add(k); else cards[i].classes.delete(k); } }
  }));
  const badges = [];
  const venues = (options.dates || []).map(published => ({
    dataset: { published }, after(badge) { badges.push([published, badge.className, badge.textContent]); }
  }));
  const sectionClasses = new Set();
  const section = {
    events: {}, classes: sectionClasses,
    classList: { toggle(k, on) { if (on) sectionClasses.add(k); else sectionClasses.delete(k); } },
    querySelectorAll(s) {
      return { '.paper': cards, 'img': images, '.paper-venue[data-published]': venues }[s];
    },
    addEventListener(k, fn) { this.events[k] = fn; }
  };
  const scrollingElement = { scrollHeight: 4000, clientHeight: 800, scrollTop: 100 };
  const document = {
    scrollingElement, documentElement: scrollingElement,
    createElement(tag) { assert.equal(tag, 'span'); return {}; },
    activeElement: { matches() { return false; } },
    getElementById() { return options.noSection ? null : section; }
  };
  const window = {
    innerHeight: 800,
    addEventListener(k, fn, config) { events[k] = { fn, config }; },
    requestAnimationFrame(fn) { frames.push(fn); }
  };
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [options.today || '2026-12-25'])); }
  }
  vm.runInNewContext(source, { document, window, Array, Infinity, Boolean, Date: TestDate });
  const active = () => cards.filter(c => c.classes.has('is-focused')).map(c => c.id);
  const flush = () => { while (frames.length) frames.shift()(); };
  return { cards, images, document, window, section, events, frames, active, flush, badges };
}

function atBottom(r, height = 800, remaining = 0) {
  r.window.innerHeight = height;
  r.document.documentElement.clientHeight = height;
  r.document.documentElement.scrollTop = 4000 - height - remaining;
  r.cards.forEach(c => { c.top = -1000; c.bottom = -760; });
  r.cards[6].top = height * 0.32;
  r.cards[6].bottom = height * 0.60;
  r.cards[7].top = height * 0.65;
  r.cards[7].bottom = height * 0.94;
}
function scroll(r) { r.events.scroll.fn(); r.flush(); }
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('PASS ' + name); }

check('Last paper wins at desktop page end even when previous paper is nearer center', () => {
  const r = run(); atBottom(r); scroll(r); assert.deepEqual(r.active(), [7]);
});
check('Last paper wins at tall/mobile viewport page end', () => {
  const r = run(); atBottom(r, 1200); scroll(r); assert.deepEqual(r.active(), [7]);
});
check('Fractional bottom rounding is tolerated', () => {
  const r = run(); atBottom(r, 800, 1.5); scroll(r); assert.deepEqual(r.active(), [7]);
});
check('Scrolling away from bottom restores nearest-center paper', () => {
  const r = run(); atBottom(r); scroll(r); r.document.scrollingElement.scrollTop -= 20;
  scroll(r); assert.deepEqual(r.active(), [6]);
});
check('Keyboard-visible focus keeps priority at page end', () => {
  const r = run(); atBottom(r); r.document.activeElement = { card: r.cards[6], matches() { return true; } };
  r.section.events.focusin(); r.flush(); assert.deepEqual(r.active(), [6]);
});
check('Mouse focus does not block last paper at page end', () => {
  const r = run(); atBottom(r); r.document.activeElement = { card: r.cards[6], matches() { return false; } };
  scroll(r); assert.deepEqual(r.active(), [7]);
});
check('Offscreen last paper is not forced into focus', () => {
  const r = run(); atBottom(r); r.cards[7].top = -300; r.cards[7].bottom = 70;
  scroll(r); assert.deepEqual(r.active(), [6]);
});
check('Non-scrollable page does not force the last card', () => {
  const r = run(); atBottom(r); r.document.scrollingElement.scrollHeight = 800;
  r.document.scrollingElement.scrollTop = 0; scroll(r); assert.deepEqual(r.active(), [6]);
});
check('documentElement fallback handles missing scrollingElement', () => {
  const r = run(); atBottom(r); r.document.scrollingElement = null;
  scroll(r); assert.deepEqual(r.active(), [7]);
});
check('No Papers section is a no-op', () => { assert.deepEqual(Object.keys(run({ noSection: true }).events), []); });
check('Empty Papers section is a no-op', () => { assert.deepEqual(Object.keys(run({ empty: true }).events), []); });
check('Only nearest visible paper is selected normally', () => { assert.deepEqual(run().active(), [0]); });
check('Spotlight adds no In focus labels', () => { assert(!source.includes('In focus')); assert(run().cards.every(c => c.children.length === 0)); });
check('Only recent releases get New, once even after scrolling', () => {
  const r = run({ dates: ['2026-12-25', '2026-12-04', '2026-06-25', '2025-10-18', '2026-12-26', '2026-11-31', ''] });
  scroll(r); scroll(r);
  assert.deepEqual(r.badges, [['2026-12-25', 'paper-new', 'New'], ['2026-12-04', 'paper-new', 'New']]);
});
check('FOCUS expires six calendar months after its first release', () => {
  const dates = ['2026-12-04'];
  assert.equal(run({ dates, today: '2027-06-03T23:59:59Z' }).badges.length, 1);
  assert.equal(run({ dates, today: '2027-06-04T00:00:00Z' }).badges.length, 0);
});
check('Month-end expiry clamps to February in normal and leap years', () => {
  for (const [date, lastDay] of [['2026-08-31', '2027-02-28'], ['2027-08-31', '2028-02-29']]) {
    assert.equal(run({ dates: [date], today: Date.parse(lastDay) - 1 }).badges.length, 1);
    assert.equal(run({ dates: [date], today: lastDay }).badges.length, 0);
  }
});
check('All eight papers can be selected', () => {
  const r = run(); for (let n = 0; n < 8; n++) {
    r.cards.forEach(c => { c.top = 190 + (c.id - n) * 280; c.bottom = c.top + 240; });
    scroll(r); assert.deepEqual(r.active(), [n]);
  }
});
check('Scroll events coalesce and are passive', () => {
  const r = run(); r.events.scroll.fn(); r.events.scroll.fn(); r.events.resize.fn();
  assert.equal(r.frames.length, 1); assert.equal(r.events.scroll.config.passive, true); r.flush();
});
check('No visible cards clears focus and neighbor fading', () => {
  const r = run(); r.cards.forEach(c => { c.top = -300; c.bottom = -100; });
  scroll(r); assert.deepEqual(r.active(), []); assert(!r.section.classes.has('has-focused-paper'));
});
check('Late image loads coalesce recalculation', () => {
  const r = run(); r.images[0].events.load(); r.images[0].events.error(); assert.equal(r.frames.length, 1);
});
console.log(passed + ' checks passed');
