"""Generate dark.css from styles.css.

Every rule that sets a colour property (color, background, border, box-shadow, fill, stroke...)
is repeated under html[data-theme="dark"] with its colours mapped to the dark palette. Rules
are emitted in the same order, so the light cascade is kept. Hand-tuned fixes live in
dark-extra.css (loaded after dark.css). Run:  python tools/make_dark.py
"""
import colorsys, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'styles.css', ROOT / 'dark.css'
P = 'html[data-theme="dark"]'

COLOR_PROPS = re.compile(r'^(color|background(-color|-image)?|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|'
                         r'box-shadow|text-shadow|fill|stroke|caret-color|accent-color|text-decoration(-color)?|'
                         r'column-rule|scrollbar-color|--[\w-]+)$')
HEX = re.compile(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b')
RGBA = re.compile(r'rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)')
NAMED = re.compile(r'(?<![\w-])(white|black)(?![\w-])')

SURFACE = (0.135, 0.20)        # lightness, saturation of the card surface (#fff)


def hx(r, g, b, a=1.0):
    r, g, b = (max(0, min(255, round(v))) for v in (r, g, b))
    return f'#{r:02x}{g:02x}{b:02x}' if a >= 1 else f'rgba({r},{g},{b},{a:.2f})'.replace('0.', '.')


def from_hls(h, l, s):
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s)))
    return r * 255, g * 255, b * 255


def mapc(r, g, b, a, kind):
    """kind: 'text' (color/fill/stroke of glyphs), 'line' (borders, rules), 'bg' (backgrounds, shadows)."""
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    chroma = (max(r, g, b) - min(r, g, b)) / 255
    if kind == 'shadow':
        if chroma < .2 and l < .35:                     # dark ink shadows -> deeper black shadows
            return hx(0, 0, 0, min(.7, a * 2 + .12))
        if l > .97 and chroma < .05:                    # white rings that separate badges from the card
            return hx(*from_hls(.6, SURFACE[0], SURFACE[1]), a)
        kind = 'bg'
    if chroma < .2 and l < .35 and a < 1 and kind == 'bg':   # dark see-through scrims -> deeper black scrims
        return hx(0, 0, 0, min(.75, a + .25))
    if chroma < .12:                                     # greys
        if kind == 'text':
            if l > .97:
                return hx(r, g, b, a)                    # white text sits on coloured fills
            nl = .95 - .75 * l
        elif kind == 'line':
            nl = .13 + (1 - l) * .95 if l > .5 else .95 - .75 * l
        else:
            if l > .5:
                nl = SURFACE[0] + (1 - l) * .95
            else:
                nl = .95 - .75 * l
        return hx(*from_hls(.6, nl, .18 if nl < .5 else .14), a)
    # coloured
    if l >= .84:                                         # pale tints (badge / pill / row fills)
        if kind == 'text':
            return hx(r, g, b, a)
        nl = .17 + (1 - l) * .45 if kind == 'bg' else .26 + (1 - l) * .5
        return hx(*from_hls(h, nl, min(s, .5)), a)
    if l <= .45 and kind in ('text', 'line'):            # deep text colours -> lighter
        return hx(*from_hls(h, .70 if kind == 'text' else .45, min(1, s * 1.05)), a)
    if a < .3 and kind == 'bg':                          # coloured glows / tints with alpha
        return hx(r, g, b, min(.45, a * 1.6))
    return hx(r, g, b, a)


def kind_of(prop):
    if prop in ('color', 'fill', 'stroke', 'caret-color', 'text-decoration', 'text-decoration-color', 'accent-color'):
        return 'text'
    if prop.startswith('border') or prop.startswith('outline') or prop == 'column-rule':
        return 'line'
    if prop in ('box-shadow', 'text-shadow'):
        return 'shadow'
    return 'bg'


