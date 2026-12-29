import { useMemo, useState, type FormEvent } from 'react'
import {
  ArrowRight, ArrowUpRight, Ban, ChevronDown, ImageOff, Link2, Merge, RotateCcw,
  Search, UserRoundPlus,
} from 'lucide-react'
import { Importer } from '../components/Importer'
import { Empty, Modal, PageTitle, Pagination, Photo, SectionTitle, Select } from '../components/ui'
import { useStudio } from '../context/StudioContext'
import { flatlay, hanger } from '../data/models'
import { clustersFor, newModel, nextModelId, type Cluster } from '../utils/clusters'
import { money, newId, number, pad, percent, unique } from '../utils/format'
import { ratio } from '../utils/quantEngine'
import type { Sku } from '../types'
import '../styles/studio.css'

function Thumbnail({ row }: { row: Sku }) {
  if (!row.image || row.issue === '缺少主图') return <span className="missing-picture" aria-label="缺少主图"><ImageOff size={18} /></span>
  return (
    <span className="sku-thumb">
      <Photo alt={row.sku} src={row.image} fallback={row.issue === '衣架图' ? hanger : row.issue ? flatlay : undefined} />
    </span>
  )
}

function ImageFilter({ flagged }: { flagged: Sku[] }) {
  const { dispatch } = useStudio()
  const [expanded, setExpanded] = useState(false)
  const [page, setPage] = useState(0)
  const excluded = flagged.filter(r => r.excluded).length
  const size = expanded ? 8 : 2
  const current = expanded && page * size < flagged.length ? page : 0
  return (
    <section className="studio-section">
      <SectionTitle title="非模特图自动过滤" caption="按主图地址与图片类型识别平铺、衣架、细节和缺图。剔除后不参与聚簇与同盘计算。">
        <div className="filter-utils">
          <span>已剔除 {excluded} / {flagged.length}</span>
          {flagged.length > 0 && <button className="text-btn accent" onClick={() => dispatch({ type: 'filterAll', excluded: !excluded })}>
            {excluded ? '全部恢复' : '全部剔除'}
          </button>}
          {flagged.length > 2 && <button className="text-btn" onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '展开全部'}<ChevronDown size={14} /></button>}
        </div>
      </SectionTitle>
      {flagged.length ? <div className="flagged-grid">
        {flagged.slice(current * size, (current + 1) * size).map(row => (
          <div className="flagged-image" key={row.id}>
            <Thumbnail row={row} />
            <div className="flagged-caption">
              <div><span className="mono">{row.sku}</span><span className={row.excluded ? 'watch' : 'positive'}>{row.issue} · {row.excluded ? '已剔除' : '已恢复'}</span></div>
              <p>{row.store} · {row.category}</p>
            </div>
            <button className="btn small" onClick={() => dispatch({ type: 'filterImage', id: row.id })}>
              {row.excluded ? <RotateCcw size={14} /> : <Ban size={14} />}{row.excluded ? '恢复' : '剔除'}
            </button>
          </div>
        ))}
      </div> : <p className="hint">本次未检出非模特图。</p>}
      {expanded && <Pagination page={current} size={size} total={flagged.length} onPage={setPage} />}
    </section>
  )
}

