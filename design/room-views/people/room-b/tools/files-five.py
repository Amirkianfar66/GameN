# The files to publish beside the page: every module the page's app imports, directly or through another (and no
# other), and the room files of the views that are built. Prints the map of published paths to their sources under
# the five-views folder, and writes the list with each file's sha256.
# Usage: python3 -I files-five.py <five-views folder> <view>[,<view>...]
import hashlib
import json
import os
import re
import sys

root = os.path.abspath(sys.argv[1])
views = sys.argv[2].split(',')
os.chdir(root)
IMPORT = re.compile(r"""(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)""")


def source_of(pub):
    """A published path's source: the page's own file, or the module's behind people/."""
    return 'module/' + pub[len('people/'):] if pub.startswith('people/') else 'page/' + pub


files, queue = {}, ['app.mjs']
while queue:
    pub = queue.pop()
    if pub in files:
        continue
    src = source_of(pub)
    assert os.path.isfile(src) and not os.path.islink(src), src
    files[pub] = {'from': src, 'contentType': 'text/javascript'}
    text = open(src, encoding='utf8').read()
    for match in IMPORT.finditer(text):
        spec = match.group(1) or match.group(2)
        if not spec.startswith('.'):
            continue
        queue.append(os.path.normpath(os.path.join(os.path.dirname(pub), spec)))
# The skylight's sky reads the held ambient stylesheet beside its source.
if 'people/room-b-views/skylight.mjs' in files:
    css = 'repo/design/phone-ui/components/room-scene/ambient.css'
    assert os.path.isfile('module/' + css), css
    files['people/' + css] = {'from': 'module/' + css, 'contentType': 'text/css'}
for view in views:
    folder = f'page/rooms/{view}'
    names = sorted(os.listdir(folder))
    for name in names:
        # A mask made here is left out once the Rooms builder's own is in the folder: the page no longer reads it.
        if name == 'mask-skylight.derived.png' and 'mask-skylight.png' in names:
            continue
        files[f'rooms/{view}/{name}'] = f'{folder}/{name}'

# The pictures the page shows (the built page names them).
page = open('page/room-b-five-views.html', encoding='utf8').read()
for shot in sorted(set(re.findall(r'src="(shots/[^"]+)"', page))):
    assert os.path.isfile('page/' + shot), shot
    files[shot] = 'page/' + shot

sums = {}
total = 0
for pub, v in files.items():
    src = v['from'] if isinstance(v, dict) else v
    data = open(src, 'rb').read()
    sums[pub] = hashlib.sha256(data).hexdigest()
    total += len(data)
json.dump(sums, open('tools/out/to-publish.json', 'w'), indent=1, sort_keys=True)
print(f'{len(files)} files, {total / 1024 / 1024:.2f} MB', file=sys.stderr)
print(json.dumps(files, sort_keys=True))
