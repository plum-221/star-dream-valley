/* =========================================================
 * 星梦谷物语 · sprites.js
 * 程序化像素素材引擎：所有美术素材由代码生成，零外部文件
 * ========================================================= */
const Sprites = (() => {
  const T = 16;                 // 基础瓦片 16x16
  const store = {};             // name -> canvas

  function make(name, w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    fn(g, w, h);
    store[name] = c;
    return c;
  }

  // 从字符画生成（'.'=透明）
  function fromMap(name, rows, pal) {
    return make(name, rows[0].length, rows.length, g => {
      for (let y = 0; y < rows.length; y++)
        for (let x = 0; x < rows[y].length; x++) {
          const ch = rows[y][x];
          if (ch === '.') continue;
          g.fillStyle = pal[ch];
          g.fillRect(x, y, 1, 1);
        }
    });
  }

  // 简易可复现随机
  function rng(seed) {
    let s = seed >>> 0;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }

  /* ---------------- 地形 ---------------- */
  // 草地 4 个变体
  for (let v = 0; v < 4; v++) {
    make('grass' + v, T, T, g => {
      g.fillStyle = '#4f9e3f'; g.fillRect(0, 0, T, T);
      const r = rng(100 + v * 7);
      for (let i = 0; i < 26; i++) {
        const x = (r() * T) | 0, y = (r() * T) | 0;
        g.fillStyle = r() < 0.5 ? '#468f38' : '#5cb04a';
        g.fillRect(x, y, 1, 1);
      }
      for (let i = 0; i < 4; i++) { // 小草叶
        const x = (r() * 14) | 0, y = (r() * 13) | 0;
        g.fillStyle = '#6cc257';
        g.fillRect(x, y + 1, 1, 2); g.fillRect(x + 1, y, 1, 2);
      }
    });
  }
  // 泥土路
  make('path', T, T, g => {
    g.fillStyle = '#c9a36a'; g.fillRect(0, 0, T, T);
    const r = rng(55);
    for (let i = 0; i < 20; i++) {
      g.fillStyle = r() < 0.5 ? '#b98f55' : '#d8b57e';
      g.fillRect((r() * T) | 0, (r() * T) | 0, 1, 1);
    }
  });
  // 耕地 / 浇过水的耕地
  function soil(name, base, dark) {
    make(name, T, T, g => {
      g.fillStyle = base; g.fillRect(0, 0, T, T);
      g.fillStyle = dark;
      for (let y = 2; y < T; y += 4) g.fillRect(1, y, T - 2, 1);
      const r = rng(9);
      for (let i = 0; i < 10; i++) { g.fillStyle = dark; g.fillRect((r() * T) | 0, (r() * T) | 0, 1, 1); }
    });
  }
  soil('tilled', '#9b6a3c', '#7d5230');
  soil('watered', '#6e4a28', '#59391d');
  // 水（2 帧动画）
  for (let f = 0; f < 2; f++) {
    make('water' + f, T, T, g => {
      g.fillStyle = '#3d7fd6'; g.fillRect(0, 0, T, T);
      const r = rng(33 + f * 11);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = r() < 0.5 ? '#3572c2' : '#5a97e3';
        g.fillRect((r() * T) | 0, (r() * T) | 0, 2, 1);
      }
      g.fillStyle = '#a8cdf2';
      if (f === 0) { g.fillRect(3, 4, 3, 1); g.fillRect(10, 11, 3, 1); }
      else { g.fillRect(4, 5, 3, 1); g.fillRect(9, 10, 3, 1); }
    });
  }
  // 水边沿（草→水过渡，简化：草色圆角覆盖）
  make('shore', T, T, g => {
    g.drawImage(store['water0'], 0, 0);
    g.fillStyle = '#d9c78f'; g.fillRect(0, 0, T, 3);
    g.fillStyle = '#4f9e3f'; g.fillRect(0, 0, T, 2);
  });

  /* ---------------- 自然物件 ---------------- */
  // 树（32x32，树干占下格）
  make('tree', 32, 32, g => {
    g.fillStyle = '#7a4a24'; g.fillRect(14, 20, 4, 12);      // 干
    g.fillStyle = '#65391a'; g.fillRect(14, 20, 1, 12);
    const leaf = ['#2e7d32', '#388e3c', '#43a047'];
    const r = rng(77);
    // 圆形树冠
    for (let y = 0; y < 22; y++) for (let x = 0; x < 32; x++) {
      const dx = x - 16, dy = y - 11;
      if (dx * dx / 200 + dy * dy / 110 < 1) {
        g.fillStyle = leaf[(r() * 3) | 0];
        g.fillRect(x, y, 1, 1);
      }
    }
    for (let i = 0; i < 10; i++) { // 高光叶
      g.fillStyle = '#66bb6a';
      g.fillRect(4 + ((r() * 24) | 0), 2 + ((r() * 14) | 0), 2, 1);
    }
  });
  make('stump', T, T, g => {
    g.fillStyle = '#7a4a24'; g.fillRect(5, 8, 6, 7);
    g.fillStyle = '#a97845'; g.fillRect(5, 7, 6, 2);
    g.fillStyle = '#c99b6a'; g.fillRect(6, 7, 4, 1);
  });
  // 石头
  fromMap('rock', [
    '................',
    '................',
    '................',
    '................',
    '.....aaaa.......',
    '....abbbba......',
    '...abbcbbba.....',
    '...abbbbbba.....',
    '..abbbbbbbba....',
    '..abbbbbbbda....',
    '..abbbbbddda....',
    '...adddddda.....',
    '....aaaaaa......',
    '................',
    '................',
    '................',
  ], { a: '#5b5b6b', b: '#8f8fa3', c: '#c2c2d1', d: '#74748a' });
  // 杂草
  fromMap('weed', [
    '................',
    '................',
    '................',
    '....a...a.......',
    '....a..aa..a....',
    '.a..aa.a..aa....',
    '.aa..a.a.aa..a..',
    '..a..aaaaa..aa..',
    '..aa..aaa..aa...',
    '...aa.aaa.aa....',
    '....aaaaaaa.....',
    '.....aaaaa......',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#7fb069' });
  // 栅栏
  make('fence', T, T, g => {
    g.fillStyle = '#a97845';
    g.fillRect(2, 4, 2, 10); g.fillRect(12, 4, 2, 10);
    g.fillRect(0, 6, 16, 2); g.fillRect(0, 10, 16, 2);
    g.fillStyle = '#c99b6a'; g.fillRect(2, 4, 2, 1); g.fillRect(12, 4, 2, 1);
  });

  /* ---------------- 建筑 ---------------- */
  // 农舍 80x64（5x4 瓦片）
  make('house', 80, 64, g => {
    // 墙
    g.fillStyle = '#d9b98c'; g.fillRect(8, 28, 64, 36);
    g.fillStyle = '#c4a071'; g.fillRect(8, 28, 64, 3);
    // 屋顶
    g.fillStyle = '#b04a3a';
    for (let i = 0; i < 14; i++) g.fillRect(4 + i * 2.4, 26 - i * 1.6, 72 - i * 4.8, 2);
    g.fillStyle = '#8f3a2e'; g.fillRect(4, 24, 72, 3);
    // 门
    g.fillStyle = '#7a4a24'; g.fillRect(34, 42, 12, 22);
    g.fillStyle = '#5f3719'; g.fillRect(34, 42, 12, 2);
    g.fillStyle = '#ffd76e'; g.fillRect(43, 53, 2, 2); // 门把手
    // 窗
    g.fillStyle = '#9adcf2'; g.fillRect(16, 38, 10, 10); g.fillRect(54, 38, 10, 10);
    g.fillStyle = '#7a4a24';
    g.strokeStyle = '#7a4a24';
    g.fillRect(20, 38, 1, 10); g.fillRect(16, 42, 10, 1);
    g.fillRect(58, 38, 1, 10); g.fillRect(54, 42, 10, 1);
  });
  // 出货箱
  fromMap('bin', [
    '................',
    '................',
    '..aaaaaaaaaaaa..',
    '.abbbbbbbbbbbba.',
    '.abccccccccccba.',
    '.abccccccccccba.',
    '.abbbbbbbbbbbba.',
    '.adddddddddddda.',
    '.adddddddddddda.',
    '.adddddddddddda.',
    '.adddddddddddda.',
    '.adddddddddddda.',
    '.adddddddddddda.',
    '..aaaaaaaaaaaa..',
    '................',
    '................',
  ], { a: '#5f3719', b: '#a97845', c: '#3f2a12', d: '#8a5c33' });
  // 商店摊位 48x32
  make('stall', 48, 32, g => {
    g.fillStyle = '#a97845'; g.fillRect(2, 14, 44, 16);       // 柜台
    g.fillStyle = '#8a5c33'; g.fillRect(2, 14, 44, 3);
    g.fillStyle = '#7a4a24'; g.fillRect(4, 6, 3, 10); g.fillRect(41, 6, 3, 10); // 支柱
    // 条纹遮阳棚
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#e85d4a' : '#f5efe0';
      g.fillRect(i * 8, 0, 8, 8);
    }
    g.fillStyle = '#c94b3b'; g.fillRect(0, 6, 48, 2);
    // 货物
    g.fillStyle = '#ffd76e'; g.fillRect(8, 10, 5, 4);
    g.fillStyle = '#e8734a'; g.fillRect(20, 10, 5, 4);
    g.fillStyle = '#7fb069'; g.fillRect(32, 10, 5, 4);
  });

  /* ---------------- 作物（每种 4 生长阶段 + 成熟采收态） ---------------- */
  function cropStage(name, fn) { make(name, T, T, fn); }
  const sproutG = '#7fd35f', leafG = '#4a9e3a', darkG = '#3a7d2d';

  // 通用：阶段0 幼苗
  cropStage('sprout', g => {
    g.fillStyle = sproutG;
    g.fillRect(7, 10, 1, 3); g.fillRect(8, 9, 1, 4);
    g.fillRect(6, 9, 1, 2); g.fillRect(9, 10, 1, 1);
  });

  // 芜菁 turnip
  cropStage('turnip1', g => {
    g.fillStyle = leafG;
    g.fillRect(6, 8, 4, 3); g.fillRect(7, 7, 2, 1); g.fillRect(7, 11, 2, 2);
  });
  cropStage('turnip2', g => {
    g.fillStyle = leafG; g.fillRect(5, 6, 6, 4); g.fillRect(6, 5, 4, 1);
    g.fillStyle = darkG; g.fillRect(7, 10, 2, 3);
  });
  cropStage('turnip3', g => {
    g.fillStyle = '#f2ecf5'; g.fillRect(5, 9, 6, 4); g.fillRect(6, 13, 4, 1); // 白萝卜头
    g.fillStyle = '#d9c9e8'; g.fillRect(5, 12, 6, 1);
    g.fillStyle = leafG; g.fillRect(6, 5, 4, 4); g.fillRect(5, 6, 8, 2);
    g.fillStyle = '#b489d6'; g.fillRect(6, 9, 4, 1); // 紫顶
  });
  // 土豆 potato
  cropStage('potato1', g => {
    g.fillStyle = leafG; g.fillRect(6, 9, 4, 3); g.fillRect(5, 10, 6, 1);
  });
  cropStage('potato2', g => {
    g.fillStyle = leafG; g.fillRect(4, 7, 8, 4); g.fillRect(6, 6, 4, 1);
    g.fillStyle = darkG; g.fillRect(5, 11, 6, 2);
  });
  cropStage('potato3', g => {
    g.fillStyle = leafG; g.fillRect(4, 5, 8, 5); g.fillRect(6, 4, 4, 1);
    g.fillStyle = darkG; g.fillRect(5, 10, 6, 2);
    g.fillStyle = '#c9a36a'; g.fillRect(5, 12, 3, 2); g.fillRect(9, 12, 3, 2); // 露头土豆
    g.fillStyle = '#a9824b'; g.fillRect(6, 13, 1, 1); g.fillRect(10, 13, 1, 1);
  });
  // 草莓 strawberry
  cropStage('straw1', g => {
    g.fillStyle = leafG; g.fillRect(5, 9, 6, 3);
    g.fillStyle = '#f5efe0'; g.fillRect(7, 8, 2, 1); // 小白花
  });
  cropStage('straw2', g => {
    g.fillStyle = leafG; g.fillRect(4, 8, 8, 4); g.fillRect(6, 7, 4, 1);
    g.fillStyle = '#f5efe0'; g.fillRect(5, 6, 2, 2); g.fillRect(10, 7, 2, 2);
    g.fillStyle = '#ffd76e'; g.fillRect(5, 7, 1, 1);
  });
  cropStage('straw3', g => {
    g.fillStyle = leafG; g.fillRect(4, 6, 8, 4); g.fillRect(6, 5, 4, 1);
    g.fillStyle = '#e0304a'; g.fillRect(4, 10, 3, 3); g.fillRect(10, 10, 3, 3); // 红果
    g.fillStyle = '#ff6b81'; g.fillRect(4, 10, 1, 1); g.fillRect(10, 10, 1, 1);
    g.fillStyle = '#f5efe0'; g.fillRect(5, 11, 1, 1); g.fillRect(11, 11, 1, 1); // 籽
  });
  // 玉米 corn
  cropStage('corn1', g => {
    g.fillStyle = sproutG; g.fillRect(7, 7, 2, 6);
    g.fillStyle = leafG; g.fillRect(5, 9, 2, 1); g.fillRect(9, 8, 2, 1);
  });
  cropStage('corn2', g => {
    g.fillStyle = leafG; g.fillRect(7, 3, 2, 10);
    g.fillRect(4, 6, 3, 1); g.fillRect(9, 5, 3, 1); g.fillRect(4, 9, 3, 1); g.fillRect(9, 8, 3, 1);
  });
  cropStage('corn3', g => {
    g.fillStyle = leafG; g.fillRect(7, 1, 2, 12);
    g.fillRect(3, 4, 4, 1); g.fillRect(9, 3, 4, 1); g.fillRect(4, 7, 3, 1); g.fillRect(9, 6, 3, 1);
    g.fillStyle = '#ffd76e'; g.fillRect(9, 8, 3, 5);  // 玉米棒
    g.fillStyle = '#e8b84a'; g.fillRect(10, 9, 1, 3);
    g.fillStyle = sproutG; g.fillRect(9, 7, 3, 1);
  });
  // 南瓜 pumpkin
  cropStage('pump1', g => {
    g.fillStyle = leafG; g.fillRect(4, 9, 3, 2); g.fillRect(8, 10, 4, 2); g.fillRect(6, 11, 3, 1);
  });
  cropStage('pump2', g => {
    g.fillStyle = leafG; g.fillRect(3, 8, 10, 3); g.fillRect(5, 7, 3, 1);
    g.fillStyle = '#7fb95a'; g.fillRect(9, 10, 4, 3); // 青南瓜
  });
  cropStage('pump3', g => {
    g.fillStyle = leafG; g.fillRect(3, 5, 10, 3);
    g.fillStyle = '#e8781e'; g.fillRect(4, 8, 8, 6); g.fillRect(3, 9, 10, 4); // 大橙瓜
    g.fillStyle = '#c95f12'; g.fillRect(6, 8, 1, 6); g.fillRect(9, 8, 1, 6);
    g.fillStyle = '#5f8c3a'; g.fillRect(7, 6, 2, 3); // 瓜蒂
  });

  /* ---------------- 人物（程序化，4向×3帧） ---------------- */
  // 参数化小人：16x24。dir: 0下 1上 2左 3右; frame: 0站 1左脚 2右脚
  function drawPerson(g, dir, frame, opt) {
    const { hair, skin, shirt, pants } = opt;
    const legL = frame === 1 ? 1 : 0, legR = frame === 2 ? 1 : 0;
    // 腿
    g.fillStyle = pants;
    g.fillRect(5, 18, 3, 5 - legL); g.fillRect(9, 18, 3, 5 - legR);
    g.fillStyle = '#4a3524';
    g.fillRect(5, 22 - legL, 3, 1); g.fillRect(9, 22 - legR, 3, 1); // 鞋
    // 身体
    g.fillStyle = shirt; g.fillRect(4, 12, 9, 6);
    // 手臂
    g.fillStyle = shirt;
    if (dir === 2) { g.fillRect(6, 13, 2, 4 + legL); }
    else if (dir === 3) { g.fillRect(9, 13, 2, 4 + legR); }
    else { g.fillRect(3, 13, 1, 4 + legL); g.fillRect(13, 13, 1, 4 + legR); }
    g.fillStyle = skin;
    if (dir === 2) g.fillRect(6, 16 + legL, 2, 1);
    else if (dir === 3) g.fillRect(9, 16 + legR, 2, 1);
    else { g.fillRect(3, 16 + legL, 1, 1); g.fillRect(13, 16 + legR, 1, 1); }
    // 头
    g.fillStyle = skin; g.fillRect(4, 3, 9, 9);
    // 头发
    g.fillStyle = hair;
    g.fillRect(3, 2, 11, 3);
    if (dir === 1) { g.fillRect(4, 5, 9, 6); } // 背面全后脑勺
    else {
      g.fillRect(3, 4, 2, 4); g.fillRect(12, 4, 2, 4);
      if (dir === 2) g.fillRect(10, 5, 3, 3);
      if (dir === 3) g.fillRect(4, 5, 3, 3);
    }
    // 脸
    if (dir === 0) {
      g.fillStyle = '#2b2b2b'; g.fillRect(6, 7, 1, 2); g.fillRect(10, 7, 1, 2);
      g.fillStyle = '#d98a7a'; g.fillRect(6, 10, 1, 1); g.fillRect(10, 10, 1, 1); // 腮红
    } else if (dir === 2) {
      g.fillStyle = '#2b2b2b'; g.fillRect(5, 7, 1, 2);
    } else if (dir === 3) {
      g.fillStyle = '#2b2b2b'; g.fillRect(11, 7, 1, 2);
    }
  }
  const playerOpt = { hair: '#6b4423', skin: '#f2c9a0', shirt: '#3b7dd8', pants: '#5a4632' };
  const amyOpt = { hair: '#c9542e', skin: '#f5d3ac', shirt: '#d84a8c', pants: '#6b5a8c' };
  for (let d = 0; d < 4; d++)
    for (let f = 0; f < 3; f++) {
      make(`player_${d}_${f}`, 16, 24, g => drawPerson(g, d, f, playerOpt));
      make(`amy_${d}_${f}`, 16, 24, g => drawPerson(g, d, f, amyOpt));
    }

  /* ---------------- 工具 / 物品图标（16x16） ---------------- */
  fromMap('icon_hoe', [
    '................',
    '..........aa....',
    '.........aba....',
    '........abba....',
    '.......abb.a....',
    '......abb..aa...',
    '.....abb....a...',
    '....abb.........',
    '...abb..........',
    '..abb...........',
    '..bb............',
    '.ccc............',
    '.ccc............',
    '................',
    '................',
    '................',
  ], { a: '#8a5c33', b: '#a97845', c: '#9a9ab0' });
  fromMap('icon_can', [
    '................',
    '................',
    '....aa..........',
    '...a..a.........',
    '...a...bbbbb....',
    '..a...bbbbbbb...',
    '.aa...bbbbbbb...',
    'aa....bcbbbbb...',
    'a.....bbbbbbb...',
    '......bbbbbbb...',
    '......bbbbbbb...',
    '.......bbbbb....',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#7a92b8', b: '#5a7cad', c: '#8fb3dd' });
  fromMap('icon_scythe', [
    '................',
    '....aaaaaa......',
    '...aa....aa.....',
    '..aa......a.....',
    '..a.............',
    '..a.............',
    '...a............',
    '....bb..........',
    '.....bb.........',
    '......bb........',
    '.......bb.......',
    '........bb......',
    '.........bb.....',
    '................',
    '................',
    '................',
  ], { a: '#c2c2d1', b: '#a97845' });
  fromMap('icon_axe', [
    '................',
    '.....aaa........',
    '....aabba.......',
    '....abbba.......',
    '....abbba.......',
    '.....aba........',
    '......c.........',
    '......cc........',
    '.......cc.......',
    '........cc......',
    '.........cc.....',
    '..........cc....',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#9a9ab0', b: '#c2c2d1', c: '#a97845' });
  // 种子袋（按作物着色）
  function seedBag(name, color) {
    fromMap(name, [
      '................',
      '................',
      '......aa........',
      '.....a..a.......',
      '....abbbba......',
      '...abbbbbba.....',
      '...abbbbbba.....',
      '...abbccbba.....',
      '...abbccbba.....',
      '...abbbbbba.....',
      '...abbbbbba.....',
      '....aaaaaa......',
      '................',
      '................',
      '................',
      '................',
    ], { a: '#8a5c33', b: '#d9c78f', c: color });
  }
  seedBag('seed_turnip', '#b489d6');
  seedBag('seed_potato', '#a9824b');
  seedBag('seed_straw', '#e0304a');
  seedBag('seed_corn', '#ffd76e');
  seedBag('seed_tomato', '#e84530');
  seedBag('seed_pump', '#e8781e');
  // 番茄
  fromMap('item_tomato', [
    '................',
    '......a.a.......',
    '.....aaaa.......',
    '....bbabbb......',
    '...bbbabbbb.....',
    '...bbbbbbbb.....',
    '...bbbbbbbb.....',
    '...cbbbbbbc.....',
    '....bbbbbb......',
    '.....bbbb.......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#4a9e3a', b: '#e84530', c: '#c22e1e' });
  // 收获物图标
  fromMap('item_turnip', [
    '................',
    '......aa.a......',
    '.....a.aa.......',
    '......aaa.......',
    '....bcccb.......',
    '...bcccccb......',
    '...ccccccc......',
    '...ccccccc......',
    '....ccccc.......',
    '.....ccc........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#4a9e3a', b: '#b489d6', c: '#f2ecf5' });
  fromMap('item_potato', [
    '................',
    '................',
    '................',
    '....aaaa........',
    '...aaaaaa.......',
    '..aaabaaaa......',
    '..aaaaaaba......',
    '..aabaaaaa......',
    '...aaaaaa.......',
    '....aaaa........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#c9a36a', b: '#a9824b' });
  fromMap('item_straw', [
    '................',
    '......aa........',
    '.....aaaa.......',
    '....bbbbbb......',
    '...bbbbbbbb.....',
    '...bcbbbbcb.....',
    '...bbbbcbbb.....',
    '....bbbbbb......',
    '.....bcbb.......',
    '......bb........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#4a9e3a', b: '#e0304a', c: '#f5efe0' });
  fromMap('item_corn', [
    '................',
    '.....aa.........',
    '....aabb........',
    '....abbbb.......',
    '.....bbbbb......',
    '.....bbbbb......',
    '......bbbb......',
    '......bbbb......',
    '.......bbb......',
    '.......bb.......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#4a9e3a', b: '#ffd76e' });
  fromMap('item_pump', [
    '................',
    '................',
    '......aa........',
    '....bbbbbb......',
    '...bbbbbbbb.....',
    '..bbcbbcbbcb....',
    '..bbcbbcbbcb....',
    '..bbcbbcbbcb....',
    '...bbbbbbbb.....',
    '....bbbbbb......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#5f8c3a', b: '#e8781e', c: '#c95f12' });
  fromMap('item_wood', [
    '................',
    '................',
    '................',
    '..aaaaaaaaaa....',
    '.abbbbbbbbbba...',
    '.abcbbbcbbbba...',
    '.abbbbbbbcbba...',
    '..aaaaaaaaaa....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#7a4a24', b: '#a97845', c: '#c99b6a' });
  fromMap('item_fiber', [
    '................',
    '................',
    '....a...a.......',
    '....aa.aa..a....',
    '.....a.a..aa....',
    '..a..aaa.aa.....',
    '..aa..aaaa......',
    '...aa.aaa.......',
    '....aaaaa.......',
    '.....aaa........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#9db069' });
  // 金币
  fromMap('coin', [
    '................',
    '.....aaaa.......',
    '....abbbba......',
    '...abbccbba.....',
    '...abcbbcba.....',
    '...abcbbcba.....',
    '...abbccbba.....',
    '....abbbba......',
    '.....aaaa.......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#c9931a', b: '#ffd76e', c: '#e8b84a' });
  // 体力闪电
  fromMap('energy', [
    '................',
    '......aaa.......',
    '.....aaa........',
    '....aaa.........',
    '...aaaaaa.......',
    '.....aaa........',
    '....aaa.........',
    '...aaa..........',
    '...aa...........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { a: '#ffd54a' });

  return { T, get: n => store[n], all: store };
})();
