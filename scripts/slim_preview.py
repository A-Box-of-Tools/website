#!/usr/bin/env python3
"""Make a preview small enough for Cloudflare Pages, which takes 20,000 files.

A tool's modules are the same bytes in every language, and the build writes
them beside every translated page. That is right for the live site, where each
page is a folder complete in itself, and it is half the files in a preview.

This works on a COPY of the build that only a preview is made from. It takes a
translation's `src/` folder away when it matches the English one byte for byte,
and writes a `_redirects` rule that answers for its address with the English
file and a 200. The address in the page does not change, nor what comes back
from it. The live site is served by GitHub Pages, which has no such file and no
such limit, and nothing here touches it.

Pages reads at most a hundred rules with a wildcard, so the largest folders go
first and the rest stay as they are.
"""

import argparse
import json
from pathlib import Path
import shutil
import sys

RULES = 100     # wildcard rules Pages reads from _redirects
LIMIT = 20_000  # files Pages takes in one deployment


def contents(folder):
    """Every file under a folder, by its place in it."""
    return {path.relative_to(folder).as_posix(): path.read_bytes()
            for path in sorted(folder.rglob('*')) if path.is_file()}


def slim(site, rules=RULES):
    """Takes repeated module folders out of `site`; returns how many files went."""
    if (site / '_redirects').exists():
        raise SystemExit(f'{site}/_redirects exists already, and this would replace it.')
    # The English pages are the ones a folder deep; a translation's are two.
    english = {}
    for folder in sorted(site.glob('*/src')):
        files = contents(folder)
        if files:
            english.setdefault(frozenset(files.items()), folder)
    repeats = []
    for folder in sorted(site.glob('*/*/src')):
        files = contents(folder)
        original = english.get(frozenset(files.items()))
        if original:
            repeats.append((-len(files), folder, original))
    repeats.sort()
    lines, gone = [], 0
    for size, folder, original in repeats[:rules]:
        shutil.rmtree(folder)
        gone -= size
        here, there = (item.relative_to(site).as_posix() for item in (folder, original))
        lines.append(f'/{here}/* /{there}/:splat 200\n')
    if lines:
        (site / '_redirects').write_text(''.join(lines), encoding='utf-8', newline='\n')
    return gone


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('site', type=Path, help='a copy of the build, which is changed in place')
    site = parser.parse_args().site
    gone = slim(site)
    left = sum(path.is_file() for path in site.rglob('*'))
    print(json.dumps({'removed': gone, 'files': left, 'limit': LIMIT}))
    if left > LIMIT:
        sys.exit(f'The preview still has {left} files and Pages takes {LIMIT}.')


if __name__ == '__main__':
    main()
