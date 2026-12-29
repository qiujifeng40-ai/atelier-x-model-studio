import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeftRight,
  Expand, ScanFace, ShieldCheck,
} from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { categories, type Model, type Look, type Rescue } from '../types'
import { beforeImage } from '../data/models'
import { aggregate, performanceSeries, uplift, type Performance } from '../utils/quantEngine'
import { colorSign, money, number, pad, percent, signed, skuAlias, storeAlias, unique } from '../utils/format'
import { DataBadge, Empty, Help, Modal, Photo, SectionTitle, Select, Sparkline } from '../components/ui'
import { SkuTable } from '../components/SkuTable'
import '../styles/dossier.css'

function ModelStrip() {
  const { model, visible, go } = useStudio()
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const selected = strip.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (selected && strip.current) {
      strip.current.scrollLeft = selected.offsetLeft - (strip.current.clientWidth - selected.offsetWidth) / 2
    }
  }, [model?.id])
  return (
    <div className="dossier-top">
      <div className="model-strip" ref={strip} role="group" aria-label="选择模特">
        {visible.map(m => (
          <button key={m.id} onClick={() => go('dossier', m.id)} aria-pressed={model?.id === m.id}>
            <Photo src={m.photo} alt="" />
            <span><small>{m.id}</small>{m.name}</span>
          </button>
        ))}
      </div>
      <DataBadge />
    </div>
  )
}

function Seal() {
  return <svg viewBox="0 0 140 140" className="seal" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth=".55">
      <circle cx="70" cy="70" r="68" />
      <circle cx="70" cy="70" r="41" />
      <circle cx="70" cy="70" r="38" />
      {Array.from({ length: 36 }, (_, i) =>
        <ellipse key={i} cx="70" cy="70" rx="65" ry="44" transform={'rotate(' + i * 5 + ' 70 70)'} />)}
    </g>
    <text x="68" y="82" textAnchor="middle" fontSize="40" letterSpacing="-3" fill="currentColor">AX</text>
  </svg>
}

function Certificate({ model }: { model: Model }) {
  const { data } = useStudio()
  return (
    <section className="certificate">
      <div className="cert-content">
        <Seal />
        <h2><ShieldCheck size={20} />数字资产与版权认证
          {data.source === 'import' && model.license && <small className="first-mark">示例凭证</small>}
        </h2>
        <dl>
          <div><dt>数字资产编号</dt><dd className="mono">AX-VM-2026-{model.id}</dd></div>
          <div><dt>签约机构</dt><dd>ATELIER X · <span className="whitespace-nowrap">星海途虚拟模特经纪</span></dd></div>
          <div><dt>人脸一致性评分</dt><dd>{model.score == null ? '待评估' : model.score + '%'}</dd></div>
          <div><dt>商用授权防伪编码</dt><dd className="mono">{model.license || '待签发'}</dd></div>
          <div><dt>版权状态</dt><dd className="accent">{model.license ? '版权已登记 · 可商用授权' : '待核验'}</dd></div>
        </dl>
      </div>
    </section>
  )
}

