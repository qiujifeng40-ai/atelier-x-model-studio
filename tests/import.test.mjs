import test from 'node:test'
import assert from 'node:assert/strict'
import * as XLSX from 'xlsx'
import { demoData } from '../src/data/demo.ts'
import { models, looks, portraits } from '../src/data/models.ts'
import { clustersFor } from '../src/utils/clusters.ts'
import { makeWorkbook, parseWorkbook } from '../src/utils/workbooks.ts'
import { autoMap, imageIssue, listingDay, makeSheet, mapSheet, numeric, rate, suggestedSheet } from '../src/utils/importMapper.ts'

function prepare(sheet, mapping = autoMap(sheet.headers)) {
  return mapSheet(sheet, mapping, models, '2026-06-01')
}
const csv = s => parseWorkbook(new TextEncoder().encode(s), 'sku.csv')[0]

for (const bookType of ['xlsx', 'xls', 'csv']) {
  test('SheetJS ' + bookType + ' round trip preserves every sample row and its classification', () => {
    const { rows } = demoData()
    const bytes = XLSX.write(makeWorkbook(rows, true), { type: 'buffer', bookType })
    const [sheet] = parseWorkbook(bytes, 'sample.' + bookType)
    const result = prepare(sheet)
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.skipped, [])
    assert.deepEqual(result.warnings, [])
    assert.equal(result.rows.length, rows.length)
    for (const [index, row] of result.rows.entries()) {
      const original = rows[index]
      for (const key of Object.keys(original)) {
        if (key === 'id') continue
        assert.equal(row[key], original[key], key + ' changed at index ' + index)
      }
    }
  })
}

test('Excel export keeps changed ownership, merge keys and restored images', () => {
  const { rows } = demoData()
  for (const r of rows.filter(r => !r.modelId && !r.excluded)) {
    r.mergedId = 'MERGE-77'
    r.modelId = 'M07'
  }
  rows.find(r => r.issue === '衣架图').excluded = false
  const bytes = XLSX.write(makeWorkbook(rows), { type: 'buffer', bookType: 'xlsx' })
  const [sheet] = parseWorkbook(bytes, 'assigned.xlsx')
  const result = prepare(sheet)
  assert.equal(result.rows.filter(r => r.excluded).length, 1)
  const merged = clustersFor(result.rows).find(c => c.id === 'MERGE-77')
  assert.equal(merged.rows.length, 3)
  assert.equal(merged.modelId, 'M07')
  assert.equal(merged.stores.length, 2)
})

test('UTF-8 BOM CSV preserves leading zeros, quoted commas and inferred counts', () => {
  const sheet = csv('\uFEFFShop Name,SKU Code,Category,Unit Price,Launch Batch,Days Since Launch,Is First Launch,Impressions,CTR,Payment Conversion Rate,Refund Rate,GMV,Main Image URL,Face Cluster ID,Model ID\r\n"A, B",000018,大衣,699,B3,4,No,"12,000",5%,4%,12%,"¥16,776",m01-lin-zhixia.jpg,FACE01,m1')
  const result = prepare(sheet)
  assert.deepEqual(result.errors, [])
  const [r] = result.rows
  assert.equal(r.sku, '000018')
  assert.equal(r.store, 'A, B')
  assert.equal(r.priceBand, '399-699')
  assert.equal(r.launchDate, '2026-05-28')
  assert.equal(r.firstLaunch, false)
  assert.equal(r.exposure, 12000)
  assert.equal(r.clicks, 600)
  assert.equal(r.orders, 24)
  assert.equal(r.returnRate, .12)
  assert.equal(r.gmv, 16776)
  assert.equal(r.image, portraits[0])
  assert.equal(r.faceId, 'FACE01')
  assert.equal(r.modelId, 'M01')
})

test('Chinese labels with units, title row, dates, non-model image rules, per-store grouping', () => {
  const rows = [['2026 夏季上新明细'], ['店铺名称','商家编码','商品二级类目','曝光次数（次）','点击数','支付人数','退货件数','主图URL','AI 人脸视觉簇','上新日期','价格带','上新批次','是否首发']]
  for (const [i, file] of [portraits[0], looks[0], looks[1], 'flat-lay.jpg', 'hanger.jpg', '细节图.png', ''].entries()) {
    rows.push([i === 1 ? 'B' : 'A', 'sku' + i, '针织衫', '1万', 500, 50, 4, file, 'face88', '2026年05月28日', '700–1199', '夏2', '是'])
  }
  const result = prepare(makeSheet('上新', rows))
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings, [])
  assert.deepEqual(result.rows.filter(r => r.issue).map(r => r.issue), ['平铺图','衣架图','细节图','缺少主图'])
  assert.equal(result.rows[0].returnRate, .08)
  assert.equal(result.rows[0].priceBand, '700-1199')
  assert.equal(result.rows[0].category, '针织')
  assert.equal(result.rows[0].launchDate, '2026-05-28')
  const groups = clustersFor(result.rows)
  assert.deepEqual(groups.map(g => g.rows.length), [2, 1])
})

