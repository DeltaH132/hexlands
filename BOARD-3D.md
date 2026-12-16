# Hexlands 3D branch

Run `npm ci` and `npm start` on the 3D branch, then visit http://localhost:3000.
The Node server serves the pinned Three.js module locally. A static file server will
only support the fallback unless it also supplies /board3d/three.js.

## Playing

- Choose **2D** or **3D** during play. The button names the view you can switch to.
  The preference is local to each browser. Without WebGL 2 the SVG remains playable.
- Drag left or right to orbit in the opposite direction, or up to tilt toward the side. Scroll or press + and − to zoom. When zoomed in, the board follows your mouse or finger as you drag.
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

## Island scenery

The game menu offers four graphics levels in 3D. Low keeps a static ocean
between actions. Medium adds the rocky coast, lighthouse, waterfall and
animated workers, mills and sheep. High adds more vegetation, birds, reef
lighting and wind. Ultra increases pixel density and the animation budget.
Medium is the touch default and High is the desktop default. The setting
stays in local browser storage. Reduced motion stops the ambient loop.

The decorative islands sit beyond the last playable vertices. They have no
settlement slots, ports or score. Harvest workers, raid ships and the victory
orbit follow the normal player view. No event sends a new game action.

The independent Render service follows 3D. Its rooms and storage are separate
from the original main service. Start and join a match at the same hostname.

## Geometry efficiency

Skip faces underground or inside another mesh, including bottom caps on grounded
parts. Keep any lip you can see from a low angle. Batch or instance repeated
details and check triangles and calls in `renderer.info.render` on a busy board
when adding models.
