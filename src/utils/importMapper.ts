import type { Model, Sku } from '../types/index.ts'
import { isRemotePhoto, localPhotos } from '../data/models.ts'
import { inferredFace } from './clusters.ts'
import { isoDay, pad } from './format.ts'
import { ratio } from './quantEngine.ts'

export type Cell = number | string | boolean | null
export interface ImportSheet {
  name: string
  headers: string[]
  body: { line: number; cells: Cell[] }[]
}
export const fields = {
  store: '店铺',
  sku: 'SKU 编码',
  category: '二级类目',
  priceBand: '价格带',
  price: '销售单价',
  launchBatch: '上新批次',
  launchDate: '上新日期',
  days: '上新天数',
  firstLaunch: '新品首发',
  exposure: '曝光量',
  clicks: '点击量',
  ctr: '点击率',
  orders: '支付订单数',
  cvr: '支付转化率',
  returnRate: '退货率',
  returns: '退货件数',
  gmv: '成交金额 GMV',
  image: '主图链接',
  imageType: '图片类型',
  isModel: '是否模特图',
  faceId: 'AI 人脸视觉簇',
  modelId: '模特编号',
  excluded: '是否剔除',
  mergedId: '人工合并簇',
} as const
export type Field = keyof typeof fields
export const fieldKeys = Object.keys(fields) as Field[]
export type Mapping = Record<Field, number>

const aliases: Record<Field, string> = {
  store: '店铺名称|店铺名|店铺id|商家名称|店铺全称|销售店铺|商铺名称|所属店铺|店名|store|shop|store name|shop name|seller|seller name|merchant|store id',
  sku: 'sku|sku code|sku id|sku no|商品sku|商品编号|商品货号|货号|款号|商品编码|商品款号|商品id|sku货号|商家编码|款式编码|款式id|商家货号|商品条码|product id|product code|item id|style no|style code|spu',
  category: '类目|品类|二级分类|二级品类|商品二级类目|所属二级类目|类目名称|二级类目名称|商品类目|商品分类|category|subcategory|second category|category l2|category2|level 2 category|category level 2|secondary category',
  priceBand: '价格段|价格区间|售价区间|单价区间|价格分档|price band|price range|price segment|price tier|price bracket',
  price: '价格|商品价格|售价|单价|商品售价|销售价|到手价|折后价|活动价|唯品价|实付单价|price|unit price|sale price|selling price',
  launchBatch: '批次|上架批次|首发批次|上新波段|上新批号|上市批次|波段|batch|batch id|launch batch|launch cohort|cohort|release batch',
  launchDate: '首发日期|上架时间|上架日期|首发时间|首次上架时间|上新时间|上市日期|发布日期|日期|launch date|listing date|date|release date|start date|listed at',
  days: '上市天数|上架天数|上架时长|投放天数|距上新天数|距首发天数|days|launch days|age days|days since launch|days on sale|listing days',
  firstLaunch: '新品|首发|是否上新|是否首发|是否首发款|是否新品首发|首发标识|是否新品|是否首发新品|新品标记|上新类型|first launch|is first launch|is new|new launch|is new product|first release|is first',
  exposure: '曝光|曝光人数|曝光次数|展现量|曝光数|商品曝光量|商品曝光次数|商品曝光人数|曝光pv|展示量|展现次数|impressions|impression|views|exposures|exposure|pv|impression count',
  clicks: '点击|点击数|点击次数|点击人数|商品点击量|商品点击次数|商品点击人数|点击pv|clicks|click|click count|visits|click volume',
  ctr: 'ctr|商品点击率|曝光点击率|点击率ctr|ctr点击率|click rate|click through rate|click thru rate',
  orders: '订单|订单数|支付订单|支付数|支付件数|支付人数|成交订单数|成交件数|支付买家数|下单数|成交单量|销量|orders|paid orders|paid count|payments|sales count|purchases|conversions|pay orders|order count',
  cvr: '支付转化|转化率|成交转化率|cvr|支付转化率cvr|cvr支付转化率|conversion rate|payment conversion rate|conversion|pay cvr|order rate',
  returnRate: '退款率|退货比例|退货占比|退货退款率|退款退货率|return rate|refund rate|returns rate|return pct',
  returns: '退货量|退单数|退货订单数|退货数|退款件数|退款订单数|returns|return count|refunds|returned orders|return orders',
  gmv: 'gmv|成交金额|销售金额|销售额|交易金额|支付金额|支付金额gmv|成交额|支付gmv|总成交额|销售收入|revenue|sales amount|sales|gross merchandise value|payment amount',
  image: '主图|首图|图片|图片链接|图片地址|主图地址|主图url|主图路径|商品图|商品图片|商品主图|商品主图链接|商品主图url|商品图片链接|图片url|图片路径|图像链接|image|image url|image path|picture|picture url|main image|main image url|photo|photo url|img|img url|url',
  imageType: '图像类型|主图类型|图片分类|拍摄方式|主图分类|拍摄类型|图类|image type|shot type|photo type|image category',
  isModel: '模特图|是否有模特|是否真人|含模特|is model|is model shot|is model image|has model|model shot',
  faceId: 'ai人脸视觉簇id|人脸视觉簇|聚簇编号|人脸id|视觉簇|ai聚脸|ai聚脸id|人脸簇|人脸簇编号|人脸簇id|ai人脸簇|ai人脸簇id|人脸聚类|人脸聚类id|人脸分组|聚簇id|ai人脸聚类|face|face id|face cluster|face cluster id|cluster|cluster id|visual cluster|ai face cluster|face group|face group id',
  modelId: '模特|模特id|模特代码|模特姓名|模特名称|签约模特|模特编码|虚拟模特编号|绑定模特|所属模特|model|model code|model name|model id|model no',
  excluded: '已剔除|是否过滤|excluded|is excluded',
  mergedId: '合并簇编号|merged id',
}
const normalize = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/\([^)]*\)|【[^】]*】|\[[^\]]*\]/g, '').replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
const text = (value: Cell | undefined) => String(value ?? '').trim()

