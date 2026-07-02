/* =========================================================
 * 星梦谷物语 · assets.js (v2)
 * LPC 开源素材图集加载与切片定义（素材许可见 CREDITS.md）
 * ========================================================= */
const Assets = (() => {
  const IMGS = ['grass', 'watergrass', 'dirt', 'plowed_soil', 'crops', 'trees', 'rock', 'tallgrass', 'market', 'house', 'player', 'amy'];
  const img = {};
  let loaded = 0, total = IMGS.length, onReady = null;

  IMGS.forEach(n => {
    const i = new Image();
    i.src = 'assets/img/' + n + '.png';
    i.onload = () => { if (++loaded === total && onReady) onReady(); };
    img[n] = i;
  });

  /* ---- 作物图集定义 ----
   * crops.png：列 = 作物，纵向每 64px 一个生长阶段（32 宽 × 64 高，画面底部对齐）
   * 第一区基准 y=0（阶段 0..3 → y=0,64,128,192），第二区基准 y=320 */
  const CROP_ATLAS = {
    potato: { col: 0,  base: 0 },
    turnip: { col: 10, base: 0 },
    pump:   { col: 27, base: 0 },
    straw:  { col: 20, base: 320 },
    tomato: { col: 27, base: 320 },
  };
  function cropRect(type, stage) {
    const c = CROP_ATLAS[type];
    return { x: c.col * 32, y: c.base + stage * 64, w: 32, h: 64 };
  }

  /* ---- 地形自动拼接（LPC 3x3 blob：y64..160 为边缘+中心）---- */
  // same(x,y) 判断邻格是否同类；返回图集内源矩形
  function blobRect(N, S, W, E) {
    const col = (!W && E) ? 0 : (W && !E) ? 2 : 1;
    const row = (!N && S) ? 0 : (N && !S) ? 2 : 1;
    return { x: col * 32, y: 64 + row * 32, w: 32, h: 32 };
  }

  const RECTS = {
    grass0: { i: 'grass', x: 0,  y: 160, w: 32, h: 32 },
    grass1: { i: 'grass', x: 32, y: 160, w: 32, h: 32 },
    grass2: { i: 'grass', x: 64, y: 160, w: 32, h: 32 },
    tree:   { i: 'trees', x: 64, y: 0,   w: 64, h: 64 },
    rock:   { i: 'rock',  x: 0,  y: 0,   w: 32, h: 32 },
    weed:   { i: 'trees', x: 0, y: 64, w: 32, h: 32 },   // 小灌木（透明底）
    stall:  { i: 'market', x: 160, y: 112, w: 96, h: 144 },
    bin:    { i: 'market', x: 160, y: 224, w: 32, h: 32 },
    house:  { i: 'house', x: 0, y: 0, w: 126, h: 204 },
  };

  function draw(ctx, name, dx, dy, dw, dh) {
    const r = RECTS[name];
    ctx.drawImage(img[r.i], r.x, r.y, r.w, r.h, dx, dy, dw || r.w, dh || r.h);
  }
  function drawRect(ctx, imageName, r, dx, dy, dw, dh) {
    ctx.drawImage(img[imageName], r.x, r.y, r.w, r.h, dx, dy, dw || r.w, dh || r.h);
  }
  /* 人物：LPC walkcycle 行序 = 上/左/下/右，9 帧（第 0 帧站立） */
  const DIR_ROW = { 0: 2, 1: 0, 2: 1, 3: 3 };   // 游戏方向(下上左右) → 图集行
  function drawChar(ctx, who, dir, frame, dx, dy) {
    ctx.drawImage(img[who], frame * 64, DIR_ROW[dir] * 64, 64, 64, dx, dy, 64, 64);
  }
  /* 生成 DOM 图标 dataURL（背包/商店用） */
  const iconCache = {};
  function icon(imageName, r) {
    const key = imageName + r.x + '_' + r.y;
    if (iconCache[key]) return iconCache[key];
    const c = document.createElement('canvas');
    c.width = r.w; c.height = r.h;
    c.getContext('2d').drawImage(img[imageName], r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return iconCache[key] = c.toDataURL();
  }

  return {
    img, cropRect, blobRect, RECTS, draw, drawRect, drawChar, icon,
    ready(fn) { if (loaded === total) fn(); else onReady = fn; },
  };
})();
