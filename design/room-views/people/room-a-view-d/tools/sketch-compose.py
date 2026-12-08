# Room A, views B to E: puts a view's captures together as one overlay for a review file.
# In the stage's own order, far to near: a capture is laid over what is there; a painted piece of the room cuts away
# whatever of the captures lies under it, so with the plate behind the overlay the piece shows as it is painted.
# The overlay holds only what the people's code drew: no pixel of the room's pictures is in it.
# Usage: python3 -I tools/sketch-compose.py <page folder> <captures folder> <out folder> [webp quality]
import io, json, os, sys
import numpy as np
from PIL import Image

page, cap, out = sys.argv[1], sys.argv[2], sys.argv[3]
quality = int(sys.argv[4]) if len(sys.argv) > 4 else 80
os.makedirs(out, exist_ok=True)
order = json.load(open(os.path.join(cap, 'order.json')))
view, S = order['view'], order['scale']
W, H = order['stage'][0] * S, order['stage'][1] * S
room = os.path.join(page, 'rooms', view)
plate = order['plate']
canvas = np.zeros((H, W, 4), dtype=np.float64)          # premultiplied RGBA, 0..1
boxes, cut = {}, []

def room_alpha(file):
    """A room picture's alpha as it lies on the stage, at the captures' scale."""
    layer = Image.open(os.path.join(room, file)).convert('RGBA').getchannel('A')
    size = (round(plate['width'] * S), round(plate['height'] * S))
    a = np.zeros((H, W), dtype=np.float64)
    small = np.asarray(layer.resize(size, Image.LANCZOS), dtype=np.float64) / 255
    x0, y0 = round(plate['left'] * S), round(plate['top'] * S)
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    w, h = min(W - dx0, size[0] - sx0), min(H - dy0, size[1] - sy0)
    a[dy0:dy0 + h, dx0:dx0 + w] = small[sy0:sy0 + h, sx0:sx0 + w]
    return a

for item in order['list']:
    if item.get('capture'):
        img = np.asarray(Image.open(os.path.join(cap, item['capture'])).convert('RGBA'), dtype=np.float64) / 255
        assert img.shape[:2] == (H, W), (item['capture'], img.shape)
        a = img[..., 3:4]
        canvas = np.concatenate([img[..., :3] * a, a], axis=2) + canvas * (1 - a)
        ys, xs = np.nonzero(img[..., 3] > 0.02)
        boxes.setdefault(item['who'], {})[item['kind']] = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1] if len(xs) else None
    elif item['kind'] == 'room':
        a = room_alpha(item['file'])
        before = canvas[..., 3].copy()
        canvas *= (1 - a)[..., None]
        lost = float((before - canvas[..., 3]).sum()) / (S * S)
        cut.append({'piece': item['file'], 'drawnAgainInFrontOf': item.get('front') and 'the person before it', 'stagePxCutAway': round(lost, 1)})

alpha = canvas[..., 3]
rgb = np.where(alpha[..., None] > 1e-6, canvas[..., :3] / np.maximum(alpha[..., None], 1e-6), 0)
overlay = Image.fromarray((np.concatenate([rgb, alpha[..., None]], axis=2) * 255 + 0.5).clip(0, 255).astype('uint8'), 'RGBA')
ys, xs = np.nonzero(alpha > 0.004)
box = [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]
cropped = overlay.crop(box)
cropped.save(os.path.join(out, 'overlay.png'))
buf = io.BytesIO()
cropped.save(buf, 'WEBP', quality=quality, method=6, alpha_quality=100)
open(os.path.join(out, 'overlay.webp'), 'wb').write(buf.getvalue())
# where things are, in painting pixels: the overlay's box, and each person's figure (as drawn, before any cut)
k, sl = order['k'], order['slice']
to_painting = lambda b: [round(sl['x0'] + b[0] / S * k, 1), round(sl['y0'] + b[1] / S * k, 1), round(sl['x0'] + b[2] / S * k, 1), round(sl['y0'] + b[3] / S * k, 1)]
record = {
    'view': view, 'capturedAt': {'phone': order['phone'], 'devicePixelsToACssPixel': S}, 'webpQuality': quality,
    'overlay': {'file': 'overlay.webp', 'bytes': len(buf.getvalue()), 'px': list(cropped.size), 'painting': to_painting(box)},
    'people': {who: {kind: to_painting(b) for kind, b in kinds.items() if b} for who, kinds in boxes.items()},
    'roomPiecesOverTheCaptures': cut,
}
json.dump(record, open(os.path.join(out, 'overlay.json'), 'w'), indent=1)
print(json.dumps(record, indent=1))
