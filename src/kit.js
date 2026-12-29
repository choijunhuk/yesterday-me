// 게임의 틀: 화면, 윗줄, 안내, 소리, 정리
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const touch = matchMedia("(hover: none)").matches;

export function kit(root, id, name, hud) {
  root.innerHTML = `<div class="board"></div>
    <div class="hud"><h1>${name}</h1>${hud}<a href="https://github.com/choijunhuk/${id}">코드</a></div>
    <div class="foot"><p class="tip" role="status"></p><div class="keys"></div></div>
    <div class="over" hidden></div>`;
  const q = (s) => root.querySelector(s), off = [];
  let alive = true, raf = 0, last = 0, audio, mute = true;
  try { mute = localStorage.getItem("mute") !== "0"; } catch {}
  const k = {
    board: q(".board"),
    listen(t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(() => t.removeEventListener(type, fn, opt)); },
    onStop(fn) { off.push(fn); },
    get tipText() { return q(".tip").textContent; },
    tip(t) { if (q(".tip").textContent !== t) q(".tip").textContent = t; },
    button(label, fn) { // 누르는 순간 반응하고, 키보드로도 된다
      const b = document.createElement("button"); b.type = "button"; b.textContent = label; q(".keys").append(b);
      b.addEventListener("click", (e) => { fn(); if (e.detail) q("canvas")?.focus({ preventScroll: true }); }); return b; // 마우스로 눌렀으면 키보드 조작을 게임으로 돌려준다
    },
    /** 화면을 덮는 판. 단추를 누르면 닫히고, 그동안 뒤쪽은 잠긴다 */
    panel(html, fn) {
      const o = q(".over"), back = [".board", ".hud", ".foot"].map(q); o.hidden = false; o.innerHTML = `<div>${html}</div>`; back.forEach((e) => { e.inert = true; });
      const close = () => { o.hidden = true; back.forEach((e) => { e.inert = false; }); q("canvas")?.focus({ preventScroll: true }); };
      o.onclick = (e) => { const b = e.target.closest("button"); if (b) { close(); fn(b.dataset.go); } };
      setTimeout(() => alive && !o.hidden && (o.querySelector(".btn, .now") ?? o.querySelector("button")).focus({ preventScroll: true }), 300); // 급히 누르던 키가 바로 넘기지 않게
    },
    get paused() { return !q(".over").hidden; },
    loop(fn) {
      const go = (t) => { if (!alive) return; raf = requestAnimationFrame(go); const dt = Math.min((t - last) / 1000, .05); last = t; if (!document.hidden) fn(dt, t / 1000); };
      last = performance.now(); raf = requestAnimationFrame(go);
    },
    beep(f, long = .08, type = "sine", vol = .08, slide = 1) {
      if (mute) return;
      try {
        audio ??= new AudioContext(); if (audio.state === "suspended") audio.resume();
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
        o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + long);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long);
      } catch {}
    },
    stop() { alive = false; cancelAnimationFrame(raf); off.forEach((f) => f()); audio?.close(); root.replaceChildren(); },
  };
  const s = k.button("", () => { mute = !mute; try { localStorage.setItem("mute", mute ? 1 : 0); } catch {} label(); k.beep(660); });
  const label = () => { s.textContent = mute ? "소리 켜기" : "소리 끄기"; }; label(); s.className = "quiet";
  return k;
}

export const ease = (t) => 1 - (1 - t) ** 3;
