// 소리는 모두 코드로 만든다. 음원 파일이 없다
const read = (key, or) => { try { return localStorage.getItem(key) ?? or; } catch { return or; } }, keep = (key, v) => { try { localStorage.setItem(key, v); } catch {} };

/** song({ now, tone, noise }, 박자 번호): 배경 음악을 한 박자씩 내보낸다. beat는 한 박자의 길이(초) */
export function makeSound({ beat = 1, song, bed }) {
  let audio, out, wet, hum, mute = read("mute", "0") === "1", volume = Math.min(1, Math.max(0, +read("volume", .7) || 0)), timer = 0, count = 0, next = 0, playing = false; const waits = new Set(), silent = () => mute || volume === 0;
  const level = () => { if (out) out.gain.setTargetAtTime(mute ? 0 : volume, audio.currentTime, .05); };
  function wake() {
    if (audio) { if (audio.state === "suspended" && !document.hidden) audio.resume(); return true; }
    try {
      audio = new AudioContext(); out = audio.createGain(); out.gain.value = mute ? 0 : volume; const soft = audio.createDynamicsCompressor(); out.connect(soft).connect(audio.destination);
      const n = audio.sampleRate * 2.6, ir = audio.createBuffer(2, n, audio.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; }
      wet = audio.createConvolver(); wet.buffer = ir; const g = audio.createGain(); g.gain.value = .32; wet.connect(g).connect(out);
      hum = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate); const d = hum.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch { audio = undefined; return false; }
  }
  const S = {
    /** 음 하나. echo는 울림의 양 */
    tone(f, { at = 0, long = .3, type = "sine", vol = .1, slide = 1, attack = .005, echo = .5, cut = 0 } = {}) {
      if (!audio || silent()) return; const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + long);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + long); let end = o.connect(g); if (cut) { const l = audio.createBiquadFilter(); l.frequency.value = cut; end = g.connect(l); }
      end.connect(out); if (echo) { const e = audio.createGain(); e.gain.value = echo; end.connect(e).connect(wet); } o.start(t); o.stop(t + long + .02);
    },
    /** 바람, 비, 종이처럼 음이 없는 소리 */
    noise({ at = 0, long = .2, vol = .1, low = 200, high = 4000, attack = .005, echo = .2, sweep = 1 } = {}) {
      if (!audio || silent()) return; const t = audio.currentTime + at, s = audio.createBufferSource(), a = audio.createBiquadFilter(), b = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = hum; s.loop = true; a.type = "highpass"; a.frequency.value = low; b.type = "lowpass"; b.frequency.setValueAtTime(high, t); if (sweep !== 1) b.frequency.exponentialRampToValueAtTime(Math.max(40, high * sweep), t + long);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + long); s.connect(a).connect(b).connect(g).connect(out); if (echo) { const e = audio.createGain(); e.gain.value = echo; g.connect(e).connect(wet); } s.start(t, Math.random()); s.stop(t + long + .02);
    },
    /** 끊기지 않는 바탕 소리 */
    drone({ low, high, vol }) { const s = audio.createBufferSource(), a = audio.createBiquadFilter(), b = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = hum; s.loop = true; a.type = "highpass"; a.frequency.value = low; b.type = "lowpass"; b.frequency.value = high; g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, audio.currentTime + 3); s.connect(a).connect(b).connect(g).connect(out); s.start(); return g; },
    /** 첫 조작 뒤에 부른다. 브라우저가 그 전에는 소리를 막는다. 소리를 꺼 두었으면 아무것도 만들지 않는다 */
    start() {
      if (silent() || !wake() || playing) return; playing = true; bed?.(S); next = audio.currentTime + .4;
      timer = setInterval(() => { if (document.hidden || silent() || audio.state !== "running") return; if (next < audio.currentTime - 1) next = audio.currentTime + .1; while (next < audio.currentTime + 1.2) { song?.({ ...S, at: next - audio.currentTime }, count++); next += beat; } }, 400);
    },
    later(ms, fn) { const id = setTimeout(() => { waits.delete(id); fn(); }, ms); waits.add(id); },
    get mute() { return mute; }, get silent() { return silent(); },
    toggle() { mute = !silent(); if (!mute && volume === 0) { volume = .7; keep("volume", volume); } keep("mute", mute ? 1 : 0); level(); },
    get volume() { return volume; }, set volume(v) { volume = v; keep("volume", v); if (v > 0 && mute) { mute = false; keep("mute", 0); } level(); },
    stop() { clearInterval(timer); waits.forEach(clearTimeout); audio?.close(); },
  };
  const hide = () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); }; document.addEventListener("visibilitychange", hide);
  const stop = S.stop; S.stop = () => { document.removeEventListener("visibilitychange", hide); stop(); };
  return S;
}
