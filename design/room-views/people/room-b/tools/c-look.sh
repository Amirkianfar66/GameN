#!/bin/bash
# A look at view C in the working copy: the stage at three times the size, and each person cut out.
# Usage: bash c-look.sh <name> [phone]
cd "$(dirname "$0")" && node state-shot.mjs ../page out/c-$1.png C ${2:-390x844} 100 "" 1 3 2>&1 | tail -n 1 && python3 -I - "$1" <<'PY'
import sys
from PIL import Image
n=sys.argv[1]; im=Image.open(f'out/c-{n}.png').convert('RGB'); s=3
def crop(name,x0,y0,x1,y1): im.crop((x0*s,y0*s,x1*s,y1*s)).save(f'out/c-{n}-{name}.png')
crop('juno',0,340,170,600); crop('atlas',150,290,290,450); crop('mira',300,280,390,460)
PY
