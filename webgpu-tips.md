# WebGPU / Three.js TSL Tips

Patterns and gotchas specifically relevant for this cloud renderer. Extracted from the WebGPU Three.js TSL skill reference.

## Imports

Always import Three.js from the WebGPU path:

```ts
import * as THREE from 'three/webgpu'
import { Fn, uniform, vec3, float, instanceIndex } from 'three/tsl'
```

Never mix `three` and `three/webgpu` imports. Pick one.

## Renderer Init

Must await init before any compute or render calls:

```ts
const renderer = new THREE.WebGPURenderer({ antialias: false })
await renderer.init() // CRITICAL: must await this
```

## Compute Shaders

Basic pattern:

```ts
const computeShader = Fn(() => {
  const position = positions.element(instanceIndex)
  position.x.addAssign(0.01)
})().compute(count)

renderer.compute(computeShader)
```

With workgroups:

```ts
const compute = Fn(() => {
  // shader body
})().compute(totalThreads, [8, 8]) // workgroup size
```

## wgslFn for Heavy Math

When the math is complex (our noise, SDF, and march code), use raw WGSL:

```ts
import { wgslFn, float, vec3 } from 'three/tsl'

const myFunction = wgslFn(`
  fn my_function(p: vec3<f32>, scale: f32) -> f32 {
    return length(p) * scale;
  }
`)

// Call it from TSL
const result = myFunction(someVec3, float(2.0))
```

This keeps shader code readable. No `.add().mul().sub()` chains.

## Variable Mutability Gotcha

TSL intercepts property assignment on nodes but NOT JavaScript variable reassignment:

```ts
// WORKS: property assignment
const result = vec3(position)
result.y = limit // TSL intercepts this

// BROKEN: variable reassignment
let value = buffer.element(index).toFloat()
value = value.add(1.0) // JS reassignment, TSL can't track

// FIX: use .toVar()
const value = buffer.element(index).toFloat().toVar()
value.assign(value.add(1.0)) // .assign() works
```

## Conditionals

Use `select()` for simple inline conditionals:

```ts
const newValue = select(
  condition,
  trueValue,  // if true
  falseValue  // if false
)
```

Use `If` for complex branches with side effects:

```ts
If(condition, () => {
  element.assign(newValue)
}).Else(() => {
  element.assign(otherValue)
})
```

## Loops

```ts
Loop(10, ({ i }) => {
  // i goes 0..9
})

Loop({ start: int(0), end: int(count), type: 'int' }, ({ i }) => {
  // ranged loop
})

// Early exit
Loop(100, ({ i }) => {
  If(shouldStop, () => Break())
})
```

## Uniforms

```ts
import { uniform } from 'three/tsl'
import * as THREE from 'three/webgpu'

const myFloat = uniform(0.5)
const myVec3 = uniform(new THREE.Vector3(1, 2, 3))

// Update at runtime
myFloat.value = 0.8
myVec3.value.set(4, 5, 6)
```

Auto-updating:

```ts
const animatedValue = uniform(0).onFrameUpdate((frame) => {
  return Math.sin(frame.time)
})
```

## Storage Buffers

```ts
import { instancedArray, instanceIndex } from 'three/tsl'

const positions = instancedArray(count, 'vec3')
const element = positions.element(instanceIndex)

// Read
const x = element.x

// Write
element.assign(vec3(0, 0, 0))
element.x.assign(1.0)
element.addAssign(velocity)
```

## Workgroup Synchronization

```ts
import { workgroupBarrier, storageBarrier } from 'three/tsl'

// Only syncs threads within the SAME workgroup
workgroupBarrier()

// Atomics for cross-workgroup coordination
import { atomicAdd, atomicMax } from 'three/tsl'
atomicAdd(counter.element(0), 1)
```

## Compute Builtins

```ts
import { globalId, localId, workgroupId, numWorkgroups } from 'three/tsl'

// globalId: unique across all workgroups
// localId: within the workgroup
// workgroupId: which workgroup
```

## 3D Textures

```ts
const data = new Uint8Array(width * height * depth * 4)
const texture = new THREE.Data3DTexture(data, width, height, depth)
texture.format = THREE.RGBAFormat
texture.type = THREE.UnsignedByteType
texture.minFilter = THREE.LinearFilter
texture.magFilter = THREE.LinearFilter
texture.wrapS = THREE.RepeatWrapping
texture.wrapT = THREE.RepeatWrapping
texture.wrapR = THREE.RepeatWrapping
texture.needsUpdate = true
```

For writing from compute, use storage textures with `textureStore`.

## Post-Processing

Three.js r183+ renamed PostProcessing to RenderPipeline:

```ts
const renderPipeline = new THREE.RenderPipeline(renderer)
const scenePass = pass(scene, camera)
renderPipeline.outputNode = scenePass.getTextureNode('output')

// In animation loop
renderPipeline.render() // NOT renderer.render()
```

## Fullscreen Quad Pattern

```ts
const camera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 1000)
camera.position.set(0, 0, 1)

const geometry = new THREE.PlaneGeometry(1, 1)
const material = new THREE.MeshBasicNodeMaterial()
material.colorNode = myCustomColorNode

const quad = new THREE.Mesh(geometry, material)
quad.position.set(0.5, 0.5, 0)
scene.add(quad)
```

## Device Limits

Default maxBufferSize is 256 MiB. Request more if needed:

```ts
const renderer = new THREE.WebGPURenderer({
  requiredLimits: {
    maxBufferSize: 1024 * 1024 * 1024, // 1 GiB
  },
})
```

Our 3D textures are small (32x32x64x4 = 256KB, 128x128x32x4 = 2MB), so defaults are fine.

## Key Math Functions Available in TSL

```ts
import {
  abs, sign, floor, ceil, fract, min, max, clamp,
  sin, cos, pow, exp, log, sqrt,
  mix, step, smoothstep,
  length, distance, dot, cross, normalize,
  screenUV, screenSize, time, deltaTime
} from 'three/tsl'
```

## Things to Watch Out For

1. `await renderer.init()` before ANY compute or render call.
2. Never reassign TSL variables. Use `.assign()` or `.toVar()`.
3. `workgroupBarrier()` only syncs within one workgroup, not across all.
4. Uniform updates use `.value` property, not direct assignment to the uniform.
5. `Discard()` only works in fragment shaders, not compute.
6. Three.js r183 renamed PostProcessing to RenderPipeline.
