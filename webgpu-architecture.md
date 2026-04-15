# WebGPU Architecture

## Short Version

Yes. This is still WebGPU powered.

If you want the file level map for the volumetric system. read `volumetric-clouds-reference.md` first.

The current cloud path is not a fake CPU render.

It is not a fallback canvas trick.

It is not the old preview mesh driving the final image.

The active path uses WebGPU through Three.js `WebGPURenderer` and GPU storage textures.

## What Is Actually Running On The GPU

### Pass 1. 3D Noise Generation

At startup we generate a `32 x 32 x 64` storage 3D texture.

Each compute thread writes one voxel.

This texture stores the base cloud shaping noise.

### Pass 2. 3D Cloud Shape SDF

At startup we generate a `128 x 128 x 64` storage 3D texture for cloud shape.

This is a signed distance field.

It stores the large cloud body shape before high frequency noise carving.

### Pass 3. Per Frame Cloud March

Every frame we dispatch a compute pass at half resolution.

Each thread handles one pixel.

That pass.

1. Builds the camera ray.
2. Intersects the cloud bounds.
3. Marches forward with stable fixed steps through the cloud bounds.
4. Uses the SDF and 3D noise to shape extinction at each sample.
5. Marches toward the light for shadowing.
6. Accumulates scattering and transmittance.
7. Writes the result into a storage texture.

### Pass 4. Fullscreen Composite

A fullscreen quad reads the march output texture.

Then it composites clouds over the sky.

This is the correct place for the final `sky * transmittance + scattering` step.

## Why This Is Better Than The Old Preview Path

The old path rendered a `CloudVolume` mesh directly.

That was useful for fast exploration.

But it had hard limits.

### Problem 1. Wrong Mental Model

A cloud is not really a transparent object with a nice alpha.

The marcher should produce light transport data first.

That means scattering and transmittance.

The fullscreen composite should decide how clouds and sky combine.

### Problem 2. Harder To Extend

The mesh preview path makes future features awkward.

Especially.

1. Temporal reprojection.
2. History textures.
3. Reusing previous frame cloud data.
4. More advanced post work on the cloud buffer.

The compute output texture path is a much better base for those.

### Problem 3. It Encourages Bad Tuning

If the pipeline shape is wrong then lighting tweaks become fake progress.

You can spend a lot of time tuning colors and still never get the real look.

That is exactly what happened during the dark muddy phase.

## Why WebGPU Is A Better Fit For This Project

This project wants the AAA style direction.

That means we should prefer the architecture that scales toward heavier rendering ideas.

WebGPU helps here.

### 1. Compute First Design

Clouds are a natural compute problem.

We want arbitrary read and write access to textures.

We want per frame buffers.

We want history.

We want half resolution cloud buffers.

We want later experiments like checkerboard updates and reprojection.

Compute fits that directly.

### 2. Storage Textures

The current renderer already uses storage textures for.

1. The 3D noise field.
2. The 3D SDF field.
3. The half resolution march output.

That is a strong foundation.

### 3. Better Path For Future Optimizations

With the compute path in place we can later add.

1. Blue noise integration.
2. Temporal accumulation.
3. Reprojection.
4. Smarter empty space skipping once the stable path is locked in.
5. Resolution scaling.

Those are much more natural here than in the old preview mesh path.

## Important Clarification

This does not mean every single line is raw WGSL right now.

The current implementation uses Three.js TSL on top of WebGPU.

That still counts as WebGPU.

The compute passes run on the WebGPU backend.

The storage textures are WebGPU storage resources.

The ray march is happening in a GPU compute dispatch.

So the important part is true.

The active rendering path is GPU compute driven and WebGPU based.

## What We Gained

We now have.

1. Real GPU generated cloud data.
2. Real GPU marching every frame.
3. Real separation between march output and fullscreen composite.
4. A clean place to keep pushing toward the Simondev level look.

That is why this route is better.

Not because it sounds cooler.

Because it is the architecture that can keep growing without betraying the goal.
