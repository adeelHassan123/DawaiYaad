import type { BadgeTone } from '@/components/Badge';
import type { RxStatus } from '@/types/models';

export function rxStatusBadge(
  status: RxStatus,
  verified: boolean,
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'scanned':
      return { label: 'Not sent yet', tone: 'warning' };
    case 'sent':
      return { label: 'Waiting for pharmacies', tone: 'info' };
    case 'verified':
      return { label: 'Verified', tone: 'success' };
    case 'corrected':
      return { label: 'Corrected by pharmacist', tone: 'success' };
    case 'unreadable':
      return { label: 'Unreadable', tone: 'danger' };
    case 'reserved':
      return { label: 'Reserved', tone: 'info' };
    case 'collected':
      return { label: 'Collected', tone: 'success' };
    case 'active':
      return verified
        ? { label: 'Verified schedule', tone: 'success' }
        : { label: 'Unverified schedule', tone: 'warning' };
  }
}
