import type { Model } from '../types/index.ts'
import { categories } from '../types/index.ts'

export const number = (n: number | null | undefined, digits = 0) =>
  n == null || !Number.isFinite(n) ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const money = (n: number | null | undefined) => n == null ? '—' : '¥' + number(n, n % 1 ? 2 : 0)
export const pad = (n: number) => String(n).padStart(2, '0')
export const percent = (n: number | null | undefined, digits = 2) => n == null ? '—' : number(n * 100, digits) + '%'
export const signed = (n: number | null | undefined, suffix = '%', digits = 1) => {
  if (n == null || !Number.isFinite(n)) return '—'
  const rounded = Number((n * 100).toFixed(digits))
  return (rounded > 0 ? '+' : '') + rounded.toFixed(digits) + suffix
}
export const colorSign = (n: number | null | undefined, invert = false) =>
  n == null || Math.abs(n) < 0.000001 ? '' : (n > 0) !== invert ? 'positive' : 'negative'
export const skuAlias = (sku: string) => 'AX-SKU-•••' + (sku.length > 2 ? sku.slice(-2) : '••')
const aliases = ['华东女装合作旗舰 A', '华南轻奢合作店 B', '华北设计师品牌 C', '华中女装合作店 D']
export function storeAlias(store: string, stores: string[]) {
  const i = stores.indexOf(store)
  return aliases[i] || '女装合作店 ' + pad(i + 1)
}
export function modelAvailability(model: Model, category?: string) {
  const index = categories.findIndex(c => c === category)
  if (index !== -1) return model.schedule[index]
  const preferred = categories.findIndex(c => c === model.specialties[0])
  return model.schedule[preferred] ?? model.schedule[0]
}
export const unique = <T,>(values: T[]) => Array.from(new Set(values))
export function isoDay(offsetDays = 0, instant = Date.now()) {
  // Business dates use the Shanghai calendar, irrespective of the operator's time zone.
  return new Date(instant + 8 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10)
}
export function ageDays(date: string, asOf = isoDay()) {
  return date ? Math.round((Date.parse(asOf) - Date.parse(date)) / 86400000) : NaN
}
export const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
