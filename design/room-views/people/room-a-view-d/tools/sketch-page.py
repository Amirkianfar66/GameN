# Room A, views B to E: writes a view's sketch sheet as one self-contained HTML file, to be sent as text.
# The people are the overlay tools/sketch-compose.py made (captures of the code's own drawing), inside the file as one
# AVIF picture. The room's plate is not in the file: it is named, with its sha256, and read from beside the file.
# Usage: python3 -I tools/sketch-page.py <page folder> <overlay folder> <text file (html body parts)> <out.html> [avif quality] [words file]
# With a words file (one word a line, kept outside the repository), neither the page nor the picture's text holds one
# of the words, in any letter case. A short word turns up by chance in most pictures' text: the text then starts a new
# piece just before it, off the three-byte beat, so every letter after it changes. The page decodes each piece by itself.
# The AVIF keeps full colour detail (4:4:4): measured on view D, that holds flat tones closer than a higher quality
# with halved colour does, for fewer bytes. The picture's bytes are also written beside the page, as people.avif.
import base64, hashlib, io, json, os, sys
from PIL import Image

page, ov, text_path, out = sys.argv[1:5]
quality = int(sys.argv[5]) if len(sys.argv) > 5 else 70
rec = json.load(open(os.path.join(ov, 'overlay.json')))
view = rec['view']
room = json.load(open(os.path.join(page, 'rooms', view, 'room.json')))
scene = json.load(open(os.path.join(page, 'rooms', view, room['data']['scene']['file'])))
words = [w.strip().lower() for w in open(sys.argv[6], encoding='utf-8') if w.strip()] if len(sys.argv) > 6 else []
overlay = Image.open(os.path.join(ov, 'overlay.png'))


def encode(q, speed=0):
    buf = io.BytesIO()
    overlay.save(buf, 'AVIF', quality=q, speed=speed, subsampling='4:4:4')
    return buf.getvalue()
phones = {ph: {'W': P['W'], 'SH': P['SH'], 'k': P['k'], 'x0': P['slice']['x0'], 'y0': P['slice']['y0'], 'x1': P['slice']['x1'], 'y1': P['slice']['y1'], 'plate': [P['plate'][key] for key in ('left', 'top', 'width', 'height')]} for ph, P in scene['phones'].items()}
people = {who: kinds['figure'] for who, kinds in rec['people'].items()}
data = {'plate': os.path.basename(room['plate']['file']), 'sha256': room['plate']['sha256'], 'phones': phones, 'overlay': rec['overlay']['painting'], 'people': people}
text = open(text_path, encoding='utf-8').read()
head, _, rest = text.partition('<!--STAGE-->')
def hits(text):
    low = text.lower()
    return [w for w in words if w in low]


def pieces_of(raw):
    """The picture's bytes in pieces whose text holds none of the words."""
    pieces = [raw]
    for _ in range(60):
        for i, piece in enumerate(pieces):
            text = base64.b64encode(piece).decode('ascii').lower()
            found = [text.find(w) for w in words if w in text]
            if found:
                at = min(found) * 3 // 4
                cut = next(c for c in (at - 1, at - 2, at + 1, at + 2, at - 4, at + 4) if 0 < c < len(piece) and c % 3)
                pieces[i:i + 1] = [piece[:cut], piece[cut:]]
                break
        else:
            return pieces
    sys.exit('The picture\'s text could not be cleared of the words')


def build(avif):
    texts = [base64.b64encode(piece).decode('ascii') for piece in pieces_of(avif)]
    lines = '\n\n'.join('\n'.join(t[i:i + 100] for i in range(0, len(t), 100)) for t in texts)
    return texts, page_of({**data, 'people256': hashlib.sha256(avif).hexdigest()}, lines)


