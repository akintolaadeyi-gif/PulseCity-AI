const EARTH_RADIUS_METRES = 6371000;

const RELATED_CATEGORIES = {
  drainage: ['flood', 'erosion', 'landslide'],
  flood: ['drainage', 'erosion', 'water', 'landslide'],
  erosion: ['drainage', 'flood', 'landslide', 'structural'],
  landslide: ['erosion', 'flood', 'structural', 'drainage'],
  structural: ['erosion', 'landslide'],
  pothole: ['fixed_road', 'flood'],
  fixed_road: ['pothole'],
  water: ['flood', 'drainage'],
};

const STOP_WORDS = new Set([
  'the', 'and', 'with', 'this', 'that', 'from',
  'have', 'been', 'there', 'near', 'issue',
  'report', 'very', 'some', 'into', 'they',
]);

function toRadians(degrees) {
  return degrees * Math.PI / 180;
}

function validCoordinates(report) {
  return (
    typeof report?.lat === 'number' &&
    typeof report?.lng === 'number' &&
    Number.isFinite(report.lat) &&
    Number.isFinite(report.lng) &&
    Math.abs(report.lat) <= 90 &&
    Math.abs(report.lng) <= 180
  );
}

export function distanceMetres(a, b) {
  if (!validCoordinates(a) || !validCoordinates(b)) {
    return Infinity;
  }

  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);

  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) *
    Math.cos(lat2) *
    Math.sin(dLng / 2) ** 2;

  return EARTH_RADIUS_METRES *
    2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function keywords(report) {
  return new Set(
    `${report.title || ''} ${report.description || ''}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(word =>
        word.length > 3 && !STOP_WORDS.has(word)
      )
  );
}

export function textSimilarity(a, b) {
  const first = keywords(a);
  const second = keywords(b);

  const union = new Set([...first, ...second]);

  if (!union.size) return 0;

  const intersection = [...first].filter(
    word => second.has(word)
  );

  return intersection.length / union.size;
}

function relatedCategory(a, b) {
  if (!a || !b) return false;

  return (
    a === b ||
    RELATED_CATEGORIES[a]?.includes(b) ||
    RELATED_CATEGORIES[b]?.includes(a)
  );
}

export function findRelatedReports(
  primary,
  reports,
  {
    radius = 500,
    days = 14,
    now = Date.now(),
  } = {}
) {
  if (!validCoordinates(primary)) return [];

  const maxAge = days * 24 * 60 * 60 * 1000;
  const primaryTime = Date.parse(primary.created_at);

  if (!Number.isFinite(primaryTime)) return [];

  if (
    primaryTime > now ||
    now - primaryTime > maxAge
  ) return [];

  return reports
    .filter(report => {
      if (report.id === primary.id) return false;

      if (
        ['completed', 'resolved'].includes(report.status)
      ) return false;

      if (
        primary.city &&
        report.city &&
        primary.city !== report.city
      ) return false;

      return true;
    })
    .map(report => {
      const distance = distanceMetres(primary, report);
      const reportTime = Date.parse(report.created_at);

      if (!Number.isFinite(reportTime)) return null;

      const timeDifference = Math.abs(
        primaryTime - reportTime
      );

      if (
        distance > radius ||
        timeDifference > maxAge ||
        reportTime > now ||
        now - reportTime > maxAge
      ) return null;

      const categoryMatch = relatedCategory(
        primary.category,
        report.category
      );

      const similarity = textSimilarity(primary, report);

      if (!categoryMatch && similarity < 0.3) {
        return null;
      }

      const proximityScore = 1 - distance / radius;
      const timeScore = 1 - timeDifference / maxAge;

      const score =
        proximityScore * 0.35 +
        timeScore * 0.20 +
        (categoryMatch ? 1 : 0) * 0.25 +
        similarity * 0.20;

      if (score < 0.45) return null;

      const possibleDuplicate =
        primary.category === report.category &&
        distance <= 100 &&
        similarity >= 0.65;

      return {
        report,
        distance_metres: Math.round(distance),
        similarity_score: Number(similarity.toFixed(2)),
        matching_score: Number(score.toFixed(2)),
        relationship: possibleDuplicate
          ? 'possible_duplicate'
          : 'related_concern',
        explanation: [
          `Approximately ${Math.round(distance)} metres apart`,
          categoryMatch
            ? 'Potentially related incident categories'
            : 'Shared report terminology',
          'Reported within the selected time window',
        ].join('. '),
        requires_human_review: true,
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) => b.matching_score - a.matching_score
    );
}
