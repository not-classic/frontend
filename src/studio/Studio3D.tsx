import { ContactShadows, Decal, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import type { Mannequin } from '@/lib/api/studio'
import { STUDIO_BACKDROP } from './constants'
import type { Textures } from './DesignTextures'

/**
 * Vue 3D rotative du Custom Studio (EF-26). La composition 2D (designs seuls) est projetée sur le vêtement
 * par « decal » : face projetée depuis l'avant, dos depuis l'arrière.
 *
 * Repère : le cadre du mockup 2D (1000 × 1200 px) devient un rectangle de 1 × 1,2 unité centré sur l'origine,
 * donc une zone d'impression tombe au même endroit en 2D et en 3D.
 */
export interface Model3d {
  modelUrl: string
  fabricMaterial?: string
  decal: { front: { position: number[]; scale: number[] }; back: { position: number[]; scale: number[] } }
  cameraDistance: number
}

interface Props {
  garmentCode: string
  colorHex: string
  mannequin: Mannequin
  textures: Textures | null
  model3d?: Model3d | null
  fallback: ReactNode
}

type Vec3 = [number, number, number]
/** Boîtes de projection : chacune ne couvre qu'une moitié du vêtement (face ou dos). */
const FRONT_DECAL: { position: Vec3; rotation: Vec3; scale: Vec3 } = { position: [0, 0, 0.25], rotation: [0, 0, 0], scale: [1, 1.2, 0.5] }
const BACK_DECAL: { position: Vec3; rotation: Vec3; scale: Vec3 } = { position: [0, 0, -0.25], rotation: [0, Math.PI, 0], scale: [1, 1.2, 0.5] }

export default function Studio3D({ garmentCode, colorHex, mannequin, textures, model3d, fallback }: Props) {
  const [interacted, setInteracted] = useState(false)
  const front = useDataTexture(textures?.front)
  const back = useDataTexture(textures?.back)
  const distance = model3d?.cameraDistance ?? 2.6

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 0.05, distance], fov: 32 }}
      fallback={fallback}
      gl={{ antialias: true, preserveDrawingBuffer: false }}
      onPointerDown={() => setInteracted(true)}
    >
      <color attach="background" args={[STUDIO_BACKDROP]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[2.5, 3, 4]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2, -3]} intensity={1.1} />
      {/* Éclairage « studio photo » généré localement (aucun HDR téléchargé) */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.5} position={[0, 2.5, 3]} scale={[5, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-3, 1, 0]} rotation-y={Math.PI / 2} scale={[3, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[3, 1, 0]} rotation-y={-Math.PI / 2} scale={[3, 3, 1]} />
        <Lightformer form="ring" intensity={0.8} position={[0, 3, -3]} scale={2} />
      </Environment>
      <Suspense fallback={null}>
        {model3d ? (
          <ImportedGarment model={model3d} colorHex={colorHex} front={front} back={back} />
        ) : (
          <ProceduralGarment code={garmentCode} colorHex={colorHex} mannequin={mannequin} front={front} back={back} />
        )}
      </Suspense>
      <ContactShadows position={[0, -0.66, 0]} opacity={0.45} scale={3} blur={2.4} far={1.2} />
      <OrbitControls
        enablePan={false}
        enableDamping
        minDistance={1.3}
        maxDistance={distance * 1.6}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.7}
        autoRotate={!interacted}
        autoRotateSpeed={1.4}
      />
    </Canvas>
  )
}

/** Texture à partir d'une data URL PNG, libérée quand elle change. */
function useDataTexture(url: string | undefined): THREE.Texture | null {
  const texture = useMemo(() => {
    if (!url) return null
    const t = new THREE.TextureLoader().load(url)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [url])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

/** Tissu : matériau physique mat avec reflet satiné (sheen) — rendu proche du coton. */
function useFabric(colorHex: string) {
  const material = useMemo(() => new THREE.MeshPhysicalMaterial({ roughness: 0.9, sheen: 0.5, sheenRoughness: 0.8, envMapIntensity: 0.7 }), [])
  useEffect(() => {
    // Reflet satiné dans la teinte du tissu (un reflet blanc fait virer le noir au gris)
    material.color.set(colorHex)
    material.sheenColor.set(colorHex).lerp(new THREE.Color('#ffffff'), 0.18)
  }, [material, colorHex])
  useEffect(() => () => material.dispose(), [material])
  return material
}

function Decals({ front, back }: { front: THREE.Texture | null; back: THREE.Texture | null }) {
  return (
    <>
      {front && <Decal {...FRONT_DECAL} map={front} polygonOffsetFactor={-10} depthTest />}
      {back && <Decal {...BACK_DECAL} map={back} polygonOffsetFactor={-10} depthTest />}
    </>
  )
}

/**
 * drei place un decal dans le repère LOCAL du maillage parent : pour une manche décalée et inclinée,
 * on ramène la boîte de projection « face » (définie dans le repère du buste) dans le repère de la manche.
 */
function SleeveFrontDecal({ texture, meshPosition, tiltZ }: { texture: THREE.Texture | null; meshPosition: Vec3; tiltZ: number }) {
  if (!texture) return null
  const local = new THREE.Vector3(...FRONT_DECAL.position)
    .sub(new THREE.Vector3(...meshPosition))
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), -tiltZ)
  return <Decal position={[local.x, local.y, local.z]} rotation={[0, 0, -tiltZ]} scale={FRONT_DECAL.scale} map={texture} polygonOffsetFactor={-10} depthTest />
}

// ---------- Modèle procédural (démonstration, tant qu'aucun GLB n'est importé) ----------

