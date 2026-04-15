# Debugging Notes

## What Went Wrong First

The first working visual was not the real architecture from the plan.

It used a `CloudVolume` mesh preview.

That let us see density and lighting quickly.

But it also created the exact visual problem that showed up in the browser.

The cloud looked dark.

It looked muddy.

It looked like a volume stuffed inside a box instead of a real bright cloud in the sky.

## The Main False Start

The preview mesh path was the wrong place to stop.

Why.

1. It treated the cloud like a transparent object.
2. It did not behave like the Simondev style pipeline where the march produces scattering and transmittance first.
3. The final picture really needs `sky * transmittance + scattering`.
4. The preview path encouraged tuning the wrong thing.

That is why the cloud looked off even after lighting tweaks.

The architecture itself was fighting the look.

## The Real Fix

The renderer now follows the real pipeline shape.

1. Build the 3D Perlin Worley noise texture once on the GPU.
2. Build the 3D cloud shape SDF once on the GPU.
3. Run a half resolution cloud ray march every frame on the GPU.
4. Composite that result over the sky in a fullscreen pass.

That change matters more than any small color tweak.

## The Most Important Bug

The cloud SDF texture needed to store signed values.

That means negative values inside the cloud.

Without that sign the marcher cannot tell when it is actually inside the body.

I had the SDF compute pass writing into a storage texture without forcing float type.

That made the field behave like the sign information was gone.

Result.

The march skipped forever or behaved like there was no real cloud interior.

Once the SDF texture was forced to `FloatType` the cloud body came back immediately.

The same fix was applied to the noise texture and the half resolution march output so the whole pipeline stayed in float space.

## The Other Bug That Hid In The Controls

The density slider had a bad remap.

I gave density a non zero floor to keep the default cloud from disappearing during tuning.

That made `cloudDensity = 0` still show a cloud.

This was wrong.

It broke the meaning of the control.

Now zero really means off.

## Camera And Framing Trouble

After the real march came online the cloud was still framed badly.

The camera looked too far past the cloud.

That pushed the cloud toward the edge of the image and made it feel like a gray wall or a cropped blob.

The fix was not shader math.

It was framing.

I moved the camera origin and look target so the default shot reads as a cloud in the scene instead of a bad closeup.

## Shape Tuning

The first cluster layout left a detached puff on the side.

That made the shape feel accidental.

I tightened the lobe offsets so the cloud reads as one connected cluster with a stronger silhouette.

## The Seam Bug That Lasted The Longest

One bug looked like a simple scene layout problem at first.

A small upper cloud was overlapping the hero cloud on screen.

That overlap made the vertical band much easier to notice.

I fixed that part by spreading the cloud lane and adding a pure projected layout test.

But the deeper problem was still there.

The old SDF guided jump marcher could skip over cloud volume entirely.

That is why one cloud could show a hard rectangular slice. or disappear when isolated with `soloCloudIndex`.

The real fix was to replace that unstable jump logic with a stable fixed step march through the demo bounds.

The SDF still matters. but now it shapes density instead of controlling the big forward jumps.

That made the hero cloud stable and made solo cloud debug useful again.

## How I Verified Each Step

I used both tests and browser checks.

Pure math and composition checks.

1. Added tests for the cloud composite rule.
2. Added tests for the shared cloud SDF helper.

Browser checks.

1. Reloaded the page after each batch.
2. Cleared old console and page errors so only fresh failures mattered.
3. Verified the default frame visually.
4. Verified density `0`.
5. Verified density `1`.
6. Verified sun direction changes with `window.__cloudsDebug`.
7. Verified `soloCloudIndex` still renders a real single cloud after the marcher rewrite.

This mattered because the last bugs were visual pipeline bugs. Not just unit test bugs.

## What Still Needs Work

The current result is real and stable.

But it is still an early serious version. Not the final heroic version yet.

The next realism steps are.

1. Blue noise dithering for cleaner integration.
2. Better detail dropout and closer range detail shaping.
3. More advanced multi octave light tuning.
4. Temporal reprojection.
5. Better sky and exposure tuning against the cloud body.

The important part is this.

We are now pushing forward on the correct architecture.

The fixes from this point on improve the real system instead of polishing a dead end.
