/* global hexo */
'use strict';

// 照片放在菜谱旁边的同名文件夹里（post_asset_folder），正文写 ![说明](文件名.jpg)。
// 构建时自动生成压缩版本，原图不动：
//   <菜谱路径>/_thumb/<文件>.webp  宽 640，首页卡片用
//   <菜谱路径>/_md/<文件>.webp     宽 1600，菜谱页正文用（点击打开原图）
// 结果缓存在 .cache/images，原图没变就不重新压缩。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let sharp;
try { sharp = require('sharp'); } catch (e) {
  hexo.log.warn('[images] 没装 sharp，跳过图片压缩');
}

const SIZES = { _thumb: { width: 640, quality: 72 }, _md: { width: 1600, quality: 80 } };
const RASTER = /\.(jpe?g|png|webp|avif|tiff?)$/i;
const cacheDir = path.join(hexo.base_dir, '.cache', 'images');
const encPath = rel => rel.split('/').map(encodeURIComponent).join('/');

function walk(dir, base = '') {
  let out = [];
  if (!dir || !fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.') || name.startsWith('_')) continue;
    const rel = base ? `${base}/${name}` : name;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out = out.concat(walk(full, rel));
    else if (RASTER.test(name)) out.push(rel);
  }
  return out;
}

async function variant(file, size) {
  const st = fs.statSync(file);
  const opt = SIZES[size];
  const key = crypto.createHash('md5').update([file, st.size, st.mtimeMs, size, opt.width, opt.quality].join('|')).digest('hex');
  const cached = path.join(cacheDir, key + '.webp');
  if (fs.existsSync(cached)) return fs.readFileSync(cached);
  const buf = await sharp(file).rotate().resize({ width: opt.width, withoutEnlargement: true })
    .webp({ quality: opt.quality }).toBuffer();
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(cached, buf);
  return buf;
}

hexo.extend.generator.register('image_variants', locals => {
  if (!sharp) return [];
  const routes = [];
  locals.posts.forEach(post => {
    for (const rel of walk(post.asset_dir)) {
      const file = path.join(post.asset_dir, rel);
      for (const size of Object.keys(SIZES)) {
        routes.push({ path: `${post.path}${size}/${rel}.webp`, data: () => variant(file, size) });
      }
    }
  });
  return routes;
});

// 正文里的相对路径 → 资源文件夹里的文件；找不到返回 null
function assetRel(post, src) {
  if (!post || !post.asset_dir || /^([a-z]+:|\/|#)/i.test(src)) return null;
  let rel;
  try { rel = decodeURIComponent(src.replace(/^\.\//, '')); } catch (e) { return null; }
  return fs.existsSync(path.join(post.asset_dir, rel)) ? rel : null;
}

function urls(ctx, post, src, size) {
  const rel = assetRel(post, src);
  if (!rel) return null;
  const original = ctx.url_for(post.path + encPath(rel));
  const resized = sharp && RASTER.test(rel) ? ctx.url_for(`${post.path}${size}/${encPath(rel)}.webp`) : original;
  return { original, resized };
}

hexo.extend.helper.register('cover_url', function(post, src, size = '_thumb') {
  if (!src) return '';
  const u = urls(this, post, src, size === 'original' ? '_md' : size);
  if (!u) return this.url_for(src);
  return size === 'original' ? u.original : u.resized;
});

// 正文里的 <img>：换成 1600 宽的 webp，外面包一层链接指向原图
hexo.extend.filter.register('after_post_render', function(data) {
  const ctx = { url_for: hexo.extend.helper.get('url_for').bind(hexo) };
  data.content = data.content.replace(/<img([^>]*?)src="([^"]+)"([^>]*)>/g, (all, pre, src, post) => {
    const u = urls(ctx, data, src, '_md');
    if (!u) return all;
    return `<a class="img-link" href="${u.original}" target="_blank" rel="noopener"><img${pre}src="${u.resized}"${post} loading="lazy" decoding="async"></a>`;
  });
  return data;
});
