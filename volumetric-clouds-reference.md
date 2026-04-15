# Volumetric Clouds Reference

## Start Here

If you want the real volumetric cloud system without learning the whole app first. use these files.

1. `src/clouds/renderer.ts`. The top level orchestrator. It creates the WebGPU renderer. builds the cloud resources. updates uniforms. runs the compute march each frame. and exposes the debug handle.
2. `src/clouds/uniforms.ts`. The shared runtime inputs for time. resolution. light direction. density. and demo motion.
3. `src/clouds/compute/noise-generator.ts`. Startup compute pass that fills the 3D Perlin Worley noise texture.
4. `src/clouds/compute/sdf-generator.ts`. Startup compute pass that fills the 3D cloud shape SDF texture.
5. `src/clouds/compute/cloud-march.ts`. The main volumetric pass. This is where rays march through the cloud field with stable fixed steps. light energy is estimated. and scattering plus transmittance are written into the half resolution output texture.
6. `src/clouds/composite.ts`. Fullscreen composite. This applies the sky and combines it with the march output.
7. `src/clouds/shaders/demo-camera.ts`. Shared demo camera constants and projected layout helpers for tests.

If you only care about the volumetric render path. the list above is the shortest path.

## Scene Authoring Files

These files define what the cloud field looks like. but they are not the orchestration layer.

1. `src/clouds/shaders/cloud-shape.ts`. Shared TypeScript version of the big cloud body SDF. The compute SDF generator mirrors this logic.
2. `src/clouds/shaders/demo.ts`. Demo scene layout. cloud lanes. floating motion. sun motion. and pure helpers used by tests and debug tools.
3. `src/clouds/shaders/demo-camera.ts`. Pure camera and projected layout helpers for keeping the default scene readable.
4. `src/clouds/shaders/sdf.ts`. Shared SDF primitives and smooth union helpers used for TDD.

## Runtime Boundaries

The code is separated by responsibility.

1. `renderer.ts` owns lifecycle and per frame scheduling.
2. `uniforms.ts` owns the live knobs passed into GPU work.
3. `compute/noise-generator.ts` and `compute/sdf-generator.ts` own the startup volume data.
4. `compute/cloud-march.ts` owns volumetric rendering.
5. `composite.ts` owns the final screen image.
6. `shaders/demo.ts` owns scene placement and wrapped drift motion.
7. `shaders/demo-camera.ts` owns shared camera values and projected overlap checks.

That means you can replace the demo scene without touching the ray marcher. or swap the marcher without changing the UI shell.

## Useful Debug Entry Point

The browser debug handle is `window.__cloudsDebug`.

Useful fields from `getState()`.

1. `time`. Current renderer time.
2. `cloudDensity`. Current density scalar.
3. `demoMotion`. Current motion scalar.
4. `cloudCenters`. The current world space centers for each procedural cloud.
5. `soloCloudIndex`. Debug filter for isolating one cloud at a time.

That is the fastest zero context way to verify that clouds are moving and that the wrapped lane motion is doing what you expect.

## Minimal Mental Model

Think of the system in four layers.

1. Build static 3D data. noise and SDF.
2. March rays through the scene bounds every frame.
3. Composite the cloud result over the sky.
4. Drive the scene through a small debug and demo API.

If someone wants to lift the volumetric core into another app. they should start by copying the `src/clouds` folder pieces listed in `Start Here`. Then replace `shaders/demo.ts` with their own scene layout.
