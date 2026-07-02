/* =========================================================
 * 星梦谷物语 · net.js
 * 联机（PeerJS / WebRTC 点对点，免服务器）
 * 房主 = 权威端：转发操作、广播时间与农田快照
 * ========================================================= */
window.Net = (() => {
  let peer = null, isHost = false, roomCode = null;
  let conns = [];                 // host: 所有客人连接 / guest: [到房主的连接]
  const players = {};             // peerId -> {x,y,dir,frame,name}
  let onOp = null, onStatus = null;
  let myName = '玩家';

  const code = () => Math.random().toString(36).slice(2, 7).toUpperCase();
  const PREFIX = 'sdvalley-room-';

  function status(msg, ok) { if (onStatus) onStatus(msg, ok); }

  window.NETDBG = { log: [], get conns() { return conns; } };
  function dbg(s) { NETDBG.log.push(s); if (NETDBG.log.length > 60) NETDBG.log.shift(); }
  function wire(c) {
    dbg('wire ' + c.peer);
    c.on('data', d => handle(c, d));
    c.on('close', () => {
      conns = conns.filter(x => x !== c);
      delete players[c.peer];
      status(isHost ? `一位玩家离开了（当前 ${conns.length + 1} 人）` : '与房主断开连接', false);
    });
  }

  function handle(from, d) {
    if (d.t === 'pos') {
      players[from.peer] = { x: d.x, y: d.y, dir: d.dir, frame: d.frame, name: d.name || '玩家' };
      if (isHost) relay(from, d);           // 转发给其他客人
      return;
    }
    if (isHost) relay(from, d);
    if (onOp) onOp(d, from.peer);
  }
  function relay(from, d) { conns.forEach(c => { if (c !== from && c.open) c.send(d); }); }

  function create(name, cb) {
    myName = name || '房主';
    roomCode = code();
    peer = new Peer(PREFIX + roomCode);
    peer.on('open', () => { isHost = true; status(`房间已创建，等待朋友加入…`, true); cb(roomCode); });
    peer.on('connection', c => {
      conns.push(c);
      wire(c);                                    // 立刻挂 data 监听，避免 open 竞态
      const onOpen = () => {
        status(`一位玩家加入了！（当前 ${conns.length + 1} 人）`, true);
        if (onOp) onOp({ t: 'joined' }, c.peer);  // 通知游戏层发快照
      };
      if (c.open) onOpen(); else c.on('open', onOpen);
    });
    peer.on('error', e => status('联机出错：' + e.type, false));
  }

  function join(codeStr, name, cb) {
    myName = name || '玩家';
    roomCode = codeStr.trim().toUpperCase();
    peer = new Peer();
    peer.on('open', () => {
      const c = peer.connect(PREFIX + roomCode, { reliable: true });
      let opened = false;
      c.on('open', () => { opened = true; isHost = false; conns = [c]; wire(c); status('已连接到房间 ' + roomCode, true); cb(true); });
      c.on('error', () => { status('连不上这个房间', false); cb(false); });
      setTimeout(() => { if (!opened) { status('连不上这个房间（检查代码是否正确）', false); cb(false); } }, 8000);
    });
    peer.on('error', e => { status('联机出错：' + e.type, false); cb(false); });
  }

  function send(op) { conns.forEach(c => { if (c.open) c.send(op); }); }
  function sendTo(peerId, op) { const c = conns.find(x => x.peer === peerId); if (c && c.open) c.send(op); }

  let posT = 0;
  function tickPos(dt, x, y, dir, frame) {
    posT += dt;
    if (posT < 0.08 || !peer) return;    // ~12Hz
    posT = 0;
    send({ t: 'pos', x, y, dir, frame, name: myName });
  }

  return {
    create, join, send, sendTo, tickPos, players,
    set onOp(f) { onOp = f; }, set onStatus(f) { onStatus = f; },
    get online() { return !!peer && conns.length > 0; },
    get isHost() { return isHost; },
    get active() { return !!peer; },
    get room() { return roomCode; },
    get count() { return conns.length + 1; },
  };
})();
