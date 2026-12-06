import { useState } from 'react';
import { Inbox, Timer, CircleCheck, Smile } from 'lucide-react';
import { getAnalytics } from '../../data/companyApi.js';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { formatDuration } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, Avatar, Alert } from '../../components/ui.jsx';
import { StatTile, Bars, Stars, toDateInput, FieldError } from '../../components/roleUi.jsx';

const DAY = 86_400_000;

export default function Analytics() {
  useDocumentTitle('Analytics & reports');
  const [range, setRange] = useState({ from: toDateInput(Date.now() - 55 * DAY), to: toDateInput(Date.now()) });
  const [form, setForm] = useState(range);
  const [formError, setFormError] = useState('');
  const { data, loading, error } = useQuery(() => getAnalytics(range), [range.from, range.to]);

  const apply = (e) => {
    e.preventDefault();
    if (!form.from || !form.to) return setFormError('Choose both a start date and an end date.');
    if (form.from > form.to) return setFormError('The start date must be on or before the end date.');
    setFormError('');
    setRange(form);
  };
  const preset = (days) => {
    const next = { from: toDateInput(Date.now() - (days - 1) * DAY), to: toDateInput(Date.now()) };
    setForm(next);
    setFormError('');
    setRange(next);
  };

  return (
    <>
      <PageHeader title="Analytics & reports" subtitle="How your support team is doing." />

      <form className="card rx-gap" onSubmit={apply} noValidate>
        <div className="rx-row" style={{ alignItems: 'flex-end' }}>
          <div className="field">
            <label htmlFor="from">From</label>
            <input id="from" type="date" value={form.from} max={form.to || undefined} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="to">To</label>
            <input id="to" type="date" value={form.to} min={form.from || undefined} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </div>
          <button className="btn btn-primary">Apply</button>
          <span className="rx-row push-right">
            <button type="button" className="btn btn-text btn-sm" onClick={() => preset(7)}>Last 7 days</button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => preset(30)}>Last 30 days</button>
            <button type="button" className="btn btn-text btn-sm" onClick={() => preset(90)}>Last 90 days</button>
          </span>
        </div>
        <FieldError>{formError}</FieldError>
      </form>

      {loading && !data ? <Loading /> : error ? <ErrorState error={error} /> : (
        <>
          <div className="rx-stats">
            <StatTile icon={Inbox} label="Tickets in range" value={data.total} note={`${data.unassigned} unassigned`} />
            <StatTile icon={CircleCheck} label="Solved" value={data.solved} tone="good" />
            <StatTile icon={Timer} label="Average response time" value={formatDuration(data.avgResponseMs)} note="First reply to the customer" />
            <StatTile
              icon={Smile}
              label="Customer satisfaction"
              value={data.csat.average == null ? '—' : `${data.csat.average.toFixed(1)} / 5`}
              note={data.csat.count ? `${data.csat.satisfiedPercent}% happy · ${data.csat.count} ratings` : 'No ratings in this range'}
              tone="good"
            />
          </div>

          <div className="rx-grid-2">
            <div className="card">
              <h2 className="card-title rx-gap">Tickets per week</h2>
              {data.weeks.length ? (
                <Bars
                  label="New tickets per week"
                  rows={data.weeks.map((w) => ({
                    key: w.weekStart,
                    label: `Week of ${new Date(w.weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
                    value: w.count,
                  }))}
                />
              ) : <p className="muted">No weeks in this range.</p>}
            </div>

            <div className="card">
              <h2 className="card-title rx-gap">Tickets per agent</h2>
              {data.perAgent.length ? (
                <Bars label="Tickets per agent" rows={data.perAgent.map((a) => ({ key: a.id, label: a.name, value: a.assigned, display: `${a.assigned} · ${a.solved} solved` }))} />
              ) : <p className="muted">No agents yet.</p>}
            </div>
          </div>

          <div className="card flush">
            <div className="card-head padded"><h2>Agent details</h2></div>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Agent</th>
                  <th scope="col" className="num">Tickets</th>
                  <th scope="col" className="num">Solved</th>
                  <th scope="col">Avg. response</th>
                  <th scope="col">Satisfaction</th>
                </tr>
              </thead>
              <tbody>
                {data.perAgent.map((a) => (
                  <tr key={a.id}>
                    <td><span className="who"><Avatar name={a.name} color={a.color} size={26} />{a.name}</span></td>
                    <td data-label="Tickets" className="num">{a.assigned}</td>
                    <td data-label="Solved" className="num">{a.solved}</td>
                    <td data-label="Avg. response">{formatDuration(a.avgResponseMs)}</td>
                    <td data-label="Satisfaction">{a.csat == null ? <span className="muted">No ratings</span> : <span className="rx-row"><Stars value={a.csat} size={14} /> {a.csat.toFixed(1)}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.total === 0 && <Alert kind="info">There are no tickets in this date range. Try a longer range.</Alert>}
        </>
      )}
    </>
  );
}
