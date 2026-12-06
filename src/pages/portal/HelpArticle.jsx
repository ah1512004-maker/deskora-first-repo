import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getHelpArticle, getHelpCenter } from '../../data/api.js';
import { useDocumentTitle } from '../../lib/hooks.js';
import { formatDate } from '../../lib/format.js';
import { Loading } from '../../components/ui.jsx';
import { HelpShell } from './HelpCenter.jsx';

export default function HelpArticle() {
  const { slug, articleId } = useParams();
  const [state, setState] = useState({ loading: true });
  useDocumentTitle(state.article?.title ?? 'Help center');

  // Loaded once (not live) so that counting the view does not trigger a reload loop.
  useEffect(() => {
    let active = true;
    Promise.all([getHelpCenter(slug), getHelpArticle(slug, articleId)]).then(
      ([center, article]) => active && setState({ company: center.company, article }),
      (error) => active && setState({ error }),
    );
    return () => { active = false; };
  }, [slug, articleId]);

  if (state.loading) return <HelpShell><Loading /></HelpShell>;

  return (
    <HelpShell company={state.company}>
      <main className="help-main">
        <Link to={`/help/${slug}`} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> All articles</Link>
        <article className="help-card help-article">
          {state.error ? (
            <><h1>Article not found</h1><p className="muted">It may have been moved or unpublished.</p></>
          ) : (
            <>
              <span className="eyebrow-dark">{state.article.category}</span>
              <h1>{state.article.title}</h1>
              <p className="muted small">Updated {formatDate(state.article.updatedAt)}</p>
              {state.article.body.split(/\n{2,}/).map((para, i) => <p key={i} className="pre-line">{para}</p>)}
              <div className="help-article-foot">
                Still need help? <Link to={`/help/${slug}`}>Send us a request</Link>
              </div>
            </>
          )}
        </article>
      </main>
    </HelpShell>
  );
}