const BODY = {
  MALE: { shoulder: 0.245, chest: 0.235, waist: 0.228, hem: 0.235, neck: 0.062, head: 0.075 },
  FEMALE: { shoulder: 0.225, chest: 0.215, waist: 0.185, hem: 0.21, neck: 0.055, head: 0.068 },
}
const HEM: Record<string, number> = { TSHIRT: 0.8, POLO: 0.79, HOODIE: 0.83 }
/** Ordonnée du cadre mockup (0 en haut, 1 en bas) → Y du monde 3D. */
const Y = (fy: number) => 0.6 - fy * 1.2
const DEPTH = 0.55

function ProceduralGarment({ code, colorHex, mannequin, front, back }: {
  code: string; colorHex: string; mannequin: Mannequin; front: THREE.Texture | null; back: THREE.Texture | null
}) {
  const b = BODY[mannequin]
  const hem = HEM[code] ?? 0.8
  const longSleeves = code === 'HOODIE'
  const fabric = useFabric(colorHex)
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9a9a96', roughness: 0.55, metalness: 0.05 }), [])
  useEffect(() => () => skin.dispose(), [skin])

  // Profil du buste (rayon, hauteur), du bas vers l'encolure, tourné puis aplati en profondeur
  const torso = useMemo(() => {
    const pts = [
      [b.hem, Y(hem)], [b.hem * 1.0, Y(hem - 0.06)], [b.waist, Y(0.58)], [b.chest, Y(0.4)], [b.chest, Y(0.335)],
      [b.shoulder * 0.98, Y(0.26)], [b.shoulder * 0.82, Y(0.222)], [b.neck + 0.04, Y(0.2)], [b.neck, Y(0.19)],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    return new THREE.LatheGeometry(pts, 64)
  }, [b, hem])
  useEffect(() => () => torso.dispose(), [torso])

  const sx = b.shoulder
  const sleeves = longSleeves
    ? { length: 0.54, center: Y(0.5), x: sx + 0.014, tilt: 0.07, rTop: 0.074, rBottom: 0.052 }
    : { length: 0.17, center: Y(0.3), x: sx + 0.055, tilt: 0.62, rTop: 0.078, rBottom: 0.066 }

  return (
    <group position={[0, -0.02, 0]}>
      {/* Mannequin : tête, cou, bras */}
      <mesh material={skin} position={[0, Y(0.035 + b.head * 1.1), 0]} scale={[1, 1.22, 1]} castShadow>
        <sphereGeometry args={[b.head * 1.1, 48, 48]} />
      </mesh>
      <mesh material={skin} position={[0, Y(0.165), 0]} castShadow>
        <cylinderGeometry args={[b.neck * 0.68, b.neck * 0.75, 0.1, 32]} />
      </mesh>
      {[1, -1].map((side) => (
        <group key={side}>
          {!longSleeves && (
            <mesh material={skin} position={[side * (sx + 0.085), Y(0.55), 0]} rotation={[0, 0, side * 0.06]} castShadow>
              <cylinderGeometry args={[0.042, 0.034, 0.44, 24]} />
            </mesh>
          )}
          <mesh material={skin} position={[side * (sx + (longSleeves ? 0.07 : 0.1)), Y(0.78), 0.01]} scale={[0.8, 1.25, 0.6]} castShadow>
            <sphereGeometry args={[0.04, 24, 24]} />
          </mesh>
        </group>
      ))}

      {/* Vêtement : buste + manches, avec designs projetés */}
      <mesh geometry={torso} material={fabric} scale={[1, 1, DEPTH]} castShadow receiveShadow>
        <Decals front={front} back={back} />
      </mesh>
      {[1, -1].map((side) => {
        const position: Vec3 = [side * sleeves.x, sleeves.center - 0.02, 0]
        const tilt = side * sleeves.tilt
        return (
          <mesh key={`sleeve-${side}`} material={fabric} position={position} rotation={[0, 0, tilt]} castShadow>
            <cylinderGeometry args={[sleeves.rTop, sleeves.rBottom, sleeves.length, 32, 1, true]} />
            {/* Zones « manche » : en vue de face uniquement */}
            <SleeveFrontDecal texture={front} meshPosition={[position[0], position[1] + 0.02, 0]} tiltZ={tilt} />
          </mesh>
        )
      })}

      {/* Détails par vêtement */}
      {code === 'POLO' && (
        <mesh material={fabric} position={[0, Y(0.195), 0]} rotation={[Math.PI / 2.3, 0, 0]} scale={[1, 1, DEPTH * 1.4]}>
          <torusGeometry args={[b.neck + 0.018, 0.016, 16, 48]} />
        </mesh>
      )}
      {code === 'HOODIE' && (
        <>
          <mesh material={fabric} position={[0, Y(0.2), -0.01]} rotation={[Math.PI / 2.2, 0, 0]} scale={[1.05, 1, DEPTH * 1.6]} castShadow>
            <torusGeometry args={[b.neck + 0.045, 0.034, 20, 48]} />
          </mesh>
          <mesh material={fabric} position={[0, Y(0.28), -b.chest * DEPTH - 0.01]} scale={[0.15, 0.13, 0.035]} castShadow>
            <sphereGeometry args={[1, 32, 32]} />
          </mesh>
        </>
      )}
    </group>
  )
}

// ---------- Modèle importé (GLB fourni par un modeleur 3D) ----------

function ImportedGarment({ model, colorHex, front, back }: { model: Model3d; colorHex: string; front: THREE.Texture | null; back: THREE.Texture | null }) {
  const gltf = useGLTF(model.modelUrl)
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene])
  const fabricMeshes = useMemo(() => {
    const meshes: THREE.Mesh[] = []
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.castShadow = true
      o.receiveShadow = true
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
