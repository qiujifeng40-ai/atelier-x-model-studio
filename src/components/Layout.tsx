import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight, ArrowRight, ArrowUp, Check, EyeOff, LockKeyholeOpen, Menu, RotateCcw, X,
} from 'lucide-react'
import { pages, type Page } from '../types'
import { useStudio } from '../context/StudioContext'
import { pad } from '../utils/format'
import { demoData } from '../data/demo'
import { Confirm } from './ui'

function Masthead({ closeMenu }: { closeMenu: () => void }) {
  const { go } = useStudio()
  return (
    <a className="brand" href="#roster" aria-label="ATELIER X 星海途虚拟模特经纪首页" onClick={e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      closeMenu()
      go('roster')
    }}>
      <span>ATELIER <em>X</em></span>
      <small>星海途虚拟模特经纪</small>
    </a>
  )
}

function Switcher() {
  const { internal, changeMode } = useStudio()
  return (
    <>
      <div className="mode-switch" role="group" aria-label="展厅与工作台切换">
        <button aria-pressed={!internal} onClick={() => changeMode('external')}><EyeOff />对外脱敏展厅</button>
        <button aria-pressed={internal} onClick={() => changeMode('internal')}><LockKeyholeOpen />对内明文工作台</button>
      </div>
      <button className="mobile-switch" onClick={() => changeMode(internal ? 'external' : 'internal')}
        aria-label={internal ? '切换到对外脱敏展厅' : '切换到对内明文工作台'}>
        {internal ? '对内明文工作台' : '对外脱敏展厅'}<ArrowLeftRight size={14} />
      </button>
    </>
  )
}

export function Header() {
  const { page, go, storageError } = useStudio()
  const [menu, setMenu] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function outside(e: Event) {
      if (!anchor.current?.contains(e.target as Node)) setMenu(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
    }
    if (menu) {
      document.addEventListener('pointerdown', outside)
      document.addEventListener('keyup', escape)
    }
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keyup', escape)
    }
  }, [menu])
  return (
    <header className="site-header" ref={anchor}>
      <div className="wrap header-grid">
        <Masthead closeMenu={() => setMenu(false)} />
        <nav className={'main-nav' + (menu ? ' is-open' : '')} id="nav" aria-label="主导航">
          {(Object.keys(pages) as Page[]).map((key, i) => (
            <a key={key} href={'#' + key} aria-current={page === key ? 'page' : undefined}
              onClick={e => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
                e.preventDefault()
                setMenu(false)
                go(key)
              }}>
              <span>{pad(i + 1)}</span>{pages[key]}
            </a>
          ))}
        </nav>
        <div className="header-controls">
          <Switcher />
          <button aria-expanded={menu} aria-controls="nav" aria-label={menu ? '关闭导航' : '打开导航'}
            className="menu-btn icon-btn" onClick={() => setMenu(!menu)}>
            {menu ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {storageError && <div className="storage-error" role="alert">本地空间不足或浏览器禁用了存储。当前更改仅在此页面有效，刷新后可能丢失。</div>}
    </header>
  )
}

export function Footer() {
  const { showReset, resetOpen, dispatch, notify, go, toast, internal } = useStudio()
  return (
    <>
      <footer className="wrap footer">
        <div>© 2026 ATELIER X <span>星海途虚拟模特经纪</span></div>
        <div className="flex items-center gap-5">
          <button className="text-btn" onClick={() => showReset(true)}><RotateCcw size={13} />重置示例数据</button>
          <button className="icon-btn" aria-label="回到顶部" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp size={16} /></button>
        </div>
      </footer>
      {resetOpen && <Confirm title="重置示例数据？"
        message="将恢复初始模特、档期、示例 SKU 和换模记录，清除当前的导入、认领与收藏。已保存的合作意向会保留。"
        action="确认重置" onClose={() => showReset(false)} onConfirm={() => {
          dispatch({ type: 'reset', demo: demoData() })
          showReset(false)
          if (!internal) go('roster')
          notify({ text: '已恢复示例数据' })
        }} />}
      <div className="toast-area" role="status" aria-live="polite">
        {toast && <div className="toast">
          <Check size={17} /><span>{toast.text}</span>
          {toast.link && <button className="text-btn accent" onClick={() => go(toast.link!.page, toast.link!.id)}>{toast.link.label}<ArrowRight size={14} /></button>}
          <button onClick={() => notify(null)} aria-label="关闭提示"><X size={15} /></button>
        </div>}
      </div>
    </>
  )
}
