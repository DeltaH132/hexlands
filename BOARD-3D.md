# Hexlands 3D branch

Run `npm ci` and `npm start` on the 3D branch, then visit http://localhost:3000.
The Node server serves the pinned Three.js module locally. A static file server will
only support the fallback unless it also supplies /board3d/three.js.

## Playing

- Choose **2D** or **3D** during play. The button names the view you can switch to.
  The preference is local to each browser. Without WebGL 2 the SVG remains playable.
- Drag left or right to orbit in the opposite direction, or up to tilt toward the side. Scroll or press + and − to zoom. Drag while zoomed to pan opposite the horizontal drag and with the vertical drag.
  Shift-drag orbits while zoomed. Press ⟲ to refit the table.
- New pieces settle into place and moving ships and game figures travel between spaces.
  Reduced motion skips those transitions.

## Maintaining parity

The normal client always renders the original SVG and handles all input. The last
three lines in drawBoard load public/board3d/view.js. The renderer consumes the same
player view and has no game actions, networking or rules of its own. It projects
the original targets, port labels, numbers and effects over the meshes. All
other interface elements stay in their original layers. The one server route
exposes only the pinned module file. Keep UI work on main.

Refresh 3D from the current 2D branch on request. This does not deploy main.

```sh
git fetch origin
git switch 3D
git merge origin/main
npm ci
node --test
npm start
```

Check placement in both views, then push with `git push origin 3D`. If drawBoard
moves during a future refactor, preserve the upstream implementation and reattach
the optional hook after it updates the SVG. Verify changes to viewBox, tokens,
ports or legal-target selectors in both modes. The browser never fetches executable
source from a moving remote branch.
