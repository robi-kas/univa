/**
 * Ethiopian Orthodox calendar helpers for the fasting filter and holiday notes. Dates are in Addis Ababa time.
 * Fasika (Easter) follows the Julian computus (valid 1900–2099). Fixed feasts move by a day in the year before a
 * Gregorian leap year (when the Ethiopian year gains its 6th Pagume day) until Feb 29: Enkutatash, Meskel and Advent
 * (Sep–Dec) and Timket (January) follow that; Genna is kept on Jan 7 by the church, and July/August dates do not move.
 * Good for a shop's banner and filter — not a church calendar.
 */
const DAY = 86_400_000;
/** A date as YYYY-MM-DD in Addis Ababa. */
export const addisDate = (ms = Date.now()) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Ethiopian (Orthodox) Easter, as a Gregorian date. */
export function fasika(year: number): string {
  const a = year % 4, b = year % 7, c = year % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
  return iso(utc(year, month, day) + 13 * DAY); // Julian to Gregorian (1900–2099)
}
/** The new Ethiopian year begins on Sep 12 instead of Sep 11 when the next Gregorian year is a leap year. */
const shift = (year: number) => ((year + 1) % 4 === 0 ? 1 : 0);

export type Holiday = { key: 'enkutatash' | 'meskel' | 'genna' | 'timket' | 'fasika'; date: string };
export function holidays(year: number): Holiday[] {
  const s = shift(year), sPrev = shift(year - 1); // January feasts follow the shift of the Ethiopian year they fall in
  return [
    { key: 'genna', date: iso(utc(year, 1, 7)) }, // the church keeps Genna on Jan 7 (Tahsas 28 in those years)
    { key: 'timket', date: iso(utc(year, 1, 19 + sPrev)) },
    { key: 'fasika', date: fasika(year) },
    { key: 'enkutatash', date: iso(utc(year, 9, 11 + s)) },
    { key: 'meskel', date: iso(utc(year, 9, 27 + s)) },
  ];
}
/** The next holiday within `days` days (today counts), if any. */
export function holidayNear(today = addisDate(), days = 7): (Holiday & { inDays: number }) | null {
  const t = Date.parse(`${today}T00:00:00Z`), y = Number(today.slice(0, 4));
  const near = [...holidays(y), ...holidays(y + 1)].map((h) => ({ ...h, inDays: Math.round((Date.parse(`${h.date}T00:00:00Z`) - t) / DAY) }))
    .filter((h) => h.inDays >= 0 && h.inDays <= days).sort((a, b) => a.inDays - b.inDays);
  return near[0] ?? null;
}

/** Is this day a fasting day (ጾም) for Ethiopian Orthodox Christians? */
export function isFastingDay(date = addisDate()): boolean {
  const t = Date.parse(`${date}T00:00:00Z`), y = Number(date.slice(0, 4)), dow = new Date(t).getUTCDay();
  const easter = Date.parse(`${fasika(y)}T00:00:00Z`), within = (from: number, to: number) => t >= from && t <= to;
  const sPrev = shift(y - 1), s = shift(y);
  const genna = utc(y, 1, 7), timket = utc(y, 1, 19 + sPrev);
  // The 50 days after Fasika are free of fasting, Wednesdays and Fridays included.
  if (within(easter, easter + 49 * DAY)) return false;
  if (t === genna || t === timket) return false; // feast days are never fasts
  if (within(easter - 55 * DAY, easter - DAY)) return true; // Hudade, the Great Lent (with Holy Week)
  if (within(easter - 69 * DAY, easter - 67 * DAY)) return true; // Tsome Nineveh, three days
  if (within(easter + 50 * DAY, utc(y, 7, 11))) return true; // Tsome Hawariyat, after Pentecost until Hamle 4 (Jul 11)
  if (within(utc(y, 8, 7), utc(y, 8, 21))) return true; // Filseta, Nehase 1–15 (Aug 7–21)
  if (t >= utc(y, 11, 24 + s) || t <= genna - DAY) return true; // Tsome Nebiyat (Advent) from Hidar 15, up to the eve of Genna
  if (t === timket - DAY) return true; // Gahad, the eve of Timket
  return dow === 3 || dow === 5; // every Wednesday and Friday
}
