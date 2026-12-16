export default function AIReportAssessment({
  result,
  onApplyTitle,
  onApplyCategory,
  onDismiss,
}) {
  if (!result?.assessment) return null;

  const a = result.assessment;

  const isFallback =
    result.assessment_method === 'rule_based' ||
    result.model === 'pulsecity/rule-based-v1';

  const priorityColors = {
    urgent: '#b91c1c',
    high: '#b45309',
    medium: '#1d4ed8',
    routine: '#15803d',
    unassessed: '#64748b',
  };

  const sectionStyle = {
    marginTop: 14,
    paddingTop: 12,
    borderTop: '1px solid #e2e8f0',
  };

  return (
    <section style={{
      background: '#f8fafc',
      border: '1px solid #dbe3ec',
      borderRadius: 12,
      padding: 16,
      margin: '16px 0',
      color: '#172033',
      fontFamily: 'inherit',
      fontSize: 14,
      lineHeight: 1.6,
      overflowWrap: 'anywhere',
    }}>
      <div style={{
        fontSize: 12,
        fontWeight: 700,
        color: '#475569',
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
      }}>
        {isFallback
          ? 'Preliminary automated assessment'
          : 'PulseCity AI Assessment'}
      </div>

      <h3 style={{
        fontSize: 18,
        lineHeight: 1.4,
        margin: '8px 0',
      }}>
        {a.title}
      </h3>

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
      }}>
        <span style={{
          background: priorityColors[a.recommended_priority] || '#64748b',
          color: '#fff',
          borderRadius: 20,
          padding: '4px 10px',
          fontSize: 12,
          fontWeight: 600,
        }}>
          {a.recommended_priority} review priority
        </span>

        <span style={{
          background: '#e2e8f0',
          padding: '4px 10px',
          borderRadius: 20,
          fontSize: 12,
        }}>
          Unverified
        </span>
      </div>

      {isFallback && (
        <div role="status" style={{
          background: '#fff7ed',
          border: '1px solid #fed7aa',
          borderRadius: 8,
          padding: 12,
          color: '#9a3412',
          marginBottom: 12,
        }}>
          AI analysis is temporarily unavailable.
          This assessment uses basic text screening.
          Photographs have not been analysed.
          Human review is required.
        </div>
      )}

      <p>{a.summary}</p>

      <div style={sectionStyle}>
        <strong>Suggested category</strong>
        <p>{a.category?.replaceAll('_', ' ')}</p>
      </div>

      <div style={sectionStyle}>
        <strong>Why this priority?</strong>
        <p>{a.priority_reason}</p>
      </div>

      <div style={sectionStyle}>
        <strong>Evidence quality: {a.evidence_quality}</strong>
      </div>

      <div style={sectionStyle}>
        <strong>Reported observations</strong>
        <ul style={{ paddingLeft: 18 }}>
          {(a.observations || []).map((item, index) => (
            <li key={index} style={{ marginBottom: 8 }}>
              {item.description}
              <small style={{
                display: 'block',
                color: '#64748b',
              }}>
                {item.source?.replaceAll('_', ' ')}
              </small>
            </li>
          ))}
        </ul>
      </div>

      <details style={sectionStyle}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
          Missing information ({a.missing_information?.length || 0})
        </summary>

        <ul style={{ paddingLeft: 18 }}>
          {(a.missing_information || []).map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </details>

      <div style={sectionStyle}>
        <strong>Recommended next action</strong>
        <p>{a.recommended_action}</p>
      </div>

      <p style={{
        fontSize: 12,
        color: '#64748b',
        marginTop: 16,
      }}>
        {isFallback
          ? 'Rule-based screening only. Human verification is required.'
          : 'AI-generated guidance only. Human verification is required.'}
      </p>

      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
      }}>
        <button type="button" onClick={() => onApplyTitle(a.title)}>
          Use suggested title
        </button>

        <button type="button" onClick={() => onApplyCategory(a.category)}>
          Use suggested category
        </button>

        <button type="button" onClick={onDismiss}>
          Dismiss assessment
        </button>
      </div>
    </section>
  );
}
