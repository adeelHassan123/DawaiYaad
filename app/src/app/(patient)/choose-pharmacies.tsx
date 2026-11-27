import { PlaceholderScreen } from '@/components';

export default function ChoosePharmaciesScreen() {
  return (
    <PlaceholderScreen
      title="Choose pharmacies"
      subtitle="Map and list, pick up to 5"
      links={[{ label: 'Replies', href: '/replies' }]}
    />
  );
}
