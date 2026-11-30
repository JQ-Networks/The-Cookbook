/* global hexo */
'use strict';

// 菜谱主题的服务端逻辑：
// 1. 把 markdown 里的 ../images/ 换成站点根路径（源文件保持 ../images/，编辑器里能预览）
// 2. 从已有的「## 用时 / ## 配料表 / ## Author / ## 成品」等段落里提取卡片和详情页需要的信息
//    front-matter 里写了 cover / time / description 时优先用 front-matter

hexo.extend.filter.register('before_post_render', data => {
  if (typeof data.content === 'string') {
    data.content = data.content
      .replace(/\]\(\s*(?:\.\.\/)+images\//g, '](/images/')
      .replace(/src=(["'])(?:\.\.\/)+images\//g, 'src=$1/images/');
  }
  return data;
});

// {% youtube id %}：Hexo 7 起不再内置
hexo.extend.tag.register('youtube', ([id]) =>
  `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube" loading="lazy" allowfullscreen allow="encrypted-media; picture-in-picture"></iframe></div>`);

const stripTags = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();

// 把渲染后的 HTML 按 <h2> 切成段落
function splitSections(html) {
  const parts = html.split(/(?=<h2[\s>])/);
  const intro = parts[0].startsWith('<h2') ? '' : parts.shift();
  const sections = parts.map(part => {
    const m = part.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
    const title = m ? stripTags(m[1]) : '';
    return { title, html: part, body: m ? part.slice(m[0].length) : part };
  });
  return { intro, sections };
}

// 原始 markdown 中某个 "## 标题" 下的文本
function rawSection(raw, names) {
  const re = new RegExp(`^##\\s*(?:${names.join('|')})\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'mi');
  const m = (raw || '').match(re);
  return m ? m[1].trim() : '';
}

function firstImage(raw) {
  const m = (raw || '').match(/!\[[^\]]*\]\(\s*([^)\s]+)/);
  if (!m) return '';
  return m[1].replace(/^(?:\.\.\/)+images\//, '/images/');
}

function parseAuthors(post) {
  const text = rawSection(post._content, ['Author', '作者']);
  const roles = [];
  text.split(/\n+/).forEach(line => {
    const m = line.match(/^\s*(Post|Recipe|记录|菜谱|做法)\s*[:：]\s*(.+)$/i);
    if (m) {
      const role = /post|记录/i.test(m[1]) ? '记录' : '菜谱';
      roles.push({ role, name: m[2].trim() });
    } else if (line.trim()) {
      roles.push({ role: '作者', name: line.trim() });
    }
  });
  return roles;
}

hexo.extend.helper.register('is_recipe', post => post.recipe !== false);

hexo.extend.helper.register('recipe_meta', function(post) {
  const raw = post._content || '';
  const timeText = post.time || rawSection(raw, ['用时', '时间'])
    .split(/\n+/).map(s => s.trim()).filter(Boolean).join(' · ');
  const ingredients = rawSection(raw, ['配料表', '食材', '材料']);
  const tags = post.tags ? post.tags.map(t => t.name) : [];
  const categories = post.categories ? post.categories.map(c => c.name) : [];
  const cover = post.cover ? String(post.cover).replace(/^(?:\.\.\/)+images\//, '/images/') : firstImage(raw);
  // 总时长：front-matter minutes > 流程图总时长 > 「用时」文字里最长的一段
  let minutes = Number(post.minutes) || 0;
  if (!minutes) {
    const g = raw.match(/```mermaid\s*\n([\s\S]*?)```/);
    const parsed = g && parseGantt(g[1]);
    if (parsed) minutes = parsed.total;
  }
  if (!minutes && timeText) {
    const re = /([\d.]+)\s*(小时|h|分钟|min)/gi; let m;
    while ((m = re.exec(timeText))) minutes = Math.max(minutes, parseFloat(m[1]) * (/小时|h/i.test(m[2]) ? 60 : 1));
  }
  const bucket = !minutes ? '' : minutes <= 30 ? '30 分钟内' : minutes <= 60 ? '1 小时内' : minutes <= 180 ? '1–3 小时' : '3 小时以上';
  return {
    cover: this.cover_url(post, cover),
    coverOriginal: this.cover_url(post, cover, 'original'),
    minutes,
    bucket,
    time: timeText,
    shortTime: minutes ? fmtDur(minutes) : (timeText.split(' · ')[0] || '').replace(/[（(].*$/, '').trim(),
    authors: tags,
    roles: parseAuthors(post),
    categories,
    description: post.description || '',
    search: [post.title, categories.join(' '), tags.join(' '), ingredients.replace(/[#*`>\-\d.]/g, ' ')]
      .join(' ').replace(/\s+/g, ' ').toLowerCase()
  };
});

