// Demo data for local development. Clears the database it points at.
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import User from '../src/models/User.js';
import Ticket from '../src/models/Ticket.js';
import AuditLog from '../src/models/AuditLog.js';

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 8) throw new Error('Set SEED_PASSWORD (8+ characters) in server/.env');

await mongoose.connect(config.mongoUri);
await Promise.all([User.deleteMany(), Ticket.deleteMany(), AuditLog.deleteMany()]);

const passwordHash = await bcrypt.hash(password, 10);
const [admin, itManager, agent, priya, rohan] = await User.create(
  [
    ['Neha Kulkarni', 'admin@opspilot.test', 'admin', 'Operations head', 'Operations'],
    ['Kavita Rao', 'itmanager@opspilot.test', 'it_manager', 'IT support manager', 'IT support'],
    ['Arjun Mehta', 'agent@opspilot.test', 'agent', 'IT support member', 'IT support'],
    ['Priya Nair', 'priya@opspilot.test', 'requester', 'Finance analyst', 'Finance'],
    ['Rohan Das', 'rohan@opspilot.test', 'requester', 'Sales executive', 'Sales'],
  ].map(([name, email, role, designation, department]) => ({ name, email, role, designation, department, passwordHash }))
);
await User.updateOne({ _id: agent._id }, { manager: itManager._id });
await User.updateOne({ _id: itManager._id }, { manager: admin._id });
await User.updateMany({ _id: { $in: [priya._id, rohan._id] } }, { manager: admin._id });

await Ticket.create([
  { title: 'VPN drops every few minutes', description: 'Since Monday the VPN disconnects about every ten minutes on home Wi-Fi.', category: 'network', priority: 'high', requester: priya._id, assignee: agent._id, status: 'in_progress' },
  { title: 'Need access to the billing dashboard', description: 'I joined the finance team this week and cannot open the billing dashboard.', category: 'access', requester: rohan._id },
  { title: 'Laptop battery drains within an hour', description: 'The battery goes from full to empty in about an hour even when idle.', category: 'hardware', requester: priya._id },
]);

console.log('Seeded 5 users and 3 tickets');
await mongoose.disconnect();
