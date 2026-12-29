import { Fragment, useMemo, useState } from 'react'
import {
  ArrowDown, ArrowDownRight, ArrowUp, ArrowUpDown, ArrowUpRight, ChevronDown, ChevronRight, CircleAlert,
  Eye, ListFilter, Rocket, Undo2,
} from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { BenchmarkBar } from '../components/BenchmarkBar'
import { RescueEditor, RescueLog } from '../components/RescueLog'
import { SkuTable } from '../components/SkuTable'
import { Empty, PageTitle, Photo, SectionTitle, Sparkline } from '../components/ui'
import type { Filters, Model, Sku } from '../types'
import {
  aggregate, benchmark, emptyFilters, performanceSeries, type Comparison, type Performance,
} from '../utils/quantEngine'
import { colorSign, money, number, pad, percent, signed } from '../utils/format'
import '../styles/arena.css'

function TestPanel({ tests, warning = false, add }: {
  tests: Comparison[]; warning?: boolean; add: (sku: Sku) => void
}) {
  const { data, go } = useStudio()
  const [expanded, setExpanded] = useState(false)
  const Icon = warning ? ArrowDownRight : ArrowUpRight
  return (
    <div className={'test-panel ' + (warning ? 'test-alert' : 'test-winner')}>
      <div className="test-title">
        <div><Icon size={18} /><h3>{warning ? '换模救活预警' : '跑赢大盘加推'}</h3><span>{pad(tests.length)}</span></div>
        <span>{warning ? 'CTR 溢价 < −12%' : 'CTR 溢价 > +15%'}</span>
      </div>
      {tests.length > 0 ? tests.slice(0, expanded ? tests.length : 3).map(c => {
        const { row } = c
        const model = data.models.find(m => m.id === row.modelId)
        return (
          <div className="test-row" key={row.id}>
            <Photo src={row.image || model?.photo} fallback={model?.photo} alt={row.category} />
            <div className="test-sku">
              <span title={row.sku} className="mono">{row.sku}</span>
              <small>{model?.name ?? '待认领'} · 第 {c.days} 天</small>
            </div>
            <div className="test-rates"><span>CTR {percent(c.ctr)}</span><small>基准 {percent(c.cohort.ctr)}</small></div>
            <strong className={colorSign(c.premium)}>{signed(c.premium)}</strong>
            {warning ? <button className="text-btn" onClick={() => add(row)}>换模<ChevronRight size={13} /></button> :
              <button className="text-btn" onClick={() => row.modelId ? go('dossier', row.modelId) : go('studio')}>
                {row.modelId ? '档案' : '认领'}<ChevronRight size={13} />
              </button>}
          </div>
        )
      }) : <p className="no-test">当前条件下暂无{warning ? '预警' : '加推'}款</p>}
      {tests.length > 3 && <button className="more-tests text-btn" onClick={() => setExpanded(!expanded)}>
        {expanded ? '收起' : '查看其余 ' + (tests.length - 3) + ' 款'}<ChevronDown size={13} />
      </button>}
    </div>
  )
}

const sortFields = {
  premium: '点击率溢价', cvrIndex: '转化指数', returnDelta: '退货率差', count: '实测款数', gmv: 'GMV',
}
type SortKey = keyof typeof sortFields

function ModelActions({ model }: { model: Model }) {
  const { dispatch, notify } = useStudio()
  const published = model.status === 'published', watch = model.status === 'watch'
  function promotion() {
    dispatch({ type: 'promotion', id: model.id, time: Date.now() })
    notify({
      text: model.name + (published ? '已从对外展厅撤回' : '已晋级发布到对外展厅'),
      link: published ? undefined : { label: '查看展厅', page: 'roster' },
    })
  }
  function toggleWatch() {
    dispatch({ type: 'watch', id: model.id })
    notify({
      text: model.name + (watch ? (model.previousStatus === 'published' ? '已恢复展厅发布' : '已恢复候选') :
        (published ? '已转入淘汰观察，暂停展厅展示' : '已转入淘汰观察')),
    })
  }
  return (
    <div className="model-actions">
      <button className={published ? 'withdraw' : 'promote'} onClick={promotion}>
        {published ? <Undo2 size={14} /> : <Rocket size={14} />}
        {published ? '已发布展厅 (可撤回)' : '晋级发布到对外展厅'}
      </button>
      <button className={'observe' + (watch ? ' watch' : '')} aria-pressed={watch} onClick={toggleWatch}>
        <Eye size={14} />{watch ? '取消观察' : '淘汰观察'}
      </button>
    </div>
  )
}