def page_of(data, lines):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Room A view D · sketch</title>
<style>
  :root {{ --bg: #14171d; --fg: #ece8df; --dim: #a9afba; --line: #2c323d; --card: #1c2028; }}
  * {{ box-sizing: border-box; }}
  html, body {{ margin: 0; background: var(--bg); color: var(--fg); font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }}
  h1 {{ font-size: 18px; margin: 0; padding: 14px 16px 4px; }}
  h2 {{ font-size: 15px; margin: 0; padding: 18px 16px 6px; }}
  p, ul, ol {{ margin: 0; padding: 0 16px 8px; color: var(--dim); max-width: 66ch; }}
  ul, ol {{ padding-left: 34px; }}
  li {{ padding-bottom: 3px; }}
  b {{ color: var(--fg); }}
  code {{ font: 12px ui-monospace, Menlo, Consolas, monospace; color: var(--fg); overflow-wrap: anywhere; }}
  .card {{ margin: 4px 16px 10px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); color: var(--dim); max-width: 66ch; }}
  .ok {{ color: #8fdcae; }} .bad {{ color: #ff9a8a; }}
  .stage {{ position: relative; overflow: hidden; background: #05070b; }}
  .stage img {{ position: absolute; display: block; max-width: none; user-select: none; }}
  .scroll {{ overflow-x: auto; margin: 0 16px 10px; }}
  table {{ border-collapse: collapse; font-size: 13px; }}
  th, td {{ text-align: left; vertical-align: top; padding: 4px 10px 4px 0; border-bottom: 1px solid var(--line); color: var(--dim); }}
  th {{ color: var(--fg); font-weight: 600; }}
  figure {{ margin: 0 16px 12px; }}
  figcaption {{ padding: 4px 0; color: var(--fg); font-weight: 600; }}
  .close {{ display: flex; flex-wrap: wrap; gap: 12px; padding: 0 16px; }}
  .close figure {{ margin: 0 0 8px; }}
</style>
</head>
<body>
{head}<div class="stage" id="stage"></div>
{rest}
<script>
const D = {json.dumps(data, separators=(',', ':'))};
// The people's picture, as text in lines of 100 characters. A blank line starts a new piece, decoded by itself.
const PEOPLE = 'data:image/avif;base64,' + btoa(`
{lines}
`.trim().split(/\\n\\s*\\n/).map(piece => atob(piece.replace(/\\s+/g, ''))).join(''));
const q = new URLSearchParams(location.search), plate = q.get('plate') || D.plate;
const key = q.get('phone') || (innerWidth >= 430 ? '430x932' : innerWidth >= 402 ? '402x742' : '390x844'), P = D.phones[key];
const say = (id, text, cls) => {{ const el = document.getElementById(id); if (el) {{ el.textContent = text; if (cls) el.className = cls; }} }};
/** The plate and the people on a stage: the phone's own, or a part of the painting at k painting pixels to a CSS pixel. */
function fill(el, k, x0, y0, w, h) {{
  el.style.width = w + 'px'; el.style.height = h + 'px';
  const put = (src, [px0, py0, px1, py1], alt) => {{
    const img = new Image();
    img.alt = alt; img.draggable = false; img.src = src;
    Object.assign(img.style, {{left: (px0 - x0) / k + 'px', top: (py0 - y0) / k + 'px', width: (px1 - px0) / k + 'px', height: (py1 - py0) / k + 'px'}});
    el.append(img);
    return img;
  }};
  // The painting is 1024 x 1536; the phone's slice of it comes from the room's scene file.
  put(plate, [P.x0 + P.plate[0] * P.k, P.y0 + P.plate[1] * P.k, P.x0 + (P.plate[0] + P.plate[2]) * P.k, P.y0 + (P.plate[1] + P.plate[3]) * P.k], '').onerror = () => say('plateSeen', 'This window did not find ' + plate + ' beside this file: the stage is empty behind the people.', 'bad');
  put(PEOPLE, D.overlay, 'Vega, Lyra and Echo at their stations').onerror = () => say('avif', 'This window cannot show AVIF pictures: the people are missing.', 'bad');
}}
fill(document.getElementById('stage'), P.k, P.x0, P.y0, P.W, P.SH);
say('size', 'This is the ' + key.replace('x', ' × ') + ' phone: its stage is ' + P.W + ' × ' + P.SH + ' px. The window is ' + innerWidth + ' px wide.');
// Each person again at twice the size, cut from the same two pictures.
for (const [name, [a, b, c, d]] of Object.entries(D.people)) {{
  const m = 14 * P.k, fig = document.createElement('figure'), box = document.createElement('div');
  box.className = 'stage';
  fill(box, P.k / 2, a - m, b - m, (c - a + 2 * m) / P.k * 2, (d - b + 2 * m) / P.k * 2);
  const cap = document.createElement('figcaption');
  cap.textContent = name + ', twice the size';
  fig.append(box, cap);
  document.getElementById('close').append(fig);
}}
// On each stage: how far each drawing is inside the edges, in that stage's pixels.
const rows = Object.entries(D.phones).map(([ph, S]) => '<tr><td>' + ph.replace('x', ' × ') + '</td>' + Object.values(D.people).map(([a, b, c, d]) => {{
  const edge = [(a - S.x0) / S.k, (S.x1 - c) / S.k, (b - S.y0) / S.k, (S.y1 - d) / S.k].map(v => Math.round(v));
  return '<td>' + (Math.min(...edge) >= 0 ? 'whole' : 'cut') + ': left ' + edge[0] + ', right ' + edge[1] + ', top ' + edge[2] + ', foot ' + edge[3] + '</td>';
}}).join('') + '</tr>').join('');
document.getElementById('edges').innerHTML = '<tr><th>Stage</th>' + Object.keys(D.people).map(n => '<th>' + n + '</th>').join('') + '</tr>' + rows;
// The people's picture: whether its text arrived whole.
(async () => {{
  try {{
    const raw = atob(PEOPLE.split(',')[1]), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
    say('whole', hex === D.people256 ? 'Checked in this window: the picture arrived whole.' : 'The picture was damaged on the way: its sha256 is not the one this file names. Ask for the file again.', hex === D.people256 ? 'ok' : 'bad');
  }} catch {{
    say('whole', 'This window could not check the picture’s text.');
  }}
}})();
// The plate's hash, where this window may read its bytes.
(async () => {{
  try {{
    const bytes = await (await fetch(plate)).arrayBuffer(), hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
    say('check', hex === D.sha256 ? 'Checked in this window: the picture beside this file has that sha256.' : 'The picture beside this file is a different file: its sha256 is ' + hex + '.', hex === D.sha256 ? 'ok' : 'bad');
  }} catch {{
    say('check', 'This window could not read the picture’s bytes, so its hash is not checked here.');
  }}
}})();
</script>
</body>
</html>
'''
avif = encode(quality)
texts, html = build(avif)
if hits(html) or hits(''.join(texts)):
    sys.exit('The page still holds one of the words')
open(out, 'w', encoding='utf-8').write(html)
open(os.path.join(os.path.dirname(os.path.abspath(out)), 'people.avif'), 'wb').write(avif)
print(out, len(html.encode('utf-8')), 'bytes, sha256', hashlib.sha256(html.encode('utf-8')).hexdigest())
print('the people:', len(avif), 'bytes of AVIF at quality', quality, 'sha256', hashlib.sha256(avif).hexdigest(), '-', sum(len(t) for t in texts), 'characters in', len(texts), 'piece(s) of', [len(t) for t in texts], '; words checked:', len(words))
