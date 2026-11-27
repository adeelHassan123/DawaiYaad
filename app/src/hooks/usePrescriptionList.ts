import { useQuery } from '@tanstack/react-query';

import { listPrescriptions, signedPhotoUrls } from '@/services/prescriptions';

export function usePrescriptionList(limit?: number) {
  const list = useQuery({
    queryKey: ['prescriptions', limit ?? 'all'],
    queryFn: () => listPrescriptions(limit),
  });

  const paths = (list.data ?? [])
    .map((p) => p.image_path)
    .filter((p): p is string => Boolean(p));
  const photos = useQuery({
    queryKey: ['prescription-photos', paths],
    queryFn: () => signedPhotoUrls(paths),
    enabled: paths.length > 0,
    staleTime: 30 * 60_000,
  });

  return { list, photos: photos.data ?? {} };
}
