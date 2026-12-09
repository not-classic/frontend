import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { VIZ } from './vizTokens'

/**
 * Graphiques du tableau de bord (méthode dataviz) : surface sombre #1c1c1c, une seule teinte de série validée
 * (#338ced, contraste ≥ 3:1, voir PROGRESS.md), traits fins, grille discrète, survol avec infobulle,
 * vue tableau pour l'accessibilité. Le rouge NOT CLASSIC reste réservé à l'interface, jamais aux données.
 */

/** Largeur réelle du conteneur (graphiques responsives sans librairie). */
function useWidth<T extends HTMLElement>(): [RefObject<T>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref as RefObject<T>, width]
}

/** Maximum « rond » pour l'axe (1, 2, 2,5, 5 × 10^n) avec 4 graduations. */
function niceMax(value: number): number {
  if (value <= 0) return 4
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  const steps = [1, 2, 2.5, 5, 10]
  for (const s of steps) if (s * exp >= value) return s * exp
  return 10 * exp
}

/** Chiffre-clé animé (montée de 0 à la valeur), formaté par l'appelant. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (reduce) return
    const controls = animate(0, value, { duration: 1.4, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) })
    return () => controls.stop()
  }, [value, reduce])
  return <>{format(Math.round(reduce ? value : shown))}</>
}

interface Tip {
  x: number
  y: number
  content: ReactNode
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap border border-white/10 bg-[#111] px-3 py-2 text-xs shadow-lg"
      style={{ left: tip.x, top: tip.y - 12 }}
    >
      {tip.content}
    </div>
  )
}

export interface Point {
  day: string
  value: number
}

const H = 230
const M = { top: 16, right: 16, bottom: 28, left: 64 }

/** Évolution quotidienne : aire + ligne 2 px, repère vertical et point au survol. */
export function AreaChart({ data, format, formatAxis, label }: { data: Point[]; format: (n: number) => string; formatAxis: (n: number) => string; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const iw = Math.max(0, width - M.left - M.right)
  const ih = H - M.top - M.bottom
  const x = (i: number) => M.left + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v: number) => M.top + ih - (v / max) * ih
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ')
  const area = data.length ? `${line} L${x(data.length - 1)},${M.top + ih} L${x(0)},${M.top + ih} Z` : ''
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const labelIdx = data.length > 2 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : data.map((_, i) => i)

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - rect.left
    const i = Math.round(((px - M.left) / Math.max(1, iw)) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }
  const h = hover !== null ? data[hover] : undefined

  return (
    <figure>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={label} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="block touch-none">
            <defs>
              <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={VIZ.series} stopOpacity={0.35} />
                <stop offset="100%" stopColor={VIZ.series} stopOpacity={0} />
              </linearGradient>
            </defs>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={M.left} x2={M.left + iw} y1={y(v)} y2={y(v)} stroke={v === 0 ? VIZ.axis : VIZ.grid} strokeWidth={1} />
                <text x={M.left - 10} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={VIZ.inkSecondary}>
                  {formatAxis(v)}
                </text>
              </g>
            ))}
            {labelIdx.map((i) => (
              <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} fontSize={11} fill={VIZ.inkSecondary}>
                {shortDate(data[i]!.day)}
              </text>
            ))}
            <motion.path d={area} fill="url(#area-fill)" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.4 }} />
            <motion.path
              d={line}
              fill="none"
              stroke={VIZ.series}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            />
            {h && hover !== null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + ih} stroke={VIZ.inkSecondary} strokeWidth={1} />
                <circle cx={x(hover)} cy={y(h.value)} r={5} fill={VIZ.series} stroke={VIZ.surface} strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
        {h && hover !== null && (
          <Tooltip tip={{ x: x(hover), y: y(h.value), content: <><span className="text-[#9c9c9c]">{longDate(h.day)}</span><br /><strong>{format(h.value)}</strong></> }} />
        )}
      </div>
      <DataTable rows={data.map((d) => [longDate(d.day), format(d.value)])} headers={['Jour', label]} />
    </figure>
  )
}

