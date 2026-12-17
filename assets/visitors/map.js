// Render only server totals. Local previews, tests, and alternate hosts never count visits.
(async function () {
  'use strict';
  const mount = document.getElementById('visitor-heatmap');
  if (!mount || mount.shadowRoot) return;
  const root = mount.attachShadow({mode: 'open'});
  root.textContent = 'Loading visitor map…';
  const endpoint = mount.dataset.endpoint;
  const options = {credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'};
  async function views() {
    if (document.prerendering) {
      await new Promise(resolve => document.addEventListener('prerenderingchange', resolve, {once: true}));
    }
    if (location.origin === 'https://moneishkumar.com' && window.top === window.self &&
        ['/', '/index.html'].includes(location.pathname)) {
      // Never retry a write: a network timeout does not mean it failed.
      try {
        await fetch(endpoint, {...options, method: 'POST', headers: {'X-Page-View': '1'}, signal: AbortSignal.timeout(6000)});
      } catch { /* Still try to show the existing totals. */ }
    }
    const response = await fetch(endpoint, {...options, signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error('Counter unavailable');
    return response.json();
  }
  try {
    const [layout, centers, records] = await Promise.all([
      fetch('assets/visitors/map.html').then(r => { if (!r.ok) throw new Error(); return r.text(); }),
      fetch('assets/visitors/centers.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }),
      views()
    ]);
    root.innerHTML = layout;
    render(records, centers);
  } catch {
    root.textContent = 'Visitor map temporarily unavailable.';
  }

  function render(records, centers) {
    const el = id => root.getElementById(id);
    const labels = new Intl.DisplayNames(['en'], {type: 'region'});
    const fmt = n => n.toLocaleString('en-US');
    const points = records.filter(r => /^[A-Z]{2}$/.test(r.country) && Number.isSafeInteger(r.views) && r.views > 0)
      .map(({country: id, views: count}) => ({id, count, name: labels.of(id), center: centers[id]}))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const byID = new Map(points.map(p => [p.id, p]));
    const total = points.reduce((sum, p) => sum + p.count, 0);
    const map = el('map'), svg = el('graphic'), world = el('world'), tip = el('tip'), picker = el('country');
    const share = p => (p.count / total * 100).toFixed(1) + '%';
    el('total').textContent = fmt(total);
    el('count').textContent = points.length;
    let selected = null, z = 1, x = 0, y = 0, drag = null, moved = false;
    function draw() {
      x = Math.max(960 * (1-z), Math.min(x, 0));
      y = Math.max(437 * (1-z), Math.min(y, 0));
      world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
      map.classList.toggle('zoomed', z > 1);
      el('minus').disabled = z <= 1;
      el('plus').disabled = z >= 4;
      for (const p of points) {
        if (p.center) el('point-'+p.id).setAttribute('transform', `translate(${p.center.join(' ')}) scale(${1/Math.sqrt(z)})`);
      }
      tip.hidden = true;
    }
    let highlighted;
    function highlight(p) {
      if (highlighted === p) return;
      for (const item of [highlighted, p]) {
        if (!item) continue;
        for (const prefix of ['point-', 'land-']) el(prefix+item.id)?.classList.toggle('selected', item === p);
      }
      highlighted = p;
    }
    function choose(p, center) {
      selected = p;
      picker.value = p ? p.id : '';
      highlight(p);
      el('selection').textContent = p ? `${fmt(p.count)} ${p.count === 1 ? 'view' : 'views'} · ${share(p)}` : 'Select a country to see its share';
      for (const b of el('top').children) b.setAttribute('aria-pressed', String(b.dataset.id === p?.id));
      if (center && p?.center) {
        z = Math.max(2, z);
        x = 480 - p.center[0]*z;
        y = 218.5 - p.center[1]*z;
        draw();
      }
    }
    function zoom(n) {
      const old = z;
      z = Math.min(4, Math.max(1, z*n));
      const [a, b] = selected?.center || [(480-x)/old, (218.5-y)/old];
      x = 480 - a*z;
      y = 218.5 - b*z;
      draw();
    }
    for (const p of points) {
      const value = Math.sqrt(p.count / points[0].count);
      const color = `rgb(${Math.round(195-186*value)},${Math.round(227-129*value)},${Math.round(255-71*value)})`;
      let land = el('land-'+p.id);
      // Small islands omitted in the low-resolution atlas still get a selectable mark.
      if (!land && p.center) {
        land = document.createElementNS(svg.namespaceURI, 'path');
        land.id = 'land-'+p.id;
        land.setAttribute('d', `M${p.center.join(' ')}m-3,0a3,3 0 1,0 6,0a3,3 0 1,0 -6,0`);
        el('land').append(land);
      }
      if (land) {
        land.dataset.country = p.id;
        land.style.setProperty('--heat', color);
      }
      if (p.center) {
        const g = document.createElementNS(svg.namespaceURI, 'g');
        g.id = 'point-'+p.id;
        g.dataset.country = p.id;
        for (const [type, radius] of [['halo', Math.max(4, 27*value)], ['core', Math.max(2, 5*value)]]) {
          const circle = document.createElementNS(svg.namespaceURI, 'circle');
          circle.setAttribute('class', type);
          circle.setAttribute('r', radius);
          g.append(circle);
        }
        el('dots').append(g);
      }
      const row = document.createElement('tr');
      for (const text of [p.name, fmt(p.count), share(p)]) {
        const td = document.createElement('td');
        td.textContent = text;
        row.append(td);
      }
      el('rows').append(row);
      if (el('top').children.length < 5) {
        const b = document.createElement('button'), n = document.createElement('span');
        b.textContent = p.name;
        b.dataset.id = p.id;
        b.setAttribute('aria-pressed', 'false');
        n.textContent = fmt(p.count);
        b.append(n);
        b.onclick = () => choose(p, true);
        el('top').append(b);
      }
    }
    for (const p of [...points].sort((a,b) => a.name.localeCompare(b.name))) picker.add(new Option(p.name,p.id));
    picker.onchange = () => choose(byID.get(picker.value), true);
    function mode(heat) {
      world.classList.toggle('heat', heat);
      el('keys').classList.toggle('heat', heat);
      el('bubble').setAttribute('aria-pressed', String(!heat));
      el('shade').setAttribute('aria-pressed', String(heat));
      tip.hidden = true;
    }
    el('bubble').onclick = () => mode(false);
    el('shade').onclick = () => mode(true);
    el('plus').onclick = () => zoom(1.6);
    el('minus').onclick = () => zoom(1/1.6);
    el('reset').onclick = () => { z=1; x=y=0; choose(null); draw(); };
    function target(e) { return byID.get(e.target.closest('[data-country]')?.dataset.country); }
    svg.addEventListener('pointerdown', e => {
      moved = false;
      if (z === 1 || e.button !== 0) return;
      drag = {a:e.clientX, b:e.clientY, x, y, id:e.pointerId};
    });
    svg.addEventListener('pointermove', e => {
      if (drag && drag.id === e.pointerId) {
        const dx=e.clientX-drag.a, dy=e.clientY-drag.b;
        if (!moved && Math.hypot(dx,dy) < 4) return;
        if (!moved) svg.setPointerCapture(e.pointerId);
        moved = true;
        map.classList.add('dragging');
        const k = 960 / svg.getBoundingClientRect().width;
        x = drag.x + dx*k; y = drag.y + dy*k;
        draw(); return;
      }
      const p = target(e);
      highlight(p || selected);
      tip.hidden = !p;
      if (!p) return;
      const box = map.getBoundingClientRect();
      tip.textContent = `${p.name} · ${fmt(p.count)}`;
      const edge = tip.offsetWidth/2 + 5;
      tip.style.left = Math.max(edge,Math.min(box.width-edge,e.clientX-box.left))+'px';
      tip.style.top = Math.max(tip.offsetHeight+5,e.clientY-box.top-11)+'px';
    });
    function endDrag() { drag=null; map.classList.remove('dragging'); }
    svg.addEventListener('pointerup',endDrag);
    svg.addEventListener('pointercancel',endDrag);
    svg.addEventListener('pointerleave',()=>{ if (!moved) endDrag(); tip.hidden=true; highlight(selected); });
    svg.addEventListener('click',e=>{ if (!moved && target(e)) choose(target(e),false); });
    mode(true);
    draw();
    if (!total) {
      el('state').hidden = false;
      el('state').textContent = 'No country counts yet.';
      for (const selector of ['.detail', '.popular', 'details']) root.querySelector(selector).hidden=true;
    }
  }
})();
