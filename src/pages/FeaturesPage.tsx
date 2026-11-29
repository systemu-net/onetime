import Features from '../components/Features'
import Footer from '../components/Footer'
import CtaBand from '../components/landing/CtaBand'
import LandingNav from '../components/landing/LandingNav'

// The features page, in the home page's look (the canvas and its fonts).
const FeaturesPage = () => {
  return (
    <div className="tly-ui min-h-svh bg-canvas font-sans text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <LandingNav />
      <Features />
      <CtaBand />
      <Footer />
    </div>
  )
}

export default FeaturesPage
