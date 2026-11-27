import { Button, PlaceholderScreen } from '@/components';
import { useAuthStore } from '@/stores/authStore';

export default function MyPharmacyScreen() {
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <PlaceholderScreen
      title="My pharmacy"
      subtitle="Shop details and status"
      back={false}
      inTabs
      footer={<Button label="Sign out" variant="danger" onPress={() => void signOut()} />}
    />
  );
}
