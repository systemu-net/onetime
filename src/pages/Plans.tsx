import Pricing from '@/components/Pricing';
import { useCookies } from 'react-cookie';
import MainLayout from '../components/layouts/MainLayout';
import PricingPage from './PricingPage';

// "Your plan" in the app: Pricing brings its own header (which plan you're
// on and what you've used), the plans, the comparison and the answers.
// Visitors who aren't signed in get the public pricing page instead, with
// the site's header and footer rather than the app's sidebar.
const PlansPage = () => {
  const [cookies] = useCookies(['token']);
  if (!cookies.token) return <PricingPage />;

  return (
    <MainLayout>
      <div className="px-4 sm:px-6 lg:px-8">
        <Pricing inline={true} />
      </div>
    </MainLayout>
  );
};

export default PlansPage;