function PerformancePanel({ metrics }: { metrics: Performance }) {
  const { data } = useStudio()
  const series = performanceSeries(metrics.comparisons)
  const heatmap = categories.map(category => ({
    category, fit: aggregate(metrics.comparisons.filter(c => c.row.category === category)),
  }))
  return (
    <section className="performance-panel" aria-label="核心战绩">
      <div className="performance-title">
        <h2>实测战绩</h2>
        <span>{data.firstOnly ? '仅首发 · ' : ''}实测 {metrics.count} 款 · 有效对标 {metrics.matched} 款</span>
      </div>
      <dl className="performance-stats">
        <div>
          <dt>点击率溢价<Help text="相对同盘 CTR 的提升幅度。折线按上新时间展示累计曝光加权溢价。" /></dt>
          <dd className={metrics.premium != null && metrics.premium < 0 ? 'negative' : 'accent'}>
            {signed(metrics.premium)}
            <Sparkline points={series} label={'累计点击率溢价 ' + series.map(v => signed(v)).join(' / ')} />
          </dd>
        </div>
        <div>
          <dt>支付转化指数<Help text="以同盘支付转化率为 100，按各款点击量加权汇总。" /></dt>
          <dd>{number(metrics.cvrIndex, 1)}</dd>
        </div>
        <div>
          <dt>退货率控制<Help text="退货率与同盘基准之差，单位为百分点。负值表示退货率更低。" /></dt>
          <dd className={colorSign(metrics.returnDelta, true)}>{signed(metrics.returnDelta, '')}{metrics.returnDelta != null && <small>pp</small>}</dd>
        </div>
      </dl>
      <div className="heatmap-title">
        <span>各品类适配热力图</span><small>点击率溢价 · 无对标以 — 表示</small>
      </div>
      <div className="heatmap">
        {heatmap.map(({ category, fit }) => (
          <div key={category} title={category + ' · 实测 ' + fit.count + ' 款'}
            style={fit.premium == null ? {} : {
              backgroundColor: 'rgba(' + (fit.premium >= 0 ? '201,179,140,' : '201,107,99,') +
                Math.min(.4, .08 + Math.abs(fit.premium) * .9) + ')',
            }}>
            <span>{category}</span><strong>{signed(fit.premium)}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

function Lookbook({ model, metrics }: { model: Model; metrics: Performance }) {
  const [index, setIndex] = useState<number | null>(null)
  const looks: Look[] = [...model.looks]
  for (const { row } of metrics.comparisons) {
    if (row.image && !row.issue && !looks.some(l => l.photo === row.image)) {
      looks.push({ photo: row.image, label: row.category, score: null })
    }
    if (looks.length >= 6) break
  }
  if (looks.length === 1) looks.push({ ...looks[0], label: '面部细节', detail: true })
  const selected = index == null ? null : looks[index]
  const change = (offset: number) => setIndex(i => ((i ?? 0) + looks.length + offset) % looks.length)
  return (
    <section className="block-section">
      <SectionTitle title="多造型一致性图鉴">
        <span className="lookbook-season">Lookbook</span>
      </SectionTitle>
      <div className={'lookbook' + (looks.length === 2 ? ' two-looks' : '')}>
        {looks.map((look, i) => (
          <button key={i} onClick={() => setIndex(i)}>
            <div className="look-photo">
              <Photo src={look.photo} alt={model.name + ' ' + look.label} className={look.detail ? 'close-up' : ''} fallback={model.photo} />
              <span className="look-score"><ScanFace size={15} />{look.score == null ? '待评估' : '一致性 ' + look.score + '%'}</span>
              <Expand size={18} className="zoom-icon" />
            </div>
            <div className="look-caption"><span>LOOK {pad(i + 1)}</span>{look.label}</div>
          </button>
        ))}
      </div>
      {selected && <Modal title={model.name + ' · ' + selected.label} className="lightbox" onClose={() => setIndex(null)}>
        <div className="lightbox-content" onKeyDown={e => {
          if (e.key === 'ArrowLeft') change(-1)
          if (e.key === 'ArrowRight') change(1)
        }}>
          <Photo src={selected.photo} alt={selected.label} className={selected.detail ? 'close-up' : ''} fallback={model.photo} />
          <button aria-label="上一张" onClick={() => change(-1)}><ChevronLeft /></button>
          <button aria-label="下一张" onClick={() => change(1)}><ChevronRight /></button>
        </div>
      </Modal>}
    </section>
  )
}

function ComparisonCase({ record, model }: { record: Rescue; model: Model }) {
  const { internal, data } = useStudio()
  const [position, setPosition] = useState(50)
  const previous = data.models.find(m => m.id === record.a.modelId && (internal || m.status === 'published'))
  const priorLabel = previous?.name ?? (record.a.modelId ? '原模特' : '常规拍摄')
  const stores = unique([...data.rows.map(r => r.store), ...data.rescues.map(r => r.store)])
  const ctr = uplift(record.b.ctr, record.a.ctr), cvr = uplift(record.b.cvr, record.a.cvr)
  return (
    <div className="comparison-case">
      <div className="split-view">
        <Photo src={model.photo} alt={'Version B · ' + model.name} />
        <Photo src={previous?.photo ?? beforeImage} alt={'Version A · ' + priorLabel}
          style={{ clipPath: 'inset(0 ' + (100 - position) + '% 0 0)' }} />
        {position > 20 && <span className="version-a-label">A</span>}
        {position < 80 && <span className="version-b-label">B</span>}
        {position > 0 && position < 100 && <div className="split-handle" style={{ left: position + '%' }}><ChevronsLeftRight size={19} /></div>}
        <input aria-label="拖动对比 Version A 与 Version B" type="range" min={0} max={100} value={position}
          onChange={e => setPosition(+e.target.value)} />
      </div>
      <div className="case-summary">
        <div className="eyebrow">Version A / Version B</div>
        <h3>{record.category} · 同款换模</h3>
        <p>{internal ? record.store : storeAlias(record.store, stores)}<span className="mono">{internal ? record.sku : skuAlias(record.sku)}</span></p>
        <div className="segmented compare-mode">
          <button onClick={() => setPosition(100)} aria-pressed={position === 100}>Version A</button>
          <button onClick={() => setPosition(50)} aria-pressed={position > 0 && position < 100}>滑动对比</button>
          <button onClick={() => setPosition(0)} aria-pressed={position === 0}>Version B</button>
        </div>
        <dl className="case-lift">
          <div><dt>点击率提升 · CTR</dt><dd className={colorSign(ctr)}>{signed(ctr)}</dd></div>
          <div><dt>支付转化提升 · CVR</dt><dd className={colorSign(cvr)}>{signed(cvr)}</dd></div>
        </dl>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>版本</th><th>拍摄</th>{internal && <><th>CTR</th><th>CVR</th><th>GMV</th></>}</tr></thead>
            <tbody>{([record.a, record.b]).map((v, i) => (
              <tr key={i}>
                <td>Version {i ? 'B' : 'A'}</td>
                <td>{i ? model.name : priorLabel}</td>
                {internal && <><td>{percent(v.ctr)}</td><td>{percent(v.cvr)}</td><td>{money(v.gmv)}</td></>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function Cases({ model }: { model: Model }) {
  const { data, internal, go } = useStudio()
  const [recordId, setRecord] = useState('')
  const records = data.rescues.filter(r => r.b.modelId === model.id)
  const current = records.find(r => r.id === recordId) ?? records[0]
  return (
    <section className="block-section">
      <SectionTitle title="同品类视觉对比案例">
        {records.length > 1 && <Select aria-label="切换换模案例" value={current.id} onChange={e => setRecord(e.target.value)}>
          {records.map((r, index) => <option key={r.id} value={r.id}>{pad(index + 1)} · {internal ? r.sku : skuAlias(r.sku)}</option>)}
        </Select>}
      </SectionTitle>
      {current ? <ComparisonCase key={current.id} record={current} model={model} /> :
        <Empty title="暂未收录同款换模案例">
          {internal && <button className="btn" onClick={() => go('arena')}>前往总榜记录换模<ArrowRight size={15} /></button>}
        </Empty>}
    </section>
  )
}

export default function DossierPage() {
  const { model, stats, internal, openBooking, go } = useStudio()
  const metrics = model && stats.byModel.get(model.id) || aggregate([])
  if (!model) return <div className="wrap block-section"><Empty title="暂无已发布档案"><button className="btn" onClick={() => go('arena')}>查看内部总榜</button></Empty></div>
  return (
    <div className="wrap dossier">
      <ModelStrip />
      <div key={model.id}>
        <section className="profile">
          <div className="profile-portrait">
            <Photo src={model.photo} alt={model.name + ' 签约肖像'} fetchPriority="high" />
            <span className="profile-number">{model.id}</span>
          </div>
          <div className="profile-body">
            <div className="profile-heading">
              <div>
                <div className="eyebrow">Model Dossier</div>
                <h1>{model.name}<span>{model.latin}</span></h1>
                <p>{model.style}</p>
              </div>
              {model.status === 'published'
                ? <button className="btn primary" onClick={() => openBooking({ modelId: model.id })}><CalendarDays size={16} />预约合作</button>
                : <button className="btn ghost" onClick={() => go('arena')}>{model.status === 'watch' ? '淘汰观察' : '内部候选'}<ArrowRight size={15} /></button>}
            </div>
            <Certificate model={model} />
            <PerformancePanel metrics={metrics} />
          </div>
        </section>
        {metrics.count > 0 && <details className="raw-details" key={String(internal)}>
          <summary>查看 {metrics.count} 款实测明细<span>{internal ? '内部明文' : '已脱敏'}<ChevronDown size={16} /></span></summary>
          <SkuTable comparisons={metrics.comparisons} />
        </details>}
        <Lookbook model={model} metrics={metrics} />
        <Cases model={model} />
      </div>
    </div>
  )
}
