#!/bin/bash
# ─────────────────────────────────────────────
#  FinanceIQ – avvio rapido
#  Doppio clic per lanciare l'app in Chrome.
#  Chiudi questa finestra per spegnere il server.
# ─────────────────────────────────────────────

# Vai nella cartella del progetto (funziona anche con doppio clic)
cd "$(dirname "$0")"

# Colori
GRN='\033[0;32m'; YLW='\033[1;33m'; RED='\033[0;31m'; RST='\033[0m'

echo ""
echo -e "${GRN}💳  FinanceIQ – avvio in corso...${RST}"
echo ""

# Controlla che node_modules esista
if [ ! -d "node_modules" ]; then
  echo -e "${YLW}📦  node_modules non trovato – eseguo npm install...${RST}"
  npm install
  echo ""
fi

PORT=4200

# Avvia ng serve in background e salva il PID
npx ng serve --port $PORT > /tmp/financeiq_ng.log 2>&1 &
NG_PID=$!

echo -e "   Server in avvio (PID $NG_PID)..."
echo -e "   Attendo che la porta $PORT sia pronta..."

# Aspetta fino a quando il server risponde (max 60 s)
WAITED=0
until curl -s -o /dev/null "http://localhost:$PORT"; do
  sleep 1
  WAITED=$((WAITED + 1))
  if [ $WAITED -ge 60 ]; then
    echo -e "${RED}❌  Timeout: il server non risponde dopo 60 s.${RST}"
    kill "$NG_PID" 2>/dev/null
    exit 1
  fi
done

echo ""
echo -e "${GRN}✅  Server pronto!${RST}  http://localhost:$PORT"
echo ""

# Apri in Chrome (se installato), altrimenti nel browser di default
if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" "http://localhost:$PORT"
elif [ -d "/Applications/Google Chrome Canary.app" ]; then
  open -a "Google Chrome Canary" "http://localhost:$PORT"
else
  open "http://localhost:$PORT"
fi

echo -e "   ${YLW}Chiudi questa finestra per fermare il server.${RST}"
echo ""

# Quando il terminale viene chiuso (EXIT / CTRL+C) uccide ng serve
cleanup() {
  echo ""
  echo -e "${RED}🛑  Fermo il server (PID $NG_PID)...${RST}"
  kill "$NG_PID" 2>/dev/null
  wait "$NG_PID" 2>/dev/null
  echo -e "   Server spento. Arrivederci!"
  exit 0
}
trap cleanup EXIT INT TERM

# Tieni il terminale aperto mostrando i log live
tail -f /tmp/financeiq_ng.log
