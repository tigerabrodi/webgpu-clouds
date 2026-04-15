import { uniform } from 'three/tsl'
import * as THREE from 'three/webgpu'
import type UniformNode from 'three/src/nodes/core/UniformNode.js'

export interface CloudUniforms {
  time: UniformNode<'float', number>
  frame: UniformNode<'float', number>
  resolution: UniformNode<'vec2', THREE.Vector2>
  lightDirection: UniformNode<'vec3', THREE.Vector3>
  cloudDensity: UniformNode<'float', number>
  demoMotion: UniformNode<'float', number>
  debugCloudIndex: UniformNode<'float', number>
  cloudSize: UniformNode<'vec3', THREE.Vector3>
}

export function createUniforms(width: number, height: number): CloudUniforms {
  return {
    time: uniform(0.0),
    frame: uniform(0),
    resolution: uniform(new THREE.Vector2(width, height)),
    lightDirection: uniform(new THREE.Vector3(-1.0, 0.0, 0.0).normalize()),
    cloudDensity: uniform(0.5),
    demoMotion: uniform(1.0),
    debugCloudIndex: uniform(-1.0),
    cloudSize: uniform(new THREE.Vector3(100, 100, 100)),
  }
}
