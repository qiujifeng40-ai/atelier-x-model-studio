import * as XLSX from 'xlsx/xlsx.mjs'
import type { Sku } from '../types/index.ts'
import { makeSheet, fields, type Cell, type Field } from './importMapper.ts'
import { ratio } from './quantEngine.ts'
import { isoDay } from './format.ts'

function decodeCsv(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { return new TextDecoder('gb18030').decode(bytes) }
}

export function parseWorkbook(bytes: Uint8Array, fileName: string) {
  if (!/\.(xlsx?|csv)$/i.test(fileName)) throw new Error('请选择 .xlsx、.xls 或 .csv 表格。')
  if (bytes.length === 0) throw new Error('表格文件为空，请重新选择。')
  const csv = /\.csv$/i.test(fileName)
  const book = csv
    ? XLSX.read(decodeCsv(bytes), { type: 'string', raw: true })
    // Keep native Excel dates as serials. A Date conversion can shift midnight
    // to the previous day in time zones with a historic change in UTC offset.
    : XLSX.read(bytes, { type: 'array', cellNF: true, cellDates: false, raw: true })
  const sheets = book.SheetNames.map(name => {
    const sheet = book.Sheets[name]
    if (!sheet['!ref']) return makeSheet(name, [])
    const range = XLSX.utils.decode_range(sheet['!ref'])
    const raw: Cell[][] = []
    // Ignore styled, otherwise empty rows. Keep displayed zero padding on
    // identifiers and the full precision of numeric percentage cells.
    const rows = new Map<number, Cell[]>()
    for (const address of Object.keys(sheet)) {
      if (address[0] === '!') continue
      const cell = sheet[address] as XLSX.CellObject
      if (cell.t === 'z' || cell.t === 'e' || cell.v == null) continue
      const { r, c } = XLSX.utils.decode_cell(address)
      const row = rows.get(r) ?? []
      let value: Cell
      if (typeof cell.v === 'number' && book.Workbook?.WBProps?.date1904
        && typeof cell.z === 'string' && XLSX.SSF.is_date(cell.z)) {
        value = cell.v + 1462
      } else if (cell.t === 'n' && /^0{2,}$/.test(String(cell.z)) && cell.w) value = cell.w
      else if (cell.v instanceof Date) value = cell.v.toISOString().slice(0, 10)
      else value = cell.v
      row[c - range.s.c] = value
      rows.set(r, row)
    }
    const sorted = Array.from(rows.keys()).sort((a, b) => a - b)
    for (const line of sorted) raw.push(rows.get(line)!)
    const parsed = makeSheet(name, raw)
    for (const record of parsed.body) record.line = sorted[record.line - 1] + 1
    return parsed
  }).filter(sheet => sheet.body.length && sheet.headers.length)
  if (!sheets.length) throw new Error('未找到有效工作表。请确认第一行包含列名，且至少有一条数据。')
  return sheets
}

export function makeWorkbook(rows: Sku[], template = false) {
  const columns: Field[] = [
    'store', 'sku', 'category', 'priceBand', 'launchBatch', 'launchDate', 'firstLaunch', 'exposure',
    'clicks', 'ctr', 'orders', 'cvr', 'returnRate', 'gmv', 'image', 'imageType', 'faceId', 'modelId',
  ]
  if (!template) columns.push('excluded', 'mergedId')
  const matrix: Cell[][] = [columns.map(k => fields[k])]
  for (const row of rows) {
    const line: Cell[] = [
      row.store, row.sku, row.category, row.priceBand, row.launchBatch, row.launchDate, row.firstLaunch ? '是' : '否',
      row.exposure, row.clicks, ratio(row.clicks, row.exposure), row.orders, ratio(row.orders, row.clicks),
      row.returnRate, row.gmv, row.image, row.issue || '模特图', row.faceId, row.modelId || '',
    ]
    if (!template) line.push(row.excluded ? '是' : '否', row.mergedId ?? '')
    matrix.push(line)
  }
  const sheet = XLSX.utils.aoa_to_sheet(matrix)
  sheet['!cols'] = columns.map(k => ({ wch: k === 'image' ? 46 : k === 'store' ? 32 : k === 'mergedId' ? 40 : 18 }))
  sheet['!autofilter'] = { ref: sheet['!ref']! }
  for (let r = 1; r < matrix.length; r++) {
    columns.forEach((key, c) => {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })]
      if (cell && ['ctr', 'cvr', 'returnRate'].includes(key)) cell.z = '0.00%'
      if (cell && key === 'gmv') cell.z = '#,##0.00'
    })
  }
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, '店铺商品数据')
  return workbook
}

export function downloadWorkbook(rows: Sku[], template: boolean) {
  const name = template ? 'ATELIER-X-标准示例表格.xlsx' : 'ATELIER-X-认领明细-' + isoDay() + '.xlsx'
  XLSX.writeFile(makeWorkbook(rows, template), name, { compression: true })
}
