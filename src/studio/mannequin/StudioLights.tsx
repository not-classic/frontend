import { Environment, Lightformer } from '@react-three/drei'

/** Éclairage « studio photo » calculé localement (aucun HDR téléchargé) ; les ombres douces sont cuites dans les modèles. */
export function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[-2.2, 2.6, 3.4]} intensity={2.1} />
      <directionalLight position={[3, 1.2, 2]} intensity={0.6} />
      <directionalLight position={[2.4, 2.2, -3.2]} intensity={1.7} />
      <directionalLight position={[-3, 1.8, -2]} intensity={0.7} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2} position={[0, 3, 3]} scale={[5, 2, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[-3.5, 1, 0]} rotation-y={Math.PI / 2} scale={[3, 4, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[3.5, 1, 0]} rotation-y={-Math.PI / 2} scale={[3, 4, 1]} />
        <Lightformer form="rect" intensity={0.9} position={[0, 1.5, -4]} scale={[4, 3, 1]} />
      </Environment>
    </>
  )
}
