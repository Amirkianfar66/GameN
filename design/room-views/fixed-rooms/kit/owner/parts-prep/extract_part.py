# Takes one part of the Motion builder's module out of a message as this session received it (the transcript's tool result), so no
# byte is retyped: the text between the fence lines, the message's 4-space indent removed, the transport's &lt; &gt; &amp; turned
# back, each line ended by one newline. Prints its size and sha256. Usage: python3 -I extract_part.py <transcript> <marker> <out> [js|diff]
import hashlib, json, sys
T, marker, out = sys.argv[1], sys.argv[2], sys.argv[3]
LANG = sys.argv[4] if len(sys.argv) > 4 else 'js'   # the fence's language: js for a part, diff for a patch
found = None
with open(T, 'r', encoding='utf-8') as f:
    for line in f:
        if marker not in line or 'tool_result' not in line: continue
        rec = json.loads(line)
        msg = rec.get('message', {})
        for part in msg.get('content', []) if isinstance(msg.get('content'), list) else []:
            if part.get('type') != 'tool_result': continue
            c = part.get('content')
            text = c if isinstance(c, str) else ''.join(x.get('text', '') for x in c if isinstance(x, dict))
            if marker in text: found = text
if found is None: sys.exit('STOP: no tool result holds the marker')
lines = found.split('\n')
start = next(i for i, l in enumerate(lines) if l.strip() == '````' + LANG)
end = next(i for i in range(start + 1, len(lines)) if lines[i].strip() == '````')
body = []
for l in lines[start + 1:end]:
    if l.startswith('    '): l = l[4:]
    elif l.strip() == '': l = ''
    else: sys.exit(f'STOP: a line without the indent: {l[:60]!r}')
    body.append(l)
text = '\n'.join(body) + '\n'
text = text.replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&')
b = text.encode('utf-8'); open(out, 'wb').write(b)
print(out, len(b), 'bytes, sha256', hashlib.sha256(b).hexdigest())
print('first line:', text.split('\n', 1)[0][:80]); print('last lines:', repr(text[-40:]))
