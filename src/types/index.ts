export const pages = {
  roster: '签约超模画廊',
  dossier: '模特战绩档案',
  booking: '档期与品牌合作',
  studio: '聚脸认领工作台',
  arena: '内部赛马总榜',
} as const
export type Page = keyof typeof pages
export type Mode = 'external' | 'internal'

export const categories = ['连衣裙', '大衣/风衣', '针织', '通勤套装', '衬衫', '新中式'] as const
export type Category = typeof categories[number]
export const availability = ['可预约', '部分可约', '已独占锁定'] as const
export type Availability = typeof availability[number]
export const platforms = ['唯品会', '天猫', '拼多多', '抖音'] as const
export const tiers = ['单季图库授权', '单品类季度独占', '年度品牌虚拟代言人'] as const

export type ModelStatus = 'published' | 'watch' | 'candidate'
export interface Look {
  photo: string
  label: string
  score: number | null
  detail?: boolean
}

export interface Model {
  id: string
  name: string
  latin: string
  style: string
  photo: string
  looks: Look[]
  specialties: string[]
  status: ModelStatus
  previousStatus?: Exclude<ModelStatus, 'watch'>
  promotedAt?: number
  schedule: Availability[]
  score: number | null
  license: string
}

// Rates are fractions (0.042 = 4.2%). Absent measurements stay null.
export interface Sku {
  id: string
  sku: string
  store: string
  category: string
  priceBand: string
  launchBatch: string
  launchDate: string
  firstLaunch: boolean
  exposure: number
  clicks: number
  orders: number | null
  returnRate: number | null
  gmv: number | null
  image: string
  faceId: string
  modelId: string | null
  mergedId?: string
  excluded: boolean
  issue: string
}

export interface Inquiry {
  id: string
  createdAt: string
  brand: string
  contact: string
  platform: string
  modelId: string
  modelName: string
  category: string
  tier: string
  notes: string
}
export type InquiryPreset = Partial<Pick<Inquiry, 'modelId' | 'category' | 'tier'>>

export interface Version {
  modelId: string | null
  ctr: number
  cvr: number
  gmv: number | null
}
export interface Rescue {
  id: string
  sku: string
  store: string
  category: string
  date: string
  a: Version
  b: Version
}

export interface StudioData {
  models: Model[]
  rows: Sku[]
  inquiries: Inquiry[]
  rescues: Rescue[]
  source: 'demo' | 'import'
  fileName?: string
  firstOnly: boolean
  favorites: string[]
}

export type Dimension = 'store' | 'category' | 'priceBand' | 'launchBatch'
export type Filters = Record<Dimension, string[]>
