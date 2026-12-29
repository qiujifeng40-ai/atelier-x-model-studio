import { useEffect, useRef, useState } from 'react'
import { ChevronDown, RotateCcw, Sigma } from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import type { Dimension, Filters } from '../types'
import { dimensions, emptyFilters, type Cohort } from '../utils/quantEngine'
import { number, percent, unique } from '../utils/format'
import { Pagination } from './ui'

function MultiFilter({ label, values, selected, change }: {
  label: string; values: string[]; selected: string[]; change: (values: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function outside(event: Event) {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        anchor.current?.querySelector('button')?.focus()
      }
    }
    if (open) {
      document.addEventListener('pointerdown', outside)
      document.addEventListener('focusin', outside)
      document.addEventListener('keydown', close)
    }
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className={'multi-filter' + (selected.length ? ' active' : '')} ref={anchor}>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{label}</span>
        <strong>{selected.length ? selected.join('、') : '全部' + label}</strong>
        <ChevronDown size={15} />
      </button>
      {open && <div className="filter-options" role="group" aria-label={label}>
        <button onClick={() => { change([]); setOpen(false) }}>全部{label}</button>
        <div>
          {values.map(s =>
            <label key={s}>
              <input type="checkbox" checked={selected.includes(s)}
                onChange={e => change(e.target.checked ? [...selected, s] : selected.filter(v => v !== s))} />
              {s}
            </label>)}
        </div>
        <button onClick={() => setOpen(false)}>完成 {selected.length > 0 && '(' + selected.length + ')'}</button>
      </div>}
    </div>
  )
}

function CohortBreakdown({ cohorts }: { cohorts: Cohort[] }) {
  const [page, setPage] = useState(0)
  const size = 12
  const current = page * size < cohorts.length ? page : 0
  return (
    <div className="cohort-breakdown">
      <h3>同店铺 + 同二级类目 + 同价格带 + 同上新批次</h3>
      <div className="rules">
        <div><strong>CTR · 曝光加权</strong><p>基准为总点击 ÷ 总曝光。单款溢价为（单款 CTR − 同盘 CTR）÷ 同盘 CTR。</p></div>
        <div><strong>CVR · 点击加权</strong><p>基准为总支付订单 ÷ 总点击。单款指数为单款 CVR ÷ 同盘 CVR × 100。</p></div>
        <div><strong>退货率 · 订单加权</strong><p>基准为按支付订单量加权的退货率。单款减去基准，以百分点（pp）表示。</p></div>
      </div>
      <p className="hint">
        按以上权重跨同盘汇总至模特。剔除图、零曝光不参与，待认领款仅计入同盘。开启首发隔离时排除非首发。
        单款成盘或价格带、批次缺失时，回退至同店铺、同二级类目的全部有效款，不限价格带与批次。
        无可比款、指标缺失或分母为零时以 — 表示。仅有退货率、缺少订单量的款按权重 1 计入。
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="同盘基准明细">
        <table className="data-table">
          <thead><tr><th>店铺</th><th>二级类目</th><th>价格带</th><th>上新批次</th><th>计算口径</th>
            <th className="num">同盘 / 基准款</th><th className="num">基准曝光</th><th className="num">基准点击</th>
            <th className="num">CTR 基准</th><th className="num">CVR 基准</th><th className="num">退货率基准</th>
          </tr></thead>
          <tbody>{cohorts.slice(current * size, (current + 1) * size).map(c => (
            <tr key={c.key}>
              <td>{c.store}</td><td>{c.category}</td><td>{c.priceBand}</td><td className="mono">{c.launchBatch}</td>
              <td className={c.kind === 'strict' ? 'muted' : 'watch'}>
                {c.kind === 'strict' ? '严格同盘' : c.kind === 'fallback' ? '回退 · 同店同类' : '回退 · 样本不足'}
              </td>
              <td className="num">{c.strictCount} / {c.count}</td>
              <td className="num">{number(c.exposure)}</td><td className="num">{number(c.clicks)}</td>
              <td className="num">{percent(c.ctr)}</td><td className="num">{percent(c.cvr)}</td><td className="num">{percent(c.returnRate)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Pagination page={current} total={cohorts.length} size={size} onPage={setPage} />
    </div>
  )
}

export function BenchmarkBar({ filters, change, cohorts, count }: {
  filters: Filters; change: (filters: Filters) => void; cohorts: Cohort[]; count: number
}) {
  const { data, dispatch } = useStudio()
  const eligible = data.rows.filter(r => !r.excluded && r.exposure > 0)
  const fallback = cohorts.filter(c => c.kind !== 'strict').length
  return (
    <section aria-label="同盘基准筛选" className="benchmark-bar">
      <div className="benchmark-tools">
        {(Object.keys(dimensions) as Dimension[]).map(key => {
          const values = unique(eligible.map(r => r[key]))
          if (key === 'priceBand' || key === 'launchBatch') values.sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }))
          return <MultiFilter key={key} label={dimensions[key]} values={values} selected={filters[key]}
            change={items => change({ ...filters, [key]: items })} />
        })}
        <div className="isolation">
          <button className="isolation-control" role="switch" aria-checked={data.firstOnly}
            onClick={() => dispatch({ type: 'firstOnly' })}><i />新品首发数据隔离</button>
          <button className="text-btn" onClick={() => {
            change(emptyFilters())
            if (data.firstOnly) dispatch({ type: 'firstOnly' })
          }}><RotateCcw size={14} />重置筛选</button>
        </div>
      </div>
      <details className="expandable">
        <summary>
          <span><Sigma size={15} />同盘基准计算口径说明<ChevronDown size={14} /></span>
          <small>{data.firstOnly ? '仅首发 · ' : ''}{count} 款 · {cohorts.length} 组同盘 · {fallback} 组回退</small>
        </summary>
        <CohortBreakdown cohorts={cohorts} />
      </details>
    </section>
  )
}
