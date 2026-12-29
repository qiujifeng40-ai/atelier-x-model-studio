import { useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUpRight, CalendarPlus, Check, LockKeyhole, Trash2 } from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { Confirm, Empty, Modal, PageTitle, Photo, SectionTitle, Select, Status } from '../components/ui'
import { categories, platforms, tiers, type Inquiry, type InquiryPreset, type Model } from '../types'
import { looks, portraits } from '../data/models'
import { newId, isoDay } from '../utils/format'
import '../styles/booking.css'

const partnerships = [
  { photo: looks[1], label: 'Seasonal', copy: '按季选用签约模特的造型图库，用于店铺上新、商品详情及当季推广。' },
  { photo: looks[3], label: 'Exclusive', copy: '在指定品类和平台锁定一季档期，保持品牌上新期间的视觉独占。' },
  { photo: portraits[5], label: 'Ambassador', copy: '围绕品牌形象定制年度造型，覆盖四季系列、主题大片与多平台传播。' },
]
const canBook = (model: Model, category: string) => categories.some((c, i) => c === category && model.schedule[i] !== '已独占锁定')

function availableCategory(model: Model, requested?: string) {
  return [requested, ...model.specialties, ...categories].find(c => c && canBook(model, c)) ?? ''
}

function Matrix() {
  const { published, openBooking, go } = useStudio()
  return (
    <section>
      <SectionTitle title="品类独占档期" caption="选择可预约或部分可约的档期，填写合作意向。">
        <span className="season">Autumn / Winter 2026</span>
      </SectionTitle>
      {published.length === 0 ? <Empty title="暂无可预约的签约模特" /> :
        <div className="availability-grid">
          <div className="schedule-row schedule-labels">
            <span>签约模特</span>
            {categories.map(c => <span key={c}>{c}</span>)}
          </div>
          {published.map(m => (
            <div className="schedule-row" key={m.id}>
              <button className="schedule-profile" onClick={() => go('dossier', m.id)}>
                <Photo src={m.photo} alt="" />
                <span>{m.name}</span><small>{m.id}</small>
              </button>
              {categories.map((c, i) => {
                const state = m.schedule[i]
                return (
                  <button key={c} className="schedule-cell" disabled={state === '已独占锁定'}
                    aria-label={m.name + ' ' + c + ' ' + state} title={m.name + ' · ' + c + ' · ' + state}
                    onClick={() => openBooking({ modelId: m.id, category: c, tier: tiers[1] })}>
                    <span>{c}</span><Status state={state} />
                  </button>
                )
              })}
            </div>
          ))}
        </div>}
    </section>
  )
}

function InquiryReceipt({ inquiry, fresh = false }: { inquiry: Inquiry; fresh?: boolean }) {
  const { internal, storageError } = useStudio()
  return (
    <div className="receipt">
      <div className="receipt-code"><span>{inquiry.id}</span><span>{inquiry.createdAt}</span></div>
      <dl>
        <div><dt>品牌名称</dt><dd>{fresh || internal ? inquiry.brand : inquiry.brand.slice(0, 1) + '•••'}</dd></div>
        <div><dt>联系方式</dt><dd>{internal ? inquiry.contact : '•••• ' + inquiry.contact.slice(-3)}</dd></div>
        <div><dt>目标平台</dt><dd>{inquiry.platform}</dd></div>
        <div><dt>签约模特</dt><dd>{inquiry.modelName} · {inquiry.modelId}</dd></div>
        <div><dt>合作品类</dt><dd>{inquiry.category}</dd></div>
        <div><dt>合作方式</dt><dd>{inquiry.tier}</dd></div>
        {inquiry.notes && (fresh || internal) && <div><dt>备注</dt><dd>{inquiry.notes}</dd></div>}
      </dl>
      <p className="hint">{storageError ? '浏览器无法保存，刷新页面前请自行留存回执。' : '意向已保存在本浏览器。档期待双方确认后锁定。'}</p>
    </div>
  )
}

