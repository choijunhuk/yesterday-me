// 게임의 틀: 화면, 윗줄, 안내, 덮는 판, 저장, 정리
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const touch = matchMedia("(hover: none)").matches;

const SOUND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500z"/><path class="wave" d="M15 9c1.6 1.7 1.6 4.3 0 6M17.5 6.500c3 3 3 8 0 11"/><path class="off" d="M15.5 9.500l5 5M20.5 9.500l-5 5"/></svg>', MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

export function kit(root, id, name, sound) {
  root.innerHTML = `<div class="board"></div>
    <div class="hud"><h1>${name}</h1><div class="mid"></div></div>
    <div class="foot"><p class="tip" role="status"></p><div class="keys"></div></div>
    <div class="over" role="dialog" aria-modal="true" hidden></div>
    <div class="corner"><button type="button" class="icon" data-sound></button><button type="button" class="icon" data-menu aria-label="메뉴">${MENU}</button></div>`;
  const q = (s) => root.querySelector(s), off = [], back = [".board", ".hud", ".foot", "[data-menu]"].map(q);
  let alive = true, raf = 0, last = 0, leave = null, home = null;
  const lock = (on) => { root.classList.toggle("paused", on); for (const e of [...back, ...root.querySelectorAll(".title > *")]) e.inert = on; };
  const k = {
    root, q, board: q(".board"), mid: q(".mid"), lock,
    listen(t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(() => t.removeEventListener(type, fn, opt)); },
    onStop(fn) { off.push(fn); },
    tip(t) { if (q(".tip").textContent !== t) q(".tip").textContent = t; },
    button(label, fn, cls = "") { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = cls; q(".keys").append(b); b.addEventListener("click", fn); return b; },
    /** 화면을 덮는 판. data-go 단추를 누르면 pick에 값이 온다. pick이 참을 돌려주면 판이 남는다. Esc는 esc 값을 누른 것과 같다. wait이 지나야 눌린다 */
    panel(html, pick, { esc = null, kind = "", wait = 260 } = {}) {
      const o = q(".over"); if (o.hidden) home = document.activeElement; o.hidden = false; o.className = `over ${kind}`; o.innerHTML = `<div>${html}</div>`; o.scrollTop = 0; lock(true); o.setAttribute("aria-label", o.querySelector("h2")?.textContent ?? name);
      const born = performance.now(), go = (v) => { if (!pick(v)) k.close(); }; const ready = () => performance.now() - born >= wait; leave = esc === null ? null : () => ready() && go(esc);
      o.onclick = (e) => { const b = e.target.closest("[data-go]"); if (b && !b.disabled && ready()) go(b.dataset.go); }; // 두 번 누른 것이 다음 판까지 넘기지 않게
      setTimeout(() => alive && !o.hidden && !o.contains(document.activeElement) && (o.querySelector("[data-first]") ?? o.querySelector(".btn, button"))?.focus({ preventScroll: true }), wait); // 급히 누르던 키가 바로 넘기지 않게
      return o;
    },
    close() { const o = q(".over"); if (o.hidden) return; o.hidden = true; o.onclick = null; leave = null; lock(false); const to = k.rest?.() ?? home; if (to?.isConnected && !to.closest("[inert]")) to.focus({ preventScroll: true }); },
    get paused() { return !q(".over").hidden; },
    /** 장면마다 fn(흐른 시간, 시각). 탭이 숨거나 화면 밖으로 나가면 멈춘다. step(1/30)을 부르면 손으로 한 장면씩 넘긴다(녹화와 시험용) */
    loop(fn) {
      let inView = true, own = 0, byHand = false; k.step = (dt) => { byHand = true; own += dt; fn(dt, own); };
      const go = (t) => { raf = 0; if (!alive || document.hidden || !inView) return; raf = requestAnimationFrame(go); const dt = Math.min(Math.max(0, t - last) / 1000, .05); last = t; if (!byHand) fn(dt, t / 1000); }, wake = () => { if (alive && !raf && !document.hidden && inView) { last = performance.now(); raf = requestAnimationFrame(go); } };
      const see = new IntersectionObserver((l) => { inView = l.at(-1).isIntersecting; wake(); }); see.observe(root); off.push(() => see.disconnect()); k.listen(document, "visibilitychange", wake); wake();
    },
    stop() { alive = false; cancelAnimationFrame(raf); off.forEach((f) => f()); sound.stop(); root.replaceChildren(); },
  };
  const s = q("[data-sound]"), label = () => { s.innerHTML = SOUND; s.classList.toggle("muted", sound.silent); s.setAttribute("aria-label", sound.silent ? "소리 켜기" : "소리 끄기"); };
  k.toggleSound = () => { sound.toggle(); sound.start(); label(); }; label(); s.addEventListener("click", (e) => { k.toggleSound(); if (e.detail && !k.paused) k.rest?.()?.focus({ preventScroll: true }); });
  k.volume = () => `<label class="slide"><span>소리</span><input type="range" min="0" max="100" value="${sound.mute ? 0 : Math.round(sound.volume * 100)}" data-volume></label>`;
  k.listen(root, "input", (e) => { if (e.target.matches("[data-volume]")) { sound.volume = e.target.value / 100; sound.start(); label(); } });
  k.listen(window, "keydown", (e) => { if (e.repeat) return; if (e.code === "Escape" && leave) { e.preventDefault(); e.stopImmediatePropagation(); leave(); } else if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey && !e.altKey) k.toggleSound(); });
  return k;
}

/** 저장한 진행. 저장할 수 없는 브라우저에서도 게임은 돌아간다 */
export function makeSave(id, first) {
  let data = { ...first }; try { data = { ...first, ...JSON.parse(localStorage.getItem(id) || "{}") }; } catch {}
  return { get: () => data, set(part) { data = { ...data, ...part }; try { localStorage.setItem(id, JSON.stringify(data)); } catch {} } };
}
