import { PlaceholderScreen } from '@/components';

export default function SignInScreen() {
  return (
    <PlaceholderScreen
      title="Sign in"
      subtitle="Welcome back"
      links={[{ label: 'New here? Sign up', href: '/sign-up' }]}
    />
  );
}
