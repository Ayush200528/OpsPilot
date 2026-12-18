import Leave, { LEAVE_TYPES } from '../models/Leave.js';

const parse = (text) => new Date(`${text}T00:00:00Z`);

export const isRealDate = (text) => {
  const date = parse(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
};

// Counts Monday to Friday only, both ends included.
export function weekdays(start, end) {
  let count = 0;
  for (let d = parse(start); d <= parse(end); d = new Date(d.getTime() + 86_400_000)) {
    if (d.getUTCDay() % 6 !== 0) count++;
  }
  return count;
}

export const today = () => new Date().toISOString().slice(0, 10);

// Days already used or waiting, per type, for leaves that start in `year`.
export async function balances(employee, year) {
  const rows = await Leave.find({
    employee,
    state: { $in: ['pending', 'approved'] },
    startDate: { $gte: `${year}-01-01`, $lte: `${year}-12-31` },
  });
  return Object.fromEntries(
    Object.entries(LEAVE_TYPES).map(([type, allowed]) => {
      const used = rows.filter((l) => l.type === type).reduce((sum, l) => sum + l.days, 0);
      return [type, { allowed, used, left: allowed - used }];
    })
  );
}
