import { useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, CloudUpload, Download, FileCheck2, FileDown, FileSpreadsheet, LoaderCircle, RotateCcw } from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { number, percent } from '../utils/format'
import { ratio } from '../utils/quantEngine'
import { autoMap, fieldKeys, fields, mapSheet, suggestedSheet, type ImportSheet } from '../utils/importMapper'
import { sampleRows, demoData } from '../data/demo'
import { Modal, Select } from './ui'

interface ImportFile { name: string; sheets: ImportSheet[] }

function MappingPanel({ file, close }: { file: ImportFile; close: () => void }) {
  const { data, dispatch, notify, today } = useStudio()
  const [index, setIndex] = useState(() => suggestedSheet(file.sheets))
  const sheet = file.sheets[index]
  const [mapping, setMapping] = useState(() => autoMap(sheet.headers))
  const { errors, skipped, warnings, rows } = useMemo(() => mapSheet(sheet, mapping, data.models, today),
    [sheet, mapping, data.models, today])
  const excluded = rows.filter(r => r.excluded).length
  const count = Object.values(mapping).filter(v => v >= 0).length

  function apply() {
    if (errors.length || !rows.length) return
    dispatch({ type: 'import', rows, fileName: file.name })
    notify({ text: '已导入 ' + rows.length + ' 条记录，剔除 ' + excluded + ' 张非模特图。' })
    close()
  }
  return (
    <Modal title="智能列映射" kicker="Column mapping" onClose={close} className="mapping-modal">
      <div className="file-heading">
        <span className="file-name"><FileSpreadsheet size={17} />{file.name}</span>
        <Select aria-label="工作表" value={index} onChange={e => {
          const n = +e.target.value
          setIndex(n)
          setMapping(autoMap(file.sheets[n].headers))
        }}>
          {file.sheets.map((s, i) => <option key={s.name} value={i}>{s.name} · {s.body.length} 行</option>)}
        </Select>
        <button className="text-btn accent" onClick={() => setMapping(autoMap(sheet.headers))}><RotateCcw size={14} />重新识别</button>
      </div>
      <p className="hint">已匹配 {count} 个字段。请核对标星列，点击量和点击率至少提供一项。支付与点击优先使用数量列。</p>
      <div className="mapping-grid">
        {fieldKeys.map(key => {
          const required = ['store', 'sku', 'category', 'exposure'].includes(key)
          const missing = mapping[key] < 0
          return (
            <label className={'field' + (missing ? ' unmapped' : '')} key={key}>
              <span>{fields[key]}{required && <b> *</b>}</span>
              <Select aria-label={fields[key]} value={mapping[key]} onChange={e => setMapping({ ...mapping, [key]: +e.target.value })}>
                <option value={-1}>未映射</option>
                {sheet.headers.map((s, i) => <option key={i} value={i}>{s} · 第 {i + 1} 列</option>)}
              </Select>
            </label>
          )
        })}
      </div>
      {errors.length > 0 && <div className="form-error" role="alert">{errors.join('，')}</div>}
      {warnings.length > 0 && <ul className="map-warnings">{warnings.map(w => <li key={w}>{w}</li>)}</ul>}
      {skipped.length > 0 && <details className="expandable">
        <summary>将跳过 {skipped.length} 行异常数据<ChevronDown size={15} /></summary>
        <div className="skip-reasons">{skipped.map(s => <div key={s}>{s}</div>)}</div>
      </details>}
      {rows.length > 0 && <>
        <div className="preview-label">导入预览 <small>{rows.length} 行中将剔除 {excluded} 张非模特图</small></div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="导入预览">
          <table className="data-table">
            <thead><tr><th>店铺</th><th>SKU</th><th>类目</th><th>曝光</th><th>点击</th><th>CTR</th><th>CVR</th><th>图片识别</th><th>人脸簇</th></tr></thead>
            <tbody>{rows.slice(0, 3).map(row =>
              <tr key={row.id}>
                <td>{row.store}</td><td>{row.sku}</td><td>{row.category}</td>
                <td>{number(row.exposure)}</td><td>{number(row.clicks)}</td>
                <td>{percent(ratio(row.clicks, row.exposure))}</td><td>{percent(ratio(row.orders, row.clicks))}</td>
                <td>{row.issue || '模特图'}</td><td>{row.faceId || '—'}</td>
              </tr>)}</tbody>
          </table>
        </div>
      </>}
      <div className="mapping-actions">
        <p>确认后替换当前 SKU 与换模记录，保留模特档案和合作意向。</p>
        <div className="flex gap-3">
          <button className="btn" onClick={close}>取消</button>
          <button className="btn primary" onClick={apply} disabled={!!errors.length || !rows.length}>确认导入 {rows.length} 行<ArrowRight size={15} /></button>
        </div>
      </div>
    </Modal>
  )
}

export function Importer() {
  const { data, dispatch, notify } = useStudio()
  const picker = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<ImportFile>()
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')

  async function readFile(input?: File) {
    if (!input || busy) return
    setBusy(true)
    setError('')
    try {
      const [{ parseWorkbook }, buffer] = await Promise.all([import('../utils/workbooks'), input.arrayBuffer()])
      setFile({ name: input.name, sheets: parseWorkbook(new Uint8Array(buffer), input.name) })
    } catch (cause) {
      const message = cause instanceof Error && /[\u4e00-\u9fff]/.test(cause.message) ? cause.message : '表格读取失败。请检查文件是否损坏或受密码保护。'
      setError(message)
    } finally { setBusy(false) }
  }

  async function download(template: boolean) {
    setBusy(true)
    setError('')
    try {
      const { downloadWorkbook } = await import('../utils/workbooks')
      downloadWorkbook(template ? sampleRows() : data.rows, template)
    } catch { setError('未能生成表格，请重试。') }
    finally { setBusy(false) }
  }

  return (
    <section className="importer" aria-label="数据导入">
      <div className="upload-grid">
        <input hidden type="file" id="workbook-picker" accept=".xlsx,.xls,.csv" ref={picker} disabled={busy} aria-label="选择 Excel 或 CSV 文件"
          onChange={e => { void readFile(e.target.files?.[0]); e.target.value = '' }} />
        <button className={'dropzone' + (dragging ? ' dragging' : '')} disabled={busy}
          onClick={() => picker.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false) }}
          onDrop={e => { e.preventDefault(); setDragging(false); void readFile(e.dataTransfer.files[0]) }}>
          {busy ? <LoaderCircle className="animate-spin" size={32} /> : <CloudUpload size={35} />}
          <div>
            <h2>{busy ? '正在处理表格…' : dragging ? '松开以读取表格' : <>拖入店铺表格，或<span>点击选择文件</span></>}</h2>
            <p>支持 .xlsx、.xls、.csv · 本地解析，确认映射后导入</p>
          </div>
        </button>
        <div className="upload-actions">
          <button className="btn ghost" onClick={() => download(true)} disabled={busy}><Download size={16} />下载标准示例表格 (.xlsx)</button>
          <button className="btn" disabled={busy} onClick={() => {
            dispatch({ type: 'reset', demo: demoData() })
            setError('')
            notify({ text: '已恢复唯品会示例数据' })
          }}><RotateCcw size={16} />一键加载唯品会示例数据</button>
          <button className="text-btn" onClick={() => download(false)} disabled={busy}><FileDown size={15} />导出当前认领明细 (.xlsx)</button>
        </div>
      </div>
      {data.fileName && <div className="current-file"><FileCheck2 size={15} />{data.fileName}</div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {file && <MappingPanel file={file} close={() => setFile(undefined)} />}
    </section>
  )
}
