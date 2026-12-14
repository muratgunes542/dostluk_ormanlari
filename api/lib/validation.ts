export function validateScore(score: any): number | null {
  const num = Number(score);
  if (isNaN(num) || !Number.isInteger(num) || num < 1 || num > 4) {
    return null;
  }
  return num;
}

export function validateDayNumber(day: any): number | null {
  const num = Number(day);
  if (isNaN(num) || !Number.isInteger(num) || num < 1 || num > 5) {
    return null;
  }
  return num;
}

export function validateCoordinates(latitude: any, longitude: any): { lat: number; lon: number } | null {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
    return null;
  }
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }
  return { lat, lon };
}

export function isValidNonEmptyString(value: any): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}
