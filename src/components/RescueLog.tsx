import { useState, type FormEvent } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { categories, type Model, type Rescue, type Sku, type Version } from '../types'
import { beforeImage } from '../data/models'
import { colorSign, money, newId, percent, signed, unique } from '../utils/format'
import { ratio, uplift } from '../utils/quantEngine'
import { Empty, Modal, Pagination, Photo, SectionTitle, Select } from './ui'

type Rates = { ctr: string; cvr: string; gmv: string }
const asInput = (v: number | null) => v == null ? '' : String(Number((v * 100).toFixed(6)))
const blank = { ctr: '', cvr: '', gmv: '' }
const readRates = (row?: Sku): Rates => row ? {
  ctr: asInput(ratio(row.clicks, row.exposure)),
  cvr: asInput(ratio(row.orders, row.clicks)),
  gmv: row.gmv == null ? '' : String(row.gmv),
} : blank

function parseVersion(modelId: string, value: Rates): Version | null {
  const ctr = Number(value.ctr) / 100, cvr = Number(value.cvr) / 100
  const gmv = value.gmv.trim() ? Number(value.gmv) : null
  if (!value.ctr.trim() || !value.cvr.trim() || !Number.isFinite(ctr) || !Number.isFinite(cvr)
    || ctr < 0 || ctr > 1 || cvr < 0 || cvr > 1 || gmv != null && (!Number.isFinite(gmv) || gmv < 0)) return null
  return { modelId: modelId || null, ctr, cvr, gmv }
}

function VersionFields({ version, modelId, setModel, models, values, change }: {
  version: 'A' | 'B'; modelId: string; setModel: (id: string) => void
  models: Model[]; values: Rates; change: (next: Rates) => void
}) {
  return (
    <fieldset className="version-form">
      <legend>Version {version} <small>{version === 'A' ? '换模前' : '换模后'}</small></legend>
      <label className="field">拍摄模特
        <Select aria-label={'Version ' + version + ' 拍摄模特'} value={modelId} onChange={e => setModel(e.target.value)}>
          {version === 'A' && <option value="">常规拍摄</option>}
          {models.map(m => <option value={m.id} key={m.id}>{m.id} {m.name}</option>)}
        </Select>
      </label>
      {(['ctr', 'cvr', 'gmv'] as const).map(key => (
        <label className="field" key={key}>
          {key === 'ctr' ? '点击率 CTR (%)' : key === 'cvr' ? '支付转化率 CVR (%)' : 'GMV (¥) · 选填'}
          <input type="number" inputMode="decimal" step="any" min="0" max={key === 'gmv' ? undefined : 100}
            required={key !== 'gmv'} name={version + '-' + key} aria-label={'Version ' + version + ' ' + key.toUpperCase()}
            placeholder="0.00" value={values[key]} onChange={e => change({ ...values, [key]: e.target.value })} />
        </label>
      ))}
    </fieldset>
  )
}