const lookup = new Map<string, Field>()
for (const field of fieldKeys) {
  for (const name of [fields[field], field, ...aliases[field].split('|')]) lookup.set(normalize(name), field)
}

export function autoMap(headers: string[]) {
  const result = Object.fromEntries(fieldKeys.map(k => [k, -1])) as Mapping
  headers.forEach((header, index) => {
    const key = lookup.get(normalize(header))
    if (key && result[key] < 0) result[key] = index
  })
  return result
}

export function makeSheet(name: string, data: Cell[][], offset = 0): ImportSheet {
  let headerRow = -1, best = -1
  for (const [i, row] of data.slice(0, 30).entries()) {
    if (!row.some(c => text(c))) continue
    const score = Object.values(autoMap(row.map(text))).filter(n => n >= 0).length
    if (score > best) { best = score; headerRow = i }
  }
  if (headerRow < 0) return { name, headers: [], body: [] }
  const headers = Array.from(data[headerRow], (v, i) => text(v) || ('未命名列 ' + (i + 1)))
  const body = data.slice(headerRow + 1).map((cells, i) => ({ line: headerRow + offset + 2 + i, cells }))
    .filter(r => r.cells.some(c => text(c)))
  return { name, headers, body }
}

export function mappingErrors(map: Mapping) {
  const errors: string[] = []
  for (const key of ['store', 'sku', 'category', 'exposure'] as const) {
    if (map[key] < 0) errors.push('请映射「' + fields[key] + '」')
  }
  if (map.clicks < 0 && map.ctr < 0) errors.push('请映射「点击量」或「点击率」')
  const seen = new Map<number, Field>()
  for (const key of fieldKeys) {
    if (map[key] < 0) continue
    const other = seen.get(map[key])
    if (other) errors.push('「' + fields[key] + '」与「' + fields[other] + '」不能重复使用同一列')
    seen.set(map[key], key)
  }
  return errors
}

// Keep the original worksheet order in the selector, but skip a cover sheet
// when another worksheet has the required columns.
export function suggestedSheet(sheets: ImportSheet[]) {
  let index = 0, best = -Infinity
  sheets.forEach(({ headers }, i) => {
    const mapping = autoMap(headers)
    const matches = Object.values(mapping).filter(n => n >= 0).length
    const score = matches - mappingErrors(mapping).length * (fieldKeys.length + 1)
    if (score > best) { best = score; index = i }
  })
  return index
}