def map_value(val, prop):
    k = kind_of(prop)

    def hex_sub(m):
        t = m.group(1)
        if len(t) in (3, 4):
            t = ''.join(c * 2 for c in t)
        r, g, b = (int(t[i:i + 2], 16) for i in (0, 2, 4))
        a = int(t[6:8], 16) / 255 if len(t) == 8 else 1
        return mapc(r, g, b, a, k)

    def rgba_sub(m):
        a = float(m.group(4)) if m.group(4) is not None else 1
        return mapc(float(m.group(1)), float(m.group(2)), float(m.group(3)), a, k)

    def named_sub(m):
        return mapc(*((255, 255, 255) if m.group(1) == 'white' else (0, 0, 0)), 1, k)

    v = HEX.sub(hex_sub, val)
    v = RGBA.sub(rgba_sub, v)
    return NAMED.sub(named_sub, v)


def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)


def split_blocks(css):
    """Yield (prelude, body) for top-level blocks; nested @media bodies are returned whole."""
    i, n = 0, len(css)
    while i < n:
        j = css.find('{', i)
        if j < 0:
            return
        prelude = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {'{': 1, '}': -1}.get(css[k], 0)
            k += 1
        yield prelude, css[j + 1:k - 1]
        i = k


def decls(body):
    out, depth, cur = [], 0, ''
    for ch in body:                                       # split on ; outside parentheses
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ';' and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    out.append(cur)
    res = []
    for d in out:
        if ':' not in d:
            continue
        p, v = d.split(':', 1)
        res.append((p.strip(), v.strip()))
    return res


def prefix(sel):
    parts = []
    for s in re.split(r',(?![^(]*\))', sel):
        s = s.strip()
        if s.startswith(':root'):
            parts.append(P + s[5:])
        elif s.startswith('html'):
            parts.append(P + s[4:])
        elif s.startswith('body'):
            parts.append(P + ' ' + s)
        else:
            parts.append(P + ' ' + s)
    return ','.join(parts)


def rules(css, keyframes):
    out = []
    for pre, body in split_blocks(css):
        if pre.startswith('@media') or pre.startswith('@supports'):
            inner = rules(body, keyframes)
            if inner:
                out.append(f'{pre}{{\n{inner}\n}}')
            continue
        if pre.startswith('@keyframes'):
            name = pre.split()[1]
            frames = []
            for fp, fb in split_blocks(body):
                ds = [(p, map_value(v, p)) for p, v in decls(fb)]
                frames.append(f'{fp}{{' + ';'.join(f'{p}:{v}' for p, v in ds) + '}')
            if any(HEX.search(body) or RGBA.search(body) for _ in [0]):
                keyframes[name] = name + '-dk'
                out.append(f'@keyframes {name}-dk{{' + ''.join(frames) + '}')
            continue
        if pre.startswith('@'):
            continue
        keep = []
        for p, v in decls(body):
            if COLOR_PROPS.match(p) or p in ('animation', 'animation-name'):
                if p in ('animation', 'animation-name'):
                    if not any(re.search(rf'(?<![\w-]){re.escape(k)}(?![\w-])', v) for k in keyframes):
                        continue
                    for k, nk in keyframes.items():
                        v = re.sub(rf'(?<![\w-]){re.escape(k)}(?![\w-])', nk, v)
                    keep.append((p, v))
                    continue
                if not p.startswith('--'):
                    keep.append((p, map_value(v, p)))
        if keep:
            out.append(prefix(pre) + '{' + ';'.join(f'{p}:{v}' for p, v in keep) + '}')
    return '\n'.join(out)


def main():
    css = strip_comments(SRC.read_text(encoding='utf-8'))
    keyframes = {}
    # first pass collects keyframe names that need dark copies, second pass rewrites animations
    rules(css, keyframes)
    body = rules(css, keyframes)
    head = ('/* GENERATED by tools/make_dark.py from styles.css - do not edit by hand.\n'
            '   Hand-tuned dark fixes go in dark-extra.css. */\n')
    OUT.write_text(head + body + '\n', encoding='utf-8')
    print('wrote', OUT, len(body.splitlines()), 'rules')


if __name__ == '__main__':
    sys.exit(main())
