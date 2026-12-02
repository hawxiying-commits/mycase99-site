/* 光隅相聚 — 頁面互動與預約流程 */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const G = window.GuangYu;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Nav ── */
  const nav = $('.nav');
  const toggle = $('.nav__toggle');
  const menu = $('#mobile-menu');
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', open);
    toggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
    menu.hidden = !open;
    if (open) nav.classList.add('is-solid'); else onScroll();
  });
  $$('a', menu).forEach(a => a.addEventListener('click', () => { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }));

  /* ── Scroll-driven light beams ── */
  const root = document.documentElement;
  const founders = $('#founders');
  const darkZones = [$('.science'), $('.footer')];
  let ticking = false;
  function onScroll() {
    const y = scrollY;
    nav.classList.toggle('is-solid', y > innerHeight * 0.6 || !menu.hidden);
    if (!reduce) {
      const end = founders.offsetTop - innerHeight * 0.2;
      root.style.setProperty('--p', Math.min(1, Math.max(0, y / end)).toFixed(3));
    }
    const mid = innerHeight * 0.5;
    const onDark = darkZones.some(z => { const r = z.getBoundingClientRect(); return r.top < mid && r.bottom > mid; });
    document.body.classList.toggle('on-dark', onDark);
    ticking = false;
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ── Session curve：進入畫面時慢慢畫；按下按鈕則配合輕音樂再走一次 ── */
  (function curveJourney(){
    const fig = $('[data-curve]'); if (!fig) return;
    const line = $('.curve__line', fig), area = $('.curve__area', fig), dots = $$('.curve__dots circle', fig), steps = $$('.curve__steps li', fig), btn = $('.curve__play', fig), label = $('span', btn); const clip = $('.curve__clip', fig);
    const len = line.getTotalLength(); fig.style.setProperty('--len', len);
    // 每個點在曲線上的位置（0–1）
    const marks = dots.map(c => { const x = +c.getAttribute('cx'); let lo = 0, hi = len; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (line.getPointAtLength(m).x < x) lo = m; else hi = m; } return lo / len; });
    let raf = 0;
    function show(p, playing){
      line.style.strokeDashoffset = len * (1 - p);
      area.style.opacity = Math.max(0, Math.min(1, p / .25));
      clip.setAttribute('width', p >= 1 ? 1000 : line.getPointAtLength(len * p).x);
      let now = -1; marks.forEach((m, i) => { const on = p >= m - .002; dots[i].classList.toggle('is-on', on); if (on) now = i; });
      dots.forEach((c, i) => c.classList.toggle('is-now', playing && i === now));
      steps.forEach((li, i) => li.classList.toggle('is-now', i === now));
    }
    function run(ms, playing, done){
      cancelAnimationFrame(raf); const t0 = performance.now();
      const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      (function tick(t){ const x = Math.min(1, Math.max(0, (t - t0) / ms)); show(playing ? x : ease(x), playing); if (x < 1) raf = requestAnimationFrame(tick); else if (done) done(); })(t0);
    }
    if (reduce) show(1, false);
    else new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); if (!fig.classList.contains('is-playing')) run(9000, false); } }, { threshold: .35 }).observe(fig);

    /* 輕音樂：Web Audio 即時合成的柔和和弦，亮度跟著警戒程度一起降下、最後回升 */
    const SONG = 48; // 秒
    let ac = null, out = null, timer = 0;
    function start(){
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      const T = ac.currentTime + .1;
      out = ac.createGain(); out.gain.setValueAtTime(0, T); out.gain.linearRampToValueAtTime(.55, T + 3);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.setValueAtTime(2600, T);
      // 濾波器跟著曲線：警戒（亮）→ 休息（暗）→ 喚醒（再亮一點）
      [[.2,1900],[.4,1100],[.55,650],[.72,900],[.86,1700],[1,2000]].forEach(([k,f]) => lp.frequency.linearRampToValueAtTime(f, T + k * SONG));
      // 簡易殘響
      const rev = ac.createConvolver(), n = ac.sampleRate * 3.5, ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
      rev.buffer = ir; const wet = ac.createGain(); wet.gain.value = .45;
      lp.connect(out); lp.connect(rev); rev.connect(wet); wet.connect(out); out.connect(ac.destination);
      const hz = m => 440 * Math.pow(2, (m - 69) / 12);
      // 和弦（MIDI）：Fmaj9 → Em7 → Dm9 → Cmaj7 → Am7 → Fmaj7 → Gsus → Cadd9
      const chords = [[41,53,57,60,64,67],[40,52,55,59,62],[38,50,53,57,60,64],[36,48,52,55,59],[33,45,52,55,60],[41,53,57,60,64],[43,50,55,60,62],[36,48,55,62,64]];
      const seg = SONG / chords.length;
      chords.forEach((ch, i) => ch.forEach((m, j) => {
        const t = T + i * seg, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = hz(m); o2.frequency.value = hz(m); o2.detune.value = j % 2 ? 6 : -6;
        const v = j === 0 ? .09 : .045;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + seg * .45); g.gain.linearRampToValueAtTime(v * .8, t + seg); g.gain.linearRampToValueAtTime(0, t + seg + 3);
        o.connect(g); o2.connect(g); g.connect(lp); o.start(t); o2.start(t); o.stop(t + seg + 3.2); o2.stop(t + seg + 3.2);
      }));
      // 稀疏的鐘聲：前段較多、深度休息時幾乎沒有
      const pent = [72,74,76,79,81,84];
      for (let t = 1.5; t < SONG - 2; ) {
        const k = t / SONG, rest = k > .4 && k < .7;
        if (!rest || Math.random() < .3) {
          const o = ac.createOscillator(), g = ac.createGain(), at = T + t;
          o.type = 'sine'; o.frequency.value = hz(pent[Math.floor(Math.random() * pent.length)] - (rest ? 12 : 0));
          g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + 4);
          o.connect(g); g.connect(lp); o.start(at); o.stop(at + 4.2);
        }
        t += rest ? 3.5 + Math.random() * 2 : 1.6 + Math.random() * 1.8;
      }
      const end = T + SONG;
      out.gain.setValueAtTime(.55, end - 4); out.gain.linearRampToValueAtTime(0, end + 2.5);
    }
    function stop(fade){
      clearTimeout(timer);
      if (out && ac) { const g = out.gain, t = ac.currentTime, o = out; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); setTimeout(() => o.disconnect(), fade * 1000 + 200); out = null; }
      fig.classList.remove('is-playing'); btn.setAttribute('aria-pressed', 'false'); label.textContent = '放慢，跟著音樂走一次';
    }
    btn.addEventListener('click', () => {
      if (fig.classList.contains('is-playing')) { stop(1.5); cancelAnimationFrame(raf); show(1, false); return; }
      fig.classList.add('is-playing'); btn.setAttribute('aria-pressed', 'true'); label.textContent = '停止';
      try { start(); } catch (e) { /* 沒有聲音也照樣走曲線 */ }
      show(0, true);
      run(SONG * 1000, true, () => { timer = setTimeout(() => { stop(3); show(1, false); }, 1500); });
    });
  })();

  /* ── Booking ── */
  const form = $('#booker');
  const steps = $$('.step', form);
  const dots = $$('[data-step-dot]');
  const done = $('.done', form);
  const state = { step: 1, program: null, date: null, start: null, end: null, view: null };

  function goTo(n) {
    state.step = n;
    steps.forEach(s => s.classList.toggle('is-active', +s.dataset.step === n));
    dots.forEach(d => {
      const k = +d.dataset.stepDot;
      d.classList.toggle('is-active', k === n);
      d.classList.toggle('is-done', k < n);
    });
    if (n === 2) renderCalendar();
    if (n === 4) renderSummary();
    const top = $('#booking').getBoundingClientRect().top + scrollY - 80;
    if (Math.abs(scrollY - top) > 200 && innerWidth < 861) scrollTo({ top: $('.booker').getBoundingClientRect().top + scrollY - 90, behavior: reduce ? 'auto' : 'smooth' });
    const legend = $('.step.is-active legend', form);
    if (legend) { legend.setAttribute('tabindex', '-1'); legend.focus({ preventScroll: true }); }
  }

  function showError(key, show) { const el = $(`[data-error="${key}"]`, form); if (el) el.hidden = !show; }

  // program choice
  $$('input[name="program"]', form).forEach(r => r.addEventListener('change', () => {
    state.program = r.value;
    state.date = state.start = state.end = null;
    showError('program', false);
  }));
  $$('[data-pick]').forEach(a => a.addEventListener('click', () => {
    const r = $(`input[name="program"][value="${a.dataset.pick}"]`, form);
    r.checked = true; r.dispatchEvent(new Event('change'));
    if (state.step !== 1) goTo(1);
  }));

  // calendar
  const calGrid = $('.cal__grid', form);
  const calTitle = $('.cal__title', form);
  const slotsBox = $('.slots', form);
  const [prevBtn, nextBtn] = $$('.cal__nav', form);

  function renderCalendar() {
    const { today, first, last } = G.bounds();
    if (!state.view) state.view = new Date(first.getFullYear(), first.getMonth(), 1);
    const v = state.view;
    calTitle.textContent = `${v.getFullYear()} 年 ${v.getMonth() + 1} 月`;
    prevBtn.disabled = v <= new Date(first.getFullYear(), first.getMonth(), 1);
    nextBtn.disabled = v >= new Date(last.getFullYear(), last.getMonth(), 1);
    calGrid.innerHTML = '';
    const lead = v.getDay();
    for (let i = 0; i < lead; i++) { const b = document.createElement('span'); b.className = 'day is-blank'; calGrid.append(b); }
    const daysIn = new Date(v.getFullYear(), v.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= daysIn; d++) {
      const date = new Date(v.getFullYear(), v.getMonth(), d);
      const ds = G.iso(date);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day';
      btn.textContent = d;
      btn.dataset.date = ds;
      const status = G.dayStatus(state.program, ds);
      const label = `${v.getMonth() + 1} 月 ${d} 日`;
      if (status === 'full') { btn.disabled = true; btn.setAttribute('aria-label', `${label}，${date < first || date > last ? '尚未開放' : '已額滿或休息'}`); }
      else { btn.classList.toggle('is-few', status === 'few'); btn.setAttribute('aria-label', `${label}，${status === 'few' ? '剩少量時段' : '可預約'}`); }
      if (+date === +today) btn.classList.add('is-today');
      if (ds === state.date) { btn.classList.add('is-selected'); btn.setAttribute('aria-pressed', 'true'); }
      calGrid.append(btn);
    }
    renderSlots();
  }

  prevBtn.addEventListener('click', () => { state.view = new Date(state.view.getFullYear(), state.view.getMonth() - 1, 1); renderCalendar(); });
  nextBtn.addEventListener('click', () => { state.view = new Date(state.view.getFullYear(), state.view.getMonth() + 1, 1); renderCalendar(); });
  calGrid.addEventListener('click', e => {
    const b = e.target.closest('.day:not(:disabled):not(.is-blank)');
    if (!b) return;
    state.date = b.dataset.date; state.start = state.end = null;
    renderCalendar();
    const first = $('.slot:not(:disabled)', slotsBox); if (first) first.focus({ preventScroll: true });
  });

  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  function fmtDate(ds) { const d = new Date(ds + 'T00:00:00'); return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日（${WEEK[d.getDay()]}）`; }

  function renderSlots() {
    if (!state.date) { slotsBox.innerHTML = '<p class="slots__hint">請先在月曆上選一天。</p>'; return; }
    const slots = G.slotsFor(state.program, state.date);
    const p = G.PROGRAMS[state.program];
    slotsBox.innerHTML = `<p class="slots__date">${fmtDate(state.date)}${p.repeat ? '・第 1 次' : ''}</p><div class="slots__list" role="group" aria-label="可選時段"></div>`;
    const list = $('.slots__list', slotsBox);
    slots.forEach(s => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'slot';
      b.innerHTML = `${s.period} ${s.start}–${s.end}<small>${s.available ? '可預約' : '已被預約'}</small>`;
      b.disabled = !s.available;
      b.setAttribute('aria-pressed', state.start === s.start ? 'true' : 'false');
      b.addEventListener('click', () => {
        state.start = s.start; state.end = s.end; showError('slot', false);
        $$('.slot', list).forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      });
      list.append(b);
    });
  }

  // info validation
  function validateInfo() {
    let ok = true;
    const p = G.PROGRAMS[state.program];
    $$('[data-step="3"] [required]', form).forEach(el => {
      let valid = el.type === 'checkbox' ? el.checked : el.value.trim() !== '' && el.checkValidity();
      if (el.name === 'phone') valid = valid && /^[\d\-\s+()#]{8,}$/.test(el.value.trim());
      const wrap = el.closest('.f, .consent');
      wrap.classList.toggle('is-invalid', !valid);
      el.setAttribute('aria-invalid', !valid);
      if (!valid && ok) { el.focus(); ok = false; }
    });
    const sizeEl = form.elements.size;
    const hint = $('[data-error="info"]', form);
    if (ok && p && (+sizeEl.value < p.min || +sizeEl.value > p.max)) {
      hint.textContent = `「${p.name}」建議人數為 ${p.size}；你填的是 ${sizeEl.value} 人。若人數確定，可在備註說明，我們會一起討論調整方式。`;
      hint.hidden = false;
      if (!form.dataset.sizeAck) { form.dataset.sizeAck = '1'; sizeEl.focus(); return false; }
      return true;
    }
    hint.textContent = '還有欄位需要填寫，已幫你標示出來。';
    hint.hidden = ok;
    return ok;
  }
  $$('[data-step="3"] input, [data-step="3"] select, [data-step="3"] textarea', form).forEach(el =>
    el.addEventListener('input', () => { const w = el.closest('.f, .consent'); if (w) w.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); if (el.name === 'size') delete form.dataset.sizeAck; }));

  function renderSummary() {
    const p = G.PROGRAMS[state.program];
    const f = form.elements;
    const rows = [
      ['方案', `${p.name}・${p.sub}（${p.duration}）`],
      ['日期', fmtDate(state.date) + (p.repeat ? `起，共 ${p.repeat} 次（後續日期另行確認）` : '')],
      ['時段', `${state.start}–${state.end}`],
      ['單位', `${f.org.value}（${f.sector.value}）`],
      ['人數', `${f.size.value} 人`],
      ['地點', `${f.city.value}・${f.venue.value}`],
      ['聯絡窗口', f.contact.value],
      ['電話', f.phone.value],
      ['Email', f.email.value],
      ['備註', f.note.value.trim() || '—'],
      ['內部報名', '送出後提供報名連結，請每位參加者完成報名與適合度確認'],
      ['現場拍攝', '僅供內部使用、不對外公開']
    ];
    const dl = $('.summary', form);
    dl.innerHTML = '';
    rows.forEach(([k, v]) => { const d = document.createElement('div'); const dt = document.createElement('dt'); const dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; d.append(dt, dd); dl.append(d); });
  }

  form.addEventListener('click', e => {
    if (e.target.closest('[data-prev]')) { goTo(state.step - 1); return; }
    if (!e.target.closest('[data-next]')) return;
    if (state.step === 1) { if (!state.program) return showError('program', true); state.view = null; return goTo(2); }
    if (state.step === 2) { if (!state.date || !state.start) return showError('slot', true); return goTo(3); }
    if (state.step === 3) { if (validateInfo()) goTo(4); }
  });

  let last = null;
  form.addEventListener('submit', e => {
    e.preventDefault();
    // re-check slot is still free (another tab may have booked it)
    const still = G.slotsFor(state.program, state.date).find(s => s.start === state.start);
    if (!still || !still.available) { alert('這個時段剛剛被預約了，請重新選擇時段。'); state.start = null; return goTo(2); }
    const f = form.elements;
    last = G.add({
      program: state.program, date: state.date, start: state.start, end: state.end,
      org: f.org.value.trim(), sector: f.sector.value, size: +f.size.value, venue: f.venue.value, city: f.city.value.trim(),
      contact: f.contact.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), note: f.note.value.trim()
    });
    steps.forEach(s => s.classList.remove('is-active'));
    dots.forEach(d => { d.classList.remove('is-active'); d.classList.add('is-done'); });
    $('.done__code b', done).textContent = last.id;
    $('.done__text', done).textContent = `${last.contact} 你好，我們已收到「${G.PROGRAMS[last.program].name}」${fmtDate(last.date)} ${last.start} 的預約申請。三個工作天內，我們會以電話或 Email 與你確認場地、人數與當天流程。`;
    const url = G.joinURL(last);
    $('[data-join-url]', done).value = url; $('[data-join-open]', done).href = url;
    $('[data-copy]', done).textContent = '複製連結';
    done.hidden = false;
    done.focus();
  });
  $('[data-copy]', form).addEventListener('click', async e => {
    const inp = $('[data-join-url]', done), btn = e.currentTarget;
    try { await navigator.clipboard.writeText(inp.value); } catch { inp.select(); document.execCommand('copy'); }
    btn.textContent = '已複製';
  });

  $('[data-ics]', form).addEventListener('click', () => { if (last) G.download(`光隅相聚-${last.id}.ics`, G.toICS(last), 'text/calendar'); });
  $('[data-restart]', form).addEventListener('click', () => {
    form.reset(); delete form.dataset.sizeAck;
    Object.assign(state, { program: null, date: null, start: null, end: null, view: null });
    done.hidden = true;
    goTo(1);
  });
  /* 大腦圖：光沿著神經纖維流動，像訊號在傳遞；進入畫面時從朦朧「甦醒」 */
  (function neuro(){
    const box = document.querySelector('[data-neuro]'); if (!box) return;
    const img = box.querySelector('img'), cv = box.querySelector('canvas'), ctx = cv.getContext('2d');
    let paths = [], pulses = [], visible = false, start = 0, raf = 0, last = 0, W = 0, H = 0, dpr = 1, SW = 360;
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 64;
    (() => { const g = sprite.getContext('2d'), r = g.createRadialGradient(32,32,0,32,32,32);
      r.addColorStop(0,'rgba(255,248,226,1)'); r.addColorStop(.2,'rgba(255,214,150,.8)'); r.addColorStop(.5,'rgba(240,160,90,.2)'); r.addColorStop(1,'rgba(240,160,90,0)');
      g.fillStyle = r; g.fillRect(0,0,64,64); })();
    // 沿著亮的纖維走：每一步在前方 ±30° 內挑最亮的方向，暗下來就停
    function trace(){
      const SH = Math.round(SW * img.naturalHeight / img.naturalWidth);
      const o = document.createElement('canvas'); o.width = SW; o.height = SH;
      const g = o.getContext('2d'); g.drawImage(img, 0, 0, SW, SH);
      let d; try { d = g.getImageData(0, 0, SW, SH).data; } catch { return []; }
      const L = new Float32Array(SW * SH);
      for (let i = 0; i < SW * SH; i++) L[i] = .3 * d[i*4] + .59 * d[i*4+1] + .11 * d[i*4+2];
      const vals = []; for (let i = 0; i < L.length; i += 5) if (L[i] > 45) vals.push(L[i]);
      vals.sort((x, y) => x - y); const thr = vals[Math.floor(vals.length * .78)] || 140;
      const at = (x, y) => { const xi = x | 0, yi = y | 0; return xi < 1 || yi < 1 || xi >= SW - 1 || yi >= SH - 1 ? 0 : L[yi * SW + xi]; };
      const used = new Uint8Array(SW * SH), seeds = [];
      for (let y = 2; y < SH - 2; y += 2) for (let x = 2; x < SW - 2; x += 2) if (L[y * SW + x] > thr * 1.1) seeds.push([x, y]);
      for (let i = seeds.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
      const walk = (x, y, ang) => {
        const pts = [];
        for (let k = 0; k < 220; k++) {
          let best = -1, bl = 0;
          for (const da of [-.5, -.25, 0, .25, .5]) { const l = at(x + Math.cos(ang + da) * 1.6, y + Math.sin(ang + da) * 1.6) - Math.abs(da) * 18; if (l > bl) { bl = l; best = da; } }
          if (best < -1 || bl < thr * .82) break;
          ang += best * .55; x += Math.cos(ang) * 1.6; y += Math.sin(ang) * 1.6;
          const id = (y | 0) * SW + (x | 0); if (used[id] > 2) break; used[id]++;
          pts.push([x / SW, y / SH]);
        }
        return pts;
      };
      const out = [];
      for (const [x, y] of seeds) {
        if (out.length >= 220) break;
        if (used[y * SW + x]) continue;
        const a0 = Math.random() * 6.283;
        const p = walk(x, y, a0 + Math.PI).reverse().concat([[x / SW, y / SH]], walk(x, y, a0));
        if (p.length >= 28) out.push(p);
      }
      return out;
    }
    function spawn(first){
      const path = paths[Math.random() * paths.length | 0], rev = Math.random() < .5;
      return { path: rev ? path.slice().reverse() : path, s: first ? Math.random() * path.length : 0, age: 0, v: 6 + Math.random() * 7, tail: 18 + (Math.random() * 12 | 0), sz: 6 + Math.random() * 6 }; // 速度放慢：像緩緩呼吸，不像電流
    }
    function size(){ const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; }
    function draw(t){
      const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H); ctx.globalCompositeOperation = 'lighter';
      const wake = Math.max(0, Math.min(1, ((t - start) / 1000 - .4) / 2.2));
      const k0 = Math.max(.5, Math.min(1, W / 900)); // 大腦畫得小時，光點也跟著縮小
      for (let i = 0; i < pulses.length; i++) {
        const q = pulses[i]; q.s += q.v * dt; q.age += dt;
        const env = Math.min(1, q.age / 2.5, Math.max(0, q.path.length - q.s) / 10); // 慢慢亮起、走到盡頭慢慢淡去
        if (q.s - q.tail > q.path.length) { pulses[i] = spawn(false); continue; }
        for (let j = 0; j < q.tail; j++) {
          const k = Math.floor(q.s - j * 1.1); if (k < 0 || k >= q.path.length) continue; // 尾巴
          const f = 1 - j / q.tail, a = wake * env * Math.pow(f, 1.6) * (j ? .45 : .75);
          if (a < .02) continue;
          const sz = q.sz * k0 * (.25 + .75 * f) * (j ? 1 : 1.6), [x, y] = q.path[k];
          ctx.globalAlpha = a; ctx.drawImage(sprite, x * W - sz, y * H - sz, sz * 2, sz * 2);
        }
      }
      ctx.globalAlpha = 1;
    }
    function loop(t){ draw(t); if (visible) raf = requestAnimationFrame(loop); }
    function init(){
      paths = trace(); if (!paths.length) { box.classList.add('is-awake'); return; }
      size();
      const n = Math.round(Math.min(42, 14 + W / 32));
      pulses = Array.from({ length: n }, () => spawn(true));
      new IntersectionObserver(([e]) => {
        visible = e.isIntersecting; cancelAnimationFrame(raf); last = 0;
        if (visible) { if (!start) { start = performance.now(); box.classList.add('is-awake'); } raf = requestAnimationFrame(loop); }
      }, { threshold: .15 }).observe(box);
      addEventListener('resize', size);
    }
    if (img.complete && img.naturalWidth) init(); else img.addEventListener('load', init, { once: true });
  })();

  /* ── Hero：風吹葉影＋光束裡的微塵 ── */
  (function sun(){
    const box = $('[data-sun]'); if (!box) return;
    const img = box.querySelector('img'), dust = box.querySelector('.hero__dust'), dctx = dust.getContext('2d');
    const wind = box.querySelector('.hero__wind'), wctx = wind.getContext('2d');
    const rays = box.querySelector('.hero__rays'), rctx = rays.getContext('2d');
    let bright = null, RAYS = [];
    const REGION = { u0: .56, u1: 1, v0: .15, v1: .76 }; // 圖上右側牆面、植物與葉影的範圍
    let lum = null, LW = 0, LH = 0, motes = [], W = 0, H = 0, dpr = 1, raf = 0, last = 0, map = null, src = null, R = null, gust = 0;
    function sample(){
      LW = 192; LH = Math.round(LW * img.naturalHeight / img.naturalWidth);
      const o = document.createElement('canvas'); o.width = LW; o.height = LH;
      const g = o.getContext('2d'); g.drawImage(img, 0, 0, LW, LH);
      let d; try { d = g.getImageData(0, 0, LW, LH).data; } catch { return false; }
      lum = new Float32Array(LW * LH);
      for (let i = 0; i < LW * LH; i++) lum[i] = (.3 * d[i*4] + .59 * d[i*4+1] + .11 * d[i*4+2]) / 255;
      return true;
    }
    function size(){
      const r = box.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; dust.width = W * dpr; dust.height = H * dpr;
      const [px, py] = getComputedStyle(img).objectPosition.split(' ').map(v => parseFloat(v) / 100);
      const k = Math.max(W / img.naturalWidth, H / img.naturalHeight), dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      map = { ox: (W - dw) * px, oy: (H - dh) * py, dw, dh };
      // 風層：只覆蓋右側牆面，先把那塊圖切好備用
      const x0 = Math.max(0, map.ox + REGION.u0 * dw), x1 = Math.min(W, map.ox + REGION.u1 * dw);
      const y0 = Math.max(0, map.oy + REGION.v0 * dh), y1 = Math.min(H, map.oy + REGION.v1 * dh);
      R = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
      Object.assign(wind.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px' });
      wind.width = Math.round(R.w * dpr); wind.height = Math.round(R.h * dpr);
      src = document.createElement('canvas'); src.width = wind.width; src.height = wind.height;
      src.getContext('2d').drawImage(img, (R.x - map.ox) / dw * img.naturalWidth, (R.y - map.oy) / dh * img.naturalHeight, R.w / dw * img.naturalWidth, R.h / dh * img.naturalHeight, 0, 0, src.width, src.height);
      // 光帶層：先做一張「只有亮部」的圖，之後每格用移動的光帶去透出它
      rays.width = Math.round(W); rays.height = Math.round(H);
      bright = document.createElement('canvas'); bright.width = rays.width; bright.height = rays.height;
      const bg = bright.getContext('2d'); bg.drawImage(img, map.ox, map.oy, dw, dh);
      try {
        const id = bg.getImageData(0, 0, bright.width, bright.height), px2 = id.data;
        for (let i = 0; i < px2.length; i += 4) {
          const l = (.3 * px2[i] + .59 * px2[i+1] + .11 * px2[i+2]) / 255, v = Math.max(0, Math.min(1, (l - .42) / .4));
          px2[i] = Math.min(255, px2[i] * 1.1 + 25); px2[i+1] = Math.min(255, px2[i+1] * 1.05 + 15); px2[i+3] = 255 * Math.pow(v, 1.3);
        }
        bg.putImageData(id, 0, 0);
      } catch { bright = null; }
      const diag = Math.hypot(W, H);
      RAYS = Array.from({ length: 9 }, (_, i) => ({ c: (i / 8 - .5) * diag * .95, w: diag * (.025 + Math.random() * .05), sp: .2 + Math.random() * .3, ph: Math.random() * 6.28, sp2: .5 + Math.random() * .7, ph2: Math.random() * 6.28, amp: diag * (.02 + Math.random() * .04) }));
      const n = Math.round(Math.min(160, W * H / 8000));
      motes = Array.from({ length: n }, () => mote(Math.random() * H));
    }
    function mote(y){ return { x: Math.random() * W, y, r: .6 + Math.random() * 1.8, vx: (Math.random() - .5) * 6, vy: -3 - Math.random() * 6, ph: Math.random() * 6.28, f: .3 + Math.random() * .7 }; }
    function light(x, y){
      const u = Math.floor((x - map.ox) / map.dw * LW), v = Math.floor((y - map.oy) / map.dh * LH);
      if (u < 0 || v < 0 || u >= LW || v >= LH) return 0;
      return Math.max(0, (lum[v * LW + u] - .4) / .45);
    }
    function drawWind(s){
      // 一條條水平切片左右錯開：上方（樹枝末端）晃得多、下方晃得少，陣風來時幅度變大
      const cw = wind.width, ch = wind.height, strip = Math.max(2, Math.round(2 * dpr));
      wctx.clearRect(0, 0, cw, ch);
      const amp = (2.5 + 9 * gust) * dpr;
      for (let y = 0; y < ch; y += strip) {
        const yy = y / dpr, reach = 1 - .55 * (y / ch);
        const dx = amp * reach * (.55 * Math.sin(yy * .045 + s * 3) + .3 * Math.sin(yy * .013 - s * 1.9) + .15 * Math.sin(yy * .11 + s * 6.2));
        wctx.drawImage(src, 0, y, cw, strip, dx, y, cw, strip);
      }
    }
    function drawRays(s){
      if (!bright) return;
      const w = rays.width, h = rays.height, diag = Math.hypot(w, h);
      rctx.globalCompositeOperation = 'source-over'; rctx.clearRect(0, 0, w, h);
      rctx.save(); rctx.translate(w * .7, h * .35); rctx.rotate(Math.atan2(.8, -.6)); // 跟窗光同一個斜度
      for (const r of RAYS) {
        const y = r.c + Math.sin(s * r.sp + r.ph) * r.amp, a = Math.min(1, (.25 + .75 * Math.pow(.5 + .5 * Math.sin(s * r.sp2 + r.ph2), 2)) * (.75 + .5 * gust));
        const g = rctx.createLinearGradient(0, y - r.w, 0, y + r.w);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        rctx.fillStyle = g; rctx.fillRect(-diag, y - r.w, diag * 2, r.w * 2);
      }
      rctx.restore();
      rctx.globalCompositeOperation = 'source-in'; rctx.drawImage(bright, 0, 0);
      rctx.globalCompositeOperation = 'source-over';
    }
    function frame(t){
      const s = t / 1000, dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      // 陣風：幾個慢速正弦疊起來，大約每 6–10 秒來一次
      gust = Math.pow(Math.max(0, .55 * Math.sin(s * .85) + .45 * Math.sin(s * 1.35 + 1.7)), 2);
      drawWind(s); drawRays(s);
      dctx.setTransform(dpr,0,0,dpr,0,0); dctx.clearRect(0,0,W,H);
      for (const m of motes) {
        m.x += (m.vx + Math.sin(s * m.f + m.ph) * 5 - gust * 28) * dt; m.y += (m.vy - gust * 6) * dt;
        if (m.y < -4 || m.x < -6 || m.x > W + 6) Object.assign(m, mote(H + 4));
        const a = light(m.x, m.y) * (.35 + .65 * (.5 + .5 * Math.sin(s * m.f * 1.7 + m.ph)));
        if (a < .03) continue;
        dctx.globalAlpha = Math.min(.95, a); dctx.fillStyle = '#FFE6BE';
        dctx.beginPath(); dctx.arc(m.x, m.y, m.r, 0, 6.283); dctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    function init(){
      if (!sample()) return; size();
      new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); last = 0; if (e.isIntersecting) raf = requestAnimationFrame(frame); }).observe(box);
      let rt = 0, lastSz = Math.round(W) + 'x' + Math.round(H); // 手機捲動時網址列伸縮也會觸發 resize，尺寸沒變就不重算
      addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const r = box.getBoundingClientRect(), k = Math.round(r.width) + 'x' + Math.round(r.height); if (k !== lastSz) { lastSz = k; size(); } }, 200); });
      setTimeout(() => { wind.classList.add('is-on'); rays.classList.add('is-on'); }, 2600); // 等開場放大動畫停下來再出現
    }
    if (img.complete && img.naturalWidth) init(); else img.addEventListener('load', init, { once: true });
  })();
})();
