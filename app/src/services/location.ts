import * as Location from 'expo-location';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export class LocationUnavailableError extends Error {}

export async function getCurrentCoordinates(): Promise<Coordinates> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new LocationUnavailableError(
      'Location permission is off. Allow it in Settings, or type the address yourself.',
    );
  }
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationUnavailableError('Turn on location (GPS) on your phone and try again.');
  }
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return { latitude: position.coords.latitude, longitude: position.coords.longitude };
}

export async function addressFor(coords: Coordinates): Promise<string | null> {
  try {
    const [place] = await Location.reverseGeocodeAsync(coords);
    if (!place) return null;
    const parts = [place.name, place.street, place.district, place.city, place.region]
      .filter((part): part is string => Boolean(part && part.trim()))
      .filter((part, index, all) => all.indexOf(part) === index);
    return parts.length > 0 ? parts.join(', ') : null;
  } catch {
    return null;
  }
}

// PostGIS accepts EWKT text for geography columns, so no RPC is needed to write a point.
export function toGeographyPoint({ latitude, longitude }: Coordinates): string {
  return `SRID=4326;POINT(${longitude} ${latitude})`;
}
