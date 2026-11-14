#!/bin/zsh
set -e

cd "$(dirname "$0")"

pause_to_close() {
  echo
  read -k 1 "?Press any key to close this window."
  echo
}

if ! command -v ollama >/dev/null 2>&1; then
  echo "Ollama was not found. Install Ollama, then double-click this file again."
  pause_to_close
  exit 1
fi

if ! curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  echo "Starting Ollama's local service..."
  ollama serve >"${TMPDIR:-/tmp}/m8-ollama.log" 2>&1 &
  ollama_pid=$!
  ready=false
  for attempt in {1..30}; do
    if curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
      ready=true
      break
    fi
    sleep 1
  done
  if [[ "$ready" != true ]]; then
    echo "Ollama did not start. Its log is at: ${TMPDIR:-/tmp}/m8-ollama.log"
    pause_to_close
    exit 1
  fi
fi

model="qwen3-vl:4b-thinking"
if ! ollama list | awk 'NR > 1 {print $1}' | grep -Fxq "$model"; then
  echo "Downloading the local AI model ($model). This is a one-time download of about 3.3 GB."
  ollama pull "$model"
fi

port=4173
while lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; do
  port=$((port + 1))
done

echo
echo "M8 Study is ready at http://127.0.0.1:$port"
echo "Keep this Terminal window open while you use the app."
echo
PORT="$port" node server.mjs
