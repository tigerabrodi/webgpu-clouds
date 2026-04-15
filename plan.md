# WebGPU Volumetric Clouds: Implementation Plan

## Reference Implementation

The reference cloud renderer lives at `/Users/tigerabrodi/Desktop/simondev-clouds`. It is a WebGL Three.js project with raw GLSL shaders. We are rebuilding this with WebGPU compute shaders via Three.js TSL (Three Shading Language).

Key files in the reference:

- `main.js`: Orchestration. Two texture generators (noise + SDF), main shader, composite shader, half-res render target.
- `shaders/fragment-shader.glsl`: The ray march. Phase functions, Beer-Powder lighting, two-phase stepping, blue noise dithering.
- `shaders/generator-shader.glsl`: Perlin-Worley 3D noise generation. Tileable FBM + Worley combined via remap.
- `shaders/sdf-generator-shader.glsl`: Cloud shape SDF field. Voronoi cells with sphere clusters.
- `shaders/noise.glsl`: Hash functions, Perlin noise, FBM, voronoi.
- `shaders/common.glsl`: SDF primitives, AABB intersection, tonemapping, utility math.
- `shaders/oklab.glsl`: Oklab color space conversion (used for perceptually linear blending).

## Architecture

Four passes. Three compute, one fragment.

### Pass 1: Perlin-Worley Noise Texture (compute, runs once)

**What**: Generate a 32x32x64 3D RGBA texture.

**How the reference did it**: Rendered 64 slices as 2D fullscreen quads, read each back to CPU with `readRenderTargetPixels`, packed into `Data3DTexture`, re-uploaded. Slow. CPU roundtrip per slice.

**How we do it**: One compute dispatch. Each thread writes one voxel to a 3D storage texture. No CPU involvement. Dispatch `(4, 4, 16)` workgroups of `(8, 8, 4)` threads = 32x32x64 total.

**The noise math** (port from `generator-shader.glsl`):

1. 3D Worley noise at multiple frequencies (2x, 8x, 16x cell counts), combined as FBM with weights 0.625 / 0.25 / 0.125.
2. Tileable 3D Perlin FBM (8 octaves, 0.5 persistence, 2.0 lacunarity). Tiling via `mod` in the hash function.
3. Final value: `remap(perlinFBM, 0, 1, worleyFBM, 1)`. This carves Worley cell structure into the smooth Perlin base.

The R channel stores the combined Perlin-Worley. The G channel stores a detail variant (Perlin-Worley remapped by low-frequency Worley FBM) used for fine detail carving at close range.

**WGSL approach**: Use `wgslFn` for the noise math. The nested voronoi loops and FBM octaves are too verbose in TSL's method chaining style. Raw WGSL keeps it readable. Use `textureStore` to write directly to the 3D storage texture.

### Pass 2: SDF Cloud Field (compute, runs once)

**What**: Generate a 128x128x32 3D RGBA texture representing cloud shapes.

**How the reference did it**: Same slice-by-slice render + readback pattern. 32 slices.

**How we do it**: One compute dispatch. `(16, 16, 8)` workgroups of `(8, 8, 4)` threads = 128x128x32 total.

**The SDF math** (port from `sdf-generator-shader.glsl`):

Each voxel gets a cloud density value computed via:
1. A voronoi grid with cells of varying density.
2. Each active cell contains a cluster: one large sphere, 32 medium spheres (radius 30-40), 32 small spheres (radius 10-20), all unioned with `min()`.
3. Some cells are randomly empty (hash cutoff).
4. Multiple layers at different scales for variety.

The output value represents how much "cloud stuff" is at that position. Used by the marcher to know where clouds are before doing expensive noise sampling.

### Pass 3: Ray March (compute, runs every frame)

**What**: March rays through the cloud volume. Output a half-resolution 2D texture with scattering (RGB) and transmittance (A).

**Why compute instead of fragment**: We want the path to temporal reprojection. Compute can read/write storage textures freely. We can later add a previous-frame texture and reproject 3/4 of pixels instead of marching them.

**Output resolution**: `(screenWidth * 0.5, screenHeight * 0.5)`. Clouds are soft, half res barely noticeable, cuts pixel count 4x.

**The march** (port from `fragment-shader.glsl`):

Each thread:

