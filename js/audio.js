/* =========================================================
 * 星梦谷物语 · audio.js
 * Web Audio 芯片音乐引擎：BGM（白天/夜晚）+ 合成音效 + 中文语音
 * 零音频文件，全部实时合成
 * ========================================================= */
const Audio2 = (() => {
  let ac = null, master = null, bgmGain = null, sfxGain = null;
  let muted = false;

  function ensure() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    bgmGain = ac.createGain(); bgmGain.gain.value = 0.35; bgmGain.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
  }
  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.8;
    if (typeof refreshBGMVolume === 'function') refreshBGMVolume();
  }

  /* ---------------- 基础合成器 ---------------- */
  const NOTE = {};
  (() => { // 音名 -> 频率
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    for (let oct = 1; oct <= 7; oct++)
      names.forEach((n, i) => { NOTE[n + oct] = 440 * Math.pow(2, (oct * 12 + i - 57) / 12); });
  })();

  function tone(freq, t0, dur, type, vol, dest, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.setValueAtTime(vol, t0 + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(t0, dur, vol, dest, hp) {
    const len = Math.max(1, (dur * ac.sampleRate) | 0);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = buf;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = s;
    if (hp) { const f = ac.createBiquadFilter(); f.type = hp > 0 ? 'highpass' : 'lowpass'; f.frequency.value = Math.abs(hp); s.connect(f); node = f; }
    node.connect(g); g.connect(dest);
    s.start(t0); s.stop(t0 + dur);
  }

  /* ---------------- 音效 ---------------- */
  const SFX = {
    hoe() { noise(ac.currentTime, 0.15, 0.5, sfxGain, -400); tone(90, ac.currentTime, 0.12, 'triangle', 0.4, sfxGain, 50); },
    water() { noise(ac.currentTime, 0.35, 0.25, sfxGain, 1800); noise(ac.currentTime + 0.1, 0.3, 0.18, sfxGain, 2600); },
    plant() { tone(500, ac.currentTime, 0.07, 'square', 0.18, sfxGain, 750); },
    harvest() { [NOTE.C5, NOTE.E5, NOTE.G5].forEach((f, i) => tone(f, ac.currentTime + i * 0.06, 0.12, 'square', 0.2, sfxGain)); },
    coin() { tone(NOTE.B5, ac.currentTime, 0.06, 'square', 0.22, sfxGain); tone(NOTE.E6, ac.currentTime + 0.07, 0.18, 'square', 0.22, sfxGain); },
    chop() { noise(ac.currentTime, 0.1, 0.55, sfxGain, -900); tone(140, ac.currentTime, 0.08, 'square', 0.25, sfxGain, 70); },
    scythe() { noise(ac.currentTime, 0.18, 0.3, sfxGain, 2400); },
    step() { noise(ac.currentTime, 0.05, 0.08, sfxGain, -600); },
    error() { tone(160, ac.currentTime, 0.18, 'sawtooth', 0.15, sfxGain, 120); },
    open() { tone(NOTE.G4, ac.currentTime, 0.08, 'triangle', 0.25, sfxGain); tone(NOTE.C5, ac.currentTime + 0.08, 0.12, 'triangle', 0.25, sfxGain); },
    sleep() { [NOTE.G5, NOTE.E5, NOTE.C5, NOTE.G4].forEach((f, i) => tone(f, ac.currentTime + i * 0.18, 0.3, 'triangle', 0.22, sfxGain)); },
    morning() { [NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(f, ac.currentTime + i * 0.1, 0.2, 'triangle', 0.22, sfxGain)); },
    talk() { tone(NOTE.A4 + Math.random() * 80, ac.currentTime, 0.05, 'square', 0.1, sfxGain); },
  };
  function sfx(name) { if (!ac || muted) return; try { SFX[name] && SFX[name](); } catch (e) { } }

  /* ---------------- BGM：真实音乐文件（OpenGameArt，见 CREDITS.md）----------------
   * 白天《Village》 migfus20 (CC-BY 4.0) · 夜晚《Contemplation》 Joth (CC0)
   * 淡入淡出交叉切换 */
  const tracks = {
    day: new window.Audio('assets/audio/day.mp3'),
    night: new window.Audio('assets/audio/night.mp3'),
  };
  Object.values(tracks).forEach(a => { a.loop = true; a.volume = 0; a.preload = 'auto'; });
  let curTrack = null, fadeTimer = null;
  function playBGM(which) {
    if (curTrack === which) return;
    curTrack = which;
    const target = tracks[which] || null;
    if (target) { target.play().catch(() => { }); }
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      let done = true;
      for (const [k, a] of Object.entries(tracks)) {
        const goal = (k === which && !muted) ? 0.55 : 0;
        const dv = goal - a.volume;
        if (Math.abs(dv) > 0.03) { a.volume += Math.sign(dv) * 0.03; done = false; }
        else { a.volume = goal; if (goal === 0 && !a.paused) a.pause(); }
      }
      if (done) clearInterval(fadeTimer);
    }, 100);
  }
  function refreshBGMVolume() { const w = curTrack; curTrack = null; playBGM(w); }

  /* ---------------- （保留）旧芯片 BGM 序列器：已停用，仅存档参考 ---------------- */
  // 谱面：每步 1 个八分音符。m=主旋律(方波) h=和声(方波) b=贝斯(三角) d=鼓(1踩镲 2底鼓)
  // 白天主题《向阳的田垄》—— C 大调民谣，明快
  const SONG_DAY = {
    bpm: 132,
    m: ['E4','G4','A4','G4','E4','G4','C5','B4','A4','G4','E4','G4','A4',0,'G4',0,
        'E4','G4','A4','G4','E4','G4','C5','D5','E5','D5','C5','B4','A4',0,'G4',0,
        'C5','C5','B4','A4','G4','E4','G4',0,'A4','A4','G4','E4','D4',0,'E4',0,
        'C5','C5','B4','A4','G4','A4','B4','C5','D5','C5','B4','G4','C5',0,0,0],
    h: ['C4',0,'E4',0,'C4',0,'E4',0,'F4',0,'C4',0,'F4',0,'E4',0,
        'C4',0,'E4',0,'C4',0,'G4',0,'G4',0,'E4',0,'F4',0,'E4',0,
        'A3',0,'F4',0,'E4',0,'C4',0,'F4',0,'C4',0,'B3',0,'C4',0,
        'A3',0,'F4',0,'E4',0,'G4',0,'G4',0,'F4',0,'E4',0,0,0],
    b: ['C3',0,'G2',0,'C3',0,'G2',0,'F2',0,'C3',0,'F2',0,'G2',0,
        'C3',0,'G2',0,'C3',0,'G2',0,'C3',0,'A2',0,'F2',0,'G2',0,
        'A2',0,'F2',0,'C3',0,'E3',0,'F2',0,'C3',0,'G2',0,'G2',0,
        'A2',0,'F2',0,'C3',0,'E3',0,'G2',0,'G2',0,'C3',0,'C3',0],
    d: [2,0,1,0,2,0,1,1, 2,0,1,0,2,0,1,0, 2,0,1,0,2,0,1,1, 2,0,1,0,2,1,1,0,
        2,0,1,0,2,0,1,1, 2,0,1,0,2,0,1,0, 2,0,1,0,2,0,1,1, 2,0,1,0,2,1,2,0],
  };
  // 夜晚主题《月下的谷仓》—— A 小调五声，舒缓
  const SONG_NIGHT = {
    bpm: 84,
    m: ['A4',0,0,'C5',0,0,'E5',0, 'D5',0,'C5',0,'A4',0,0,0,
        'G4',0,0,'A4',0,0,'C5',0, 'A4',0,'G4',0,'E4',0,0,0,
        'A4',0,0,'C5',0,0,'E5',0, 'G5',0,'E5',0,'D5',0,0,0,
        'C5',0,'D5',0,'E5',0,'D5',0,'C5',0,'A4',0,'A4',0,0,0],
    h: [0,0,'E4',0,0,'E4',0,0, 0,0,'F4',0,0,'F4',0,0,
        0,0,'D4',0,0,'D4',0,0, 0,0,'C4',0,0,'C4',0,0,
        0,0,'E4',0,0,'E4',0,0, 0,0,'G4',0,0,'G4',0,0,
        0,0,'F4',0,0,'E4',0,0, 0,0,'E4',0,0,'E4',0,0],
    b: ['A2',0,0,0,'E2',0,0,0, 'F2',0,0,0,'C3',0,0,0,
        'D2',0,0,0,'A2',0,0,0, 'C2',0,0,0,'G2',0,0,0,
        'A2',0,0,0,'E2',0,0,0, 'C3',0,0,0,'G2',0,0,0,
        'F2',0,0,0,'E2',0,0,0, 'A2',0,0,0,'A2',0,0,0],
    d: [0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0,
        0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0, 0,0,1,0,0,0,1,0],
  };

  let curSong = null, nextStep = 0, stepIdx = 0, timer = null;
  function playStep(song, t) {
    const L = song.m.length;
    const i = stepIdx % L;
    const dur = 60 / song.bpm / 2; // 八分音符
    const mel = song.m[i], har = song.h[i], bas = song.b[i], drm = song.d[i % song.d.length];
    if (mel) tone(NOTE[mel], t, dur * 0.9, 'square', 0.14, bgmGain);
    if (har) tone(NOTE[har], t, dur * 0.9, 'square', 0.06, bgmGain);
    if (bas) tone(NOTE[bas], t, dur * 1.7, 'triangle', 0.16, bgmGain);
    if (drm === 1) noise(t, 0.04, 0.05, bgmGain, 6000);
    if (drm === 2) { tone(70, t, 0.09, 'sine', 0.3, bgmGain, 40); noise(t, 0.03, 0.06, bgmGain, -300); }
    stepIdx++;
  }
  function scheduler() {
    if (!curSong || !ac) return;
    const dur = 60 / curSong.bpm / 2;
    while (nextStep < ac.currentTime + 0.25) {
      playStep(curSong, nextStep);
      nextStep += dur;
    }
  }
  function legacyChipBGM(which) { // 旧版芯片 BGM 入口（已停用）
    ensure();
    const song = which === 'day' ? SONG_DAY : which === 'night' ? SONG_NIGHT : null;
    if (curSong === song) return;
    curSong = song; stepIdx = 0;
    if (timer) clearInterval(timer);
    if (song) {
      nextStep = ac.currentTime + 0.1;
      timer = setInterval(scheduler, 100);
    }
  }

  /* ---------------- 语音（Web Speech，中文） ---------------- */
  let zhVoice = null;
  function pickVoice() {
    const vs = speechSynthesis.getVoices();
    zhVoice = vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
  }
  if ('speechSynthesis' in window) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text, pitch = 1.25, rate = 1.05) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (zhVoice) u.voice = zhVoice;
      u.lang = 'zh-CN'; u.pitch = pitch; u.rate = rate; u.volume = 0.9;
      speechSynthesis.speak(u);
    } catch (e) { }
  }

  return { ensure, sfx, playBGM, speak, setMuted, get muted() { return muted; } };
})();
