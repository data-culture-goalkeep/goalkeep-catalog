#!/usr/bin/env python3
"""Builds index.html from src/page.html by inlining the files named in /*@include name*/ markers."""
import re, pathlib
root = pathlib.Path(__file__).parent
page = (root / 'src/page.html').read_text()
out = re.sub(r'/\*@include ([\w.-]+)\*/', lambda m: (root / 'src' / m.group(1)).read_text().strip(), page)
(root / 'index.html').write_text(out)
print('index.html', len(out), 'bytes')
