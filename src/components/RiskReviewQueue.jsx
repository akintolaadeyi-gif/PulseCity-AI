import { useState } from 'react';
import { supabase } from '../supabaseClient';

const priorities = [
  'urgent',
  'high',
  'medium',
  'routine',
  'unassessed',
];

const colours = {
  urgent: '#b91c1c',
  high: '#b45309',
  medium: '#1d4ed8',
  routine: '#166534',
  unassessed: '#64748b',
};

export default function RiskReviewQueue() {
  const [cases, setCases] = useState([]);
  const [assessments, setAssessments] = useState({});
  const [assessmentWarning, setAssessmentWarning] = useState('');
  const [selected, setSelected] = useState(null);
  const [priority, setPriority] = useState('unassessed');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);

  async function loadCases() {
    setLoading(true);
    setMessage('');

    try {
      const { data, error } = await supabase
        .from('cases')
        .select('*')
        .neq('status', 'verified_resolved')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) throw error;

      const sorted = (data || []).sort(
        (a, b) =>
          priorities.indexOf(a.priority) -
          priorities.indexOf(b.priority)
      );

      setCases(sorted);
      setAssessments({});
      setAssessmentWarning('');

      if (sorted.length) {
        const { data: links, error: linkError } = await supabase
          .from('case_reports')
          .select('case_id, issue_id, relationship')
          .in('case_id', sorted.map(item => item.id))
          .eq('relationship', 'primary');

        if (linkError) {
          setAssessmentWarning('AI assessment links unavailable.');
        } else if (links?.length) {
          const { data: analyses, error: analysisError } =
            await supabase
              .from('report_ai_analyses')
              .select('issue_id, analysis, model')
              .in('issue_id', links.map(link => link.issue_id));

          if (analysisError) {
            setAssessmentWarning('Stored AI assessments unavailable.');
          } else {
            const lookup = {};

            for (const link of links) {
              const record = analyses?.find(
                item => item.issue_id === link.issue_id
              );

              if (record) lookup[link.case_id] = record;
            }

            setAssessments(lookup);
          }
        }
      }
      setLoaded(true);
    } catch {
      setMessage('Unable to retrieve the case review queue.');
    } finally {
      setLoading(false);
    }
  }

  function selectCase(item) {
    setSelected(item);
    setPriority(item.priority);
    setReason('');
    setMessage('');
  }

  async function savePriority() {
    if (!selected || reason.trim().length < 10) return;

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc(
        'set_case_priority',
        {
          p_case_id: selected.id,
          p_priority: priority,
          p_reason: reason.trim(),
        }
      );

      if (error) throw error;

      setSelected(null);
      setReason('');
      await loadCases();
      setMessage('Priority updated and audit event recorded.');
    } catch {
      setMessage('Unable to update priority. Please retry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{
      padding: 16,
      margin: '16px 0',
      border: '1px solid #cbd5e1',
      borderRadius: 12,
      background: '#f8fafc',
      color: '#172033',
      fontSize: 14,
      lineHeight: 1.6,
    }}>
      <h3>Risk Review Queue</h3>

      <p>
        Review active civic cases and assign an operational
        priority based on available evidence.
      </p>

      <button
        type="button"
        onClick={loadCases}
        disabled={loading || saving}
      >
        {loading ? 'Loading...' : 'Refresh Review Queue'}
      </button>

      {loaded && (
        <p>{cases.length} active cases in this result set</p>
      )}

      {loaded && !cases.length && (
        <p>No active cases available for review.</p>
      )}

      {cases.map(item => (
        <div key={item.id} style={{
          background: '#fff',
          border: '1px solid #dbe3ec',
          borderRadius: 8,
          padding: 12,
          marginTop: 10,
        }}>
          <strong>{item.title}</strong>

          <p style={{
            color: colours[item.priority],
            textTransform: 'uppercase',
            fontWeight: 600,
          }}>
            {item.priority}
          </p>

          <p>{item.city} · {item.status.replaceAll('_', ' ')}</p>

          <p>{item.priority_reason || 'Awaiting assessment'}</p>

          {assessments[item.id] ? (
            <div style={{
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              borderRadius: 8,
              padding: 12,
              margin: '10px 0',
            }}>
              <strong>AI decision support</strong>

              <p>
                Suggested priority:{' '}
                <strong>
                  {assessments[item.id].analysis.recommended_priority}
                </strong>
              </p>

              <p>
                Evidence quality:{' '}
                {assessments[item.id].analysis.evidence_quality}
              </p>

              <p>
                {assessments[item.id].analysis.summary}
              </p>

              <p>
                {assessments[item.id].analysis.priority_reason}
              </p>

              <small>
                Unverified AI recommendation.
                Human confirmation required.
              </small>
            </div>
          ) : (
            <p>No stored AI assessment available.</p>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => selectCase(item)}
          >
            Review Priority
          </button>
        </div>
      ))}

      {selected && (
        <div style={{ marginTop: 16 }}>
          <h4>Review: {selected.title}</h4>

          <label>
            Operational priority
            <select
              value={priority}
              disabled={saving}
              onChange={e => setPriority(e.target.value)}
              style={{ display: 'block', width: '100%' }}
            >
              {priorities.map(value => (
                <option key={value} value={value}>
                  {value.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          <label>
            Evidence and justification
            <textarea
              value={reason}
              disabled={saving}
              maxLength={1000}
              onChange={e => setReason(e.target.value)}
              placeholder="Explain the evidence supporting this priority."
              style={{
                display: 'block',
                width: '100%',
                minHeight: 90,
              }}
            />
          </label>

          <button
            type="button"
            disabled={saving || reason.trim().length < 10}
            onClick={savePriority}
          >
            {saving ? 'Saving...' : 'Confirm Priority'}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => setSelected(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {assessmentWarning && (
        <p role="status">{assessmentWarning}</p>
      )}

      {message && <p role="status">{message}</p>}

      <small>
        Human-reviewed operational priorities are not
        predictions or official emergency declarations.
      </small>
    </section>
  );
}