export function numeric(value: Cell | undefined) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const raw = text(value).normalize('NFKC').replace(/[¥￥$,\s%元]/g, '')
  if (!raw || /^(?:-|—|--|null|n\/?a)$/i.test(raw)) return null
  const x = raw.endsWith('万') ? Number(raw.slice(0, -1)) * 10000 : Number(raw)
  return Number.isFinite(x) ? x : null
}
export function rate(value: Cell | undefined) {
  const n = numeric(value)
  if (n == null || n > 100 || n < 0) return null
  return n > 1 || /[%％]/.test(text(value)) ? n / 100 : n
}

function bool(value: Cell | undefined, fallback: boolean) {
  const raw = text(value).toLowerCase()
  if (/^(否|无|0|false|n|no|旧款|老款|非首发|非新品|返场|复上|二次上架|补货|复售|非模特图|repeat)$/.test(raw)) return false
  if (/^(是|有|1|true|y|yes|新品首发|新品|首发|模特图|new)$/.test(raw)) return true
  return fallback
}

export function listingDay(value: Cell | undefined, age: number | null, asOf: string) {
  const raw = text(value)
  const match = raw.match(/^(\d{4})[-/.年]?(\d{1,2})[-/.月]?(\d{1,2})(?:日|\s|T|$)/)
  const american = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:\s|$)/)
  if (match || american) {
    const y = match ? Number(match[1]) : Number(american![3])
    const m = Number(match ? match[2] : american![1])
    const d = Number(match ? match[3] : american![2])
    const day = (y < 100 ? y + 2000 : y) + '-' + pad(m) + '-' + pad(d)
    const instant = Date.parse(day)
    if (Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === day) return day
  }
  const serial = Number(raw)
  if (serial >= 20000 && serial < 100000) return new Date((Math.floor(serial) - 25569) * 86400000).toISOString().slice(0, 10)
  return age != null && age >= 0 && age < 100000 ? isoDay(-Math.floor(age), Date.parse(asOf)) : ''
}

