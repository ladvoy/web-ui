#!/bin/sh
set -e
mkdir -p /data
chown nextjs:nodejs /data
if [ "$(id -u)" = "0" ]; then
  exec setpriv --reuid=nextjs --regid=nodejs --init-groups node server.js
fi
exec node server.js
