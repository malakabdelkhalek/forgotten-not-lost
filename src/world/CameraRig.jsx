// Cinematic camera (owner: Youssef, WP3).
// Moves between poses along a gentle arc with slow-in / slow-out easing. The view direction turns
// like a head (yaw along the shortest way + pitch), so 90° and 180° turns feel natural; the field of
// view eases too. When idle, a barely visible "breathing" drift.
// Reduced motion (store setting or OS preference) => instant cuts, no drift.
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { useCamera } from './cameraStore.js'

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const v = (arr) => new Vector3(...arr)

/** {yaw, pitch, dist} of the vector from `from` to `to`. */
function aim(from, to) {
  const d = to.clone().sub(from)
  const dist = d.length() || 1
  return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / dist), dist }
}
const shortestAngle = (a, b) => {
  let x = b - a
  while (x > Math.PI) x -= 2 * Math.PI
  while (x < -Math.PI) x += 2 * Math.PI
  return x
}

export default function CameraRig({ reducedMotion }) {
  const { camera } = useThree()
  const pose = useCamera((s) => s.pose)
  const snapToken = useCamera((s) => s.snapToken)
  const arrival = useCamera((s) => s.arrival)

  const lookAt = useRef(v(pose.target))
  const anim = useRef(null)
  const clock = useRef(0)
  const first = useRef(true)

  // First frame + every new room: jump to the start pose; the glide below then brings us in.
  useEffect(() => {
    const start = first.current ? pose : arrival
    first.current = false
    if (!start) return
    camera.position.copy(v(start.position))
    lookAt.current.copy(v(start.target))
    camera.fov = start.fov
    camera.updateProjectionMatrix()
    camera.lookAt(lookAt.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapToken, camera])

  // New destination => start a move from wherever the camera is now.
  useEffect(() => {
    const from = camera.position.clone()
    const to = v(pose.position)
    const a0 = aim(from, lookAt.current)
    const a1 = aim(to, v(pose.target))
    const dYaw = shortestAngle(a0.yaw, a1.yaw)
    const dist = from.distanceTo(to)
    const turn = Math.abs(dYaw) + Math.abs(a1.pitch - a0.pitch)
    if (reducedMotion || (dist < 0.001 && turn < 0.001)) {
      camera.position.copy(to)
      lookAt.current.copy(v(pose.target))
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
      camera.lookAt(lookAt.current)
      anim.current = null
      return
    }
    // Arc: control point slightly above the midpoint => a soft crane move instead of a straight slide.
    const control = from.clone().lerp(to, 0.5).add(new Vector3(0, Math.min(0.35, 0.08 * dist), 0))
    anim.current = {
      from, to, control, a0, a1, dYaw,
      fromFov: camera.fov, toFov: pose.fov,
      t: 0, duration: Math.min(2.4, Math.max(1.15, 0.85 + dist * 0.14 + turn * 0.35)),
    }
  }, [pose, snapToken, reducedMotion, camera])

  useFrame((_, delta) => {
    const a = anim.current
    clock.current += delta
    if (a) {
      a.t = Math.min(1, a.t + Math.min(delta, 0.05) / a.duration)
      const k = easeInOutCubic(a.t)
      // Quadratic Bézier: (1-k)²·P0 + 2(1-k)k·C + k²·P1
      camera.position.copy(a.from).multiplyScalar((1 - k) * (1 - k))
        .add(a.control.clone().multiplyScalar(2 * (1 - k) * k))
        .add(a.to.clone().multiplyScalar(k * k))
      const yaw = a.a0.yaw + a.dYaw * k
      const pitch = a.a0.pitch + (a.a1.pitch - a.a0.pitch) * k
      const d = a.a0.dist + (a.a1.dist - a.a0.dist) * k
      lookAt.current.set(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch) * d,
        camera.position.y + Math.sin(pitch) * d,
        camera.position.z + Math.cos(yaw) * Math.cos(pitch) * d,
      )
      camera.fov = a.fromFov + (a.toFov - a.fromFov) * k
      camera.updateProjectionMatrix()
      if (a.t >= 1) anim.current = null
    } else if (!reducedMotion) {
      // Idle "breathing": a few millimetres, enough to feel alive, not enough to distract.
      const t = clock.current
      camera.position.x += Math.sin(t * 0.35) * 0.0005
      camera.position.y += Math.sin(t * 0.5) * 0.0003
    }
    camera.lookAt(lookAt.current)
  })

  return null
}