/** Volumes quotidiens : colonnes ≤ 24 px, extrémité arrondie 4 px, assise carrée sur la ligne de base. */
export function ColumnChart({ data, format, label }: { data: Point[]; format: (n: number) => string; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const reduce = useReducedMotion()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const iw = Math.max(0, width - M.left - M.right)
  const ih = H - M.top - M.bottom
  const band = data.length ? iw / data.length : 0
  const bw = Math.max(2, Math.min(24, band - 2))
  const y = (v: number) => M.top + ih - (v / max) * ih
  const ticks = [0, 0.5, 1].map((f) => Math.round(f * max))
  const labelIdx = data.length > 2 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : data.map((_, i) => i)

  return (
    <figure>
      <div ref={ref} className="relative">
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={label} onPointerLeave={() => setHover(null)} className="block">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={M.left} x2={M.left + iw} y1={y(v)} y2={y(v)} stroke={v === 0 ? VIZ.axis : VIZ.grid} strokeWidth={1} />
                <text x={M.left - 10} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={VIZ.inkSecondary}>
                  {v}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = M.left + band * i + band / 2
              const top = y(d.value)
              const hgt = M.top + ih - top
              const r = Math.min(4, bw / 2, hgt)
              const x0 = cx - bw / 2
              const path = hgt <= 0 ? '' : `M${x0},${M.top + ih} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${M.top + ih} Z`
              return (
                <g key={d.day} onPointerEnter={() => setHover(i)}>
                  {/* Cible de survol plus large que la colonne */}
                  <rect x={M.left + band * i} y={M.top} width={band} height={ih} fill="transparent" />
                  {path && (
                    <motion.path
                      d={path}
                      fill={VIZ.series}
                      opacity={hover === null || hover === i ? 1 : 0.45}
                      style={{ transformOrigin: `${cx}px ${M.top + ih}px` }}
                      initial={reduce ? false : { scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.9, delay: reduce ? 0 : i * 0.015, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </g>
              )
            })}
            {labelIdx.map((i) => (
              <text key={i} x={M.left + band * i + band / 2} y={H - 8} textAnchor="middle" fontSize={11} fill={VIZ.inkSecondary}>
                {shortDate(data[i]!.day)}
              </text>
            ))}
          </svg>
        )}
        {hover !== null && data[hover] && (
          <Tooltip tip={{ x: M.left + band * hover + band / 2, y: y(data[hover]!.value), content: <><span className="text-[#9c9c9c]">{longDate(data[hover]!.day)}</span><br /><strong>{format(data[hover]!.value)}</strong></> }} />
        )}
      </div>
      <DataTable rows={data.map((d) => [longDate(d.day), format(d.value)])} headers={['Jour', label]} />
    </figure>
  )
}

/** Classement : barres horizontales d'une seule teinte, libellé à gauche, valeur en bout de barre. */
export function BarList({ items, format = (n) => String(n), empty }: { items: { label: string; value: number }[]; format?: (n: number) => string; empty: string }) {
  const reduce = useReducedMotion()
  if (items.length === 0) return <p className="py-6 text-sm text-[#9c9c9c]">{empty}</p>
  const max = Math.max(...items.map((i) => i.value), 1)
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={item.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-[#efefef]" title={item.label}>{item.label}</span>
          <span className="h-3 overflow-hidden">
            <motion.span
              className="block h-full rounded-r-[4px]"
              style={{ backgroundColor: VIZ.series, width: `${(item.value / max) * 100}%`, transformOrigin: 'left' }}
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            />
          </span>
          <span className="tabular-nums text-[#9c9c9c]">{format(item.value)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Vue tableau (accessibilité, lecture exacte des valeurs) repliée sous chaque graphique. */
function DataTable({ rows, headers }: { rows: string[][]; headers: string[] }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-[#9c9c9c] hover:text-[#efefef]">Voir les données</summary>
      <div className="mt-2 max-h-48 overflow-y-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>{headers.map((h) => <th key={h} scope="col" className="py-1 text-left font-semibold text-[#9c9c9c]">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]} className="border-t border-white/5">{r.map((c, i) => <td key={i} className="py-1 tabular-nums">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' })
}
