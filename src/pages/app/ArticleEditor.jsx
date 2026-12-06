import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { getArticle, saveArticle, deleteArticle } from '../../data/api.js';
import { planAllows } from '../../data/plans.js';
import { useAuth } from '../../lib/auth.jsx';
import { useAction, useDocumentTitle } from '../../lib/hooks.js';
import { PageHeader, Field, Alert, Loading } from '../../components/ui.jsx';

export default function ArticleEditor() {
  const { id } = useParams();
  const { me } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(id ? null : { title: '', category: '', body: '', status: 'draft' });
  const [loadError, setLoadError] = useState('');
  useDocumentTitle(id ? 'Edit article' : 'New article');

  useEffect(() => {
    if (!id) return;
    getArticle(id).then(
      (a) => setForm({ title: a.title, category: a.category, body: a.body, status: a.status }),
      (e) => setLoadError(e.message),
    );
  }, [id]);

  const save = useAction(async (status) => {
    await saveArticle({ id, ...form, status });
    navigate('/app/knowledge');
  });
  const remove = useAction(async () => {
    if (!window.confirm('Delete this article?')) return;
    await deleteArticle(id);
    navigate('/app/knowledge');
  });

  if (!planAllows(me.company.plan, 'knowledgeBase')) return <Navigate to="/app/knowledge" replace />;
  if (loadError) return <Alert>{loadError}</Alert>;
  if (!form) return <Loading />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <Link to="/app/knowledge" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Knowledge base</Link>
      <PageHeader
        title={id ? 'Edit article' : 'New article'}
        subtitle={form.status === 'published' ? 'This article is live in your help center.' : 'Drafts are only visible to your team.'}
      />
      <form className="card form narrow" onSubmit={(e) => { e.preventDefault(); save.run('published'); }}>
        <Field label="Title">{(fid) => <input id={fid} value={form.title} onChange={set('title')} required />}</Field>
        <Field label="Category" hint="For example: Billing, Account, Getting started.">
          {(fid) => <input id={fid} value={form.category} onChange={set('category')} />}
        </Field>
        <Field label="Article" hint="Plain text. Leave an empty line between paragraphs.">
          {(fid) => <textarea id={fid} rows={14} value={form.body} onChange={set('body')} required />}
        </Field>
        <Alert>{save.error || remove.error}</Alert>
        <div className="form-row-end">
          {id && (
            <button type="button" className="btn btn-danger-text push-left" onClick={() => remove.run()}>
              <Trash2 size={16} aria-hidden="true" /> Delete
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={() => save.run('draft')} disabled={save.busy}>
            {form.status === 'published' ? 'Unpublish' : 'Save draft'}
          </button>
          <button className="btn btn-primary" disabled={save.busy}>{form.status === 'published' ? 'Update' : 'Publish'}</button>
        </div>
      </form>
    </>
  );
}
