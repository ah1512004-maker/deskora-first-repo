import { Link } from 'react-router-dom';
import { Plus, BookOpen, Lock, ExternalLink } from 'lucide-react';
import { listArticles } from '../../data/api.js';
import { planAllows } from '../../data/plans.js';
import { useAuth } from '../../lib/auth.jsx';
import { useQuery, useDocumentTitle } from '../../lib/hooks.js';
import { timeAgo } from '../../lib/format.js';
import { PageHeader, Loading, ErrorState, EmptyState } from '../../components/ui.jsx';

export default function KnowledgeBase() {
  useDocumentTitle('Knowledge base');
  const { me } = useAuth();
  const allowed = planAllows(me.company.plan, 'knowledgeBase');
  const { data, loading, error } = useQuery(() => (allowed ? listArticles() : []), [allowed]);

  if (!allowed) {
    return (
      <>
        <PageHeader title="Knowledge base" />
        <div className="card">
          <EmptyState
            icon={Lock}
            title="The knowledge base is on Growth and Business"
            action={me.user.role === 'owner' ? <Link to="/app/billing" className="btn btn-primary">Upgrade plan</Link> : <p className="muted">Ask your workspace owner to upgrade.</p>}
          >
            Publish help articles to your help center so customers can find answers on their own.
          </EmptyState>
        </div>
      </>
    );
  }

  const published = data?.filter((a) => a.status === 'published').length ?? 0;

  return (
    <>
      <PageHeader
        title="Knowledge base"
        subtitle={data ? `${published} published · ${data.length - published} drafts` : ''}
        actions={(
          <>
            <a href={`#/help/${me.company.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline"><ExternalLink size={16} aria-hidden="true" /> View help center</a>
            <Link to="/app/knowledge/new" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> New article</Link>
          </>
        )}
      />
      {loading ? <Loading /> : error ? <ErrorState error={error} /> : data.length === 0 ? (
        <div className="card"><EmptyState icon={BookOpen} title="No articles yet" action={<Link to="/app/knowledge/new" className="btn btn-primary">Write your first article</Link>}>Answer your most common questions once.</EmptyState></div>
      ) : (
        <div className="card flush">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Category</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Views</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.id}>
                  <td><Link to={`/app/knowledge/${a.id}`} className="ticket-link">{a.title}</Link></td>
                  <td data-label="Category">{a.category}</td>
                  <td data-label="Status"><span className={`badge ${a.status === 'published' ? 'status-resolved' : 'status-closed'}`}>{a.status === 'published' ? 'Published' : 'Draft'}</span></td>
                  <td data-label="Views" className="num">{a.views}</td>
                  <td data-label="Updated" className="nowrap">{timeAgo(a.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
