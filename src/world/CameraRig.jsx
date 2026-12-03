// Cinematic camera (owner: Youssef, WP3).
// Glides between poses along a gentle arc with slow-in / slow-out easing, eases the look target
// and the field of view, and adds a barely visible "breathing" drift when idle.
// prefers-reduced-motion (store setting) => instant cuts, no drift.
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { useCamera } from './cameraStore.js'

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const v = (arr) => new Vector3(...arr)

export default function CameraRig({ reducedMotion }) {
  const { camera } = useThree()
  const pose = useCamera((s) => s.pose)
  const snapToken = useCamera((s) => s.snapToken)
  const arrival = useCamera((s) => s.arrival)

  const lookAt = useRef(v(pose.target))
  const anim = useRef(null)
  const clock = useRef(0)

  // Snap (new room): jump to the arrival pose, the glide below then brings us in.
  useEffect(() => {
    if (!snapToken || !arrival) return
    camera.position.copy(v(arrival.position))
    lookAt.current.copy(v(arrival.target))
    camera.fov = arrival.fov
    camera.updateProjectionMatrix()
  }, [snapToken, arrival, camera])

  // New destination => start a glide from wherever the camera is now.
  useEffect(() => {
    const from = camera.position.clone()
    const to = v(pose.position)
    const fromLook = lookAt.current.clone()
    const toLook = v(pose.target)
    const dist = from.distanceTo(to) + fromLook.distanceTo(toLook) * 0.5
    if (reducedMotion || dist < 0.001) {
      camera.position.copy(to)
      lookAt.current.copy(toLook)
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
      camera.lookAt(lookAt.current)
      anim.current = null
      return
    }
    // Arc: control point above the midpoint, slightly pulled back => a soft crane move.
    const mid = from.clone().lerp(to, 0.5)
    const control = mid.add(new Vector3(0, Math.min(0.6, 0.12 * dist), Math.min(0.8, 0.1 * dist)))
    anim.current = {
      from, to, control, fromLook, toLook,
      fromFov: camera.fov, toFov: pose.fov,
      t: 0, duration: Math.min(2.2, Math.max(1.1, 0.9 + dist * 0.16)),
    }
  }, [pose, snapToken, reducedMotion, camera])

  useFrame((_, delta) => {
    const a = anim.current
    clock.current += delta
    if (a) {
      a.t = Math.min(1, a.t + delta / a.duration)
      const k = easeInOutCubic(a.t)
      // Quadratic Bézier: (1-k)²·P0 + 2(1-k)k·C + k²·P1
      const p = a.from.clone().multiplyScalar((1 - k) * (1 - k))
        .add(a.control.clone().multiplyScalar(2 * (1 - k) * k))
        .add(a.to.clone().multiplyScalar(k * k))
      camera.position.copy(p)
      lookAt.current.lerpVectors(a.fromLook, a.toLook, k)
      camera.fov = a.fromFov + (a.toFov - a.fromFov) * k
      camera.updateProjectionMatrix()
      if (a.t >= 1) anim.current = null
    } else if (!reducedMotion) {
      // Idle "breathing": a few millimetres, enough to feel alive, not enough to distract.
      const t = clock.current
      camera.position.x += Math.sin(t * 0.35) * 0.0006
      camera.position.y += Math.sin(t * 0.5) * 0.0004
    }
    camera.lookAt(lookAt.current)
  })

  return null
}
