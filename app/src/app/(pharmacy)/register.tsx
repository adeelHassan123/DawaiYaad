import { PlaceholderScreen } from '@/components';

export default function PharmacyRegisterScreen() {
  return (
    <PlaceholderScreen
      title="Register your pharmacy"
      subtitle="Shop details, location, documents and NTN"
      links={[{ label: 'Submit (go to pending)', href: '/pending' }]}
    />
  );
}
