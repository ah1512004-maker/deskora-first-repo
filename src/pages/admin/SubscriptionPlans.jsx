import { Plus, Pencil } from 'lucide-react';
import { PageHeader } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/hooks.js';
import { PLANS, ANNUAL_DISCOUNT, TRIAL_DAYS } from '../../data/plans.js';
import { PLAN_SPLIT } from '../../data/adminMock.js';

export default function SubscriptionPlans() {
  useDocumentTitle('Subscription plans');

  return (
    <>
      <PageHeader
        title="Subscription plans management"
        subtitle={`Plans companies can choose. Annual billing gives ${ANNUAL_DISCOUNT * 100}% off, with a ${TRIAL_DAYS}-day free trial.`}
        actions={<button type="button" className="btn btn-primary"><Plus size={18} aria-hidden="true" /> New plan</button>}
      />

      <div className="admin-plans">
        {PLANS.map((p) => {
          const subs = PLAN_SPLIT.find((s) => s.plan === p.name)?.companies ?? 0;
          return (
            <div key={p.id} className="card admin-plan">
              <h3>{p.name} <span className="tone-badge tone-good">Live</span></h3>
              <p className="muted small">{p.tagline}</p>
              <div className="plan-price">
                <strong>${p.price}</strong>
                <span>per agent / month</span>
              </div>
              <dl>
                <dt>Companies on this plan</dt><dd>{subs}</dd>
                <dt>Max agents</dt><dd>{p.maxAgents === Infinity ? 'Unlimited' : p.maxAgents}</dd>
                <dt>Knowledge base</dt><dd>{p.features.knowledgeBase ? 'Yes' : 'No'}</dd>
                <dt>Reports</dt><dd>{p.features.reports ? 'Yes' : 'No'}</dd>
              </dl>
              <button type="button" className="btn btn-outline btn-block"><Pencil size={16} aria-hidden="true" /> Edit plan</button>
            </div>
          );
        })}
      </div>
    </>
  );
}
