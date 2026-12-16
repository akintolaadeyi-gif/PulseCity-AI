export default function CityAnalytics({
  issues,
  categories,
  city,
}) {
  const cityReports = issues.filter(
    issue => issue.city === city
  );

  const completed = cityReports.filter(
    issue => ['completed', 'resolved'].includes(issue.status)
  ).length;

  const unresolved = cityReports.length - completed;

  const breakdown = categories.map(category => ({
    ...category,
    count: cityReports.filter(
      issue => issue.category === category.id
    ).length,
  }))
    .filter(category => category.count > 0)
    .sort((a, b) => b.count - a.count);

  const maxCount = Math.max(
    1,
    ...breakdown.map(category => category.count)
  );

  return (
    <div className="pc-analytics">
      <div className="pc-eyebrow">
        CIVIC INTELLIGENCE
      </div>

      <h2>City overview</h2>

      <p className="pc-muted">
        {city} · Individual civic reports
      </p>

      <div className="pc-metrics">
        <div className="pc-metric">
          <span>Total reports</span>
          <strong>{cityReports.length}</strong>
        </div>

        <div className="pc-metric">
          <span>Open reports</span>
          <strong className="pc-warning">
            {unresolved}
          </strong>
        </div>

        <div className="pc-metric">
          <span>Completed reports</span>
          <strong className="pc-success">
            {completed}
          </strong>
        </div>
      </div>

      <div className="pc-analytics-card">
        <h3>Reports by category</h3>

        {!breakdown.length && (
          <div className="pc-empty">
            <strong>No matching reports</strong>
            <p>
              Reports matching this city's current
              filters will appear here.
            </p>
          </div>
        )}

        {breakdown.map(category => (
          <div
            key={category.id}
            className="pc-category-row"
          >
            <div className="pc-category-label">
              <span>{category.label}</span>
              <strong>{category.count}</strong>
            </div>

            <div className="pc-bar-track">
              <div
                className="pc-bar-fill"
                style={{
                  background: category.color,
                  width: `${category.count / maxCount * 100}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