export function imageIssue(image: string, type: string, isModel?: Cell) {
  if (!image || /^(?:-|无|缺失|暂无|空|null|none|n\/?a)$/i.test(image) || /缺图|缺失|无图|missing/i.test(type)) return '缺少主图'
  let path = image.split(/[?#]/)[0]
  try { path = decodeURIComponent(path) } catch { /* keep literal filenames */ }
  const description = (path + ' ' + type).replace(/[-_\s]/g, '')
  if (/平铺|平摆|平拍|静物|叠装|flatlay|flatshot|flat|stilllife/i.test(description)) return '平铺图'
  if (/挂拍|衣架|悬挂|挂装|挂图|hanger|hanging/i.test(description)) return '衣架图'
  if (/细节|局部|特写|面料|detail|closeup|swatch/i.test(description)) return '细节图'
  if (!bool(isModel, true) || /非模特|无模特|非人像|假人|人台|nonmodel|nomodel|mannequin/i.test(description)) return '非模特图'
  return ''
}

function cleanImage(raw: string) {
  // A remote image can share its filename with a bundled photo.
  if (isRemotePhoto(raw)) return raw
  const filename = raw.split(/[?#]/, 1)[0].split(/[/\\]/).at(-1)
  return localPhotos.find(p => p.endsWith('/' + filename)) ?? raw
}

function priceGroup(raw: string, price: number | null) {
  if (raw) return raw.normalize('NFKC').replace(/[\s元¥￥]/g, '').replace(/[~—–至]/g, '-').replace(/及?以上/, '+')
  if (price == null) return '未标注'
  return price >= 1200 ? '1200+' : price >= 700 ? '700-1199' : price >= 399 ? '399-699' : '399以下'
}
function categoryName(raw: string) {
  if (/^(大衣|风衣|大衣[、／]风衣|风衣\/大衣)$/.test(raw)) return '大衣/风衣'
  if (/^针织(衫|类|毛衣)$/.test(raw)) return '针织'
  if (/^(西装套装|西装|套装)$/.test(raw)) return '通勤套装'
  return raw
}

export interface ImportResult {
  rows: Sku[]
  errors: string[]
  skipped: string[]
  warnings: string[]
}

export function mapSheet(sheet: ImportSheet, map: Mapping, models: Model[], today = isoDay()): ImportResult {
  const result: ImportResult = { rows: [], errors: mappingErrors(map), skipped: [], warnings: [] }
  if (result.errors.length) return result
  const identities = new Map<string, string>()
  const suppliedFaces = new Set(sheet.body.map(row => text(row.cells[map.faceId])))
  let nextFace = 1
  let unknownModels = 0, noDate = 0, noCvr = 0
  for (const { cells, line } of sheet.body) {
    const get = (key: Field) => cells[map[key]]
    const str = (key: Field) => text(get(key))
    const num = (key: Field) => numeric(get(key))
    const store = str('store'), sku = str('sku'), category = categoryName(str('category'))
    const exposure = num('exposure'), ctr = rate(get('ctr'))
    const clicks = num('clicks') ?? (exposure != null && ctr != null ? Math.round(ctr * exposure) : null)
    const cvr = rate(get('cvr')), observedOrders = num('orders')
    const orders = observedOrders ?? (clicks != null && cvr != null ? Number((clicks * cvr).toFixed(8)) : null)
    const gmv = num('gmv'), returns = num('returns')
    const returnRate = rate(get('returnRate')) ?? ratio(returns, orders)
    const skip = (reason: string) => result.skipped.push('第 ' + line + ' 行' + (sku ? ' (' + sku + ')' : '') + ' · ' + reason)
    if (!store || !sku || !category) { skip('缺少店铺、SKU 或二级类目'); continue }
    if (exposure == null || exposure < 0 || clicks == null || clicks < 0 || clicks > exposure) {
      skip('检查曝光量与点击量，点击不能超过曝光'); continue
    }
    if ((orders != null && (orders < 0 || orders > clicks)) || (gmv != null && gmv < 0)
      || (returnRate != null && (returnRate < 0 || returnRate > 1)) || (returns != null && returns < 0)) {
      skip('检查支付、退货或 GMV 列的数值'); continue
    }
    const launchDate = listingDay(get('launchDate'), num('days'), today)
    const image = cleanImage(str('image'))
    const issue = imageIssue(image, str('imageType'), get('isModel'))
    const supplied = str('modelId')
    const modelCode = supplied.toUpperCase().match(/^M?0*(\d{1,4})(?:\D|$)/)
    const modelId = models.find(m => m.name === supplied || (modelCode && m.id === 'M' + pad(+modelCode[1])))?.id ?? null
    if (supplied && !modelId) unknownModels++
    if (!launchDate) noDate++
    if (orders == null) noCvr++
    const id = 'row-' + line
    let faceId = str('faceId')
    if (!faceId && !issue) {
      const identity = inferredFace(image, modelId || supplied) || id
      if (!identities.has(identity)) {
        let label: string
        do { label = 'AUTO-' + String(nextFace++).padStart(3, '0') } while (suppliedFaces.has(label))
        identities.set(identity, label)
      }
      faceId = identities.get(identity)!
    }
    result.rows.push({
      id, sku, store, category, priceBand: priceGroup(str('priceBand'), num('price')),
      launchBatch: str('launchBatch') || '未标注', launchDate, firstLaunch: bool(get('firstLaunch'), true),
      exposure, clicks, orders, gmv, returnRate, image, issue, excluded: !!issue && bool(get('excluded'), true),
      faceId, modelId, mergedId: str('mergedId') || undefined,
    })
  }

  if (!result.rows.length) result.errors.push('没有可导入的数据行，请检查工作表与字段映射。')
  if (map.firstLaunch < 0) result.warnings.push('未映射首发标识，默认按首发计入。')
  if (unknownModels) result.warnings.push(unknownModels + ' 行模特编号未识别，请在聚脸工作台认领。')
  if (noDate) result.warnings.push(noDate + ' 行缺少有效上新日期，不进入 3–5 天快测。')
  if (noCvr) result.warnings.push(noCvr + ' 行缺少支付数据，不进入转化计算。')
  if (map.faceId < 0) result.warnings.push('缺少人脸簇标签，按模特编号、内置造型或相同图址归组，需人工确认。')
  if (result.rows.some(r => r.launchBatch === '未标注' || r.priceBand === '未标注')) {
    result.warnings.push('缺少价格带或批次的记录将使用同店同类基准。')
  }
  if (result.rows.length && result.rows.every(r => r.excluded)) result.warnings.push('所有记录均被标记为非模特图或缺图。可调整映射，或导入后批量恢复。')
  return result
}
