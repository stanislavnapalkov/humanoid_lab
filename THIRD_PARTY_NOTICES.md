# Third-party notices

HUMANOID//LAB includes code from the projects below. Each is used under the licence shown, and each licence notice is reproduced here in full as that licence requires.

## teardown

- Source: https://github.com/elvarofficial/teardown
- Used for: the 3D teardown simulator (`teardown/kage-vn-1.js`, `teardown/kage-vn-1.html`), shown on the home page. The simulator was built with the teardown kit and adapted for this site (the KAGE VN-1 model, the site's colours and header, the phone layout).
- Licence file: `teardown/LICENSE-teardown.txt`

```
MIT License

Copyright (c) 2026 elvarofficial
Copyright (c) 2026 whaleyxbt

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## three.js

- Source: https://github.com/mrdoob/three.js
- Used for: 3D rendering, bundled inside `teardown/kage-vn-1.js`.
- Licence file: `teardown/LICENSE-three.txt`

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## KAGE VN-1 3D model (our own)

- Files: `teardown/kage.glb` (the model the page loads), built by `teardown/model/build_kage.py` with Blender's Python module (`pip install bpy`), textures in `teardown/model/tex/`.
- Made for this site and covered by this repository's own MIT License. Blender is GPL software, but models you make with it are yours; the GPL does not apply to them.
- The look follows the general mecha-anatomy style (black armour plates, chrome spine and ribs, white structural parts, cables). Every shape was modelled from scratch; no other artist's design, logo, lettering or image is copied or included. Reference pictures used as mood were not added to this repository.

## Figure AI

KAGE VN-1 is an independent 3D model and is not affiliated with or endorsed by Figure AI. The numbers it is built to (height, weight, speed, battery, charging, sensors) come from Figure AI's published specs at https://www.figure.ai. "Figure" and "Figure 03" are names of Figure AI.
