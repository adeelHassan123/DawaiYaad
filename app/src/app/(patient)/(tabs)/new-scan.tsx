import { Redirect } from 'expo-router';

// The Scan tab only opens the full-screen scanner; this route exists so the tab has a slot.
export default function NewScanTab() {
  return <Redirect href="/scan" />;
}
