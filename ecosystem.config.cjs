const path = require('node:path');
const fs = require('node:fs');
// Pass .env explicitly: pm2 keeps the environment of the first start, and an
// empty variable there (e.g. GOOGLE_CLIENT_ID) would win over .env forever.
const fileEnv = require('dotenv').parse(fs.readFileSync(path.join(__dirname, '.env')));
process.env.PORT = process.env.PORT || fileEnv.PORT;
module.exports = { apps: [
  { name: 'lamariva', cwd: __dirname, script: 'node_modules/next/dist/bin/next',
    args: ['start', '-H', '127.0.0.1', '-p', process.env.PORT || '3035'],
    instances: 1, exec_mode: 'fork', autorestart: true,
    max_memory_restart: '750M', restart_delay: 3000, kill_timeout: 15000,
    time: true, merge_logs: true, env: { ...fileEnv, NODE_ENV: 'production' } },
  { name: 'lamariva-job-sync', cwd: __dirname, script: 'scripts/sync.ts',
    interpreter: 'node', node_args: '--import tsx',
    cron_restart: '17 * * * *', autorestart: false, time: true,
    env: { ...fileEnv, NODE_ENV: 'production' } }
] };
