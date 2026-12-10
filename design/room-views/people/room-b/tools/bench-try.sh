#!/bin/bash
# Captures Atlas at his bench in view E on a phone and crops round him, enlarged. Usage: bench-try.sh <name> [phone]
set -e
cd "$(dirname "$0")"
PHONE=${2:-390x844}
node state-shot.mjs ../page out/e-look/$1.png E $PHONE 100 "" 1 3 2>&1 | tail -n 1 | cut -c1-160
python3 -I - "$1" "$PHONE" <<'PY'
import sys
from PIL import Image
name, phone = sys.argv[1], sys.argv[2]
im = Image.open(f'out/e-look/{name}.png').convert('RGB')
W = int(phone.split('x')[0])
k = im.size[0] / W
s = W / 390
c = im.crop((int(300 * s * k), int(330 * s * k), int(390 * s * k), int(420 * s * k)))
c = c.resize((c.size[0] * 3, c.size[1] * 3), Image.LANCZOS)
c.save(f'out/e-look/{name}-crop.png'); print(c.size)
PY
