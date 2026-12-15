import { useState, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { findRelatedReports } from '../lib/incidentCorrelation';

export default function IncidentCorrelation({ primary }) {
  const [reports, setReports] = useState([]);
  const [confirmed, setConfirmed] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [searched, setSearched] = useState(false);



  const matches = useMemo(
    () => findRelatedReports(primary, reports),
    [primary, reports]
  );

  async function searchRelated() {
    setLoading(true);
    setMessage('');
    setConfirmed([]);

    try {
      const cutoff = new Date(
        Date.now() - 14 * 24 * 60 * 60 * 1000
      ).toISOString();

      const { data, error } = await supabase
        .from('issues')
        .select('*')
        .gte('created_at', cutoff)
        .gte('lat', primary.lat - 0.006)
        .lte('lat', primary.lat + 0.006)
        .neq('id', primary.id)
        .limit(500);

      if (error) throw error;

      setReports(data || []);
      setSearched(true);
    } catch {
      setMessage('Unable to retrieve related reports.');
    } finally {
      setLoading(false);
    }
  }

  function toggleReport(id) {
    setConfirmed(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    );
  }

  async function createCase() {
    const selectedMatches = matches.filter(
      item => confirmed.includes(item.report.id)
    );

    if (!selectedMatches.length) return;

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc(
        'create_correlated_case',
        {
          p_primary_id: primary.id,
          p_related_ids: selectedMatches.map(
            item => item.report.id
          ),
          p_relationships: selectedMatches.map(
            item => item.relationship
          ),
          p_explanations: selectedMatches.map(
            item => item.explanation
          ),
        }
      );

      if (error) throw error;

      setMessage(
        `Case successfully created. Reference: ${data}`
      );

      setConfirmed([]);
    } catch {
      setMessage(
        'Case creation failed. Check permissions or existing case links.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{
      border: '1px solid #cbd5e1',
      background: '#f8fafc',
      color: '#172033',
      borderRadius: 12,
      padding: 16,
      margin: '16px 0',
      fontSize: 14,
      lineHeight: 1.6,
      overflowWrap: 'anywhere',
    }}>
      <h3 style={{ marginTop: 0 }}>
        Incident Intelligence
      </h3>

      <p>
        Discover potentially connected reports within
        500 metres and the previous 14 days.
      </p>

      <button
        type="button"
        onClick={searchRelated}
        disabled={loading || saving}
      >
        {loading
          ? 'Searching related reports...'
          : 'Find Related Reports'}
      </button>

      {searched && !matches.length && (
        <p>No matching reports found in the search results.</p>
      )}

      {matches.length > 0 && (
        <>
          <h4>
            {matches.length} potential related reports
          </h4>

          {matches.map(item => (
            <div
              key={item.report.id}
              style={{
                border: '1px solid #dbe3ec',
                background: '#fff',
                borderRadius: 8,
                padding: 12,
                marginBottom: 10,
              }}
            >
              <label style={{
                display: 'flex',
                gap: 8,
                alignItems: 'flex-start',
              }}>
                <input
                  type="checkbox"
                  checked={confirmed.includes(item.report.id)}
                  onChange={() =>
                    toggleReport(item.report.id)
                  }
                  disabled={saving}
                />

                <strong>{item.report.title}</strong>
              </label>

              <p style={{ margin: '6px 0' }}>
                {item.distance_metres} metres away
              </p>

              <small>
                {item.relationship.replaceAll('_', ' ')}
              </small>

              <p style={{ fontSize: 13 }}>
                {item.explanation}
              </p>
            </div>
          ))}

          <p style={{ color: '#64748b', fontSize: 12 }}>
            Suggestions are based on proximity, time,
            categories and shared terminology.
            They do not establish causation.
            Staff confirmation is required.
          </p>

          <button
            type="button"
            disabled={!confirmed.length || saving || loading}
            onClick={createCase}
          >
            {saving
              ? 'Creating case...'
              : `Create Case (${confirmed.length + 1} reports)`}
          </button>
        </>
      )}

      {message && (
        <p role="status" style={{ fontSize: 13 }}>
          {message}
        </p>
      )}
    </section>
  );
}
