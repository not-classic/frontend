import { useGLTF } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { forwardRef, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Mannequin } from '@/lib/api/studio'
import { createFabric } from './fabric'
import { bodyUrl, FRAMES, garmentUrl, gltfArgs } from './models'

export interface MannequinModelProps {
  garmentCode: string
  mannequin: Mannequin
  colorHex: string
  front?: THREE.Texture | null
  back?: THREE.Texture | null
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void
  onPointerMove?: (e: ThreeEvent<PointerEvent>) => void
}

/** Mannequin habillé : corps (peau, pantalon, baskets) + vêtement teinté et imprimé. */
export const MannequinModel = forwardRef<THREE.Group, MannequinModelProps>(function MannequinModel(props, ref) {
  const { colorHex, front = null, back = null } = props
  const group = useRef<THREE.Group>(null)
  useImperativeHandle(ref, () => group.current!, [])
  const invalidate = useThree((s) => s.invalidate)
  // Valeurs différées : l'ancienne pièce reste affichée pendant le téléchargement de la nouvelle
  const mannequin = useDeferredValue(props.mannequin)
  const garmentCode = useDeferredValue(props.garmentCode)
  const body = useGLTF(...gltfArgs(bodyUrl(mannequin)))
  const garment = useGLTF(...gltfArgs(garmentUrl(garmentCode, mannequin)))

  const fabric = useMemo(() => createFabric(FRAMES[mannequin]), [mannequin])
  useEffect(() => () => fabric.dispose(), [fabric])

  const bodyScene = useMemo(() => {
    const scene = body.scene.clone(true)
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return
      if (o.material.name !== 'skin') return
      // Peau façon mannequin de vitrine : satinée, reflets doux
      o.material = new THREE.MeshPhysicalMaterial({ color: '#4b342a', roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.45, vertexColors: true })
    })
    return scene
  }, [body.scene])

  const garmentScene = useMemo(() => {
    const scene = garment.scene.clone(true)
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if ((o.material as THREE.Material).name !== 'fabric') return
      o.material = fabric.material
      o.onBeforeRender = () => {
        if (group.current) fabric.follow(group.current)
      }
    })
    return scene
  }, [garment.scene, fabric])

  useEffect(() => {
    fabric.setColor(colorHex)
    invalidate()
  }, [fabric, colorHex, invalidate])
  useEffect(() => {
    fabric.setPrints(front, back)
    invalidate()
  }, [fabric, front, back, invalidate])

  return (
    <group ref={group}>
      <primitive object={bodyScene} />
      <primitive object={garmentScene} onPointerDown={props.onPointerDown} onPointerMove={props.onPointerMove} />
    </group>
  )
})
