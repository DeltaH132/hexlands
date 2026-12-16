# Spectate and Explore checks

Headless Google Chrome with SwiftShader rendered the local board3d scene in a test page using a two-seat engine snapshot with sample cities and settlements, daylight and clear weather. The fixture wired the graphics select to the scene's quality and sync calls. It advanced flight time in 50 ms steps between screenshots so software rendering speed would not determine the viewpoint. The world animations ran on their own clock. Separate runs can have different randomized maps.

The file prefix gives the viewport width. Desktop is 1440×900 and portrait is 390×844, both at DPR 1.

* Read spectate-1-0 through spectate-1-3 in order for Medium at 2, 8, 12 and 17 seconds.
* Continue with spectate-4-0 through spectate-4-3 for the same flight after switching the modal picker to Ultra+ at 17 seconds. The camera continued from the caravan toward the harbor and lighthouse.
* Read intro-4-0 through intro-4-2 for a separate Ultra+ launch at 2, 8 and 12 seconds.
* Compare walk-0 and walk-4 for Explore at Low and Ultra+ from the same site.

A separate DPR 2 browser check switched both open modes through Low, Medium, High, Ultra, Ultra+ and back to Low. Renderer pixel ratios were 1, 1.25, 1.75, 2, 2 and 1. Shadows were disabled only at Low. The dialog selector stayed connected throughout.

These checks exercise the scene and modal directly. Live multiplayer handoffs, GPU frame pacing, all weather combinations and every possible moving prop intersection remain unverified. The height survey runs on entry and mesh rebuilds. Decorative animations can move beyond the sampled footprint between surveys.

The sequences predate the concurrent ocean fog merge. The four fog-390 frames repeat the two tier changes after integrating the horizon shader from main.
