#!/bin/bash
set -e

echo "Esperando a MySQL en ${DB_HOST:-mysql}..."
until node -e "
const mysql=require('mysql2/promise');
mysql.createPool({
  host:'${DB_HOST:-mysql}',
  user:'${DB_USER:-root}',
  password:'${DB_PASS:-}',
  database:'${DB_NAME:-locker_db}',
  connectionLimit:1
}).getConnection().then(c=>{c.release();process.exit(0)}).catch(()=>process.exit(1))
" 2>/dev/null; do sleep 2; done
echo "MySQL listo"

echo "Esperando a Lavalink en ${LAVALINK_HOST:-lavalink}:2333..."
while ! node -e "
require('net').createConnection({host:'${LAVALINK_HOST:-lavalink}',port:2333},()=>{process.exit(0)}).on('error',()=>process.exit(1))
" 2>/dev/null; do sleep 2; done
echo "Lavalink listo"

node /app/backend/server.js &
sleep 3
node /app/bot/bot.js
