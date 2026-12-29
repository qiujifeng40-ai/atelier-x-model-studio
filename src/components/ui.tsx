import {
  useEffect, useId, useRef, useState, type ComponentProps, type ReactNode,
} from 'react'
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Database, Inbox, RotateCcw, X,
} from 'lucide-react'
import { useStudio } from '../context/StudioContext'
import { isRemotePhoto, localPhotos, portraits } from '../data/models'
import { availability, type Availability } from '../types'

export function Photo({ src, fallback = portraits[0], alt, ...rest }:
  Omit<ComponentProps<'img'>, 'alt'> & { alt: string; fallback?: string }) {
  const [broken, setBroken] = useState<string>()
  const backup = localPhotos.includes(fallback) ? fallback : portraits[0]
  const safe = src && (localPhotos.includes(src) || isRemotePhoto(src)) && broken !== src
  return <img {...rest} alt={safe ? alt : alt && alt + '（示例占位图）'} src={safe ? src : backup} referrerPolicy="no-referrer"
    title={safe ? rest.title : '原图不可用，当前显示示例占位图'}
    onError={() => setBroken(src)} data-placeholder={!safe || undefined} />
}

export function Select({ className = '', children, icon, ...props }: ComponentProps<'select'> & { icon?: ReactNode }) {
  return (
    <span className={'select-wrap ' + className + (icon ? ' with-icon' : '')}>
      {icon && <span className="select-icon">{icon}</span>}
      <select {...props}>{children}</select>
      <ChevronDown size={14} className="select-chevron" />
    </span>
  )
}

export function DataBadge() {
  const { data, go, showReset, page } = useStudio()
  const demo = data.source === 'demo'
  const activate = () => {
    if (!demo) showReset(true)
    else if (page === 'studio') document.getElementById('workbook-picker')?.click()
    else go('studio')
  }
  return (
    <button type="button" className="data-badge" onClick={activate}
      title={demo ? page === 'studio' ? '选择店铺表格' : '前往聚脸认领工作台导入表格' : '重置示例数据'}>
      {demo ? <Database size={13} /> : <RotateCcw size={13} />}
      <span>{demo ? '示例演示数据（支持导入真实店铺表格一键替换）' : '已载入真实店铺数据 · 支持一键恢复示例'}</span>
    </button>
  )
}

export function PageTitle({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="page-title">
      <div>
        <div className="eyebrow">{kicker}</div>
        <h1>{title}</h1>
      </div>
      <div className="page-meta"><DataBadge />{children}</div>
    </header>
  )
}

export function SectionTitle({ title, caption, children }: { title: string; caption?: string; children?: ReactNode }) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {caption && <p>{caption}</p>}
      </div>
      {children}
    </div>
  )
}

export function Status({ state }: { state: Availability }) {
  return <span className={'availability status-' + availability.indexOf(state)}><i />{state}</span>
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return <div className="empty"><Inbox size={26} /><h3>{title}</h3>{text && <p>{text}</p>}{children}</div>
}

export function Modal({ title, kicker, onClose, children, drawer = false, className = '' }: {
  title: string; kicker?: string; onClose: () => void; children: ReactNode; drawer?: boolean; className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const pointerOutside = useRef(false)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => { dialog.close(); document.body.style.overflow = previous }
  }, [])
  return (
    <dialog aria-labelledby={id} ref={ref} onCancel={e => { e.preventDefault(); onClose() }}
      onPointerDown={e => { pointerOutside.current = e.target === ref.current }}
      onClick={e => { if (e.target === ref.current && pointerOutside.current) onClose() }}
      className={'modal ' + (drawer ? 'drawer ' : '') + className}>
      <div className="modal-content">
        <div className="modal-heading">
          <div>{kicker && <div className="eyebrow">{kicker}</div>}<h2 id={id}>{title}</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭"><X size={21} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, message, action, onConfirm, onClose }: {
  title: string; message: string; action: string; onConfirm: () => void; onClose: () => void
}) {
  return (
    <Modal title={title} onClose={onClose} className="confirm">
      <p className="hint">{message}</p>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>取消</button>
        <button className="btn primary" onClick={onConfirm}>{action}<ArrowRight size={15} /></button>
      </div>
    </Modal>
  )
}

export function Pagination({ page, size, total, onPage }: {
  page: number; size: number; total: number; onPage: (n: number) => void
}) {
  const count = Math.ceil(total / size)
  if (count <= 1) return null
  return (
    <div className="pagination">
      <span>共 {total} 条</span>
      <button className="icon-btn" aria-label="上一页" disabled={page <= 0} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button>
      <span>{page + 1} / {count}</span>
      <button className="icon-btn" aria-label="下一页" disabled={page >= count - 1} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button>
    </div>
  )
}

export function Help({ text }: { text: string }) {
  return <span className="help" tabIndex={0} aria-label={text} role="note">
    <CircleHelp size={14} /><span>{text}</span>
  </span>
}

export function Sparkline({ points, label }: { points: number[]; label: string }) {
  const id = useId()
  if (!points.length) return null
  const min = Math.min(...points), range = Math.max(...points) - min
  const coords = points.map((v, i) => [
    points.length < 2 ? 60 : 3 + 114 * i / (points.length - 1),
    range < 0.0001 ? 17 : 29 - (v - min) / range * 24,
  ])
  const path = 'M' + coords.map(p => p.join(',')).join(' L')
  const [x, y] = coords[coords.length - 1]
  return (
    <svg className="sparkline" viewBox="0 0 120 36" role="img" aria-label={label}>
      <title>{label}</title>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="currentColor" stopOpacity=".21" />
        <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
      </linearGradient></defs>
      <path d={path + ' L117,36 L3,36Z'} fill={'url(#' + id + ')'} />
      <path d={path} stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
      <circle cx={x} cy={y} r="2.4" fill="currentColor" />
    </svg>
  )
}
