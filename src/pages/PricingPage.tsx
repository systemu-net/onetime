import Footer from '../components/Footer'
import CtaBand from '../components/landing/CtaBand'
import LandingNav from '../components/landing/LandingNav'
import Pricing from '../components/Pricing'

// The public pricing page, for visitors who aren't signed in (Plans.tsx
// sends them here): the site's header, the plans, and the closing band.
const PricingPage = () => {
  return (
    <>
      <LandingNav />
      <div className="px-4 pt-6 sm:px-6 lg:px-8">
        <Pricing />
      </div>
      <CtaBand showPricing={false} />
      <Footer />
    </>
  )
}

export default PricingPage