function Leaderboard({ byModel, filtered, reset }: {
  byModel: Map<string, Performance>; filtered: boolean; reset: () => void
}) {
  const { data, go } = useStudio()
  const [sortKey, setSortKey] = useState<SortKey>('premium')
  const [ascending, setAscending] = useState(false)
  const [selected, setSelected] = useState('')
  const ranked = data.models.filter(m => !filtered || byModel.has(m.id))
    .map(model => ({ model, metrics: byModel.get(model.id) ?? aggregate([]) }))
    .sort((a, b) => {
      const x = a.metrics[sortKey], y = b.metrics[sortKey]
      if (x == null) return y == null ? 0 : 1
      if (y == null) return -1
      return ascending ? x - y : y - x
    })
  function sort(key: SortKey) {
    setSortKey(key)
    setAscending(sortKey === key ? !ascending : key === 'returnDelta')
  }
  return (
    <section className="arena-section leaderboard">
      <SectionTitle title="内部模特总榜" caption="点击模特查看档案，展开排名行核对单款数据。淘汰观察期间暂停展厅展示。">
        <span className="leader-count">{ranked.length} 位模特</span>
      </SectionTitle>
      {!ranked.length ?
        <Empty title="当前条件下没有已认领的模特" text="调整筛选条件，或在工作台绑定待认领的商品。">
          <button className="btn" onClick={reset}><ListFilter size={14} />清空筛选</button>
        </Empty> : <>
          <div className="compact-sort">
            <span>排名依据</span>
            {(Object.keys(sortFields) as SortKey[]).map(k => (
              <button key={k} aria-pressed={sortKey === k} onClick={() => sort(k)}>
                {sortFields[k]}{sortKey === k && (ascending ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
              </button>
            ))}
          </div>
          <div className="table-wrap">
            <table className="data-table leader-table">
              <thead><tr>
                <th>排名</th><th>模特</th>
                {(Object.keys(sortFields) as SortKey[]).map(key => {
                  const Icon = sortKey === key ? ascending ? ArrowUp : ArrowDown : ArrowUpDown
                  return (
                    <th key={key} className="num" aria-sort={sortKey === key ? ascending ? 'ascending' : 'descending' : 'none'}>
                      <button onClick={() => sort(key)}>{sortFields[key]}<Icon size={13} /></button>
                    </th>
                  )
                })}
                <th>状态</th><th>操作</th>
              </tr></thead>
              <tbody>
                {ranked.map(({ model: m, metrics }, i) => {
                  const open = m.id === selected
                  return (
                    <Fragment key={m.id}>
                      <tr className="rank-row" data-model={m.id}>
                        <td><button className="rank-toggle" aria-label={(open ? '收起' : '展开') + m.name + '实测明细'}
                          disabled={!metrics.count} aria-expanded={open} onClick={() => setSelected(open ? '' : m.id)}>
                          <ChevronRight size={14} />{pad(i + 1)}
                        </button></td>
                        <td><button className="leader-profile" onClick={() => go('dossier', m.id)}>
                          <Photo src={m.photo} alt="" /><span>{m.name}<small>{m.id}</small></span>
                        </button></td>
                        <td className={'num premium-cell ' + colorSign(metrics.premium)}>
                          <span className="mobile-caption">点击率溢价</span>
                          <Sparkline points={performanceSeries(metrics.comparisons)} label={m.name + ' 累计溢价趋势'} />{signed(metrics.premium)}
                        </td>
                        <td className="num"><span className="mobile-caption">转化指数</span>{number(metrics.cvrIndex, 1)}</td>
                        <td className={'num ' + colorSign(metrics.returnDelta, true)}><span className="mobile-caption">退货率差</span>{signed(metrics.returnDelta, ' pp')}</td>
                        <td className="num"><span className="mobile-caption">实测款数</span>{metrics.count}</td>
                        <td className="num"><span className="mobile-caption">GMV</span>{money(metrics.gmv)}</td>
                        <td><span className={'rank-status ' + m.status}>{m.status === 'published' ? '已发布' : m.status === 'candidate' ? '候选' : '观察中'}</span></td>
                        <td><ModelActions model={m} /></td>
                      </tr>
                      {open && metrics.count > 0 && <tr className="row-breakdown"><td colSpan={9}>
                        <div className="row-breakdown-content">
                          <p>{m.name} · {metrics.count} 款 <span>曝光 {number(metrics.exposure)}</span>
                            <span>点击 {number(metrics.clicks)}</span><span>CTR {percent(metrics.ctr)}</span>
                            <span>CVR {percent(metrics.cvr)}</span><span>退货率 {percent(metrics.returnRate)}</span>
                          </p>
                          <SkuTable comparisons={metrics.comparisons} />
                        </div>
                      </td></tr>}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>}
    </section>
  )
}

export default function ArenaPage() {
  const { data, stats, go, today } = useStudio()
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [editor, setEditor] = useState<{ seed?: Sku } | null>(null)
  const filtered = Object.values(filters).some(arr => arr.length)
  const result = useMemo(() => filtered ? benchmark(data.rows, data.firstOnly, filters, today) : stats,
    [data.rows, data.firstOnly, filtered, filters, stats, today])
  const { comparisons, cohorts, warnings, winners, byModel } = result
  const pending = comparisons.filter(c => !c.row.modelId).length
  return (
    <div className="wrap arena">
      <PageTitle title="内部赛马与淘汰总榜" kicker="Performance Arena">
        <button className="btn" onClick={() => document.getElementById('rescue-log')?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
          换模救活记录<ArrowDown size={15} />
        </button>
      </PageTitle>
      <BenchmarkBar filters={filters} change={setFilters} cohorts={cohorts} count={comparisons.length} />
      <section className="arena-section fast-test">
        <SectionTitle title="3–5 天点击率快测">
          <span className="as-of">上新后第 3 至 5 天 · 截至 <span className="mono">{today}</span></span>
        </SectionTitle>
        <div className="test-panels">
          <TestPanel warning tests={warnings} add={seed => setEditor({ seed })} />
          <TestPanel tests={winners} add={seed => setEditor({ seed })} />
        </div>
      </section>
      {pending > 0 && <button className="pending-rows" onClick={() => go('studio')}>
        <CircleAlert size={14} />{pending} 款待认领，仅计入同盘基准<span>去认领 <ArrowUpRight size={13} /></span>
      </button>}
      <Leaderboard byModel={byModel} filtered={filtered} reset={() => setFilters(emptyFilters())} />
      <RescueLog key={data.rescues[0]?.id} add={() => setEditor({ seed: warnings[0]?.row })} />
      {editor && <RescueEditor seed={editor.seed} close={() => setEditor(null)} />}
    </div>
  )
}
