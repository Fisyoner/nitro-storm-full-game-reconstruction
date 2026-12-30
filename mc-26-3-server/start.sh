#!/usr/bin/env bash
# Minecraft sunucusunu 4 GB RAM ile on planda baslatir.
set -euo pipefail
cd "$(dirname "$0")"
JAVA="${JAVA_BIN:-}"
if [ -z "$JAVA" ]; then
  JAVA=$(ls -d /usr/lib/jvm/*25*/bin/java 2>/dev/null | head -1 || true)
  JAVA="${JAVA:-java}"
fi
V=$("$JAVA" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -1)
[ "${V:-0}" -ge 25 ] || { echo "Java 25+ gerekli (bulunan: ${V:-yok}). Kurulum: sudo apt install openjdk-25-jre-headless"; exit 1; }
[ -f server.jar ] || { echo "server.jar yok. https://www.minecraft.net/download/server adresinden indirip bu klasore koyun."; exit 1; }
exec "$JAVA" -Xms4G -Xmx4G -jar server.jar nogui