export function RescueEditor({ seed, close }: { seed?: Sku; close: () => void }) {
  const { data, today, dispatch, notify } = useStudio()
  const options = data.rows.filter(r => !r.excluded)
  const first = seed ?? options[0]
  const [source, setSource] = useState(first?.id ?? '')
  const current = options.find(r => r.id === source)
  const [beforeId, setBeforeId] = useState(first?.modelId ?? '')
  const [afterId, setAfterId] = useState(() => data.models.find(m => m.id !== first?.modelId)!.id)
  const [before, setBefore] = useState(() => readRates(first))
  const [after, setAfter] = useState<Rates>(blank)
  const [error, setError] = useState('')
  const a = parseVersion(beforeId, before)
  const b = parseVersion(afterId, after)
  const ctr = a && b ? uplift(b.ctr, a.ctr) : null
  const cvr = a && b ? uplift(b.cvr, a.cvr) : null
  function switchBefore(id: string) {
    setBeforeId(id)
    if (afterId === id) setAfterId(data.models.find(m => m.id !== id)!.id)
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    const sku = current?.sku ?? field('sku')
    const store = current?.store ?? field('store')
    const category = current?.category ?? field('category')
    const date = field('date')
    if (!sku || !store || !category) return setError('请填写同款 SKU、店铺和二级类目。')
    if (!date || date > today) return setError('请选择不晚于今天的记录日期。')
    if (!a || !b) return setError('请填写两版的 CTR 与 CVR，范围为 0 到 100。GMV 不能为负。')
    if (!b.modelId || b.modelId === a.modelId) return setError('请为 Version B 选择不同的模特。')
    const record = { id: newId(), sku, store, category, date, a, b }
    dispatch({ type: 'rescue', record })
    close()
    notify({ text: '已保存 ' + sku + ' 的 Version B', link: { label: '查看档案', page: 'dossier', id: b.modelId } })
    requestAnimationFrame(() => document.getElementById('rescue-log')?.scrollIntoView({ block: 'start' }))
  }

  return (
    <Modal title="新增换模救活记录" kicker="Version A / Version B" onClose={close} className="rescue-modal">
      <form onSubmit={submit} onInput={() => setError('')} noValidate>
        <div className="rescue-source">
          <label className="field">同款 SKU
            <Select value={source} aria-label="同款 SKU" onChange={e => {
              const row = options.find(r => r.id === e.target.value)
              setSource(e.target.value)
              setBefore(readRates(row))
              setAfter(blank)
              switchBefore(row?.modelId ?? '')
            }}>
              <option value="">手动输入 SKU</option>
              {options.map(r => <option key={r.id} value={r.id}>{r.sku} · {r.store}</option>)}
            </Select>
          </label>
          <label className="field">记录日期
            <input type="date" max={today} name="date" defaultValue={today} required />
          </label>
        </div>
        {current ? <p className="hint">{current.store} · {current.category} · {current.launchBatch}</p> :
          <div className="manual-source">
            <label className="field">SKU 编码<input name="sku" required maxLength={90} placeholder="商品货号" /></label>
            <label className="field">店铺<input name="store" required list="stores" maxLength={100} /></label>
            <datalist id="stores">{unique(options.map(r => r.store)).map(store => <option key={store}>{store}</option>)}</datalist>
            <label className="field">二级类目<input name="category" required list="categories" maxLength={60} /></label>
            <datalist id="categories">{categories.map(c => <option key={c}>{c}</option>)}</datalist>
          </div>}
        <div className="version-fields">
          <VersionFields version="A" models={data.models} modelId={beforeId} setModel={switchBefore} values={before} change={setBefore} />
          <VersionFields version="B" models={data.models.filter(m => m.id !== beforeId)} modelId={afterId} setModel={setAfterId} values={after} change={setAfter} />
        </div>
        <div className="lift-preview" aria-live="polite">
          <span>CTR 提升 <strong className={colorSign(ctr)}>{signed(ctr)}</strong></span>
          <span>CVR 提升 <strong className={colorSign(cvr)}>{signed(cvr)}</strong></span>
        </div>
        <p className="hint">记录将同步到 Version B 模特的对比案例，保留原始 SKU 指标。基准值为 0 时提升幅度显示为 —。</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={close}>取消</button>
          <button type="submit" className="btn primary">保存 Version B<ArrowRight size={14} /></button>
        </div>
      </form>
    </Modal>
  )
}

function VersionCell({ version }: { version: Version }) {
  const { data } = useStudio()
  const model = data.models.find(m => m.id === version.modelId)
  return (
    <div className="version-cell">
      <Photo src={model?.photo ?? beforeImage} alt={model?.name ?? '常规拍摄'} />
      <div>
        <span>{model ? model.id + ' ' + model.name : '常规拍摄'}</span>
        <small>CTR {percent(version.ctr)} · CVR {percent(version.cvr)}</small>
        <small>GMV {money(version.gmv)}</small>
      </div>
    </div>
  )
}

function RescueRow({ record }: { record: Rescue }) {
  const ctr = uplift(record.b.ctr, record.a.ctr), cvr = uplift(record.b.cvr, record.a.cvr)
  return (
    <tr>
      <td><div className="log-store"><span className="mono">{record.sku}</span><small>{record.store} · {record.category}</small></div></td>
      <td><span className="mobile-caption">Version A</span><VersionCell version={record.a} /></td>
      <td><span className="mobile-caption">Version B</span><VersionCell version={record.b} /></td>
      <td className={'num ' + colorSign(ctr)}><span className="mobile-caption">CTR 提升</span>{signed(ctr)}</td>
      <td className={'num ' + colorSign(cvr)}><span className="mobile-caption">CVR 提升</span>{signed(cvr)}</td>
      <td className="num mono muted">{record.date}</td>
    </tr>
  )
}

export function RescueLog({ add }: { add: () => void }) {
  const { data } = useStudio()
  const [page, setPage] = useState(0)
  const size = 6
  const current = page * size >= data.rescues.length ? 0 : page
  return (
    <section className="arena-section" id="rescue-log">
      <SectionTitle title="同款换模救活记录" caption="Version A / Version B · 按同一店铺、同一 SKU 对比换模前后表现。">
        <button className="btn primary" onClick={() => { setPage(0); add() }}><Plus size={16} />新增换模救活记录 (Version B)</button>
      </SectionTitle>
      {data.rescues.length > 0 ?
        <div className="table-wrap">
          <table className="data-table rescue-table">
            <thead>
              <tr><th>SKU / 店铺</th><th>Version A · 换模前</th><th>Version B · 换模后</th>
                <th className="num">CTR 提升</th><th className="num">CVR 提升</th><th className="num">记录日期</th>
              </tr>
            </thead>
            <tbody>{data.rescues.slice(current * size, (current + 1) * size).map(r => <RescueRow record={r} key={r.id} />)}</tbody>
          </table>
        </div> : <Empty title="暂无换模记录" text="可从快测预警或上方按钮添加第一条记录。" />}
      <Pagination page={current} size={size} total={data.rescues.length} onPage={setPage} />
    </section>
  )
}
