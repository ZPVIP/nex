#!/usr/bin/env bash
# Renders Nex's notification sounds from the earshot catalogue
# (https://github.com/Leonxlnx/earshot, MIT) into assets/sounds as
# mono 16-bit 44.1 kHz WAV. Needs earshot and ffmpeg:
#   pip install "earshot @ git+https://github.com/Leonxlnx/earshot"
set -euo pipefail
dst="${1:-assets/sounds}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# file name : earshot sound
for pair in \
  success:success/rise \
  attention:notify/lift \
  warning:warning/pulse \
  error:error/fall \
  ready:notify/single \
  loading:notify/mid_wood \
  tap:tick/soft; do
  name="${pair%%:*}"
  earshot make --sound "${pair#*:}" --seed 1 --mono -o "$tmp/$name.wav" >/dev/null
  ffmpeg -loglevel error -y -i "$tmp/$name.wav" -ac 1 -ar 44100 -sample_fmt s16 "$dst/$name.wav"
done