// 详情页：把正文拆成 成品图 / 配料 / 其余内容
hexo.extend.helper.register('recipe_layout', post => {
  const { intro, sections } = splitSections(post.content || '');
  const out = { gallery: '', ingredients: '', time: '', body: intro };
  sections.forEach(s => {
    if (/^(author|作者)$/i.test(s.title)) return; // 作者显示在标题区
    if (/^(成品|成品图)$/.test(s.title) && !out.gallery) { out.gallery = s.body; return; }
    if (/^(用时|时间)$/.test(s.title) && !out.time) { out.time = s.body; return; }
    if (/^(配料表|食材|材料)$/.test(s.title) && !out.ingredients) { out.ingredients = s.body; return; }
    out.body += s.html;
  });
  return out;
});

// ---------- mermaid gantt → 自适应时间轴（构建时生成 HTML，不依赖 mermaid） ----------
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function parseDuration(s) {
  const m = String(s).trim().match(/^([\d.]+)\s*(ms|s|m|min|h|d|w)?$/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  const unit = (m[2] || 'm').toLowerCase();
  return n * ({ ms: 1 / 60000, s: 1 / 60, m: 1, min: 1, h: 60, d: 1440, w: 10080 })[unit];
}

function fmtDur(min) {
  min = Math.round(min);
  if (min < 60) return `${min} 分钟`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} 小时 ${m} 分` : `${h} 小时`;
}
const fmtClock = min => { min = Math.round(min); return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`; };

const SECTION_NAMES = { 'high level': '总览', 'detailed view': '详细步骤' };

function parseGantt(src) {
  const lines = src.split('\n').map(l => l.trim()).filter(Boolean);
  if (!/^gantt\b/.test(lines[0] || '')) return null;
  let title = '';
  const sections = [];
  const byId = {};
  let cur = null, prevEnd = 0;
  for (const line of lines.slice(1)) {
    let m;
    if ((m = line.match(/^title\s+(.+)$/))) { title = m[1]; continue; }
    if (/^(dateFormat|axisFormat|excludes|todayMarker|tickInterval|weekday|%%)/.test(line)) continue;
    if ((m = line.match(/^section\s+(.+)$/))) {
      cur = { name: SECTION_NAMES[m[1].trim().toLowerCase()] || m[1].trim(), tasks: [] };
      sections.push(cur);
      prevEnd = 0;
      continue;
    }
    const idx = line.indexOf(':');
    if (idx < 0) continue;
    const name = line.slice(0, idx).trim();
    let parts = line.slice(idx + 1).split(',').map(s => s.trim()).filter(Boolean);
    const flags = [];
    while (parts.length && /^(crit|done|active|milestone)$/.test(parts[0])) flags.push(parts.shift());
    const dur = parseDuration(parts[parts.length - 1]);
    if (dur === null) return null; // 不认识的写法 → 交回给 mermaid
    parts = parts.slice(0, -1);
    let id = null, start = prevEnd;
    const startTok = parts.length === 2 ? parts[1] : parts[0];
    if (parts.length === 2) id = parts[0];
    if (startTok) {
      if ((m = startTok.match(/^after\s+(.+)$/))) {
        start = Math.max(0, ...m[1].split(/\s+/).map(r => (byId[r] ? byId[r].end : 0)));
      } else if ((m = startTok.match(/^(\d{1,2}):(\d{2})$/))) {
        start = (+m[1]) * 60 + (+m[2]);
      } else if (parts.length === 1) {
        id = startTok; // 只有 id，没有起点
      }
    }
    if (!cur) { cur = { name: '', tasks: [] }; sections.push(cur); }
    const task = { name, start, end: start + dur, dur, crit: flags.includes('crit') };
    if (id) byId[id] = task;
    cur.tasks.push(task);
    prevEnd = task.end;
  }
  const all = sections.flatMap(s => s.tasks);
  if (!all.length) return null;
  const total = Math.max(...all.map(t => t.end));
  return { title, sections: sections.filter(s => s.tasks.length), total };
}

function renderGantt(g) {
  const pct = v => (v / g.total * 100).toFixed(3) + '%';
  let html = `<figure class="timeline"><figcaption><span>${esc(g.title || '流程')}</span><span class="tl-total">总时长 <b>${fmtDur(g.total)}</b></span></figcaption>`;
  g.sections.forEach(sec => {
    html += `<div class="tl-section">`;
    if (sec.name) html += `<div class="tl-sec-name">${esc(sec.name)}</div>`;
    sec.tasks.forEach(t => {
      html += `<div class="tl-row${t.crit ? ' crit' : ''}">`
        + `<span class="tl-time">${fmtClock(t.start)}</span>`
        + `<span class="tl-name">${esc(t.name)}</span>`
        + `<span class="tl-dur">${fmtDur(t.dur)}</span>`
        + `<span class="tl-track"><i style="left:${pct(t.start)};width:${pct(t.dur)}"></i></span>`
        + `</div>`;
    });
    html += `</div>`;
  });
  return html + `</figure>`;
}

hexo.extend.filter.register('after_post_render', data => {
  data.content = data.content.replace(/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g, (all, code) => {
    const g = parseGantt(decode(code));
    return g ? renderGantt(g) : all;
  });
  return data;
});
