import { useState } from 'react';
import { supabase } from '../supabaseClient';

const nextStatus = {
  routed: 'acknowledged',
  acknowledged: 'in_progress',
  in_progress: 'resolution_reported',
  resolution_reported: 'verified_resolved',
};

const labels = {
  acknowledged: 'Acknowledge receipt',
  in_progress: 'Start investigation',
  resolution_reported: 'Report resolution',
  verified_resolved: 'Verify resolution',
};

const panel = {
  padding: 16,
  border: '1px solid #cbd5e1',
  borderRadius: 12,
  background: '#f8fafc',
  color: '#172033',
  margin: '16px 0',
  fontSize: 14,
  lineHeight: 1.6,
};

const field = {
  display: 'block',
  width: '100%',
  marginBottom: 12,
};

export default function ResponseCoordination() {
  const [cases, setCases] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [events, setEvents] = useState([]);
  const [userId, setUserId] = useState(null);
  const [caseId, setCaseId] = useState('');
  const [directoryId, setDirectoryId] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const selected = cases.find(
    item => item.id === caseId
  );

  const selectedRoute = routes.find(
    item => item.case_id === caseId
  );

  const availableOfficers = directory.filter(
    item => selected &&
      item.city.toLowerCase() === selected.city.toLowerCase()
  );

  const timeline = events.filter(
    item => item.case_id === caseId
  );

  const mine = routes.filter(
    item => item.recipient_id === userId &&
      !item.completed_at
  );

  async function refresh() {
    setBusy(true);
    setMessage('');

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        throw new Error('Authentication required');
      }

      const results = await Promise.all([
        supabase.from('cases')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),

        supabase.from('response_directory')
          .select('*')
          .eq('active', true),

        supabase.from('case_routes')
          .select('*')
          .order('routed_at', { ascending: false })
          .limit(200),

        supabase.from('case_events')
          .select('*')
          .order('created_at', { ascending: true })
          .limit(1000),
      ]);

      for (const result of results) {
        if (result.error) throw result.error;
      }

      setUserId(auth.user.id);
      setCases(results[0].data || []);
      setDirectory(results[1].data || []);
      setRoutes(results[2].data || []);
      setEvents(results[3].data || []);
      setLoaded(true);
      return true;

    } catch (error) {
      setMessage(error.message || 'Unable to load cases.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function selectCase(id) {
    setCaseId(id);
    setDirectoryId('');
    setNote('');
    setMessage('');
  }

  async function performAction() {
    if (!selected || note.trim().length < 10) return;

    setBusy(true);
    setMessage('');

    try {
      let result;

      if (selected.status === 'under_review') {
        result = await supabase.rpc('route_civic_case', {
          p_case_id: caseId,
          p_directory_id: directoryId,
          p_instructions: note.trim(),
        });
      } else {
        result = await supabase.rpc('advance_civic_case', {
          p_case_id: caseId,
          p_status: nextStatus[selected.status],
          p_note: note.trim(),
        });
      }

      if (result.error) throw result.error;

      setNote('');
      const refreshed = await refresh();
      setMessage(refreshed
        ? 'Case updated. Audit event recorded.'
        : 'Update saved. Refresh the workspace to see changes.'
      );

    } catch (error) {
      setMessage(error.message || 'Operation failed.');
    } finally {
      setBusy(false);
    }
  }

  const canAdvance = selected && selectedRoute && (
    selected.status === 'resolution_reported'
      ? selectedRoute.recipient_id !== userId
      : selectedRoute.recipient_id === userId
  );

  return (
    <section style={panel}>
      <h3>Response Coordination</h3>

      <p>
        Route reviewed cases, acknowledge assignments
        and document investigation outcomes.
      </p>

      <button
        type="button"
        disabled={busy}
        onClick={refresh}
      >
        {busy ? 'Working...' : 'Refresh Response Workspace'}
      </button>

      {loaded && (
        <>
          <h4>My response inbox ({mine.length})</h4>

          {!mine.length && <p>No active assignments.</p>}

          {mine.map(route => {
            const item = cases.find(
              c => c.id === route.case_id
            );

            return (
              <div key={route.id} style={{
                background: '#fff',
                padding: 12,
                marginBottom: 8,
                borderRadius: 8,
              }}>
                <strong>
                  {item?.title || 'Assigned civic case'}
                </strong>
                <p>{route.instructions}</p>
                <small>
                  Received: {
                    new Date(route.routed_at).toLocaleString()
                  }
                </small>
                <br />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => selectCase(route.case_id)}
                >
                  Open assignment
                </button>
              </div>
            );
          })}

          <h4>Case workspace</h4>

          <select
            value={caseId}
            disabled={busy}
            onChange={e => selectCase(e.target.value)}
            style={field}
          >
            <option value="">Select a case</option>

            {cases.map(item => (
              <option key={item.id} value={item.id}>
                {item.title} — {item.status}
              </option>
            ))}
          </select>

          {selected && (
            <>
              <h4>{selected.title}</h4>

              <p>
                Priority: {selected.priority}
                {' · '}
                {selected.city}
              </p>

              <strong>
                {selected.status.replaceAll('_', ' ')}
              </strong>

              {selected.status === 'under_review' && (
                <>
                  <p>
                    Select an active response officer.
                  </p>

                  <select
                    style={field}
                    value={directoryId}
                    disabled={busy}
                    onChange={e =>
                      setDirectoryId(e.target.value)
                    }
                  >
                    <option value="">
                      Select response officer
                    </option>

                    {availableOfficers.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.is_demo ? '[DEMO] ' : ''}
                        {item.organisation} — {item.department}
                      </option>
                    ))}
                  </select>

                  {selected.priority === 'unassessed' && (
                    <p>Confirm case priority before routing.</p>
                  )}

                  {!availableOfficers.length && (
                    <p>
                      No active response officers registered
                      for this city.
                    </p>
                  )}
                </>
              )}

              {selectedRoute && (
                <div>
                  <p>{selectedRoute.instructions}</p>
                  <small>
                    {selectedRoute.acknowledged_at
                      ? 'Receipt acknowledged'
                      : 'Awaiting acknowledgement'}
                  </small>
                </div>
              )}

              {(selected.status === 'under_review' ||
                (canAdvance && nextStatus[selected.status])) && (
                <>
                  <textarea
                    value={note}
                    disabled={busy}
                    maxLength={2000}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Enter routing instructions or evidence-based progress notes."
                    style={{
                      ...field,
                      minHeight: 90,
                    }}
                  />

                  <button
                    type="button"
                    onClick={performAction}
                    disabled={
                      busy ||
                      note.trim().length < 10 ||
                      (
                        selected.status === 'under_review' &&
                        (
                          !directoryId ||
                          selected.priority === 'unassessed'
                        )
                      )
                    }
                  >
                    {busy ? 'Saving...' :
                      selected.status === 'under_review'
                        ? 'Route Case'
                        : labels[nextStatus[selected.status]]
                    }
                  </button>
                </>
              )}

              <h4>Response timeline</h4>

              {!timeline.length && (
                <p>No response events recorded yet.</p>
              )}

              {timeline.map(event => (
                <div key={event.id} style={{
                  borderLeft: '3px solid #16866d',
                  paddingLeft: 12,
                  marginBottom: 16,
                }}>
                  <strong>
                    {event.event_type.replaceAll('_', ' ')}
                  </strong>

                  <p>{event.note}</p>

                  <small>
                    {new Date(event.created_at).toLocaleString()}
                  </small>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {message && <p role="status">{message}</p>}
    </section>
  );
}
