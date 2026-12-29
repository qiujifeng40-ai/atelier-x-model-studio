import type { Dimension, Filters, Sku } from '../types/index.ts'
import { ageDays, isoDay } from './format.ts'

export const dimensions: Record<Dimension, string> = {
  store: '店铺', category: '二级类目', priceBand: '价格带', launchBatch: '上新批次',
}
export const emptyFilters = (): Filters => ({ store: [], category: [], priceBand: [], launchBatch: [] })

export interface Totals {
  count: number
  exposure: number
  clicks: number
  orders: number | null
  gmv: number | null
  ctr: number | null
  cvr: number | null
  returnRate: number | null
}

export interface Cohort extends Totals {
  key: string
  strictCount: number
  kind: 'strict' | 'fallback' | 'insufficient'
  store: string
  category: string
  priceBand: string
  launchBatch: string
}

export interface Comparison {
  row: Sku
  cohort: Cohort
  ctr: number | null
  cvr: number | null
  premium: number | null
  cvrIndex: number | null
  returnDelta: number | null
  days: number
}

export interface Performance extends Totals {
  premium: number | null
  cvrIndex: number | null
  returnDelta: number | null
  matched: number
  comparisons: Comparison[]
}

export function ratio(value: number | null, base: number | null) {
  return value != null && base != null && base > 0 ? value / base : null
}
export function uplift(value: number | null, base: number | null) {
  const r = ratio(value, base)
  return r == null ? null : r - 1
}

function weighted<T>(items: T[], value: (item: T) => number | null, weight: (item: T) => number) {
  let numerator = 0, denominator = 0
  for (const item of items) {
    const v = value(item), w = weight(item)
    if (v != null && w > 0) {
      numerator += v * w
      denominator += w
    }
  }
  return ratio(numerator, denominator)
}

function optionalSum(rows: Sku[], field: 'orders' | 'gmv') {
  let sum: number | null = null
  for (const row of rows) {
    const v = row[field]
    if (v != null) sum = (sum ?? 0) + v
  }
  return sum
}
const returnWeight = (row: Sku) => row.orders ?? 1

function totals(rows: Sku[]): Totals {
  const exposure = rows.reduce((sum, r) => sum + r.exposure, 0)
  const clicks = rows.reduce((sum, r) => sum + r.clicks, 0)
  return {
    count: rows.length, exposure, clicks,
    orders: optionalSum(rows, 'orders'), gmv: optionalSum(rows, 'gmv'),
    ctr: ratio(clicks, exposure),
    // A sheet may contain both measured zeroes and empty CVR cells.
    cvr: weighted(rows, r => ratio(r.orders, r.clicks), r => r.clicks),
    returnRate: weighted(rows, r => r.returnRate, returnWeight),
  }
}

export function aggregate(comparisons: Comparison[]): Performance {
  return {
    ...totals(comparisons.map(c => c.row)),
    comparisons,
    matched: comparisons.filter(c => c.premium != null).length,
    premium: weighted(comparisons, c => c.premium, c => c.row.exposure),
    cvrIndex: weighted(comparisons, c => c.cvrIndex, c => c.row.clicks),
    returnDelta: weighted(comparisons, c => c.returnDelta, c => returnWeight(c.row)),
  }
}

function groupBy<T>(items: T[], key: (item: T) => string) {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const id = key(item)
    const group = map.get(id)
    if (group) group.push(item)
    else map.set(id, [item])
  }
  return map
}
const strictKey = (r: Sku) => JSON.stringify([r.store, r.category, r.priceBand, r.launchBatch])
const broadKey = (r: Sku) => JSON.stringify([r.store, r.category])

export function benchmark(rows: Sku[], firstOnly: boolean, filters = emptyFilters(), asOf = isoDay()) {
  const pool = rows.filter(r => !r.excluded && r.exposure > 0 && (!firstOnly || r.firstLaunch))
  const fields = Object.keys(dimensions) as Dimension[]
  // Filter the displayed population while keeping the two-field fallback comparable
  // across selections of a single batch or price band.
  const selected = pool.filter(r => fields.every(f => !filters[f].length || filters[f].includes(r[f])))
  const broad = groupBy(pool, broadKey)
  const broadTotals = new Map<string, Totals>()
  const cohorts: Cohort[] = []
  const comparisons: Comparison[] = []

  for (const [key, group] of groupBy(selected, strictKey)) {
    const first = group[0]
    const { store, category, priceBand, launchBatch } = first
    let base: Totals
    const useFallback = group.length < 2 || priceBand === "未标注" || launchBatch === "未标注"
    if (useFallback) {
      const id = broadKey(first)
      base = broadTotals.get(id) ?? totals(broad.get(id) ?? group)
      broadTotals.set(id, base)
    } else {
      base = totals(group)
    }
    const cohort: Cohort = {
      key, store, category, priceBand, launchBatch, strictCount: group.length, ...base,
      kind: base.count < 2 ? 'insufficient' : useFallback ? 'fallback' : 'strict',
    }
    cohorts.push(cohort)
    const hasPeers = cohort.kind !== 'insufficient'
    for (const row of group) {
      const ctr = ratio(row.clicks, row.exposure)
      const cvr = ratio(row.orders, row.clicks)
      const cvrRatio = hasPeers ? ratio(cvr, cohort.cvr) : null
      comparisons.push({
        row, cohort, ctr, cvr, days: ageDays(row.launchDate, asOf),
        premium: hasPeers ? uplift(ctr, cohort.ctr) : null,
        cvrIndex: cvrRatio == null ? null : cvrRatio * 100,
        returnDelta: hasPeers && row.returnRate != null && cohort.returnRate != null
          ? row.returnRate - cohort.returnRate : null,
      })
    }
  }

  const byModel = new Map<string, Performance>()
  for (const [id, group] of groupBy(comparisons, c => c.row.modelId ?? '')) {
    if (id) byModel.set(id, aggregate(group))
  }
  const tests = comparisons.filter(c => c.days >= 3 && c.days <= 5 && c.premium != null)
  const warnings = tests.filter(c => c.premium! < -0.12 - 1e-10).sort((a, b) => a.premium! - b.premium!)
  const winners = tests.filter(c => c.premium! > 0.15 + 1e-10).sort((a, b) => b.premium! - a.premium!)
  return { pool, comparisons, cohorts, byModel, warnings, winners }
}

// Accumulate every launch, then sample for a 120px chart. Keep both endpoints.
export function performanceSeries(comparisons: Comparison[]) {
  const sorted = comparisons.filter(c => c.premium != null)
    .sort((a, b) => a.row.launchDate.localeCompare(b.row.launchDate))
  let weight = 0, sum = 0
  const points: number[] = []
  const stride = Math.max(1, (sorted.length - 1) / 119)
  sorted.forEach((c, index) => {
    weight += c.row.exposure
    sum += c.premium! * c.row.exposure
    if (index === Math.round(points.length * stride)) points.push(sum / weight)
  })
  return points
}
