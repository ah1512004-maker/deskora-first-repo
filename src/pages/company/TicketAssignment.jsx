import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { getAssignmentQueue, listAssignableAgents, assignTicket } from '../../data/companyApi.js';
import { useQuery, useAction, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import {
  PageHeader, Loading, ErrorState, StatusBadge, PriorityBadge, EmptyState, Alert, Avatar,
} from '../../components/ui.jsx';
import { UnassignedBadge, Bars, AiTopicBadge, PassedBackBadge } from '../../components/roleUi.jsx';

export default function TicketAssignment() {
  useDocumentTitle('Ticket assignment');
  const { data: queue, loading, error } = useQuery(getAssignmentQueue);
  const { data: agents } = useQuery(listAssignableAgents);
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [notice, setNotice] = useState('');
  const assign = useAction(async (t, agentId) => {
    setNotice('');
    await assignTicket(t.id, agentId);
    const agent = agents?.find((a) => a.id === agentId);
    setNotice(`#${t.number} is now assigned to ${agent?.name ?? 'the agent'}.`);
  });

  if (loading && !queue) return <Loading />;
  if (error) return <ErrorState error={error} />;

  const unassigned = queue.filter((t) => !t.assigneeId).length;
  const passedBack = queue.filter((t) => !t.assigneeId && t.returned).length;
  const rows = onlyUnassigned ? queue.filter((t) => !t.assigneeId) : queue;

  return (
    <>
      <PageHeader
        title="Ticket assignment"
        subtitle={(unassigned ? `${unassigned} open ${unassigned === 1 ? 'ticket needs' : 'tickets need'} an agent.` : 'Every open ticket has an agent.')
          + (passedBack ? ` ${passedBack} passed back by ${passedBack === 1 ? 'an agent' : 'agents'}: choose another agent.` : '')}
      />
      <Alert kind="success">{notice}</Alert>
      <Alert>{assign.error}</Alert>

      <div className="rx-grid-2 rx-grid-wide">
        <div>
          <div className="filters">
            <label className="rx-check"><input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} /> Show only unassigned</label>
          </div>
          {rows.length === 0 ? (
            <div className="card"><EmptyState icon={CircleCheck} title="Nothing to assign">All open and pending tickets have an agent.</EmptyState></div>
          ) : (
            <div className="card flush">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Ticket</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col">Agent</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className={t.assigneeId ? '' : 'rx-row-unassigned'}>
                      <td>
                        <Link to={`/app/tickets/${t.id}`} className="ticket-link">#{t.number} {t.subject}</Link>
                        <span className="sub">{t.customer?.name} · {timeAgo(t.createdAt)}</span>
                        {!t.assigneeId && !t.returned && <span style={{ display: 'block', marginTop: '0.3rem' }}><UnassignedBadge /></span>}
                        {(t.ai || t.returned) && <span className="rx-badges"><PassedBackBadge ticket={t} /><AiTopicBadge ticket={t} /></span>}
                      </td>
                      <td data-label="Priority"><PriorityBadge priority={t.priority} /></td>
                      <td data-label="Status"><StatusBadge status={t.status} /></td>
                      <td data-label="Agent">
                        <select
                          aria-label={`${t.assigneeId ? 'Reassign' : 'Assign'} ticket #${t.number}`}
                          value={t.assigneeId ?? ''}
                          onChange={(e) => e.target.value && assign.run(t, e.target.value)}
                          disabled={assign.busy}
                        >
                          {!t.assigneeId && <option value="">Choose an agent…</option>}
                          {t.assigneeId && !agents?.some((a) => a.id === t.assigneeId) && <option value={t.assigneeId}>{t.assignee?.name ?? 'Inactive agent'}</option>}
                          {agents?.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({a.openTickets} open){!t.assigneeId && t.returned?.byId === a.id ? ' · passed it back' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-title rx-gap">Workload</h2>
          <p className="muted small rx-gap">Open and pending tickets per agent.</p>
          {agents?.length ? (
            <Bars label="Open tickets per agent" rows={agents.map((a) => ({ key: a.id, label: a.name, value: a.openTickets }))} />
          ) : <p className="muted">No active agents.</p>}
          {agents?.length > 0 && (
            <ul className="mini-list" style={{ marginTop: '1rem' }}>
              {agents.map((a) => (
                <li key={a.id}><span className="who"><Avatar name={a.name} color={a.color} size={22} />{a.name}</span><span className="muted small">{a.role === 'agent' ? 'Agent' : 'Admin'}</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