function SavedInquiries() {
  const { data, internal, dispatch, notify } = useStudio()
  const [selected, setSelected] = useState<Inquiry | null>(null)
  const [remove, setRemove] = useState<Inquiry | null>(null)
  return (
    <section className="block-section">
      <SectionTitle title={'已保存的合作意向 (' + data.inquiries.length + ')'} />
      {!data.inquiries.length ?
        <div className="inquiries-note">还没有合作意向。选择上方档期或合作方式后，回执会保存在这里。</div> :
        data.inquiries.map(i => (
          <div className="saved-inquiry" key={i.id}>
            <button onClick={() => setSelected(i)}>
              <span className="mono">{i.id}</span>
              <span>{internal ? i.brand : i.brand.slice(0, 1) + '•••'}</span>
              <span>{i.modelName} · {i.category}</span>
              <span>{i.tier}</span>
              <span className="muted">{i.createdAt}</span>
              <span className="text-btn accent">查看回执<ArrowUpRight size={15} /></span>
            </button>
            <button className="icon-btn" aria-label={'删除意向 ' + i.id} onClick={() => setRemove(i)}><Trash2 size={16} /></button>
          </div>
        ))}
      {selected && <Modal title="合作意向回执" kicker="Booking receipt" onClose={() => setSelected(null)}>
        <InquiryReceipt inquiry={selected} />
      </Modal>}
      {remove && <Confirm title="删除合作意向？" message={'删除 ' + remove.id + ' 后将无法恢复这份回执。'} action="确认删除"
        onClose={() => setRemove(null)} onConfirm={() => {
          dispatch({ type: 'removeInquiry', id: remove.id })
          setRemove(null)
          notify({ text: '已删除合作意向' })
        }} />}
    </section>
  )
}

function validContact(s: string) {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)
    || /^\+?\d[\d ()-]{5,20}\d$/.test(s) && s.replace(/\D/g, '').length >= 7
    || /^[a-zA-Z][\w.-]{5,29}$/.test(s)
}

