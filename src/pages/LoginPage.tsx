// Sign in, in the site's current look: the form in one card.
import AuthLayout from '../components/auth/AuthLayout';
import Authentication, { LOGIN } from '../components/Authentication';

const LoginPage = () => {
  return (
    <AuthLayout>
      <Authentication pageType={LOGIN} />
    </AuthLayout>
  );
};

export default LoginPage;
