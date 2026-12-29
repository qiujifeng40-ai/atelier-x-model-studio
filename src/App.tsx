import { Header, Footer } from './components/Layout'
import { useStudio } from './context/StudioContext'
import RosterPage from './pages/RosterPage'
import DossierPage from './pages/DossierPage'
import DataStudioPage from './pages/DataStudioPage'
import ArenaPage from './pages/ArenaPage'
import BookingPage, { BookingDrawer } from './pages/BookingPage'

const screens = {
  roster: RosterPage,
  dossier: DossierPage,
  booking: BookingPage,
  studio: DataStudioPage,
  arena: ArenaPage,
}

export default function App() {
  const { page, booking, datasetKey } = useStudio()
  const Screen = screens[page]
  return (
    <>
      <a href="#main-content" className="skip-link" onClick={e => {
        e.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>跳至主要内容</a>
      <Header />
      <main id="main-content" tabIndex={-1} key={page + datasetKey}><Screen /></main>
      <Footer />
      {booking && <BookingDrawer preset={booking} />}
    </>
  )
}
