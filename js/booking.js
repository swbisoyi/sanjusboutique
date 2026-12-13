// Booking rules for the appointment / reservation form: which dates and
// times can be booked, given the business's weekly opening hours. The same
// file runs in the browser (window.JDBooking) and on the server
// (require('public/js/booking.js')), so both always agree.
//
// The numbers in RULES are product decisions - change them here.
(function (root) {
  const RULES = {
    timeZone: 'Asia/Kolkata', // Justdial businesses are in India; book in their time
    slotMinutes: 30, // spacing of the times offered
    lastBookingBeforeCloseMinutes: 30, // spa open till 9:00 PM -> last booking 8:30 PM
    minNoticeMinutes: 30, // for today: no bookings sooner than this from now
    maxDaysAhead: 90, // booking window
  };

  const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const DAY_PLURAL = { sun: 'Sundays', mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays' };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const pad = (n) => String(n).padStart(2, '0');
  const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const toHHMM = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

  function label12(min) {
    const h = Math.floor(min / 60) % 24;
    const m = min % 60;
    return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  function addDays(dateStr, n) {
    const d = new Date(dateStr + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  const dayKey = (dateStr) => DAY_KEYS[new Date(dateStr + 'T00:00:00Z').getUTCDay()];

  function prettyDate(dateStr) {
    const d = new Date(dateStr + 'T00:00:00Z');
    return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  /** Today's date and the minute of the day in the business's time zone. */
  function nowInZone(date = new Date()) {
    const parts = {};
    new Intl.DateTimeFormat('en-CA', {
      timeZone: RULES.timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).forEach((p) => { parts[p.type] = p.value; });
    return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute) };
  }

  // Opening windows of one day in minutes. A close at or before the open
  // runs past midnight; bookings are only offered up to midnight.
  function windowsFor(schedule, dateStr) {
    const day = (schedule || []).find((d) => d.day === dayKey(dateStr));
    if (!day || day.closed) return [];
    return (day.slots || []).map((s) => {
      const open = toMin(s.open);
      let close = toMin(s.close);
      if (open == null || close == null) return null;
      if (close <= open) close += 24 * 60;
      return { open, close };
    }).filter(Boolean);
  }

  /** Does the listing give usable hours at all? Without them only the date window applies. */
  const hasHours = (schedule) => (schedule || []).some((d) => !d.closed && (d.slots || []).length);

  function hoursLabel(schedule, dateStr) {
    return windowsFor(schedule, dateStr).map((w) => `${label12(w.open)} – ${label12(w.close)}`).join(', ');
  }

  /** Bookable times ("HH:MM") for a date, as offered in the time picker. */
  function slotsFor(schedule, dateStr, now = nowInZone()) {
    const earliest = dateStr === now.date ? now.minutes + RULES.minNoticeMinutes : -1;
    const out = [];
    const windows = hasHours(schedule)
      ? windowsFor(schedule, dateStr)
      : [{ open: 9 * 60, close: 21 * 60 }]; // no hours on the listing: offer a normal working day
    windows.forEach((w) => {
      const last = Math.min(w.close - RULES.lastBookingBeforeCloseMinutes, 24 * 60 - RULES.slotMinutes);
      for (let t = w.open; t <= last; t += RULES.slotMinutes) {
        if (t >= earliest) out.push({ value: toHHMM(t), label: label12(t) });
      }
    });
    return out;
  }

  function lastDate(now = nowInZone()) { return addDays(now.date, RULES.maxDaysAhead); }

  /** First date with at least one bookable time. */
  function firstBookableDate(schedule, now = nowInZone()) {
    for (let i = 0; i <= RULES.maxDaysAhead; i++) {
      const d = addDays(now.date, i);
      if (slotsFor(schedule, d, now).length) return d;
    }
    return now.date;
  }

  function closedDays(schedule) {
    if (!hasHours(schedule)) return [];
    return (schedule || []).filter((d) => d.closed || !(d.slots || []).length).map((d) => d.day);
  }

  /**
   * @returns {{field: 'date'|'time', message: string} | null}
   */
  function checkDate(schedule, dateStr, now = nowInZone()) {
    if (!isDate(dateStr)) return { field: 'date', message: 'Pick a preferred date.' };
    if (dateStr < now.date) return { field: 'date', message: 'Pick today or a later date.' };
    const max = lastDate(now);
    if (dateStr > max) return { field: 'date', message: `We take bookings up to ${RULES.maxDaysAhead} days ahead, until ${prettyDate(max)}.` };
    if (hasHours(schedule) && !windowsFor(schedule, dateStr).length) {
      return { field: 'date', message: `We're closed on ${DAY_PLURAL[dayKey(dateStr)]}. Please pick another day.` };
    }
    if (!slotsFor(schedule, dateStr, now).length) {
      return { field: 'date', message: "We're not taking more bookings today. Please pick another day." };
    }
    return null;
  }

  function checkBooking(schedule, dateStr, timeStr, now = nowInZone()) {
    const dateErr = checkDate(schedule, dateStr, now);
    if (dateErr) return dateErr;
    const t = toMin(timeStr);
    if (t == null) return { field: 'time', message: 'Pick a preferred time.' };
    if (dateStr === now.date && t < now.minutes + RULES.minNoticeMinutes) {
      const first = slotsFor(schedule, dateStr, now)[0];
      return { field: 'time', message: `That time has passed or is too soon. The earliest time today is ${first.label}.` };
    }
    if (hasHours(schedule)) {
      const ok = windowsFor(schedule, dateStr).some((w) => t >= w.open && t <= Math.min(w.close - RULES.lastBookingBeforeCloseMinutes, 24 * 60 - 1));
      if (!ok) {
        // One range per opening window, so split shifts read correctly.
        const ranges = windowsFor(schedule, dateStr).map((w) => {
          const inWindow = slotsFor([{ day: dayKey(dateStr), closed: false, slots: [{ open: toHHMM(w.open), close: toHHMM(w.close) }] }], dateStr, now);
          return inWindow.length ? `${inWindow[0].label} and ${inWindow[inWindow.length - 1].label}` : null;
        }).filter(Boolean);
        return {
          field: 'time',
          message: `We're open ${hoursLabel(schedule, dateStr)} on ${DAY_PLURAL[dayKey(dateStr)]}. Please pick a time between ${ranges.join(', or between ')}.`,
        };
      }
    }
    return null;
  }

  const api = { RULES, nowInZone, addDays, slotsFor, hoursLabel, hasHours, firstBookableDate, lastDate, closedDays, checkDate, checkBooking, DAY_PLURAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.JDBooking = api;
})(typeof window !== 'undefined' ? window : this);
