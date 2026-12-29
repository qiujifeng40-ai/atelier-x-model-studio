import {
  createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState,
  type ReactNode,
} from 'react'
import { pages, type InquiryPreset, type Mode, type Page } from '../types'
import { benchmark } from '../utils/quantEngine'
import { isoDay } from '../utils/format'
import { decodeStudio, encodeStudio, loadStudio, reduceStudio, storageKey, type Action } from './studioState'

const internalPage = (page: Page) => page === 'studio' || page === 'arena'
function readRoute() {
  const [key, model] = location.hash.slice(1).split('/')
  const page = Object.hasOwn(pages, key) ? key as Page : 'roster'
  return { page, model }
}

export interface Toast {
  text: string
  link?: { label: string; page: Page; id?: string }
}

function useStudioState() {
  const [data, send] = useReducer(reduceStudio, undefined, loadStudio)
  const received = useRef<typeof data | null>(null)
  const [datasetKey, replaceDataset] = useReducer((n: number) => n + 1, 0)
  const dispatch = useCallback((action: Action) => {
    // Drop stale filters, selections and open editors on a full replacement,
    // including a second import of a workbook with the same filename.
    if (action.type === 'import' || action.type === 'reset') replaceDataset()
    send(action)
  }, [])
  const [storageError, setStorageError] = useState(false)
  const [route, setRoute] = useState(readRoute)
  const [mode, setMode] = useState<Mode>(() => internalPage(route.page) ? 'internal' : 'external')
  const [selected, setSelected] = useState(route.model ?? 'M01')
  const [booking, openBooking] = useState<InquiryPreset | null>(null)
  const [resetOpen, showReset] = useState(false)
  const [toast, notify] = useState<Toast | null>(null)
  const [today, setToday] = useState(() => isoDay())

  useEffect(() => {
    // Never echo a change received from the operator's other tab.
    if (data === received.current) return
    received.current = null
    try {
      localStorage.setItem(storageKey, encodeStudio(data))
      setStorageError(false)
    } catch { setStorageError(true) }
  }, [data])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== storageKey || !event.newValue) return
      try {
        if (event.newValue !== localStorage.getItem(storageKey)) return
      } catch { return }
      const next = decodeStudio(event.newValue)
      if (!next) return
      if (next.source !== data.source || next.fileName !== data.fileName || next.rows.length !== data.rows.length
        || next.rows.some((r, i) => r.sku !== data.rows[i].sku || r.store !== data.rows[i].store)) replaceDataset()
      received.current = next
      setStorageError(false)
      send({ type: 'receive', data: next })
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [data])

  useEffect(() => {
    const refresh = () => setToday(isoDay())
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => notify(null), toast.link ? 5200 : 3100)
    return () => window.clearTimeout(timer)
  }, [toast])

  const onNavigate = useCallback(() => {
    const next = readRoute()
    if (internalPage(next.page)) setMode('internal')
    if (next.model) setSelected(next.model)
    openBooking(null)
    showReset(false)
    notify(null)
    setRoute(next)
    window.scrollTo({ top: 0 })
  }, [])

  useEffect(() => {
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [onNavigate])

  useEffect(() => {
    document.title = pages[route.page] + ' · ATELIER X 星海途虚拟模特经纪'
  }, [route.page])

  const go = useCallback((page: Page, id?: string) => {
    const hash = '#' + page + (id ? '/' + id : '')
    if (hash !== location.hash) history.pushState(null, '', hash)
    onNavigate()
  }, [onNavigate])

  const published = useMemo(() => data.models.filter(m => m.status === 'published')
    .sort((a, b) => (b.promotedAt ?? 0) - (a.promotedAt ?? 0)), [data.models])
  const internal = mode === 'internal'
  const visible = internal ? data.models : published
  const model = visible.find(m => m.id === selected) ?? visible[0]
  const changeMode = (value: Mode) => {
    setMode(value)
    notify(null)
    if (value === 'external') {
      if (internalPage(route.page)) go('roster')
      else if (route.page === 'dossier' && model?.status !== 'published') go('dossier', published[0]?.id)
    }
  }
  const stats = useMemo(() => benchmark(data.rows, data.firstOnly, undefined, today),
    [data.rows, data.firstOnly, today])

  return {
    data, datasetKey, dispatch, storageError, page: route.page, go, internal, changeMode, model, published, visible,
    stats, today, booking, openBooking, resetOpen, showReset, toast, notify,
  }
}

const StudioContext = createContext<ReturnType<typeof useStudioState> | null>(null)
export function StudioProvider({ children }: { children: ReactNode }) {
  return <StudioContext.Provider value={useStudioState()}>{children}</StudioContext.Provider>
}
export function useStudio() {
  const value = useContext(StudioContext)
  if (!value) throw new Error('StudioProvider is missing')
  return value
}
