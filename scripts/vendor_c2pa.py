"""Pack the C2PA library and trust lists for /content-credentials/.

    python scripts/vendor_c2pa.py <unpacked npm package> <folder with the .pem lists> <date of the lists>

No page here may fetch from its own site: `connect-src` names no origin of
ours, and the library is 9 MB of WebAssembly that is wanted by one picture in
many. A module load answers to `script-src` instead, so the binary is gzipped
and carried as text inside a module, and `src/verify.js` imports it when a
picture turns out to have credentials.

The same input gives the same bytes, so a reviewer can run this again on the
published package and compare.
"""

import base64
import gzip
import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'tools/content-credentials/vendor/on-demand'
CERTIFICATE = re.compile(r'-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----', re.S)


def certificates(path):
    """The certificates alone. The lines naming each subject are not PEM."""
    found = CERTIFICATE.findall(path.read_text(encoding='utf-8').replace('\r\n', '\n'))
    if not found:
        raise SystemExit(f'{path}: no certificates')
    return '\n'.join(found) + '\n'


def main(package, lists, date):
    package, lists = Path(package), Path(lists)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'c2pa.js').write_bytes((package / 'pkg/c2pa.js').read_bytes())
    (OUT / 'LICENSE').write_bytes((package / 'LICENSE').read_bytes())

    binary = gzip.compress((package / 'pkg/c2pa_bg.wasm').read_bytes(), 9, mtime=0)
    packed = base64.b64encode(binary).decode('ascii')
    (OUT / 'c2pa-wasm.js').write_bytes(
        f'// pkg/c2pa_bg.wasm, gzipped and in base64. See ../README.md.\nexport default "{packed}";\n'.encode())

    signers = certificates(lists / 'C2PA-TRUST-LIST.pem')
    clocks = certificates(lists / 'C2PA-TSA-TRUST-LIST.pem')
    (OUT / 'trust-lists.js').write_bytes((
        '// The C2PA Trust List and the C2PA TSA Trust List, from\n'
        '// https://github.com/c2pa-org/conformance-public (CC BY 4.0,\n'
        '// https://creativecommons.org/licenses/by/4.0/). Changed: only the\n'
        '// certificates are kept. See ../README.md.\n'
        f'export const listed = "{date}";\n'
        f'export const signers = `{signers}`;\n'
        f'export const clocks = `{clocks}`;\n').encode())


if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
