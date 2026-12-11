import { ContactShadows, Decal, OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import * as THREE from 'three'
import type { Mannequin, View, Zone } from '@/lib/api/studio'
import { STUDIO_BACKDROP } from './constants'
import type { Textures } from './DesignTextures'
import { printTexture } from './mannequin/fabric'
import { MannequinModel } from './mannequin/MannequinModel'
import { bodyUrl, FRAMES, garmentUrl, gltfArgs, toFrame, zoneAt } from './mannequin/models'
import { StudioLights } from './mannequin/StudioLights'
import type { EditablePlacement } from './studioStore'

/**
 * Vue 3D du Custom Studio (EF-26) : mannequin rotatif portant la création. On fait tourner le mannequin en glissant
 * le fond, et on déplace un design en le glissant directement sur le vêtement.
 */
export interface Model3d {
  modelUrl: string
  fabricMaterial?: string
  decal: { front: { position: number[]; scale: number[] }; back: { position: number[]; scale: number[] } }
  cameraDistance: number
}

/** Angle demandé par un bouton ; `nonce` permet de redemander le même angle. */
export interface AngleRequest {
  angle: number
  nonce: number
}

interface Props {
  garmentCode: string
  colorHex: string
  mannequin: Mannequin
  textures: Textures | null
  /** Modèle importé en back-office : remplace le mannequin intégré pour ce vêtement. */
  model3d?: Model3d | null
  fallback: ReactNode
  zones: Zone[]
  placements: Record<string, EditablePlacement>
  fullBody: boolean
  spinning: boolean
  request: AngleRequest | null
  onInteract: () => void
  /** Le visiteur a tourné le mannequin : face ou dos désormais visible. */
  onFacing: (view: View) => void
  onSelectZone: (code: string) => void
  onMove: (zoneCode: string, offsetX: number, offsetY: number) => void
}

type Vec3 = [number, number, number]
type Controls = ComponentRef<typeof OrbitControls>

export default function Studio3D(props: Props) {
  const { garmentCode, mannequin, textures, model3d, fallback, spinning } = props
  const front = usePrint(textures?.front)
  const back = usePrint(textures?.back)
  const [grabbing, setGrabbing] = useState(false)
  /** Nombre de prises en main de la caméra par le visiteur : chacune annule le mouvement automatique en cours. */
  const [takeovers, setTakeovers] = useState(0)

  // L'autre mannequin est téléchargé d'avance : passer d'homme à femme est immédiat
  useEffect(() => {
    if (model3d) return
    const t = window.setTimeout(() => {
      const other = mannequin === 'MALE' ? 'FEMALE' : 'MALE'
      useGLTF.preload(...gltfArgs(bodyUrl(other)))
      useGLTF.preload(...gltfArgs(garmentUrl(garmentCode, other)))
    }, 1500)
    return () => window.clearTimeout(t)
  }, [garmentCode, mannequin, model3d])

  const frame = FRAMES[mannequin]
  const closeUp = { y: frame.top - frame.height * 0.47, distance: frame.height * 2.05 }
  const full = { y: (frame.top + frame.ground) / 2, distance: (frame.top - frame.ground) * 1.95 }
  const shot = model3d ? { y: 0, distance: model3d.cameraDistance } : props.fullBody ? full : closeUp

  return (
    <Canvas
      // Aucun rendu quand rien ne bouge : batterie et ventilateur épargnés
      frameloop={spinning ? 'always' : 'demand'}
      dpr={[1, 2]}
      camera={{ position: [0, shot.y, shot.distance], fov: 30, near: 0.1, far: 20 }}
      fallback={fallback}
      onPointerDown={props.onInteract}
      className="touch-none"
      style={{ cursor: grabbing ? 'grabbing' : 'grab' }}
    >
      <color attach="background" args={[STUDIO_BACKDROP]} />
      <StudioLights />
      <Suspense fallback={null}>
        {model3d ? (
          <ImportedGarment model={model3d} colorHex={props.colorHex} front={front} back={back} />
        ) : (
          <DressedMannequin {...props} front={front} back={back} onGrab={setGrabbing} />
        )}
      </Suspense>
      {!model3d && <ContactShadows key={`${mannequin}-${garmentCode}`} frames={30} position={[0, frame.ground, 0]} opacity={0.55} scale={2.6} blur={2.2} far={0.9} resolution={512} />}
      <OrbitControls
        makeDefault
        enabled={!grabbing}
        onStart={() => setTakeovers((n) => n + 1)}
        enablePan={false}
        enableDamping
        minDistance={frame.height * 0.9}
        maxDistance={full.distance * 1.15}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.85}
        autoRotate={spinning}
        autoRotateSpeed={2.2}
      />
      <CameraRig takeovers={takeovers} y={shot.y} distance={shot.distance} request={props.request} spinning={spinning} onFacing={props.onFacing} />
    </Canvas>
  )
}

