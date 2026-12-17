// Adds sample help articles. Safe to run again: it does not clear anything.
import mongoose from 'mongoose';
import { config } from '../src/config.js';
import Article from '../src/models/Article.js';
import { embed } from '../src/services/gemini.js';
import { documentText } from '../src/services/rag.js';

if (!config.geminiKey) throw new Error('Set GEMINI_API_KEY in server/.env');

const samples = [
  { title: 'Fixing a blue screen on Windows', body: 'Note the stop code shown on the blue screen. Disconnect any newly added USB devices and restart. If it repeats, start Windows in Safe Mode and remove recently installed drivers or updates. Run Windows Memory Diagnostic. If the laptop still crashes, send the stop code to the service desk for a hardware check.' },
  { title: 'VPN keeps disconnecting', body: 'Check that the internet works without the VPN. Restart the home router, move closer to it or use a cable. Update the VPN client. Turn off Wi-Fi power saving for the network adapter. If drops continue, send the service desk the times of the disconnections.' },
  { title: 'Requesting access to an internal dashboard', body: 'Access needs approval from your manager. Raise a ticket naming the dashboard and why you need it, and ask your manager to confirm on the ticket. An agent grants access after that confirmation.' },
  { title: 'Laptop battery drains quickly', body: 'Open Settings, then System, then Power and battery, and check which apps use the most power. Lower screen brightness and close unused apps. Run powercfg /batteryreport to see battery health. A battery holding well under half its design capacity should be replaced.' },
];

await mongoose.connect(config.mongoUri);
for (const sample of samples) {
  if (await Article.exists({ title: sample.title })) continue;
  await Article.create({ ...sample, embedding: await embed(documentText(sample)) });
  console.log('Added:', sample.title);
}
console.log('Done');
await mongoose.disconnect();
