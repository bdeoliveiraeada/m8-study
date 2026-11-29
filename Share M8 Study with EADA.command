#!/bin/zsh
set -e

cd "$(dirname "$0")"
root="$PWD"
binary="$root/tools/cloudflared"

pause_to_close() {
  echo
  read -k 1 "?Press any key to close this window."
  echo
}

if [[ ! -x "$binary" ]]; then
  arch="$(uname -m)"
  case "$arch" in
    arm64) release_arch="arm64" ;;
    x86_64) release_arch="amd64" ;;
    *) echo "This Mac architecture is not supported by this launcher: $arch"; pause_to_close; exit 1 ;;
  esac
  echo "M8 Study sharing uses Cloudflare's temporary tunnel, restricted to EADA email addresses."
  echo "This will download the official cloudflared tool from Cloudflare's GitHub release into this project."
  read -k 1 "?Press Y to download it, or any other key to cancel: " reply
  echo
  [[ "$reply" == [Yy] ]] || { echo "Cancelled."; pause_to_close; exit 0; }
  mkdir -p "$root/tools"
  archive="$root/tools/cloudflared-darwin-$release_arch.tgz"
  curl -fL "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-$release_arch.tgz" -o "$archive"
  tar -xzf "$archive" -C "$root/tools" cloudflared
  rm -f "$archive"
  chmod 755 "$binary"
fi

port=""
for candidate in {4173..4190}; do
  if curl -fsS --max-time 1 "http://127.0.0.1:$candidate/" | grep -q "M8 Study"; then
    port="$candidate"
    break
  fi
done

if [[ -z "$port" ]]; then
  echo "M8 Study is not running. Start it with Start M8 Study.command, then run this sharing launcher again."
  pause_to_close
  exit 1
fi

echo "Starting a temporary EADA-restricted link to M8 Study on port $port."
echo "Share the trycloudflare.com URL printed below with your teacher."
echo "Keep this window and the M8 Study server window open. Press Ctrl+C here to stop sharing."
echo
exec "$binary" tunnel --url "http://127.0.0.1:$port" --allowed-mail '*@eada.net' --allowed-mail '*@eada.edu'
