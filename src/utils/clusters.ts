import { availability, type Model, type Sku } from '../types/index.ts'
import { looks, portraits } from '../data/models.ts'
import { pad, unique } from './format.ts'

export function clusterKey(row: Sku) {
  return row.mergedId ?? JSON.stringify([row.store, row.faceId || row.id])
}

export function clustersFor(rows: Sku[]) {
  const groups = new Map<string, Sku[]>()
  for (const row of rows) {
    if (row.excluded) continue
    const key = clusterKey(row)
    const group = groups.get(key)
    if (group) group.push(row)
    else groups.set(key, [row])
  }
  return Array.from(groups, ([id, group]) => {
    const modelIds = unique(group.map(r => r.modelId))
    const conflict = modelIds.length > 1
    return {
      id, rows: group, label: group[0].mergedId?.slice(0, 12) || group[0].faceId || '未标注',
      stores: unique(group.map(r => r.store)), conflict,
      modelId: conflict ? null : modelIds[0],
    }
  }).sort((a, b) => Number(!!a.modelId) - Number(!!b.modelId))
}
export type Cluster = ReturnType<typeof clustersFor>[number]

export function nextModelId(models: Model[]) {
  return 'M' + pad(models.reduce((max, m) => Math.max(max, Number(m.id.slice(1)) || 0), 0) + 1)
}

export function newModel(id: string, name: string, style: string, rows: Sku[]): Model {
  const images = unique(rows.map(r => r.image).filter(Boolean))
  const photo = images[0] ?? ''
  return {
    id, name, style, latin: '', photo, status: 'candidate',
    specialties: unique(rows.map(r => r.category)),
    looks: (images.length ? images : [photo]).slice(0, 6).map((image, i) => ({
      photo: image, label: rows.find(r => r.image === image)?.category ?? ('造型 ' + pad(i + 1)), score: null,
    })),
    score: null, license: '', schedule: Array.from({ length: 6 }, () => availability[0]),
  }
}

// A supplied face label takes precedence. For unlabelled local shots we know
// which lookbook photos share the principal portrait. Other URLs are only
// grouped on exact identity, never assigned to a model on a guessed likeness.
export function inferredFace(image: string, modelId: string | null) {
  if (modelId) return modelId
  const primary = portraits.indexOf(image)
  const look = looks.indexOf(image)
  if (primary >= 0) return 'asset-' + primary
  if (look >= 0) return 'asset-' + Math.max(look - 1, 0)
  return image
}
