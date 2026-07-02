/* =========================================================
 * 星梦谷物语 · game.js (v2 · LPC 素材版)
 * 主逻辑：地图 / 移动 / 工具 / 作物 / 昼夜 / 商店 / NPC / 存档
 * ========================================================= */
(() => {
  const T = 32;                  // LPC 瓦片 32px
  const MW = 40, MH = 28;        // 地图尺寸（瓦片）
  const VW = 960, VH = 640;      // 视口（像素，30x20 瓦片）
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  /* ---------------- 数据表 ---------------- */
  const CROPS = {
    turnip: { name: '芜菁', seed: 20, sell: 42,  days: 2 },
    potato: { name: '土豆', seed: 30, sell: 68,  days: 3 },
    straw:  { name: '草莓', seed: 50, sell: 105, days: 4 },
    tomato: { name: '番茄', seed: 45, sell: 92,  days: 4 },
    pump:   { name: '南瓜', seed: 65, sell: 160, days: 5 },
  };
  const ITEMS = {
    wood:   { name: '木材', sell: 5,   icon: 'item_wood' },
    fiber:  { name: '纤维', sell: 3,   icon: 'item_fiber' },
    turnip: { name: '芜菁', sell: 42,  icon: 'item_turnip' },
    potato: { name: '土豆', sell: 68,  icon: 'item_potato' },
    straw:  { name: '草莓', sell: 105, icon: 'item_straw' },
    tomato: { name: '番茄', sell: 92,  icon: 'item_tomato' },
    pump:   { name: '南瓜', sell: 160, icon: 'item_pump' },
  };
  const TOOLS = [
    { id: 'hoe',    name: '锄头', icon: 'icon_hoe',    energy: 2 },
    { id: 'can',    name: '水壶', icon: 'icon_can',    energy: 1 },
    { id: 'scythe', name: '镰刀', icon: 'icon_scythe', energy: 1 },
    { id: 'axe',    name: '斧头', icon: 'icon_axe',    energy: 3 },
    { id: 'seed_turnip', name: '芜菁种子', icon: 'seed_turnip', crop: 'turnip' },
    { id: 'seed_potato', name: '土豆种子', icon: 'seed_potato', crop: 'potato' },
    { id: 'seed_straw',  name: '草莓种子', icon: 'seed_straw',  crop: 'straw' },
    { id: 'seed_tomato', name: '番茄种子', icon: 'seed_tomato', crop: 'tomato' },
    { id: 'seed_pump',   name: '南瓜种子', icon: 'seed_pump',   crop: 'pump' },
  ];
  const AMY_LINES = [
    '欢迎来到星梦谷！今天天气真好呀。',
    '南瓜最赚钱了，就是要等五天呢。',
    '记得每天给作物浇水，不然它们不长哦。',
    '累了就早点回屋睡觉，第二天体力满满！',
    '出货箱就在你家旁边，收成放进去就能换钱。',
    '池塘的水是免费的，水壶空了就去装。',
    '砍树能得木材，割草能得纤维，都能卖钱哟。',
    '我最喜欢草莓了，你要是种了草莓……嘿嘿。',
  ];

  /* ---------------- 世界状态 ---------------- */
  const S = {
    money: 500, day: 1, hour: 6, min: 0,
    energy: 100, maxEnergy: 100, water: 20, maxWater: 20,
    tool: 0,
    inv: { seed_turnip: 5, seed_potato: 0, seed_straw: 0, seed_tomato: 0, seed_pump: 0, wood: 0, fiber: 0, turnip: 0, potato: 0, straw: 0, tomato: 0, pump: 0 },
    farm: {},        // "x,y" -> {watered, crop:{type, age, wet}}
    removed: [],
    px: 12 * T, py: 9 * T,
    dir: 0, sleeping: false, started: false,
  };

  // 地形层：'grass' | 'water' | 'path'
  const tiles = [];
  for (let y = 0; y < MH; y++) { tiles[y] = []; for (let x = 0; x < MW; x++) tiles[y][x] = 'grass'; }
  // 池塘（右下椭圆）
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const dx = (x - 33) / 5.2, dy = (y - 22) / 3.6;
    if (dx * dx + dy * dy < 1) tiles[y][x] = 'water';
  }
  // 小路：家门口向下 → 横向 → 通向商店
  for (let y = 7; y <= 10; y++) tiles[y][5] = 'path';
  for (let x = 5; x <= 31; x++) tiles[10][x] = 'path';
  for (let y = 5; y <= 10; y++) tiles[y][31] = 'path';

  // 物件层
  const objs = {};
  function addObj(x, y, type, hp) { objs[x + ',' + y] = { type, hp: hp || 0, x, y }; }
  // 边界树墙（2x2 一棵）
  for (let x = 0; x < MW - 1; x += 2) { addObj(x, 0, 'tree', 99); addObj(x, MH - 2, 'tree', 99); }
  for (let y = 2; y < MH - 2; y += 2) { addObj(0, y, 'tree', 99); addObj(MW - 2, y, 'tree', 99); }
  // 农舍 4x4 @ (3,3)，门在 (5,6)
  for (let y = 3; y <= 6; y++) for (let x = 3; x <= 6; x++) addObj(x, y, 'house');
  objs['5,6'].type = 'door';
  // 出货箱
  addObj(8, 6, 'bin');
  // 商店摊位 3x2 @ (30,3)
  for (let y = 3; y <= 4; y++) for (let x = 30; x <= 32; x++) addObj(x, y, 'stall');
  // 散落树/石/草
  const spots = [[14, 4], [20, 5], [25, 7], [10, 16], [26, 15], [8, 22], [16, 22], [36, 10], [22, 24], [30, 18]];
  spots.forEach(([x, y], i) => { if (!objs[x + ',' + y] && tiles[y][x] === 'grass') addObj(x, y, i % 3 === 2 ? 'rock' : 'tree', 5); });
  const weedSpots = [[13, 7], [17, 9], [21, 12], [12, 13], [24, 9], [15, 17], [19, 19], [27, 12], [9, 12], [23, 17], [11, 20], [28, 20], [33, 14], [18, 14], [25, 20]];
  weedSpots.forEach(([x, y]) => { if (!objs[x + ',' + y] && tiles[y][x] === 'grass') addObj(x, y, 'weed'); });
  const rockSpots = [[16, 6], [22, 20], [35, 16], [13, 23]];
  rockSpots.forEach(([x, y]) => { if (!objs[x + ',' + y] && tiles[y][x] === 'grass') addObj(x, y, 'rock'); });

  // NPC 艾米
  const amy = { x: 31 * T, y: 7 * T, dir: 0, frame: 0, t: 0, tx: 31 * T, ty: 7 * T, wait: 2 };

  /* ---------------- 联机同步 ---------------- */
  function netSend(op) { if (window.Net && Net.online) Net.send(op); }
  function snapOp() { return { t: 'snap', farm: S.farm, removed: S.removed, day: S.day, hour: S.hour, min: S.min }; }
  function applyOp(op, fromId) {
    switch (op.t) {
      case 'till': if (!S.farm[op.key]) S.farm[op.key] = { watered: false, crop: null }; break;
      case 'plant': { const p = S.farm[op.key]; if (p && !p.crop) p.crop = { type: op.crop, age: 0, wet: p.watered }; break; }
      case 'water': { const p = S.farm[op.key]; if (p) { p.watered = true; if (p.crop) p.crop.wet = true; } break; }
      case 'harvest': case 'clearcrop': { const p = S.farm[op.key]; if (p) p.crop = null; break; }
      case 'remove': if (objs[op.key]) { delete objs[op.key]; S.removed.push(op.key); } break;
      case 'chop': { const o = objs[op.key]; if (o) o.hp = op.hp; break; }
      case 'time': if (!Net.isHost) { S.day = op.day; S.hour = op.hour; S.min = op.min; } break;
      case 'snap':
        if (!Net.isHost) {
          S.farm = op.farm; S.removed = op.removed || [];
          S.removed.forEach(k => { if (objs[k]) delete objs[k]; });
          S.day = op.day; S.hour = op.hour; S.min = op.min;
          renderHUD();
        }
        break;
      case 'sleepreq': if (Net.isHost) { toast('🛏 伙伴想睡觉了'); goSleep(false); } break;
      case 'newday': if (!Net.isHost) morningGuest(op); break;
      case 'joined': if (Net.isHost) { Net.sendTo(fromId, snapOp()); toast('👋 有伙伴加入农场！'); updateNetChip(); } break;
    }
  }
  function morningGuest(op) {
    if (S.sleeping) return;
    S.sleeping = true;
    Audio2.sfx('sleep');
    const fade = document.getElementById('fade');
    fade.style.opacity = 1;
    fade.querySelector('span').textContent = '新的一天……';
    setTimeout(() => {
      S.energy = S.maxEnergy;
      S.px = 5 * T + 16; S.py = 8 * T; S.dir = 0;
      renderHUD();
      toast(`☀️ 第 ${op.day} 天开始了`);
      Audio2.sfx('morning');
      setTimeout(() => { fade.style.opacity = 0; S.sleeping = false; }, 700);
    }, 900);
  }
  function updateNetChip() {
    const chip = document.getElementById('net-chip');
    if (!chip) return;
    if (window.Net && Net.active) {
      chip.style.display = '';
      chip.innerHTML = `🌐 房间 <b>${Net.room}</b> · ${Net.count} 人`;
    } else chip.style.display = 'none';
  }
  if (window.Net) {
    Net.onOp = (op, id) => applyOp(op, id);
    Net.onStatus = (msg, ok) => { toast((ok ? '🌐 ' : '⚠️ ') + msg); updateNetChip(); };
  }

  /* ---------------- 存档 ---------------- */
  const SAVE_KEY = 'star-dream-valley-save-v2';
  function save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      money: S.money, day: S.day, energy: S.energy, water: S.water,
      inv: S.inv, farm: S.farm, removed: S.removed,
    }));
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!d) return false;
      Object.assign(S, { money: d.money, day: d.day, energy: d.energy, water: d.water });
      S.inv = d.inv; S.farm = d.farm; S.removed = d.removed || [];
      S.removed.forEach(k => { if (objs[k] && ['tree', 'weed', 'rock'].includes(objs[k].type)) delete objs[k]; });
      return true;
    } catch (e) { return false; }
  }
  const hasSave = !!localStorage.getItem(SAVE_KEY);

  /* ---------------- 输入 ---------------- */
  const keys = {};
  window.addEventListener('keydown', e => {
    if (!S.started) return;
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k >= '1' && k <= '9') selectTool(+k - 1);
    if (k === 'e' || k === ' ' || k === 'enter') { e.preventDefault(); act(); }
    if (k === 'i') togglePanel('inv-panel');
    if (k === 'h') togglePanel('help-panel');
    if (k === 'm') { Audio2.setMuted(!Audio2.muted); toast(Audio2.muted ? '🔇 已静音' : '🔊 声音开启'); }
    if (k === 'escape') closePanels();
  });
  window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
  cvs.addEventListener('click', e => {
    if (!S.started || anyPanelOpen()) return;
    const r = cvs.getBoundingClientRect();
    const wx = (e.clientX - r.left) / (r.width / VW) + cam.x;
    const wy = (e.clientY - r.top) / (r.height / VH) + cam.y;
    const tx = (wx / T) | 0, ty = (wy / T) | 0;
    const ptx = (S.px / T) | 0, pty = ((S.py - 8) / T) | 0;
    const dx = tx - ptx, dy = ty - pty;
    if (Math.abs(dx) + Math.abs(dy) <= 1 && Math.abs(dx) + Math.abs(dy) > 0) {
      S.dir = dy > 0 ? 0 : dy < 0 ? 1 : dx < 0 ? 2 : 3;
      act();
    } else if (dx === 0 && dy === 0) act();
  });

  function selectTool(i) {
    if (i < 0 || i >= TOOLS.length) return;
    S.tool = i; renderToolbar();
  }

  /* ---------------- 行动（交互 / 用工具） ---------------- */
  function facingTile() {
    const tx = (S.px / T) | 0, ty = ((S.py - 8) / T) | 0;
    const d = [[0, 1], [0, -1], [-1, 0], [1, 0]][S.dir];
    return { x: tx + d[0], y: ty + d[1] };
  }
  function objAt(x, y) {
    const o = objs[x + ',' + y];
    if (o) return o;
    for (const [ax, ay] of [[x - 1, y], [x, y - 1], [x - 1, y - 1]]) {
      const t = objs[ax + ',' + ay];
      if (t && t.type === 'tree') return t;
    }
    return null;
  }
  function act() {
    if (anyPanelOpen()) return;
    const f = facingTile();
    const key = f.x + ',' + f.y;
    const o = objAt(f.x, f.y);
    if (Math.hypot(amy.x - S.px, amy.y - S.py) < T * 1.8) { talkAmy(); return; }
    if (o) {
      if (o.type === 'door') {
        if (window.Net && Net.online && !Net.isHost) { netSend({ t: 'sleepreq' }); toast('🛏 已喊房主一起睡觉…'); return; }
        goSleep(false); return;
      }
      if (o.type === 'bin') { sellAll(); return; }
      if (o.type === 'stall') { openShop(); return; }
    }
    const plot = S.farm[key];
    if (plot && plot.crop && plot.crop.age >= CROPS[plot.crop.type].days) { harvest(key, plot); return; }
    useTool(f, key, o);
  }
  function needEnergy(n) {
    if (S.energy < n) { toast('💤 太累了，先回屋睡觉吧'); Audio2.sfx('error'); return false; }
    S.energy -= n; renderHUD(); return true;
  }
  function useTool(f, key, o) {
    const tool = TOOLS[S.tool];
    const tile = (tiles[f.y] || [])[f.x] || '';
    const plot = S.farm[key];
    if (tool.crop) {
      if (S.inv[tool.id] <= 0) { toast('种子不够了，去找艾米买'); Audio2.sfx('error'); return; }
      if (!plot || plot.crop) { toast('要先用锄头开垦土地'); Audio2.sfx('error'); return; }
      plot.crop = { type: tool.crop, age: 0, wet: plot.watered };
      netSend({ t: 'plant', key, crop: tool.crop });
      S.inv[tool.id]--; Audio2.sfx('plant'); renderHUD(); return;
    }
    switch (tool.id) {
      case 'hoe':
        if (o || plot || tile !== 'grass') { Audio2.sfx('error'); return; }
        if (!needEnergy(2)) return;
        S.farm[key] = { watered: false, crop: null };
        netSend({ t: 'till', key });
        Audio2.sfx('hoe'); break;
      case 'can':
        if (tile === 'water') { S.water = S.maxWater; toast('💧 水壶装满了'); Audio2.sfx('water'); renderHUD(); return; }
        if (!plot) { Audio2.sfx('error'); return; }
        if (S.water <= 0) { toast('水壶空了，去池塘装水'); Audio2.sfx('error'); return; }
        if (!needEnergy(1)) return;
        S.water--; plot.watered = true;
        if (plot.crop) plot.crop.wet = true;
        netSend({ t: 'water', key });
        Audio2.sfx('water'); break;
      case 'scythe':
        if (o && o.type === 'weed') {
          if (!needEnergy(1)) return;
          delete objs[o.x + ',' + o.y]; S.removed.push(o.x + ',' + o.y);
          netSend({ t: 'remove', key: o.x + ',' + o.y });
          S.inv.fiber++; toast('+1 纤维'); Audio2.sfx('scythe');
        } else if (plot && plot.crop) {
          plot.crop = null; netSend({ t: 'clearcrop', key }); Audio2.sfx('scythe');
        } else Audio2.sfx('scythe');
        break;
      case 'axe':
        if (o && o.type === 'tree' && o.hp < 99) {
          if (!needEnergy(3)) return;
          o.hp--; Audio2.sfx('chop'); shake = 6;
          if (o.hp <= 0) {
            delete objs[o.x + ',' + o.y]; S.removed.push(o.x + ',' + o.y);
            netSend({ t: 'remove', key: o.x + ',' + o.y });
            S.inv.wood += 4; toast('🌲 +4 木材'); Audio2.sfx('harvest');
          } else netSend({ t: 'chop', key: o.x + ',' + o.y, hp: o.hp });
        } else Audio2.sfx('error');
        break;
    }
    renderHUD();
  }
  function harvest(key, plot) {
    const c = CROPS[plot.crop.type];
    S.inv[plot.crop.type]++;
    toast(`🎉 收获了 ${c.name}！`);
    Audio2.sfx('harvest');
    plot.crop = null;
    netSend({ t: 'harvest', key });
    renderHUD();
  }
  function sellAll() {
    let total = 0;
    for (const id of Object.keys(ITEMS)) {
      if (S.inv[id] > 0) { total += S.inv[id] * ITEMS[id].sell; S.inv[id] = 0; }
    }
    if (total > 0) { S.money += total; toast(`💰 卖出了 ${total} 金`); Audio2.sfx('coin'); }
    else { toast('背包里没有可以卖的东西'); Audio2.sfx('error'); }
    renderHUD();
  }

  /* ---------------- NPC ---------------- */
  function talkAmy() {
    amy.dir = S.px < amy.x ? 2 : 3;
    const line = AMY_LINES[(Math.random() * AMY_LINES.length) | 0];
    showDialog('艾米', line, [
      { label: '🛒 买种子', fn: () => { closePanels(); openShop(); } },
      { label: '👋 再见', fn: closePanels },
    ]);
    Audio2.sfx('talk');
  }
  function updateAmy(dt) {
    amy.t += dt;
    if (amy.wait > 0) { amy.wait -= dt; amy.frame = 0; return; }
    const dx = amy.tx - amy.x, dy = amy.ty - amy.y;
    if (Math.abs(dx) + Math.abs(dy) < 2) {
      amy.wait = 1.5 + Math.random() * 3;
      const nx = (28 + Math.random() * 7) | 0, ny = (6 + Math.random() * 4) | 0;
      if (!objs[nx + ',' + ny] && tiles[ny][nx] !== 'water') { amy.tx = nx * T + 16; amy.ty = ny * T + 24; }
      return;
    }
    const sp = 56 * dt;
    if (Math.abs(dx) > Math.abs(dy)) { amy.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); amy.dir = dx < 0 ? 2 : 3; }
    else { amy.y += Math.sign(dy) * Math.min(sp, Math.abs(dy)); amy.dir = dy < 0 ? 1 : 0; }
    amy.frame = ((amy.t * 8) | 0) % 8 + 1;
  }

  /* ---------------- 昼夜 / 睡觉 ---------------- */
  let timeAcc = 0, timeBcast = 0;
  function updateTime(dt) {
    const authority = !window.Net || !Net.online || Net.isHost;
    if (authority) {
      timeAcc += dt;
      while (timeAcc > 0.25) {
        timeAcc -= 0.25; S.min++;
        if (S.min >= 60) { S.min = 0; S.hour++; renderHUD(); }
        if (S.hour >= 26) goSleep(true);
      }
      timeBcast += dt;
      if (timeBcast > 2 && window.Net && Net.online) {
        timeBcast = 0;
        netSend({ t: 'time', day: S.day, hour: S.hour, min: S.min });
      }
    }
    Audio2.playBGM(S.hour >= 18 || S.hour < 6 ? 'night' : 'day');
  }
  function goSleep(passOut) {
    if (S.sleeping) return;
    S.sleeping = true;
    Audio2.sfx('sleep');
    const fade = document.getElementById('fade');
    fade.style.opacity = 1;
    fade.querySelector('span').textContent = passOut ? '你累倒了……' : '晚安，星梦谷。';
    setTimeout(() => {
      for (const k of Object.keys(S.farm)) {
        const p = S.farm[k];
        if (p.crop && p.crop.wet) p.crop.age++;
        if (p.crop) p.crop.wet = false;
        p.watered = false;
      }
      S.day++; S.hour = 6; S.min = 0;
      S.energy = passOut ? (S.maxEnergy * 0.6) | 0 : S.maxEnergy;
      S.px = 5 * T + 16; S.py = 8 * T; S.dir = 0;
      save();
      if (window.Net && Net.online && Net.isHost) { Net.send({ t: 'newday', day: S.day }); Net.send(snapOp()); }
      renderHUD();
      toast(`☀️ 第 ${S.day} 天开始了（已自动存档）`);
      Audio2.sfx('morning');
      setTimeout(() => { fade.style.opacity = 0; S.sleeping = false; }, 700);
    }, 1300);
  }

  /* ---------------- 移动 / 碰撞 ---------------- */
  let walkT = 0, stepT = 0, shake = 0;
  function solidAt(wx, wy) {
    const x = (wx / T) | 0, y = (wy / T) | 0;
    if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
    if (tiles[y][x] === 'water') return true;
    const o = objs[x + ',' + y];
    if (!o) return false;
    if (o.type === 'weed') return false;
    return true;
  }
  function solid(wx, wy) {
    if (solidAt(wx, wy)) return true;
    const x = (wx / T) | 0, y = (wy / T) | 0;
    for (const [ax, ay] of [[x - 1, y], [x, y - 1], [x - 1, y - 1]]) {
      const o = objs[ax + ',' + ay];
      if (o && o.type === 'tree') return true;
    }
    return false;
  }
  function updatePlayer(dt) {
    if (S.sleeping || anyPanelOpen()) return;
    let vx = 0, vy = 0;
    if (keys['w'] || keys['arrowup']) vy = -1;
    if (keys['s'] || keys['arrowdown']) vy = 1;
    if (keys['a'] || keys['arrowleft']) vx = -1;
    if (keys['d'] || keys['arrowright']) vx = 1;
    if (vx || vy) {
      S.dir = vy > 0 ? 0 : vy < 0 ? 1 : vx < 0 ? 2 : 3;
      const sp = 150 * dt, len = Math.hypot(vx, vy);
      const nx = S.px + vx / len * sp, ny = S.py + vy / len * sp;
      if (!solid(nx - 9, S.py - 4) && !solid(nx + 9, S.py - 4) && !solid(nx - 9, S.py + 4) && !solid(nx + 9, S.py + 4)) S.px = nx;
      if (!solid(S.px - 9, ny - 4) && !solid(S.px + 9, ny - 4) && !solid(S.px - 9, ny + 4) && !solid(S.px + 9, ny + 4)) S.py = ny;
      walkT += dt;
      stepT += dt;
      if (stepT > 0.3) { stepT = 0; Audio2.sfx('step'); }
    } else walkT = 0;
  }

  /* ---------------- 渲染 ---------------- */
  const cam = { x: 0, y: 0 };
  let animT = 0;
  function sameTile(x, y, t) {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
    return tiles[y][x] === t;
  }
  function samePlot(x, y) { return !!S.farm[x + ',' + y]; }

  function draw() {
    cam.x = Math.max(0, Math.min(MW * T - VW, S.px - VW / 2));
    cam.y = Math.max(0, Math.min(MH * T - VH, S.py - VH / 2));
    if (shake > 0) { cam.x += (Math.random() - 0.5) * 4; cam.y += (Math.random() - 0.5) * 4; shake--; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    const x0 = (cam.x / T) | 0, y0 = (cam.y / T) | 0;
    for (let y = y0; y <= y0 + VH / T + 1 && y < MH; y++)
      for (let x = x0; x <= x0 + VW / T + 1 && x < MW; x++) {
        const dx = (x * T - cam.x) | 0, dy = (y * T - cam.y) | 0;
        // 草地打底（3 变体交错）
        Assets.draw(ctx, 'grass' + ((x * 7 + y * 13) % 3), dx, dy);
        const t = tiles[y][x];
        if (t === 'water') {
          const r = Assets.blobRect(sameTile(x, y - 1, 'water'), sameTile(x, y + 1, 'water'), sameTile(x - 1, y, 'water'), sameTile(x + 1, y, 'water'));
          Assets.drawRect(ctx, 'watergrass', r, dx, dy);
        } else if (t === 'path') {
          const r = Assets.blobRect(sameTile(x, y - 1, 'path'), sameTile(x, y + 1, 'path'), sameTile(x - 1, y, 'path'), sameTile(x + 1, y, 'path'));
          Assets.drawRect(ctx, 'dirt', r, dx, dy);
        }
        const plot = S.farm[x + ',' + y];
        if (plot) {
          const r = Assets.blobRect(samePlot(x, y - 1), samePlot(x, y + 1), samePlot(x - 1, y), samePlot(x + 1, y));
          Assets.drawRect(ctx, 'plowed_soil', r, dx, dy);
          if (plot.watered) { ctx.fillStyle = 'rgba(40,20,5,0.35)'; ctx.fillRect(dx, dy, T, T); }
        }
      }
    // 目标格高亮
    if (!anyPanelOpen() && !S.sleeping) {
      const f = facingTile();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ctx.strokeRect(f.x * T - cam.x + 1, f.y * T - cam.y + 1, T - 2, T - 2);
    }
    // 作物 + 物件 + 人物按 y 排序
    const drawList = [];
    for (const k of Object.keys(S.farm)) {
      const p = S.farm[k];
      if (!p.crop) continue;
      const [x, y] = k.split(',').map(Number);
      const c = CROPS[p.crop.type];
      const stage = p.crop.age <= 0 ? 0 : Math.min(3, Math.ceil(p.crop.age / c.days * 3));
      drawList.push({ y: y * T + T, fn: () => Assets.drawRect(ctx, 'crops', Assets.cropRect(p.crop.type, stage), x * T - cam.x, y * T - T - cam.y) });
    }
    for (const k of Object.keys(objs)) {
      const o = objs[k];
      drawList.push({ y: o.y * T + (o.type === 'tree' ? 2 * T : T), fn: () => drawObj(o) });
    }
    drawList.push({ y: S.py, fn: drawPlayer });
    drawList.push({ y: amy.y, fn: drawAmy });
    if (window.Net && Net.active)
      for (const p of Object.values(Net.players))
        drawList.push({ y: p.y, fn: () => drawRemote(p) });
    drawList.sort((a, b) => a.y - b.y).forEach(d => d.fn());
    // 昼夜色调
    const h = S.hour + S.min / 60;
    let tint = 0;
    if (h >= 17 && h < 19) {
      const k = (h - 17) / 2;
      ctx.fillStyle = `rgba(255,140,50,${0.18 * k})`; ctx.fillRect(0, 0, VW, VH);
      tint = k * 0.25;
    } else if (h >= 19 || h < 6) {
      tint = Math.min(0.55, 0.25 + (h >= 19 ? (h - 19) : (h + 7)) * 0.08);
    }
    if (tint > 0) { ctx.fillStyle = `rgba(10,15,60,${tint})`; ctx.fillRect(0, 0, VW, VH); }
  }
  function drawObj(o) {
    const x = o.x * T - cam.x, y = o.y * T - cam.y;
    switch (o.type) {
      case 'tree': Assets.draw(ctx, 'tree', x, y); break;
      case 'rock': Assets.draw(ctx, 'rock', x, y); break;
      case 'weed': Assets.draw(ctx, 'weed', x, y); break;
      case 'bin': Assets.draw(ctx, 'bin', x, y); break;
      case 'house': case 'door':
        if (o.x === 3 && o.y === 3) {
          Assets.draw(ctx, 'house', 3 * T + 1 - cam.x, 7 * T - 204 - cam.y);
          // 门廊下堆两个木箱，柴火棚的感觉
          Assets.draw(ctx, 'bin', 6 * T + 2 - cam.x, 6 * T - 6 - cam.y);
          Assets.draw(ctx, 'bin', 6 * T + 10 - cam.x, 6 * T + 12 - cam.y);
        }
        break;
      case 'stall':
        if (o.x === 30 && o.y === 3) Assets.draw(ctx, 'stall', 30 * T - cam.x, 5 * T - 144 - cam.y);
        break;
    }
  }
  function walkFrame(t) { return ((t * 12) | 0) % 8 + 1; }
  function drawPlayer() {
    const f = walkT > 0 ? walkFrame(walkT) : 0;
    Assets.drawChar(ctx, 'player', S.dir, f, (S.px - 32 - cam.x) | 0, (S.py - 60 - cam.y) | 0);
  }
  function drawAmy() {
    Assets.drawChar(ctx, 'amy', amy.dir, amy.frame, (amy.x - 32 - cam.x) | 0, (amy.y - 60 - cam.y) | 0);
    ctx.font = '11px monospace'; ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('艾米', amy.x - 12 - cam.x, amy.y - 62 - cam.y);
  }
  function drawRemote(p) {
    Assets.drawChar(ctx, 'player', p.dir, p.frame, (p.x - 32 - cam.x) | 0, (p.y - 60 - cam.y) | 0);
    ctx.font = '11px monospace'; ctx.fillStyle = 'rgba(170,215,255,0.95)';
    ctx.fillText(p.name || '伙伴', p.x - 12 - cam.x, p.y - 64 - cam.y);
  }

  /* ---------------- DOM UI ---------------- */
  const $ = id => document.getElementById(id);
  function renderHUD() {
    $('money').textContent = S.money.toLocaleString();
    $('date').textContent = `春 · 第 ${S.day} 天`;
    const hh = ((S.hour % 24) + '').padStart(2, '0'), mm = ((S.min / 10 | 0) * 10 + '').padStart(2, '0');
    $('clock').textContent = `${hh}:${mm}`;
    const h = S.hour;
    $('phase').textContent = (h >= 6 && h < 17) ? '☀️' : (h >= 17 && h < 19) ? '🌇' : '🌙';
    $('energy-fill').style.width = (S.energy / S.maxEnergy * 100) + '%';
    $('energy-num').textContent = S.energy | 0;
    $('water-fill').style.width = (S.water / S.maxWater * 100) + '%';
    $('water-num').textContent = S.water;
    updateNetChip();
    renderToolbar(); renderInv();
  }
  function renderToolbar() {
    const bar = $('toolbar');
    bar.innerHTML = '';
    TOOLS.forEach((t, i) => {
      const d = document.createElement('div');
      d.className = 'slot' + (i === S.tool ? ' sel' : '');
      d.title = t.name;
      const img = document.createElement('img');
      img.src = Sprites.get(t.icon).toDataURL();
      d.appendChild(img);
      const num = document.createElement('span'); num.className = 'key'; num.textContent = i + 1;
      d.appendChild(num);
      if (t.crop) { const c = document.createElement('span'); c.className = 'cnt'; c.textContent = S.inv[t.id]; d.appendChild(c); }
      d.onclick = () => selectTool(i);
      bar.appendChild(d);
    });
    $('tool-name').textContent = TOOLS[S.tool].name;
  }
  function renderInv() {
    const box = $('inv-items');
    box.innerHTML = '';
    for (const id of Object.keys(ITEMS)) {
      const n = S.inv[id]; if (!n) continue;
      const d = document.createElement('div'); d.className = 'inv-item';
      const img = document.createElement('img'); img.src = Sprites.get(ITEMS[id].icon).toDataURL();
      d.appendChild(img);
      d.insertAdjacentHTML('beforeend', `<b>${ITEMS[id].name}</b> ×${n} <i>${ITEMS[id].sell}金/个</i>`);
      box.appendChild(d);
    }
    if (!box.children.length) box.innerHTML = '<p class="dim">背包空空如也，去干活吧！</p>';
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function showDialog(who, text, buttons) {
    const d = $('dialog'); d.classList.add('show');
    $('dlg-name').textContent = who; $('dlg-text').textContent = text;
    const bs = $('dlg-btns'); bs.innerHTML = '';
    buttons.forEach(b => {
      const el = document.createElement('button'); el.textContent = b.label; el.onclick = b.fn;
      bs.appendChild(el);
    });
  }
  function openShop() {
    Audio2.sfx('open');
    const list = $('shop-list'); list.innerHTML = '';
    for (const [key, c] of Object.entries(CROPS)) {
      const row = document.createElement('div'); row.className = 'shop-row';
      const img = document.createElement('img'); img.src = Sprites.get('seed_' + key).toDataURL();
      row.appendChild(img);
      row.insertAdjacentHTML('beforeend',
        `<div class="shop-info"><b>${c.name}种子</b><i>${c.days} 天成熟 · 卖 ${c.sell} 金</i></div>`);
      const btn = document.createElement('button');
      btn.textContent = `${c.seed} 金`;
      btn.onclick = () => {
        if (S.money < c.seed) { toast('金币不够啦'); Audio2.sfx('error'); return; }
        S.money -= c.seed; S.inv['seed_' + key]++;
        Audio2.sfx('coin'); renderHUD();
        btn.blur();
      };
      row.appendChild(btn);
      list.appendChild(row);
    }
    $('dialog').classList.remove('show');
    $('shop-panel').classList.add('show');
  }
  function togglePanel(id) { const p = $(id); const on = p.classList.contains('show'); closePanels(); if (!on) p.classList.add('show'); }
  function closePanels() { document.querySelectorAll('.panel,.dialog').forEach(p => p.classList.remove('show')); }
  function anyPanelOpen() { return !!document.querySelector('.panel.show,.dialog.show'); }
  window.closePanels = closePanels;

  /* ---------------- 启动 ---------------- */
  $('btn-new').onclick = () => start(false);
  if (hasSave) { $('btn-continue').style.display = ''; $('btn-continue').onclick = () => start(true); }
  $('btn-net').onclick = () => { const b = $('net-box'); b.style.display = b.style.display === 'none' ? '' : 'none'; };
  $('btn-host').onclick = () => {
    if (!window.Peer) { alert('联机组件加载失败，请检查网络后刷新'); return; }
    const name = ($('net-name').value || '房主').slice(0, 8);
    start(hasSave);
    Net.create(name, code => {
      toast(`🌐 房间代码：${code}（发给朋友，他在标题页点联机→输入即可加入）`);
      updateNetChip();
    });
  };
  $('btn-join').onclick = () => {
    if (!window.Peer) { alert('联机组件加载失败，请检查网络后刷新'); return; }
    const code = $('net-code').value.trim();
    if (!code) { alert('先输入房间代码'); return; }
    const name = ($('net-name').value || '伙伴').slice(0, 8);
    Net.join(code, name, ok => {
      if (ok) { start(false); updateNetChip(); }
      else alert('连不上这个房间，检查代码或稍后再试');
    });
  };
  function start(cont) {
    Audio2.ensure();
    if (cont) load();
    $('title-screen').style.opacity = 0;
    setTimeout(() => $('title-screen').style.display = 'none', 600);
    S.started = true;
    renderHUD();
    Audio2.playBGM('day');
    toast(cont ? '👋 欢迎回来！按 H 查看操作说明' : '🌱 用锄头开垦土地，种下第一颗种子吧！按 H 查看操作说明');
  }
  document.querySelectorAll('.close-btn').forEach(b => b.onclick = closePanels);

  /* ---------------- 主循环 ---------------- */
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    animT += dt;
    if (S.started && !S.sleeping && !anyPanelOpen()) {
      updatePlayer(dt);
      updateAmy(dt);
      updateTime(dt);
      if (((animT * 2) | 0) !== (((animT - dt) * 2) | 0)) renderHUD();
    }
    if (S.started && window.Net && Net.online)
      Net.tickPos(dt, S.px, S.py, S.dir, walkT > 0 ? walkFrame(walkT) : 0);
    if (S.started) draw();
    requestAnimationFrame(loop);
  }
  renderToolbar();
  Assets.ready(() => requestAnimationFrame(loop));
  window.DEBUG = { S, objs, amy, cam };
})();
