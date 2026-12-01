#!/usr/bin/env python3
"""Re-inline the split tree back into a single standalone HTML file.

Usage:  python3 build.py [output.html]
Default output: dist/MAIN_health_index_webmap.html
"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'MAIN_health_index_webmap.html')

html = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()


def read(rel):
    return io.open(os.path.join(ROOT, rel), encoding='utf-8').read().rstrip('\n')


def sub_css(m):
    return '<style>\n%s\n</style>' % read(m.group(1))


def sub_js(m):
    attrs = m.group(2) or ''
    return '<script%s>\n%s\n</script>' % (attrs, read(m.group(1)))


html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', sub_css, html)
html = re.sub(r'<script src="([^"]+)"([^>]*)></script>', sub_js, html)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
io.open(OUT, 'w', encoding='utf-8').write(html)
print('wrote %s (%d bytes)' % (OUT, os.path.getsize(OUT)))
