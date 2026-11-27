import { Button, PlaceholderScreen } from '@/components';
import { useAuthStore } from '@/stores/authStore';

export default function ProfileScreen() {
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <PlaceholderScreen
      title="Profile"
      subtitle="Account, meal times, sign out"
      back={false}
      inTabs
      footer={<Button label="Sign out" variant="danger" onPress={() => void signOut()} />}
    />
  );
}