test('missing face labels use local outfit metadata and exact URLs only', () => {
  const rows = [['store','sku','category','exposure','clicks','image']]
  for (const [i, img] of [portraits[0], looks[0], looks[1], 'https://shop.test/1.jpg', 'https://shop.test/1.jpg','https://shop.test/2.jpg'].entries()) {
    rows.push(['A', 's'+i, '衬衫', 1000, 50, img])
  }
  const { rows: imported } = prepare(makeSheet('data', rows))
  assert.deepEqual(clustersFor(imported).map(c => c.rows.length), [3,2,1])
  assert.ok(imported.every(r => r.modelId == null))
})

test('generated face labels stay distinct from supplied IDs, including later rows', () => {
  const sheet = makeSheet('SKU', [
    ['店铺', '商品编号', 'category', '曝光次数', 'clicks', 'image', 'face_cluster_id', 'model id'],
    ['A', 'a1', '针织', 1200, 20, portraits[1], '', 'm2'],
    ['A', 'a2', '针织', 1200, 20, looks[2], '', '苏清晏'],
    ['A', 'a3', '针织', 1200, 20, portraits[2], 'AUTO-001', ''],
  ])
  const { rows } = prepare(sheet)
  assert.deepEqual(rows.map(r => r.faceId), ['AUTO-002', 'AUTO-002', 'AUTO-001'])
  assert.equal(clustersFor(rows).length, 2)
})

test('chooses the data sheet after an instruction page, keeping 1904 dates and formatted amounts distinct', () => {
  const book = XLSX.utils.book_new()
  book.Workbook = { WBProps: { date1904: true } }
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['说明'], ['请使用第二张表']]), '填写说明')
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Store', 'sku', '二级类目', 'Impressions', 'Clicks', '上架时间', '主图', '成交金额', '是否首发款'],
    ['A', 'A12', '针织', 1200, 50, 46023 - 1462, portraits[0], 250, '否'],
  ])
  sheet.F2.z = 'yyyy-mm-dd'
  sheet.H2.z = '#,##0.00;[Red](#,##0.00)'
  XLSX.utils.book_append_sheet(book, sheet, '销售数据')
  const bytes = XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })
  const sheets = parseWorkbook(bytes, 'sales.xlsx')
  assert.equal(suggestedSheet(sheets), 1)
  assert.equal(sheets[0].name, '填写说明')
  const [row] = prepare(sheets[1]).rows
  assert.equal(row.launchDate, '2026-01-01')
  assert.equal(row.gmv, 250)
  assert.equal(row.firstLaunch, false)
})

test('unknown headers are overridable, duplicate mappings and invalid rows are reported', () => {
  const sheet = csv('My brand,sku,category,impressions,clicks,image\nA,A1,tops,10,12,a.jpg\nA,A2,tops,1000,50,b.jpg')
  const mapping = autoMap(sheet.headers)
  assert.ok(prepare(sheet).errors.some(e => e.includes('店铺')))
  assert.ok(prepare(sheet, { ...mapping, store: 1 }).errors.some(e => e.includes('重复')))
  const result = prepare(sheet, { ...mapping, store: 0 })
  assert.equal(result.rows.length, 1)
  assert.equal(result.rows[0].sku, 'A2')
  assert.equal(result.skipped.length, 1)
  assert.match(result.skipped[0], /第 2 行/)
  assert.throws(() => parseWorkbook(new Uint8Array(), 'missing.csv'))
  assert.throws(() => parseWorkbook(new Uint8Array(1), 'not-a-sheet.txt'))
})

test('separate Excel worksheets, date cells, padded numeric IDs and original row numbers', () => {
  const book = XLSX.utils.book_new()
  for (const store of ['唯品会', '天猫']) {
    const sheet = XLSX.utils.aoa_to_sheet([['BATCH'], [], ['店铺','SKU','类目','曝光','点击','上架时间','商品图'],
      [store, 18, '裙', 400, 20, new Date(2026, 5, 1), looks[2]], [], [store, 20, '裙', 0, 200, '', '']])
    sheet.B4.z = '000000'
    XLSX.utils.book_append_sheet(book, sheet, store)
  }
  const bytes = XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })
  const parsed = parseWorkbook(bytes, 'book.XLSX')
  assert.equal(parsed.length, 2)
  const result = prepare(parsed[1])
  assert.equal(result.rows[0].sku, '000018')
  assert.equal(result.rows[0].store, '天猫')
  assert.equal(result.rows[0].launchDate, '2026-06-01')
  assert.match(result.skipped[0], /第 6 行/)
})

test('normalization of numeric formats and image descriptions handles empty values', () => {
  assert.equal(rate('0.6%'), .006)
  assert.equal(rate(.45), .45)
  assert.equal(rate('32％'), .32)
  assert.equal(rate('—'), null)
  assert.equal(rate(101), null)
  assert.equal(numeric('￥1,456.50元'), 1456.5)
  assert.equal(numeric('2.1 万'), 21000)
  assert.equal(listingDay('20260230',null,'2026-05-01'), '')
  assert.equal(listingDay(46023, null, '2026-05-01'), '2026-01-01')
  assert.equal(imageIssue('url.jpg','',false), '非模特图')
  assert.equal(imageIssue('https://shop.test/%E8%A1%A3%E6%9E%B6.jpg',''), '衣架图')
})