1. Compute ray origin and direction from pixel coordinates (manual camera matrix, like the reference).
2. Intersect ray with cloud AABB. Miss = early out.
3. **Two-phase stepping**:
   - Large steps: use SDF value as step size (sphere tracing). Jump safely through empty space.
   - When SDF < threshold: switch to fine steps (large step / 16). Set a countdown of 16 fine steps.
   - If fine step hits cloud (SDF < 0): reset countdown, compute density.
   - When countdown expires without cloud hit: back to sphere tracing.
4. At each density sample with extinction > 0.01:
   - Secondary march toward light (12 steps). Accumulate density along light ray.
   - Compute light energy: `multipleOctaveScattering(lightDensity, mu)` for Beer's law with multi-scatter.
   - Compute powder: `1 - exp(-lightDensity * 2 * EXTINCTION_MULT)`.
   - Combine: `beers * mix(2*powder, 1, remap(mu, -1, 1, 0, 1))`.
   - Phase function: `dualHenyeyGreenstein(0.3, mu)` with 70/30 forward/backward mix.
   - Accumulate: `scattering += transmittance * integScatt`, `transmittance *= exp(-extinction * step * EXTINCTION_MULT)`.
5. Early exit when `length(transmittance) < 0.01`.

**Blue noise dithering**: Sample a blue noise texture, offset by `fract(blueNoise + frame%32 * GOLDEN_RATIO)`. This gives each pixel a different march start offset that cycles through 32 positions over time. Eliminates banding from fixed step sizes.

**Key constants**:
- `EXTINCTION_MULT = vec3(0.8, 0.8, 1.0)`: Blue absorbs less, warm tint in thick clouds.
- `CLOUD_LIGHT_MULTIPLIER = 50.0`: High multiplier because clouds are mostly transparent.
- `AMBIENT_STRENGTH = 0.1`: Fills shadows so clouds aren't pure black on unlit side.
- `CLOUD_FALLOFF = 25.0`: How quickly density builds inside the SDF surface.
- `CLOUD_BASE_STRENGTH = 0.8, CLOUD_DETAIL_STRENGTH = 0.2`: Noise carving weights.

### Pass 4: Composite (fragment, runs every frame)

**What**: Fullscreen quad. Read cloud texture, render sky, tonemap.

**How**: Standard TSL `MeshBasicNodeMaterial` on a `PlaneGeometry` covering the screen.

The composite:
1. Sky gradient: pale blue at horizon, deep blue at zenith. Smoothstep-based.
2. Sun glow: inverse distance from view-light dot product. Two exponential terms for core + halo.
3. Cloud blend: `sky * transmittance + scattering * CLOUD_EXPOSURE`.
4. ACES tonemapping (the standard film curve).
5. Vignette: darken edges.
6. Gamma: `pow(color, 1/2.2)`.

## Design Decisions

**wgslFn over TSL chaining for heavy math**: The noise, SDF, and march code have hundreds of arithmetic operations, nested loops, and conditionals. Writing `a.add(b).mul(c).sub(d)` for every line would be unreadable and unmaintainable. Raw WGSL via `wgslFn` keeps the shader code looking like shader code. TSL handles the infrastructure: uniform binding, texture creation, dispatch orchestration.

**Compute over fragment for ray march**: Fragment shaders can't read/write storage textures in the same pass. Compute can. This opens the door to temporal reprojection later (read previous frame, write current frame). Also, compute avoids wasted GPU lanes on pixels that miss the cloud AABB entirely.

**Half resolution**: The reference did this too. Clouds are inherently soft. The 4x pixel reduction is massive for a shader that does up to 128 outer steps with 12 light steps each.

**TDD with pure math mirrors**: The noise functions, SDF primitives, phase functions, and Beer's law are pure math. We write TypeScript versions and test them with vitest. The WGSL mirrors the same logic. This catches math bugs before they become "why does my cloud look wrong" debugging sessions.

**Oklab color space**: The reference blends in Oklab for perceptually linear color mixing. The sky gradient and cloud color accumulation look more natural. We keep this.

## Implementation Order

1. Pure math functions in TypeScript + tests (SDF, phase functions, Beer's law, remap)
2. WGSL noise functions + compute dispatch for 3D noise texture
3. WGSL SDF functions + compute dispatch for cloud field
4. Composite pass (sky gradient + tonemapping, no clouds yet, verify rendering works)
5. WGSL ray march + compute dispatch, wire everything together
6. Blue noise texture loading + temporal dithering
7. Parameter tuning (density, falloff, light direction, exposure)
8. Temporal reprojection (stretch goal)
