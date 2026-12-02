/* 光隅相聚 — 預約資料層（展示版：localStorage）
 * 之後要接正式後台時，只需替換 load / save / add / update 這幾個函式。 */
(function () {
  const KEY = 'guangyu.bookings.v1';

  const PROGRAMS = {
    pause:   { name: '片刻停靠', sub: '入門體驗場', duration: '60 分鐘', size: '10–40 人', min: 10, max: 40,
               slots: [['10:00', '11:00'], ['14:30', '15:30'], ['19:00', '20:00']] },
    restore: { name: '深層修復', sub: '深度工作坊', duration: '90 分鐘', size: '8–25 人', min: 8, max: 25,
               slots: [['10:00', '11:30'], ['14:30', '16:00'], ['19:00', '20:30']] },
    series:  { name: '光隅計畫', sub: '完整場次', duration: '120 分鐘', size: '8–20 人', min: 8, max: 20,
               slots: [['10:00', '12:00'], ['14:30', '16:30'], ['19:00', '21:00']] }
  };

  const LEAD_DAYS = 5;      // 最早可預約：今天起第 5 天
  const WINDOW_DAYS = 120;  // 開放未來 120 天
  const CLOSED_DOW = [1];   // 週一休息

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const slotPeriod = t => { const h = +t.slice(0, 2); return h < 12 ? '上午' : h < 18 ? '下午' : '晚間'; };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function save(list) { localStorage.setItem(KEY, JSON.stringify(list)); }

  // 示範用：以日期與時段做穩定雜湊，模擬約四分之一的時段已被其他單位預約
  function demoTaken(dateStr, start) {
    let h = 2166136261;
    for (const c of dateStr + start) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 100) < 26;
  }

  function bounds() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const first = new Date(today); first.setDate(first.getDate() + LEAD_DAYS);
    const last = new Date(today); last.setDate(last.getDate() + WINDOW_DAYS);
    return { today, first, last };
  }

  function slotsFor(programKey, dateStr) {
    const p = PROGRAMS[programKey];
    if (!p) return [];
    const d = new Date(dateStr + 'T00:00:00');
    const { first, last } = bounds();
    const outside = d < first || d > last || CLOSED_DOW.includes(d.getDay());
    const booked = load().filter(b => b.date === dateStr && b.status !== '已取消');
    return p.slots.map(([start, end]) => {
      const s = mins(start), e = mins(end);
      const clash = booked.some(b => mins(b.start) < e && s < mins(b.end));
      const available = !outside && !clash && !demoTaken(dateStr, start);
      return { start, end, period: slotPeriod(start), available };
    });
  }

  function dayStatus(programKey, dateStr) {
    const n = slotsFor(programKey, dateStr).filter(s => s.available).length;
    return n === 0 ? 'full' : n === 1 ? 'few' : 'open';
  }

  function makeCode(dateStr) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let r = '';
    for (let i = 0; i < 3; i++) r += chars[Math.floor(Math.random() * chars.length)];
    return `GY${dateStr.slice(2).replace(/-/g, '')}-${r}`;
  }

  function add(data) {
    const list = load();
    const booking = { id: makeCode(data.date), status: '待確認', createdAt: new Date().toISOString(), ...data };
    list.push(booking);
    save(list);
    return booking;
  }

  function update(id, patch) {
    const list = load();
    const i = list.findIndex(b => b.id === id);
    if (i > -1) { list[i] = { ...list[i], ...patch }; save(list); }
    return list[i];
  }

  function remove(id) { save(load().filter(b => b.id !== id)); }
  function clear() { localStorage.removeItem(KEY); localStorage.removeItem(JKEY); }

  /* ── 內部報名：每位參加者自己填，只記「適合參加」或「需先與講師聊聊」，不記是哪一項 ── */
  const JKEY = 'guangyu.joins.v1';
  const SCREEN = [
    '有癲癇，或曾經有抽搐發作',
    '被診斷過思覺失調、躁鬱症等，目前症狀還不穩定',
    '常有嚴重的解離狀況，例如記憶空白、強烈的不真實感',
    '正在接受精神科治療，還沒和醫師討論過參加這類活動',
    '最近有傷害自己的念頭',
    '活動當天會喝酒，或使用會影響清醒的藥物'
  ];
  function loadJoins() { try { return JSON.parse(localStorage.getItem(JKEY)) || []; } catch { return []; } }
  function addJoin(data) {
    const list = loadJoins();
    const j = { id: 'J' + Date.now().toString(36).toUpperCase(), createdAt: new Date().toISOString(), ...data };
    list.push(j); localStorage.setItem(JKEY, JSON.stringify(list)); return j;
  }
  function joinsFor(bookingId) { return loadJoins().filter(j => j.booking === bookingId); }
  // 報名連結把場次資訊帶在網址上，同仁用自己的手機打開也看得到是哪一場
  function joinURL(b) {
    const q = new URLSearchParams({ b: b.id, p: b.program, d: b.date, t: `${b.start}-${b.end}`, o: b.org });
    const local = /^(localhost|127\.0\.0\.1|mycase99\.com)$/.test(location.hostname);
    return new URL('join.html?' + q, local ? location.href : 'https://mycase99.com/guangyu/').href;
  }

  function toICS(b) {
    const p = PROGRAMS[b.program];
    const dt = (date, t) => date.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GuangYu//Booking//ZH', 'BEGIN:VEVENT',
      `UID:${b.id}@guangyu`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART;TZID=Asia/Taipei:${dt(b.date, b.start)}`,
      `DTEND;TZID=Asia/Taipei:${dt(b.date, b.end)}`,
      p.repeat ? `RRULE:FREQ=WEEKLY;COUNT=${p.repeat}` : '',
      `SUMMARY:光隅相聚｜${p.name}（${b.org}）`,
      `DESCRIPTION:預約編號 ${b.id}\\n狀態：${b.status}（待光隅相聚聯繫確認）`,
      `LOCATION:${b.city}・${b.venue}`,
      'END:VEVENT', 'END:VCALENDAR'
    ].filter(Boolean);
    return lines.join('\r\n');
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  window.GuangYu = { PROGRAMS, bounds, iso, slotsFor, dayStatus, load, add, update, remove, clear, toICS, download, SCREEN, loadJoins, addJoin, joinsFor, joinURL };
})();
