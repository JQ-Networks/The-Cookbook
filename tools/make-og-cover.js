// 生成首页分享预览图 source/og-cover.jpg（1200×630）。
// 需要本机有中文字体（macOS 自带 Songti SC），所以在本地跑一次后提交结果：
//   node tools/make-og-cover.js
const sharp = require('sharp');
const path = require('path');

const POSTS = path.join(__dirname, '..', 'source', '_posts');
const PHOTOS = [
  '麻辣香锅底料/成品分装.jpeg',
  '台湾卤肉饭/成品-碗里.jpeg',
  '水浴五分熟牛排/成品.jpeg',
  '海鲜意面/成品-盘中.jpg',
  '土豆牛坑腩/成品.jpeg',
  '慢煮牛仔骨/成品.jpeg',
];
const W = 1200, H = 630, LEFT = 540, GAP = 6;

(async () => {
  const cols = 2, rows = 3;
  const cw = Math.floor((W - LEFT - GAP * (cols - 1)) / cols);
  const ch = Math.floor((H - GAP * (rows - 1)) / rows);
  const tiles = await Promise.all(PHOTOS.map(async (p, i) => ({
    input: await sharp(path.join(POSTS, p)).rotate().resize(cw, ch, { fit: 'cover' }).toBuffer(),
    left: LEFT + (i % cols) * (cw + GAP),
    top: Math.floor(i / cols) * (ch + GAP),
  })));
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LEFT}" height="${H}">
    <rect width="${LEFT}" height="${H}" fill="#faf6f0"/>
    <rect x="64" y="150" width="56" height="6" rx="3" fill="#c2410c"/>
    <text x="64" y="226" font-family="Georgia, serif" font-size="40" fill="#7a6d63">The Cookbook</text>
    <text x="64" y="322" font-family="Songti SC" font-weight="bold" font-size="76" fill="#2b2420">我们家的菜谱</text>
    <text x="64" y="392" font-family="PingFang SC" font-size="28" fill="#7a6d63">家里做过、做成功了的菜，</text>
    <text x="64" y="434" font-family="PingFang SC" font-size="28" fill="#7a6d63">都记在这里。</text>
    <text x="64" y="540" font-family="PingFang SC" font-size="24" fill="#c2410c">cookbook.jq.mk</text>
  </svg>`);
  await sharp({ create: { width: W, height: H, channels: 3, background: '#faf6f0' } })
    .composite([{ input: text, left: 0, top: 0 }, ...tiles])
    .jpeg({ quality: 85, mozjpeg: true })
    .toFile(path.join(__dirname, '..', 'source', 'og-cover.jpg'));
  console.log('wrote source/og-cover.jpg');
})();