/** Texture liée à un canvas ; libérée quand le canvas change. */
function usePrint(canvas: HTMLCanvasElement | undefined): THREE.Texture | null {
  const texture = useMemo(() => (canvas ? printTexture(canvas) : null), [canvas])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

/** Cadrage (gros plan / en pied) et angles : la caméra glisse vers sa cible, puis rend la main au visiteur. */
function CameraRig({ takeovers, y, distance, request, spinning, onFacing }: {
  takeovers: number; y: number; distance: number; request: AngleRequest | null; spinning: boolean; onFacing: (view: View) => void
}) {
  const invalidate = useThree((s) => s.invalidate)
  const goal = useRef<{ y: number; distance?: number; angle?: number } | null>({ y })
  const facing = useRef<View>('FRONT')
  const reduce = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useEffect(() => {
    goal.current = { ...goal.current, y, distance }
    invalidate()
  }, [y, distance, invalidate])
  useEffect(() => {
    if (!request) return
    goal.current = { y, ...goal.current, angle: request.angle }
    invalidate()
    // `y` ne doit pas relancer une rotation déjà demandée
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, invalidate])
  useEffect(() => {
    if (takeovers > 0) goal.current = null
  }, [takeovers])

  useFrame((state, delta) => {
    const c = state.controls as Controls | null
    if (!c) return
    const g = goal.current
    if (g) {
      const k = reduce ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * 6)
      let rest = Math.abs(g.y - c.target.y)
      const offset = new THREE.Spherical().setFromVector3(c.object.position.clone().sub(c.target))
      c.target.y += (g.y - c.target.y) * k
      if (g.distance !== undefined) {
        rest += Math.abs(g.distance - offset.radius)
        offset.radius += (g.distance - offset.radius) * k
      }
      if (g.angle !== undefined) {
        const turn = Math.atan2(Math.sin(g.angle - offset.theta), Math.cos(g.angle - offset.theta))
        rest += Math.abs(turn)
        offset.theta += turn * k
      }
      c.object.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(offset))
      c.update()
      if (rest < 0.004) goal.current = null
      invalidate()
    }
    if (spinning) return
    const view: View = Math.abs(c.getAzimuthalAngle()) < Math.PI / 2 ? 'FRONT' : 'BACK'
    if (view !== facing.current) {
      facing.current = view
      onFacing(view)
    }
  })
  return null
}

/** Mannequin intégré : clic sur une zone pour la choisir, glisser sur un design pour le déplacer. */
function DressedMannequin({ garmentCode, colorHex, mannequin, zones, placements, onSelectZone, onMove, front, back, onGrab }: Props & {
  front: THREE.Texture | null; back: THREE.Texture | null; onGrab: (grabbing: boolean) => void
}) {
  const [drag, setDrag] = useState<{ zone: Zone; view: View; u: number; v: number; offsetX: number; offsetY: number } | null>(null)

  const locate = (e: ThreeEvent<PointerEvent>, forced?: View) => {
    const normalZ = e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld).z : 1
    const view: View = forced ?? (normalZ >= 0 ? 'FRONT' : 'BACK')
    return { view, ...toFrame(FRAMES[mannequin], view, e.point) }
  }
  const down = (e: ThreeEvent<PointerEvent>) => {
    const at = locate(e)
    const zone = zoneAt(zones, at.view, at.u, at.v)
    if (!zone) return
    onSelectZone(zone.code)
    const placed = placements[zone.code]
    if (!placed) return
    onGrab(true)
    setDrag({ zone, ...at, offsetX: placed.offsetX, offsetY: placed.offsetY })
  }
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!drag) return
    e.stopPropagation()
    const at = locate(e, drag.view)
    onMove(drag.zone.code, drag.offsetX + (at.u - drag.u) / drag.zone.width, drag.offsetY + (at.v - drag.v) / drag.zone.height)
  }

  // Le relâchement peut avoir lieu hors du vêtement, voire hors du canvas
  useEffect(() => {
    if (!drag) return
    const end = () => {
      setDrag(null)
      onGrab(false)
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
  }, [drag, onGrab])

  return (
    <MannequinModel garmentCode={garmentCode} mannequin={mannequin} colorHex={colorHex} front={front} back={back} onPointerDown={down} onPointerMove={drag ? move : undefined} />
  )
}

// ---------- Modèle importé en back-office (GLB fourni par un modeleur 3D) ----------

function ImportedGarment({ model, colorHex, front, back }: { model: Model3d; colorHex: string; front: THREE.Texture | null; back: THREE.Texture | null }) {
  const gltf = useGLTF(model.modelUrl)
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene])
  const fabricMeshes = useMemo(() => {
    const meshes: THREE.Mesh[] = []
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const materials = Array.isArray(o.material) ? o.material : [o.material]
      const isFabric = !model.fabricMaterial || materials.some((m: THREE.Material) => m.name === model.fabricMaterial)
      if (isFabric) meshes.push(o)
    })
    return meshes
  }, [scene, model.fabricMaterial])

  // Teinte du tissu (matériaux clonés : le modèle mis en cache n'est jamais modifié)
  useEffect(() => {
    fabricMeshes.forEach((mesh) => {
      const tint = (m: THREE.Material) => {
        const c = m.clone() as THREE.MeshStandardMaterial
        if ('color' in c) c.color = new THREE.Color(colorHex)
        return c
      }
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tint) : tint(mesh.material)
    })
  }, [fabricMeshes, colorHex])

  const fd = model.decal.front
  const bd = model.decal.back
  return (
    <group>
      <primitive object={scene} />
      {fabricMeshes.map((mesh) => (
        <group key={mesh.uuid}>
          {front && <Decal mesh={{ current: mesh }} position={fd.position as Vec3} scale={fd.scale as Vec3} map={front} polygonOffsetFactor={-10} />}
          {back && <Decal mesh={{ current: mesh }} position={bd.position as Vec3} rotation={[0, Math.PI, 0]} scale={bd.scale as Vec3} map={back} polygonOffsetFactor={-10} />}
        </group>
      ))}
    </group>
  )
}