function ClusterDetail({ cluster, close }: { cluster: Cluster; close: () => void }) {
  const { data } = useStudio()
  const [page, setPage] = useState(0)
  return (
    <Modal title={'聚簇明细 · ' + cluster.label} kicker="Cluster detail" className="cluster-detail" onClose={close}>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="聚簇 SKU">
        <table className="data-table">
          <thead>
            <tr><th>主图</th><th>SKU / 店铺</th><th>模特</th><th>类目 / 批次</th><th>曝光</th><th>点击</th><th>CTR</th><th>CVR</th><th>退货率</th><th>GMV</th></tr>
          </thead>
          <tbody>
            {cluster.rows.slice(page * 8, (page + 1) * 8).map(r => (
              <tr key={r.id}>
                <td><Thumbnail row={r} /></td>
                <td>{r.sku}<small>{r.store}</small></td>
                <td>{data.models.find(m => m.id === r.modelId)?.name ?? '待认领'}</td>
                <td>{r.category}<small>{r.launchBatch}</small></td><td>{number(r.exposure)}</td><td>{number(r.clicks)}</td>
                <td>{percent(ratio(r.clicks, r.exposure))}</td><td>{percent(ratio(r.orders, r.clicks))}</td>
                <td>{percent(r.returnRate)}</td><td>{money(r.gmv)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={cluster.rows.length} size={8} onPage={setPage} />
    </Modal>
  )
}

type BindingType = 'existing' | 'create' | 'merge'
type Binding = { type: BindingType; clusters: Cluster[] }

function BindingModal({ binding, close, complete }: {
  binding: Binding; close: () => void; complete: (id: string | null) => void
}) {
  const { data, dispatch, notify } = useStudio()
  const { clusters } = binding
  const [type, setType] = useState<BindingType>(binding.type)
  const rows = clusters.flatMap(c => c.rows)
  const assigned = unique(rows.map(r => r.modelId).filter(Boolean))
  const [id, setId] = useState(assigned.length === 1 ? assigned[0]! : type === 'merge' ? '' : data.models[0].id)
  const [error, setError] = useState('')
  const modelCode = nextModelId(data.models)
  const name = data.models.find(m => m.id === id)?.name
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const modelName = String(form.get('name') ?? '').trim()
    const style = String(form.get('style') ?? '').trim()
    if (type === 'create') {
      if (!modelName || !style) return setError('请填写模特姓名与风格。')
      if (data.models.some(m => m.name === modelName)) return setError('该姓名已存在，请选择绑定已有模特或更换姓名。')
    } else if (type === 'existing' && !name) return setError('请选择要绑定的模特。')
    const model = type === 'create' ? newModel(modelCode, modelName, style, rows) : undefined
    const modelId = model?.id ?? (id || null)
    const mergedId = type === 'merge' ? 'MERGE-' + newId().slice(0, 8).toUpperCase() : undefined
    dispatch({ type: 'clusters', keys: clusters.map(c => c.id), modelId, mergedId, model })
    notify({
      text: (mergedId ? '已合并 ' + clusters.length + ' 个聚簇，' : '') + rows.length + ' 款' +
        (modelId ? '已绑定 ' + modelId + ' ' + (model?.name ?? name) : '待认领'),
      link: modelId ? { label: '查看档案', page: 'dossier', id: modelId } : undefined,
    })
    complete(modelId)
  }
  return (
    <Modal title={type === 'merge' ? '合并聚簇' : type === 'existing' ? '绑定已有模特' : '新建模特编号'}
      kicker="Face assignment" onClose={close}>
      <div className="binding-preview">
        <div>{rows.slice(0, 5).map(row => <Thumbnail key={row.id} row={row} />)}</div>
        <span>{clusters.length} 个聚簇 · {rows.length} 款</span>
      </div>
      {type === 'merge' ? <p className="hint">合并后将统一认领，原始店铺与同盘基准保持不变。{assigned.length > 1 && '所选记录关联多个模特，请指定合并后的归属。'}</p>
        : <div className="segmented">
          <button aria-pressed={type === 'existing'} onClick={() => { setType('existing'); setError('') }}>绑定已有模特</button>
          <button aria-pressed={type === 'create'} onClick={() => { setType('create'); setError('') }}>新建模特编号</button>
        </div>}
      <form onSubmit={submit} className="binding-form" onInput={() => setError('')}>
        {type === 'create' ?
          <>
            <div className="form-grid">
              <label className="field">模特编号<input readOnly value={modelCode} /></label>
              <label className="field">模特姓名<input name="name" required maxLength={20} placeholder="填写姓名" /></label>
              <label className="field span-all">模特风格<input name="style" required maxLength={50} placeholder="例如 轻法式 · 柔和针织" /></label>
            </div>
            <p className="hint">新模特将以候选身份参加赛马，首张主图用作档案封面。</p>
          </> :
          <label className="field">{type === 'merge' ? '合并后绑定' : '选择模特编号'}
            <Select aria-label="选择模特编号" value={id} onChange={e => setId(e.target.value)}>
              {type === 'merge' && <option value="">暂不绑定，保留待认领</option>}
              {data.models.map(m => <option key={m.id} value={m.id}>{m.id} {m.name} · {m.style}</option>)}
            </Select>
          </label>}
        {!!assigned.length && type !== 'merge' && <p className="hint">确认后，所选款式的战绩将随绑定关系重新归属。</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={close}>取消</button>
          <button type="submit" className="btn primary">
            {type === 'merge' ? '确认合并' : type === 'create' ? '创建并绑定' : '确认绑定'}<ArrowRight size={15} />
          </button>
        </div>
      </form>
    </Modal>
  )
}

function FaceStudio({ clusters }: { clusters: Cluster[] }) {
  const { data } = useStudio()
  const pending = clusters.filter(c => !c.modelId)
  const [view, setView] = useState(pending.length ? 'pending' : 'all')
  const [store, setStore] = useState('')
  const [search, setSearch] = useState('')
  const [ids, setIds] = useState<string[]>([])
  const [detail, setDetail] = useState<Cluster | null>(null)
  const [binding, setBinding] = useState<Binding | null>(null)
  const [page, setPage] = useState(0)
  const filtered = clusters.filter(c => {
    if (store && !c.stores.includes(store)) return false
    if (view === 'pending' && c.modelId || view === 'bound' && !c.modelId) return false
    const query = search.toUpperCase().trim()
    const model = data.models.find(m => m.id === c.modelId)
    return !query || (c.label + ' ' + (model?.name ?? '') + ' ' + (c.modelId ?? '')).toUpperCase().includes(query)
      || c.rows.some(r => r.sku.toUpperCase().includes(query))
  })
  const selected = clusters.filter(c => ids.includes(c.id))
  const current = page * 9 < filtered.length ? page : 0
  const reset = () => { setIds([]); setPage(0) }
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter(k => id !== k) : [...ids, id])
  const begin = (type: BindingType, clusters = selected) => setBinding({ type, clusters })
  const choose = (key: string) => { setView(key); reset() }
  const complete = (modelId: string | null) => {
    setBinding(null)
    setStore('')
    setSearch('')
    choose(modelId && pending.some(c => !binding?.clusters.includes(c)) ? 'pending' : modelId ? 'bound' : 'pending')
  }
  return (
    <section className="studio-section face-studio">
      <SectionTitle title="AI 聚脸认领" caption="按店铺与人脸视觉簇分组。没有簇标签时，按模特编号、内置造型或相同图址归组。">
        <div className="cluster-search">
          <Select aria-label="按店铺筛选聚簇" value={store} onChange={e => { setStore(e.target.value); reset() }}>
            <option value="">全部店铺</option>
            {unique(clusters.flatMap(c => c.stores)).map(s => <option key={s}>{s}</option>)}
          </Select>
          <label><Search size={15} /><input aria-label="搜索聚簇" value={search} onChange={e => { setSearch(e.target.value); reset() }} placeholder="搜索簇、模特或 SKU" /></label>
        </div>
      </SectionTitle>
      <div className="cluster-tools">
        <div role="group" aria-label="认领状态" className="cluster-tabs">
          <button aria-pressed={view === 'pending'} onClick={() => choose('pending')}>待认领 <span>{pad(pending.length)}</span></button>
          <button aria-pressed={view === 'bound'} onClick={() => choose('bound')}>已绑定 <span>{pad(clusters.length - pending.length)}</span></button>
          <button aria-pressed={view === 'all'} onClick={() => choose('all')}>全部聚簇 <span>{pad(clusters.length)}</span></button>
        </div>
        <div className="cluster-actions">
          <span className="muted">已选 {selected.length}</span>
          <button disabled={selected.length < 2} className="btn small" onClick={() => begin('merge')}><Merge size={14} />合并聚簇</button>
          <button disabled={!selected.length} className="btn small" onClick={() => begin('create')}><UserRoundPlus size={14} />新建模特编号</button>
          <button disabled={!selected.length} className="btn small primary" onClick={() => begin('existing')}><Link2 size={14} />绑定已有模特</button>
        </div>
      </div>
      {!filtered.length && <Empty title={view === 'pending' ? '暂无待认领聚簇' : '暂无匹配聚簇'}>
        {(view !== 'all' || search || store) && <button className="btn" onClick={() => { choose('all'); setStore(''); setSearch('') }}>查看全部聚簇</button>}
      </Empty>}
      <div className="cluster-grid">
        {filtered.slice(current * 9, (current + 1) * 9).map(cluster => {
          const checked = ids.includes(cluster.id)
          const m = data.models.find(m => m.id === cluster.modelId)
          return (
            <article className={'cluster' + (checked ? ' selected' : '')} key={cluster.id}>
              <label>
                <div className="cluster-heading">
                  <input type="checkbox" checked={checked} onChange={() => toggle(cluster.id)} aria-label={'选择聚簇 ' + cluster.label} />
                  <span className="mono">{cluster.label}</span>
                  <small className={m ? 'positive' : 'watch'}>{m ? m.id + ' ' + m.name : cluster.conflict ? '归属冲突' : '待认领'}</small>
                </div>
                <div className="cluster-preview">
                  <div className="cluster-faces">
                    {cluster.rows.slice(0, 3).map(r => <Thumbnail row={r} key={r.id} />)}
                  </div>
                  <div>
                    <p title={cluster.stores.join(' / ')}>{cluster.stores.length === 1 ? cluster.stores[0] : cluster.stores.length + ' 家店铺'}</p>
                    <p className="mono">{cluster.rows[0].sku}{cluster.rows.length > 1 && ' 等'}</p>
                    <p>{unique(cluster.rows.map(r => r.category)).join(' · ')}</p>
                  </div>
                </div>
              </label>
              <div className="cluster-foot">
                <button className="text-btn" onClick={() => setDetail(cluster)}>{cluster.rows.length} 款明细<ArrowUpRight size={13} /></button>
                <button className="text-btn accent" onClick={() => begin('existing', [cluster])}>{m ? '更改绑定' : '认领绑定'}<ArrowRight size={14} /></button>
              </div>
            </article>
          )
        })}
      </div>
      <Pagination page={current} size={9} total={filtered.length} onPage={setPage} />
      {detail && <ClusterDetail cluster={detail} close={() => setDetail(null)} />}
      {binding && <BindingModal binding={binding} close={() => setBinding(null)} complete={complete} />}
    </section>
  )
}

export default function DataStudioPage() {
  const { data, go } = useStudio()
  const clusters = useMemo(() => clustersFor(data.rows), [data.rows])
  const flagged = data.rows.filter(r => r.issue)
  const count = data.rows.filter(r => !r.excluded).length
  return (
    <div className="wrap studio-page">
      <PageTitle kicker="Data & Face Studio" title="数据导入与 AI 聚脸认领">
        <button className="btn" onClick={() => go('arena')}>前往赛马总榜<ArrowUpRight size={16} /></button>
      </PageTitle>
      <Importer />
      <dl className="data-summary">
        <div><dt>商品总量</dt><dd>{number(data.rows.length)}</dd></div>
        <div><dt>有效模特图</dt><dd>{number(count)}</dd></div>
        <div><dt>人脸聚簇</dt><dd>{number(clusters.length)}</dd></div>
        <div><dt>待认领聚簇</dt><dd className="accent">{number(clusters.filter(c => !c.modelId).length)}</dd></div>
      </dl>
      <ImageFilter flagged={flagged} />
      <FaceStudio clusters={clusters} />
    </div>
  )
}
