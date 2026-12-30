#!/usr/bin/env bash
# Kullanim: ./server.sh start|stop|restart|status|console|cmd "<komut>"
set -euo pipefail
cd "$(dirname "$0")"
S=minecraft
up() { tmux has-session -t "=$S" 2>/dev/null; }
send() { tmux send-keys -t "=$S:" "$1" Enter; }
start() { up && { echo "Zaten calisiyor"; return; }; tmux new-session -d -s "$S" ./start.sh; echo "Baslatildi (gunluk: logs/latest.log)"; }
stop() {
  up || { echo "Calismiyor"; return; }
  send stop
  for _ in $(seq 60); do up || { echo "Durduruldu"; return; }; sleep 1; done
  echo "60 saniyede kapanmadi; ./server.sh console ile bakin"; exit 1
}
case "${1:-}" in
  start) start ;;
  stop) stop ;;
  restart) stop; start ;;
  status) if up; then echo "Calisiyor"; else echo "Kapali"; fi ;;
  console) exec tmux attach -t "=$S" ;;
  cmd) up || { echo "Calismiyor"; exit 1; }; send "$2" ;;
  *) sed -n 2p "$0"; exit 1 ;;
esac
