import { PlaceholderScreen } from '@/components';

export default function SignUpScreen() {
  return (
    <PlaceholderScreen
      title="Sign up"
      subtitle="Create your DawaiYaad account"
      links={[{ label: 'Already have an account? Sign in', href: '/sign-in' }]}
    />
  );
}
