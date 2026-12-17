import { randomInt } from 'node:crypto';
import Ticket from '../models/Ticket.js';

export const DONE = ['resolved', 'closed'];
const MAX_ATTEMPTS = 5;
const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

// Creates a code the first time the requester needs one.
export const ensureCode = (id) =>
  Ticket.updateOne({ _id: id, resolutionCode: null }, { resolutionCode: newCode(), codeAttempts: 0 });

export async function checkCode(id, code) {
  // Count the attempt first, so parallel guesses cannot slip past the limit.
  const ticket = await Ticket.findOneAndUpdate(
    { _id: id, resolutionCode: { $ne: null } },
    { $inc: { codeAttempts: 1 } },
    { returnDocument: 'after' }
  ).select('+resolutionCode +codeAttempts');
  if (ticket && ticket.codeAttempts <= MAX_ATTEMPTS && ticket.resolutionCode === code) return true;
  if (ticket && ticket.codeAttempts >= MAX_ATTEMPTS) {
    await Ticket.updateOne({ _id: id }, { resolutionCode: newCode(), codeAttempts: 0 });
  }
  return false;
}
