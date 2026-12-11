# Pull every rule of HUMANOID//LAB's css/style.css that styles the header (.top, nav, .brand, .auth, the level chip,
# .who, .blink, .y), scope it to header.top, and write teardown/header.css. Run again whenever style.css changes,
# so the teardown page's header always matches the site's.
import re, tinycss2
import os
site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
src = open(site + 'css/style.css').read()
rules = tinycss2.parse_stylesheet(src, skip_comments=True, skip_whitespace=True)
KEEP = re.compile(r'(^|[\s>+~,(])(\.top\b|nav\b|\.brand\b|\.auth\b|\.chip\b|\.who\b|\.blink\b|\.y\b|\.linkbtn\b)')
KF = {}
def scope(sel):
    sel = sel.strip()
    if sel.startswith(':root'): return None
    if sel.startswith('.top'): return 'header.top' + sel[4:]
    return 'header.top ' + sel
def take(rule):
    sels = [s for s in tinycss2.serialize(rule.prelude).split(',')]
    kept = [scope(s) for s in sels if KEEP.search(' ' + s.strip())]
    kept = [k for k in kept if k]
    if not kept: return ''
    body = tinycss2.serialize(rule.content)
    for name in ('blink', 'grow', 'bump'):
        body = re.sub(r'\b' + name + r'\b', 'hl-' + name, body)
    return ','.join(kept) + '{' + body.strip() + '}'
out = []
root_vars = ''
for r in rules:
    if r.type == 'qualified-rule':
        p = tinycss2.serialize(r.prelude).strip()
        if p == ':root': root_vars = tinycss2.serialize(r.content).strip()
        t = take(r)
        if t: out.append(t)
    elif r.type == 'at-rule' and r.lower_at_keyword == 'media':
        inner = tinycss2.parse_rule_list(r.content, skip_comments=True, skip_whitespace=True)
        got = [take(x) for x in inner if x.type == 'qualified-rule']
        got = [g for g in got if g]
        if got: out.append('@media' + tinycss2.serialize(r.prelude) + '{' + ''.join(got) + '}')
    elif r.type == 'at-rule' and r.lower_at_keyword == 'keyframes':
        name = tinycss2.serialize(r.prelude).strip()
        if name in ('blink', 'grow', 'bump'):
            out.append('@keyframes hl-' + name + '{' + tinycss2.serialize(r.content).strip() + '}')
base = ('/* generated from css/style.css by extract_header_css.py: the site header, scoped to header.top */\n'
        'html{overflow-y:scroll!important;scrollbar-gutter:stable}\n'
        'header.top{' + root_vars + '}\n'
        'header.top{font-family:var(--sans);font-size:16px;line-height:1.6;color:var(--text);-webkit-font-smoothing:auto;font-variant-ligatures:normal;box-sizing:border-box}\n'
        'header.top *{box-sizing:border-box}\nheader.top a{color:var(--y)}\n')
fixed = '\n/* on the teardown page the header sits over the full-screen console */\nheader.top{position:fixed!important;left:0;right:0;top:0;z-index:20}\n'
open(site + 'teardown/header.css', 'w').write(base + '\n'.join(out) + fixed)
print(len(out), 'rules')
