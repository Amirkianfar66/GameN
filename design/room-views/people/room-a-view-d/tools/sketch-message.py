"""Room A, views B to E: writes the message that carries a sketch sheet to the Lead as text.
python3 -I tools/sketch-message.py <sheet.html> <head template> <out folder>
The template's {bytes}, {sha256}, {avifBytes}, {avifSha256}, {avifPx}, {lines} and {pieces} are filled from the built files."""
import base64, hashlib, os, re, sys
from PIL import Image

sheet_path, template, out = sys.argv[1:4]
sheet = open(sheet_path, encoding='utf-8').read()
avif_path = os.path.join(os.path.dirname(os.path.abspath(sheet_path)), 'people.avif')
avif = open(avif_path, 'rb').read()
size = Image.open(avif_path).size
m = re.search(r"const PEOPLE = 'data:image/avif;base64,' \+ btoa\(`\n(.*?)\n`", sheet, re.S)
lines = [line for line in m.group(1).split('\n') if line]
pieces = m.group(1).split('\n\n')
assert b''.join(base64.b64decode(''.join(piece.split())) for piece in pieces) == avif
assert sheet.endswith('</html>\n') and '````' not in sheet
head = open(template, encoding='utf-8').read().format(
    bytes=f'{len(sheet.encode("utf-8")):,}', sha256=hashlib.sha256(sheet.encode('utf-8')).hexdigest(),
    avifBytes=f'{len(avif):,}', avifSha256=hashlib.sha256(avif).hexdigest(), avifPx=f'{size[0]} × {size[1]}', lines=len(lines), pieces=len(pieces))
assert head.endswith('````html\n')
message = head + sheet + '````'
open(os.path.join(out, 'message-head.md'), 'w', encoding='utf-8').write(head)
open(os.path.join(out, 'message.md'), 'w', encoding='utf-8').write(message)
print('message', len(message.encode('utf-8')), 'bytes (limit 65,536); head', len(head.encode('utf-8')), '; sheet', len(sheet.encode('utf-8')), '; picture lines', len(lines), 'in', len(pieces), 'pieces')
