/**
 * The studio light every view of the character shares: soft room reflections, a warm key from
 * above and the side that casts soft shadows (hair on the forehead, nose, chin, collar), a
 * coloured rim from behind and a low pink fill.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function studio(renderer: THREE.WebGLRenderer, scene: THREE.Scene, shadowSize = 2048) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  scene.environment = env
  scene.environmentIntensity = 0.35
  scene.add(new THREE.HemisphereLight('#FFF4F2', '#463A66', 0.55))
  const key = new THREE.DirectionalLight('#FFE2CC', 2.8)
  key.position.set(1.6, 2.6, 2.0)
  key.castShadow = true
  key.shadow.mapSize.set(shadowSize, shadowSize)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.006
  key.shadow.radius = 3
  scene.add(key, key.target)
  const rim = new THREE.DirectionalLight('#A18AFF', 2.0)
  rim.position.set(-1.4, 1.6, -3)
  const fill = new THREE.DirectionalLight('#F498C3', 0.4)
  fill.position.set(-2, 0.5, 2)
  scene.add(rim, fill)
  return {
    env,
    key,
    rim,
    /** fits the key light's shadow to a character this tall standing at the origin */
    fit(height: number, from = 0) {
      const c = key.shadow.camera
      const top = height + 0.15
      key.target.position.set(0, (from + top) / 2, 0)
      key.position.copy(key.target.position).add(new THREE.Vector3(1.6, 2.6, 2.0).normalize().multiplyScalar(3))
      const half = (top - from) / 2 + 0.1
      c.left = -0.6
      c.right = 0.6
      c.top = half
      c.bottom = -half
      c.near = 0.5
      c.far = 6
      c.updateProjectionMatrix()
      key.target.updateMatrixWorld()
      key.updateMatrixWorld()
    },
    dispose() {
      env.dispose()
      key.shadow.map?.dispose()
    },
  }
}
