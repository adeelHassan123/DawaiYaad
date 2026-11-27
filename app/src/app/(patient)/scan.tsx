import { PlaceholderScreen } from '@/components';

export default function ScanScreen() {
  return (
    <PlaceholderScreen
      title="Scan prescription"
      subtitle="Camera with corner guides, or pick from gallery"
      links={[{ label: 'Review', href: '/review' }]}
    />
  );
}
