# What is vendored here

Everything is in `on-demand/`, which the build copies but does not put on the
service worker's list. The page imports it when a picture has credentials.

| file | what it is |
|---|---|
| `c2pa.js` | `pkg/c2pa.js` of `@contentauth/c2pa-wasm` 0.15.5, unmodified |
| `c2pa-wasm.js` | `pkg/c2pa_bg.wasm` of the same package, gzipped, in base64 |
| `LICENSE` | the package's licence, MIT, Copyright 2025 Adobe |
| `trust-lists.js` | the C2PA Trust List and the C2PA TSA Trust List |

The library is <https://github.com/contentauth/c2pa-js>, a build of
<https://github.com/contentauth/c2pa-rs>. The package's integrity on npm is
`sha512-pU9S7dO74pTVZzJclxgSU2DRWwn6d/bwgkVJwwfiE2Qkhvo9Z+5DF2TzNXKyMGwu4MLFkT/95ryw4uKN/tjd9Q==`.

The lists are by the Coalition for Content Provenance and Authenticity, from
<https://github.com/c2pa-org/conformance-public>, commit
`3d7c5ee75a083a4f63d5e78e6e63c5a055415967`, under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were changed:
the lines naming each certificate's subject are left out. This site is not
connected with the C2PA or approved by it.

To pack a newer version, unpack the npm package, download the two `.pem` files
from `trust-list/`, and run

    python scripts/vendor_c2pa.py <package folder> <folder with the lists> <date>

then change the version, the integrity and the commit above.
