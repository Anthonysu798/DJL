# DJL Remote motion

Run `bun run --cwd apps/web remote:studio` from the repository root, then open `http://localhost:5910/DJLRemote`.

`RemoteScene` is the design source: 840 × 350, 30 fps, 270 frames (9 seconds). Dispersed dots assemble into the existing DJL logo, the logo moves between the iPhone and Mac, and the response appears on both screens. The dot mask is sampled from `public/djl-logo.png`; the device artwork is vector geometry.

Settings does not run Remotion. `src/components/settings/remote/RemoteMotionPlayer.tsx` draws a simpler version of the scene once (the logo scales in rather than assembling from dots) and animates whole layers with CSS (`remoteSettings.css`, transform and opacity only, on the same 9-second timeline), so the loop runs on the compositor and changes no DOM. It pauses when offscreen, hidden or paused by the user. Reduced-motion users get a static device illustration. Change the keyframes there when the composition's timing changes. Screen contents are illustrative, not live task or connection data.

No rendered video is required by the desktop app. Keep `remotion` and `@remotion/cli` (Studio only) pinned to matching versions.
