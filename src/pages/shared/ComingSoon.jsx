import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';
import { PageHeader, EmptyState } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';

/** Placeholder for dashboard pages that are planned but not built yet. */
export default function ComingSoon({ title, back }) {
  useDocumentTitle(title);
  return (
    <>
      <PageHeader title={title} />
      <div className="card">
        <EmptyState icon={Hammer} title="This page is coming soon" action={<Link to={back} className="btn btn-outline btn-sm">Back to overview</Link>}>
          The design for this page is planned. Only the dashboard overview is built for now.
        </EmptyState>
      </div>
    </>
  );
}
