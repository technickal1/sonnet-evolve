# Vendored libraries

All three are MIT licensed. They are committed files; the game never loads anything from a CDN.

| File | Package | Version | Notes |
|---|---|---|---|
| `three.module.js`, `three.core.js` | three | 0.187.0 | `build/` of the npm package. WebGLRenderer only. |
| `BufferGeometryUtils.js` | three | 0.187.0 | `examples/jsm/utils/` of the same package (imports `three` through the import map). |
| `peerjs.min.js` | peerjs | 1.5.5 | `dist/peerjs.min.js`, classic script that defines `window.Peer`. |
| `qrcode.js` | qrcode-generator | 2.0.4 | `dist/qrcode.js`, classic script that defines `window.qrcode`. The words "QR Code" are a registered trademark of DENSO WAVE INCORPORATED. |

## three.js

The MIT License. Copyright © 2010-2026 three.js authors.

## PeerJS

Copyright (c) 2015 Michelle Bu and Eric Zhang, http://peerjs.com. The MIT License.

## qrcode-generator

Copyright (c) 2009 Kazuhiko Arase, http://www.d-project.com/. The MIT License.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
