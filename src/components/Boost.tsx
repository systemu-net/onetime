import { useNavigate } from 'react-router-dom';
import { REGISTER_ROUTE } from '../routes';
import { claimSearch } from '../utils/handles';

interface BoostProps {
  /** On the register page: the @name being claimed (?handle=), kept so "Get Started" doesn't drop it. */
  claimHandle?: string | null;
}

const Boost = ({ claimHandle = null }: BoostProps) => {
  const navigate = useNavigate();

  const handleClick = () => {
    navigate(`${REGISTER_ROUTE}${claimHandle ? claimSearch(claimHandle) : ''}`, { state: { focusEmail: true } });
  };

  return (
    <section className="boost dark:bg-zinc-900">
      <div className="boost__content" onClick={handleClick} style={{ cursor: 'pointer' }}>
        <h2 className="dark:text-zinc-100">Boost your links today</h2>
        <button className="btn" datatype="narrow">Get Started</button>
      </div>
    </section>
  )
}

export default Boost;