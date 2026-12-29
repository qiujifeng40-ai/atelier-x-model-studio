import type { Inquiry, Model, Rescue, Sku, StudioData } from '../types/index.ts'
import { demoData } from '../data/demo.ts'
import { localPhotos } from '../data/models.ts'
import { clusterKey } from '../utils/clusters.ts'

export const storageKey = 'atelier-x.studio.v1'
export type Action =
  | { type: 'receive'; data: StudioData }
  | { type: 'reset'; demo: StudioData }
  | { type: 'import'; rows: Sku[]; fileName: string }
  | { type: 'firstOnly' }
  | { type: 'filterImage'; id: string }
  | { type: 'filterAll'; excluded: boolean }
  | { type: 'clusters'; keys: string[]; modelId: string | null; mergedId?: string; model?: Model }
  | { type: 'promotion'; id: string; time: number }
  | { type: 'watch'; id: string }
  | { type: 'favorite'; id: string }
  | { type: 'inquiry'; inquiry: Inquiry }
  | { type: 'removeInquiry'; id: string }
  | { type: 'rescue'; record: Rescue }

export function reduceStudio(state: StudioData, action: Action): StudioData {
  switch (action.type) {
    case 'receive':
      return action.data
    case 'reset':
      return { ...action.demo, inquiries: state.inquiries }
    case 'import':
      return {
        ...state, source: 'import', rows: action.rows, fileName: action.fileName,
        firstOnly: false, rescues: [],
      }
    case 'firstOnly':
      return { ...state, firstOnly: !state.firstOnly }
    case 'filterAll':
      return { ...state, rows: state.rows.map(row => row.issue ? { ...row, excluded: action.excluded } : row) }
    case 'filterImage':
      return {
        ...state, rows: state.rows.map(row => row.id === action.id && row.issue
          ? { ...row, excluded: !row.excluded } : row),
      }
    case 'clusters': {
      const keys = new Set(action.keys)
      const rows = state.rows.map(row => !row.excluded && keys.has(clusterKey(row))
        ? { ...row, mergedId: action.mergedId ?? row.mergedId, modelId: action.modelId }
        : row)
      return { ...state, rows, models: action.model ? [...state.models, action.model] : state.models }
    }
    case 'promotion':
      return {
        ...state, models: state.models.map((m): Model => m.id !== action.id ? m :
          m.status === 'published'
            ? { ...m, status: 'candidate', promotedAt: undefined, previousStatus: undefined }
            : { ...m, status: 'published', promotedAt: action.time, previousStatus: undefined }),
      }
    case 'watch':
      return {
        ...state, models: state.models.map((m): Model => m.id !== action.id ? m :
          m.status === 'watch'
            ? { ...m, status: m.previousStatus ?? 'candidate', previousStatus: undefined }
            : { ...m, status: 'watch', previousStatus: m.status }),
      }
    case 'favorite':
      return { ...state, favorites: state.favorites.includes(action.id)
        ? state.favorites.filter(id => id !== action.id) : [...state.favorites, action.id] }
    case 'inquiry':
      return { ...state, inquiries: [action.inquiry, ...state.inquiries] }
    case 'removeInquiry':
      return { ...state, inquiries: state.inquiries.filter(i => i.id !== action.id) }
    case 'rescue':
      return { ...state, rescues: [action.record, ...state.rescues] }
  }
}

const rowKeys = [
  'id', 'sku', 'store', 'category', 'priceBand', 'launchBatch', 'launchDate', 'firstLaunch',
  'exposure', 'clicks', 'orders', 'returnRate', 'gmv', 'image', 'faceId', 'modelId', 'mergedId', 'excluded', 'issue',
] as const satisfies readonly (keyof Sku)[]

// Large worksheets share a fixed column order to stay within the browser quota.
export function encodeStudio(data: StudioData) {
  if (data.rows.length < 1000) return JSON.stringify(data)
  const { rows, ...rest } = data
  return JSON.stringify({ ...rest, cells: rows.map(row => rowKeys.map(k => row[k])) })
}

// Older v1 records used site-root paths for the bundled photos.
function restorePhoto(src: string) {
  const relative = '.' + src
  return localPhotos.includes(relative) ? relative : src
}

export function decodeStudio(raw: string): StudioData | null {
  try {
    const data: StudioData & { cells?: unknown[][] } = JSON.parse(raw)
    if (Array.isArray(data.cells)) {
      data.rows = data.cells.map(cells => {
        const row = Object.fromEntries(rowKeys.map((key, index) => [key, cells[index]])) as unknown as Sku
        if (!row.mergedId) delete row.mergedId
        return row
      })
      delete data.cells
    }
    if ((data.source === 'import' || data.source === 'demo') && Array.isArray(data.rows)
      && Array.isArray(data.models) && data.models.length >= 2
      && Array.isArray(data.inquiries) && Array.isArray(data.favorites) && Array.isArray(data.rescues)
      && data.rows.every(r => typeof r.sku === 'string' && typeof r.exposure === 'number'
        && typeof r.store === 'string' && typeof r.launchDate === 'string' && typeof r.category === 'string')
      && data.models.every(m => Array.isArray(m.schedule) && m.schedule.length === 6 && Array.isArray(m.looks)
        && Array.isArray(m.specialties) && typeof m.id === 'string' && typeof m.name === 'string')
      && data.inquiries.every(i => typeof i.brand === 'string' && typeof i.contact === 'string')
      && data.rescues.every(r => r.a && r.b && typeof r.sku === 'string')) {
      for (const model of data.models) {
        model.photo = restorePhoto(model.photo)
        for (const look of model.looks) look.photo = restorePhoto(look.photo)
      }
      for (const row of data.rows) row.image = restorePhoto(row.image)
      return data
    }
  } catch {
    return null
  }
  return null
}

export function loadStudio(): StudioData {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw) return decodeStudio(raw) ?? demoData()
  } catch {
    // Storage may be unavailable in a private window. The provider reports write failures.
  }
  return demoData()
}
