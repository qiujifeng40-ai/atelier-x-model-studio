import { useMemo, useState } from 'react'
import {
  ArrowUpRight, Bookmark, CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, List, X,
} from 'lucide-react'
import { DataBadge, Empty, Photo, Select, Status } from '../components/ui'
import { useStudio } from '../context/StudioContext'
import { availability, categories, type Model } from '../types'
import { aggregate } from '../utils/quantEngine'
import { colorSign, modelAvailability, number, pad, signed, unique } from '../utils/format'
import { looks, portraits } from '../data/models'
import '../styles/roster.css'

function Cover() {
  const { published, stats, go, data } = useStudio()
  const [index, setIndex] = useState(0)
  const coverModels = useMemo(() => [...published].reverse(), [published])
  const current = index % (coverModels.length || 1)
  const featured = coverModels[current]
  const portfolio = useMemo(() => {
    const active = new Set(published.map(m => m.id))
    return aggregate(stats.comparisons.filter(c => c.row.modelId && active.has(c.row.modelId)))
  }, [published, stats])

  return (
    <section className="cover" aria-label="签约超模精选">
      {featured && <div className="cover-art" aria-hidden="true">
        <Photo key={featured.id} src={featured.photo} className={'cover-image shot-' + featured.id}
          alt="" fetchPriority="high" fallback={portraits[5]} />
      </div>}
      <div className="wrap cover-inner">
        <div className="cover-copy">
          <div className="eyebrow">Model Roster</div>
          <h1>签约超模画廊</h1>
          <dl className="portfolio">
            <div><dt>签约超模</dt><dd>{pad(published.length)}</dd></div>
            <div><dt>实测款数</dt><dd>{pad(portfolio.count)}</dd></div>
            <div><dt>平均点击率溢价</dt><dd className="accent">{signed(portfolio.premium)}</dd></div>
            <div><dt>支付转化指数</dt><dd>{number(portfolio.cvrIndex, 1)}</dd></div>
          </dl>
          <div className="cover-data"><DataBadge />{data.firstOnly && <span className="first-mark">仅首发</span>}</div>
        </div>
        {featured && <div className="cover-selector">
          <button className="feature-link" onClick={() => go('dossier', featured.id)}>
            <span>{featured.id}</span>{featured.name}<ArrowUpRight size={16} />
          </button>
          {coverModels.length > 1 && <div className="slide-controls">
            <button aria-label="上一位精选模特" onClick={() => setIndex((current + coverModels.length - 1) % coverModels.length)}><ChevronLeft size={18} /></button>
            <span className="slide-position" aria-live="polite">{pad(current + 1)}<i />{pad(coverModels.length)}</span>
            <button aria-label="下一位精选模特" onClick={() => setIndex((current + 1) % coverModels.length)}><ChevronRight size={18} /></button>
          </div>}
        </div>}
      </div>
    </section>
  )
}

function Poster({ model, category }: { model: Model; category: string }) {
  const { go, data, dispatch, stats } = useStudio()
  const performance = stats.byModel.get(model.id)
  const saved = data.favorites.includes(model.id)
  const status = modelAvailability(model, category)
  return (
    <article className="poster">
      <button className="poster-open" onClick={() => go('dossier', model.id)}
        aria-label={'查看' + model.name + '的战绩档案'}>
        <Photo className="poster-image" src={model.photo} alt={model.name + ' · ' + model.style} />
        <div className="poster-code"><span>{model.id}</span></div>
        {model.promotedAt && <small className="promotion-tag">NEWLY PROMOTED</small>}
        <div className="poster-info">
          <div className="poster-name">
            <h2>{model.name}</h2>
            <span>{model.latin}</span>
            <ArrowUpRight size={22} />
          </div>
          <dl className="poster-stats">
            <div><dt>实测款数</dt><dd>{performance?.count ?? 0} 款</dd></div>
            <div><dt>点击率溢价</dt><dd className={colorSign(performance?.premium)}>{signed(performance?.premium)}</dd></div>
            <div><dt>擅长品类</dt><dd>{model.specialties.slice(0, 2).join(' · ')}</dd></div>
            <div><dt>档期状态</dt><dd><Status state={status} /></dd></div>
          </dl>
        </div>
      </button>
      <button className="save-model" aria-label={(saved ? '取消收藏' : '收藏') + model.name}
        title={saved ? '取消收藏' : '收藏模特'} aria-pressed={saved} onClick={() => dispatch({ type: 'favorite', id: model.id })}>
        <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </article>
  )
}

export default function RosterPage() {
  const { published, data, go } = useStudio()
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [saved, setSaved] = useState(false)
  const [list, setList] = useState(false)
  const filters = unique([...categories, ...published.flatMap(m => m.specialties)])
  const models = published.filter(m =>
    (!category || m.specialties.includes(category)) && (!status || modelAvailability(m, category) === status) &&
    (!saved || data.favorites.includes(m.id)))
  const reset = () => { setCategory(''); setStatus(''); setSaved(false) }

  return (
    <div className="roster">
      <Cover />
      <div className="wrap">
        <div className="roster-toolbar">
          <div className="categories" role="group" aria-label="筛选擅长品类">
            {['', ...filters].map(c =>
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>
                {c || '全部模特'}{!c && <small>{pad(published.length)}</small>}
              </button>)}
          </div>
          <div className="display-actions">
            <Select value={status} aria-label="筛选档期" icon={<CalendarDays size={15} />}
              onChange={e => setStatus(e.target.value)}>
              <option value="">全部档期</option>
              {availability.map(s => <option key={s}>{s}</option>)}
            </Select>
            <button className="show-saved" aria-pressed={saved} title="只看收藏" aria-label="只看收藏" onClick={() => setSaved(!saved)}>
              <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
              <span>收藏</span>
            </button>
            <div className="views" role="group" aria-label="显示方式">
              <button className="icon-btn" aria-pressed={!list} aria-label="画廊视图" onClick={() => setList(false)}><LayoutGrid size={18} /></button>
              <button className="icon-btn" aria-pressed={list} aria-label="列表视图" onClick={() => setList(true)}><List size={20} /></button>
            </div>
          </div>
        </div>
        {models.length > 0
          ? <div className={'gallery' + (list ? ' as-list' : '')}>
            {models.map(m => <Poster model={m} category={category} key={m.id} />)}
            {!category && !status && !saved && !list && models.length >= 4 &&
              <button className="gallery-booking" onClick={() => go('booking')}>
                <Photo src={looks[2]} alt="" />
                <div>
                  <span>Brand Partnerships</span>
                  <h2>档期与品牌合作</h2>
                  <strong>查看品类独占档期<ArrowUpRight size={17} /></strong>
                </div>
              </button>}
          </div>
          : published.length > 0
            ? <Empty title={saved ? '暂无符合条件的收藏' : '暂无匹配模特'}
                text={saved ? '点击模特海报上的书签，可将她加入收藏。' : '试试其他品类或档期。'}>
                <button className="btn" onClick={reset}><X size={14} />清空筛选</button>
              </Empty>
            : <Empty title="暂无已发布模特"><button className="btn" onClick={() => go('arena')}>前往总榜发布</button></Empty>}
      </div>
    </div>
  )
}
