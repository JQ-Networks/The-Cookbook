(function () {
  'use strict';

  // ---------- 首页：搜索 + 分类/作者筛选 ----------
  var grid = document.getElementById('grid');
  var q = document.getElementById('q');
  if (grid && q) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
    var state = { q: '', cat: '', author: '', time: '' };
    var countEl = document.getElementById('count');
    var emptyEl = document.getElementById('empty');

    function apply() {
      var terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      var shown = 0;
      cards.forEach(function (c) {
        var s = c.dataset.search;
        var ok = terms.every(function (t) { return s.indexOf(t) !== -1; }) &&
          (!state.cat || c.dataset.cats.split('|').indexOf(state.cat) !== -1) &&
          (!state.author || c.dataset.authors.split('|').indexOf(state.author) !== -1) &&
          (!state.time || c.dataset.time === state.time);
        c.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = (terms.length || state.cat || state.author || state.time)
        ? '找到 ' + shown + ' 道菜' : '共 ' + cards.length + ' 道菜';
      emptyEl.hidden = shown !== 0;
      var params = new URLSearchParams();
      if (state.q) params.set('q', state.q);
      if (state.cat) params.set('cat', state.cat);
      if (state.author) params.set('author', state.author);
      if (state.time) params.set('time', state.time);
      var qs = params.toString();
      history.replaceState(null, '', qs ? '?' + qs : location.pathname);
    }

    function setChip(group, value) {
      state[group] = value;
      document.querySelectorAll('.chip-row[data-group="' + group + '"] .chip').forEach(function (b) {
        b.classList.toggle('active', b.dataset.value === value);
      });
    }

    document.querySelectorAll('.chip-row').forEach(function (row) {
      row.addEventListener('click', function (e) {
        var btn = e.target.closest('.chip');
        if (!btn) return;
        var g = row.dataset.group;
        setChip(g, state[g] === btn.dataset.value ? '' : btn.dataset.value);
        apply();
      });
    });
    q.addEventListener('input', function () { state.q = q.value.trim(); apply(); });

    var init = new URLSearchParams(location.search);
    if (init.get('q')) { q.value = init.get('q'); state.q = q.value; }
    if (init.get('cat')) setChip('cat', init.get('cat'));
    if (init.get('author')) setChip('author', init.get('author'));
    if (init.get('time')) setChip('time', init.get('time'));
    if (state.q || state.cat || state.author || state.time) apply();

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
    });
  }

  // ---------- 详情页：配料打勾（按菜谱记住） ----------
  var ing = document.querySelector('.ing-list');
  if (ing) {
    var key = 'cookbook-ing:' + location.pathname;
    var items = Array.prototype.slice.call(ing.querySelectorAll('li'));
    var saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) {}
    items.forEach(function (li, i) { if (saved.indexOf(i) !== -1) li.classList.add('done'); });
    function save() {
      var done = [];
      items.forEach(function (li, i) { if (li.classList.contains('done')) done.push(i); });
      try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) {}
    }
    ing.addEventListener('click', function (e) {
      var li = e.target.closest('li');
      if (!li || e.target.closest('a')) return;
      li.classList.toggle('done');
      save();
    });
    var reset = document.getElementById('reset-ing');
    if (reset) reset.addEventListener('click', function () {
      items.forEach(function (li) { li.classList.remove('done'); });
      save();
    });
  }

  // ---------- 详情页：点击步骤高亮当前进度 ----------
  var steps = document.getElementById('steps');
  if (steps) {
    steps.addEventListener('click', function (e) {
      var li = e.target.closest('ol > li');
      if (!li || e.target.closest('a')) return;
      var was = li.classList.contains('current');
      steps.querySelectorAll('ol > li.current').forEach(function (x) { x.classList.remove('current'); });
      if (!was) li.classList.add('current');
    });
  }

  // ---------- mermaid 甘特图 ----------
  var blocks = document.querySelectorAll('pre > code.language-mermaid, pre > code.mermaid');
  if (blocks.length) {
    blocks.forEach(function (code) {
      var pre = document.createElement('pre');
      pre.className = 'mermaid';
      pre.textContent = code.textContent;
      var wrap = document.createElement('div');
      wrap.className = 'mermaid-wrap';
      wrap.appendChild(pre);
      code.parentNode.replaceWith(wrap);
    });
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    import('https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs').then(function (m) {
      m.default.initialize({
        startOnLoad: false,
        theme: dark ? 'dark' : 'neutral',
        gantt: { useWidth: 900, barHeight: 22, fontSize: 13 }
      });
      m.default.run({ querySelector: 'pre.mermaid' });
    });
  }

  // ---------- 屏幕常亮（Screen Wake Lock） ----------
  var wake = { want: false, lock: null, supported: 'wakeLock' in navigator };
  var wakeBtn = document.getElementById('wake-btn');
  function timersRunning() { return loadTimers().some(function (t) { return !t.ack; }); }
  function syncWake() {
    var need = wake.want || timersRunning();
    if (!wake.supported) return;
    if (need && !wake.lock && document.visibilityState === 'visible') {
      navigator.wakeLock.request('screen').then(function (l) {
        wake.lock = l;
        l.addEventListener('release', function () { wake.lock = null; renderWakeBtn(); });
        renderWakeBtn();
      }).catch(function () {});
    } else if (!need && wake.lock) {
      wake.lock.release(); wake.lock = null;
    }
    renderWakeBtn();
  }
  function renderWakeBtn() {
    if (!wakeBtn) return;
    wakeBtn.classList.toggle('on', !!wake.lock);
    wakeBtn.querySelector('span').textContent = wake.lock
      ? (wake.want ? '屏幕常亮中' : '计时中，屏幕常亮') : '保持屏幕常亮';
  }
  if (wakeBtn && wake.supported) {
    wakeBtn.hidden = false;
    wakeBtn.addEventListener('click', function () {
      wake.want = !(wake.want && wake.lock);
      if (!wake.want && wake.lock && !timersRunning()) { wake.lock.release(); wake.lock = null; }
      syncWake();
    });
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { syncWake(); tick(); }
  });

  // ---------- 计时器：步骤里的「10 分钟」可以点击计时，结束时间存在 localStorage ----------
  var TKEY = 'cookbook-timers';
  function loadTimers() { try { return JSON.parse(localStorage.getItem(TKEY) || '[]'); } catch (e) { return []; } }
  function saveTimers(list) { try { localStorage.setItem(TKEY, JSON.stringify(list)); } catch (e) {} }
  var audioCtx = null;
  function unlockAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }
  function beep() {
    if (!audioCtx || audioCtx.state !== 'running') return;
    [0, 0.25, 0.5].forEach(function (d) {
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      var t = audioCtx.currentTime + d;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.start(t); o.stop(t + 0.22);
    });
  }

  if (steps) {
    var UNIT = { '秒': 1, '分钟': 60, '分': 60, 'min': 60, 'mins': 60, '小时': 3600, 'h': 3600 };
    var RE = /(半小时)|(\d+(?:\.\d+)?)(?:\s*[-~～到至]\s*(\d+(?:\.\d+)?))?\s*(小时|分钟|mins?|h|秒)(?![a-z])/gi;
    var walker = document.createTreeWalker(steps, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return n.parentNode.closest('figure, h1, h2, h3, h4, a, button, code') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue; RE.lastIndex = 0;
      if (!RE.test(text)) return;
      RE.lastIndex = 0;
      var frag = document.createDocumentFragment(), last = 0, m;
      while ((m = RE.exec(text))) {
        var sec = m[1] ? 1800 : parseFloat(m[2]) * UNIT[m[4].toLowerCase()];
        if (!sec || sec > 86400) continue;
        frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'timer-chip'; b.dataset.sec = Math.round(sec);
        b.textContent = m[0];
        b.title = '点击开始计时';
        frag.appendChild(b);
        last = m.index + m[0].length;
      }
      frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
    steps.addEventListener('click', function (e) {
      var b = e.target.closest('.timer-chip');
      if (!b) return;
      e.stopPropagation();
      unlockAudio();
      var li = b.closest('li');
      var stepNo = li && li.parentNode.tagName === 'OL' ? Array.prototype.indexOf.call(li.parentNode.children, li) + 1 : 0;
      var ctx = (li || b.parentNode).textContent.replace(/\s+/g, ' ').trim();
      if (ctx.length > 18) ctx = ctx.slice(0, 18) + '…';
      var list = loadTimers();
      list.push({
        id: Date.now().toString(36), end: Date.now() + b.dataset.sec * 1000, total: +b.dataset.sec,
        label: (stepNo ? '第 ' + stepNo + ' 步 · ' : '') + ctx,
        title: (document.querySelector('.recipe-head h1') || {}).textContent || '', url: location.pathname
      });
      saveTimers(list); tick(); syncWake();
    }, true);
  }

  var dock = document.createElement('div');
  dock.className = 'timer-dock'; dock.hidden = true;
  document.body.appendChild(dock);
  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }
  var lastBeep = 0;
  function tick() {
    var list = loadTimers(), now = Date.now(), ringing = false;
    dock.hidden = !list.length;
    document.body.classList.toggle('has-dock', list.length > 0);
    dock.innerHTML = list.map(function (t) {
      var left = (t.end - now) / 1000, done = left <= 0;
      if (done && !t.ack) ringing = true;
      var other = t.url !== location.pathname;
      return '<div class="timer' + (done ? ' done' : '') + '" data-id="' + t.id + '">' +
        '<div class="timer-info">' +
          (other ? '<a href="' + t.url + '">' + esc(t.title) + '</a>' : '') +
          '<span class="timer-label">' + esc(t.label) + '</span>' +
        '</div>' +
        '<div class="timer-time">' + (done ? '<b>到时间了</b><small>超时 ' + fmt(-left) + '</small>' : fmt(left)) + '</div>' +
        '<div class="timer-actions">' +
          (done ? '' : '<button data-act="plus" type="button" title="加 1 分钟">+1′</button>') +
          '<button data-act="del" type="button" title="' + (done ? '知道了' : '取消') + '">' + (done ? '✓' : '✕') + '</button>' +
        '</div>' +
        (done ? '' : '<i class="timer-bar" style="width:' + (100 - left / t.total * 100).toFixed(1) + '%"></i>') +
      '</div>';
    }).join('');
    if (ringing && now - lastBeep > 2500 && document.visibilityState === 'visible') {
      lastBeep = now; beep();
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  dock.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    unlockAudio();
    var id = b.closest('.timer').dataset.id, list = loadTimers();
    if (b.dataset.act === 'del') list = list.filter(function (t) { return t.id !== id; });
    if (b.dataset.act === 'plus') list.forEach(function (t) { if (t.id === id) { t.end += 60000; t.total += 60; } });
    saveTimers(list); tick(); syncWake();
  });
  window.addEventListener('storage', function (e) { if (e.key === TKEY) { tick(); syncWake(); } });
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  setInterval(tick, 1000);
  tick(); syncWake();

  // ---------- 分享：手机弹系统分享面板，电脑复制「菜名 + 中文链接」 ----------
  var shareBtn = document.getElementById('share-btn');
  if (shareBtn) {
    var label = shareBtn.querySelector('span');
    var flash = function (text) {
      label.textContent = text;
      shareBtn.classList.add('done');
      clearTimeout(flash.t);
      flash.t = setTimeout(function () { label.textContent = '分享'; shareBtn.classList.remove('done'); }, 2000);
    };
    var copyText = function (text) {
      if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
      return new Promise(function (resolve, reject) {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        ok ? resolve() : reject();
      });
    };
    shareBtn.addEventListener('click', function () {
      var title = shareBtn.dataset.title;
      var url = location.origin + location.pathname;
      try { url = decodeURI(url); } catch (e) {}
      var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      if (touch && navigator.share) {
        navigator.share({ title: title, url: url }).catch(function () {});
        return;
      }
      copyText(title + ' ' + url).then(function () { flash('已复制链接'); }, function () { flash('复制失败'); });
    });
  }
})();
