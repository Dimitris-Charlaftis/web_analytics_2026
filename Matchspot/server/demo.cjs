#!/usr/bin/env node
// Cross-platform (Windows / macOS / Linux) equivalent of server/demo.sh.
const { spawn } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');

const isWin = process.platform === 'win32';
const root = path.resolve(__dirname, '..');

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      // Not an interactive terminal: read a plain line.
      const rl = readline.createInterface({ input: stdin });
      rl.once('line', (l) => { rl.close(); resolve(l.trim()); });
      return;
    }
    let buf = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return resolve(buf.trim());
        }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(130); }
        if (ch === '\b' || ch === '\u007f') buf = buf.slice(0, -1);
        else if (ch >= ' ') buf += ch;
      }
      process.stdout.write(`\r${prompt}${'*'.repeat(buf.length)}  \b\b`);
    };
    stdin.on('data', onData);
  });
}

function findLanIp() {
  const skip = /vethernet|wsl|virtual|vmware|vbox|docker|loopback|hyper-v|tailscale|zerotier/i;
  const candidates = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    if (skip.test(name)) continue;
    for (const a of addrs || []) {
      if (a.family === 'IPv4' && !a.internal) candidates.push(a.address);
    }
  }
  const isPrivate = (ip) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
  return candidates.find(isPrivate) || candidates[0] || '';
}

async function main() {
  let key = process.env.GOOGLE_MAPS_DEMO_KEY || '';
  if (!key) key = await askHidden('Paste your Google Maps Demo Key and press Enter (input hidden): ');
  if (!key) {
    console.error('A Demo Key is required.');
    process.exit(1);
  }

  const port = process.env.PORT || '8787';
  let serviceUrl = process.env.EXPO_PUBLIC_PLACES_SERVICE_URL;
  if (!serviceUrl) {
    const ip = findLanIp();
    if (!ip) {
      console.error(`Set EXPO_PUBLIC_PLACES_SERVICE_URL to http://<computer LAN IP>:${port}`);
      process.exit(1);
    }
    serviceUrl = `http://${ip}:${port}`;
  }
  console.log(`Places service URL for the phone: ${serviceUrl}`);

  // The key goes only to the Places service process, never to Expo.
  const service = spawn(process.execPath, [path.join(__dirname, 'photos.cjs')], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, GOOGLE_MAPS_DEMO_KEY: key, PORT: port },
  });
  key = '';

  let expo;
  const cleanup = () => {
    if (!service.killed) service.kill();
    if (expo && !expo.killed) expo.kill();
  };
  process.on('SIGINT', () => { cleanup(); process.exit(0); });
  process.on('SIGTERM', () => { cleanup(); process.exit(0); });
  process.on('exit', cleanup);

  service.on('exit', (code) => {
    if (code) {
      console.error(`Places service exited with code ${code}`);
      cleanup();
      process.exit(code);
    }
  });

  await new Promise((r) => setTimeout(r, 400));
  if (service.exitCode !== null) process.exit(service.exitCode || 1);

  const expoEnv = { ...process.env, EXPO_PUBLIC_PLACES_SERVICE_URL: serviceUrl, EXPO_PUBLIC_PLACES_DEMO: '1' };
  delete expoEnv.GOOGLE_MAPS_DEMO_KEY;
  expo = spawn('npx expo start --lan', { cwd: root, stdio: 'inherit', env: expoEnv, shell: true });
  expo.on('exit', (code) => {
    cleanup();
    process.exit(code || 0);
  });
}

main();
