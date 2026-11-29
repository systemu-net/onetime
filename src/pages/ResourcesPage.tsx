import Footer from '../components/Footer'
import CtaBand from '../components/landing/CtaBand'
import LandingNav from '../components/landing/LandingNav'
import Resources from '../components/Resources'

// The developer resources page, in the home page's look (the canvas and its fonts).
const ResourcesPage = () => {
  return (
    <div className="tly-ui min-h-svh bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <LandingNav />
      <Resources />
      <CtaBand />
      <Footer />
    </div>
  )
}

export default ResourcesPage