export function BookingDrawer({ preset }: { preset: InquiryPreset }) {
  const { published, openBooking, dispatch, go } = useStudio()
  const first = published.find(m => m.id === preset.modelId) ?? published[0]
  const [modelId, setModel] = useState(first?.id ?? '')
  const [category, setCategory] = useState(() => first ? availableCategory(first, preset.category) : '')
  const [receipt, setReceipt] = useState<Inquiry | null>(null)
  const [error, setError] = useState('')
  const model = published.find(m => m.id === modelId)
  const close = () => openBooking(null)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const field = (name: string) => String(values.get(name) ?? '').trim()
    const brand = field('brand'), contact = field('contact'), notes = field('notes')
    const tier = field('tier'), platform = field('platform')
    if (!brand || brand.length > 60) return setError('请填写品牌名称，最多 60 个字符。')
    if (!validContact(contact)) return setError('请填写有效的手机号、邮箱或微信号。')
    if (!platforms.some(p => p === platform)) return setError('请选择目标平台。')
    if (!model || !canBook(model, category)) return setError('请选择可预约的模特与品类。')
    if (!tiers.some(t => t === tier)) return setError('请选择合作方式。')
    if (notes.length > 500) return setError('请将备注控制在 500 字以内。')
    const inquiry: Inquiry = {
      id: 'AX-' + isoDay().replaceAll('-', '').slice(2) + '-' + newId().slice(0, 6).toUpperCase(),
      createdAt: isoDay(), brand, contact, modelId, modelName: model.name, category, platform, tier, notes,
    }
    dispatch({ type: 'inquiry', inquiry })
    setReceipt(inquiry)
    event.currentTarget.closest('dialog')?.scrollTo({ top: 0 })
  }
  return (
    <Modal title={receipt ? '合作意向回执' : '预约品牌合作'} kicker={receipt ? 'Booking receipt' : 'Booking Inquiry'} drawer onClose={close}>
      {receipt ?
        <div>
          <div className="receipt-success"><Check size={19} />合作意向已记录</div>
          <InquiryReceipt inquiry={receipt} fresh />
          <div className="modal-actions">
            <button className="btn" onClick={close}>完成</button>
            <button className="btn primary" onClick={() => {
              go('booking')
              requestAnimationFrame(() => document.querySelector('.saved-inquiry')?.scrollIntoView({ block: 'center' }))
            }}>查看已保存意向<ArrowRight size={15} /></button>
          </div>
        </div>
        : <form onSubmit={submit} noValidate onInput={() => setError('')}>
          {model && <div className="booking-preview">
            <Photo src={model.photo} alt={model.name} />
            <div><h3>{model.name}<small>{model.id}</small></h3><span>{category}</span><Status state={model.schedule[categories.findIndex(c => c === category)]} /></div>
          </div>}
          <div className="form-grid">
            <label className="field span-all">品牌名称
              <input name="brand" required maxLength={60} placeholder="品牌或公司名称" autoComplete="organization" />
            </label>
            <label className="field span-all">联系方式
              <input name="contact" required maxLength={100} placeholder="手机号、邮箱或微信号" />
            </label>
            <label className="field">目标平台
              <Select name="platform" required defaultValue="">
                <option value="" disabled>请选择平台</option>
                {platforms.map(p => <option key={p}>{p}</option>)}
              </Select>
            </label>
            <label className="field">目标模特
              <Select name="modelId" value={model?.id ?? ''} required onChange={e => {
                const next = published.find(m => m.id === e.target.value)!
                setModel(next.id)
                setCategory(availableCategory(next, category))
              }}>
                {!model && <option value="" disabled>档期已下架，请重新选择</option>}
                {published.map(m => <option key={m.id} value={m.id}>{m.id} {m.name}</option>)}
              </Select>
            </label>
            <label className="field">合作品类
              <Select name="category" required value={category} onChange={e => setCategory(e.target.value)}>
                {categories.map(c => {
                  const locked = !model || !canBook(model, c)
                  return <option value={c} key={c} disabled={locked}>{c}{locked ? ' · 已独占锁定' : ''}</option>
                })}
              </Select>
            </label>
            <label className="field">合作方式
              <Select name="tier" required defaultValue={preset.tier ?? tiers[0]}>
                {tiers.map(t => <option key={t}>{t}</option>)}
              </Select>
            </label>
            <label className="field span-all">备注（选填）
              <textarea name="notes" maxLength={500} placeholder="计划档期、款数或其他需求，最多 500 字" />
            </label>
            {error && <div className="form-error span-all" role="alert">{error}</div>}
          </div>
          <p className="booking-disclaimer"><LockKeyhole size={13} />仅保存至本浏览器，提交后可在合作页查看回执。</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={close}>取消</button>
            <button type="submit" className="btn primary">提交合作意向<ArrowRight size={15} /></button>
          </div>
        </form>}
    </Modal>
  )
}

export default function BookingPage() {
  const { published, openBooking } = useStudio()
  return (
    <div className="wrap booking-page">
      <PageTitle kicker="Booking & Partnerships" title="档期与品牌合作">
        <button className="btn primary" disabled={!published.length} onClick={() => openBooking({})}><CalendarPlus size={16} />预约合作</button>
      </PageTitle>
      <Matrix />
      <section className="block-section">
        <SectionTitle title="品牌合作方式" />
        <div className="partnerships">
          {partnerships.map((p, i) => (
            <button key={p.label} disabled={!published.length} onClick={() => openBooking({ tier: tiers[i] })}>
              <div className="tier-image"><Photo src={p.photo} alt="" /><span>{p.label}</span></div>
              <h3>{tiers[i]}<ArrowUpRight size={20} /></h3>
              <p>{p.copy}</p>
            </button>
          ))}
        </div>
      </section>
      <SavedInquiries />
    </div>
  )
}
