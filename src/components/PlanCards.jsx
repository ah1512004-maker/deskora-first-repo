import { Check } from 'lucide-react';
import { PLANS, seatPrice, formatMoney, ANNUAL_DISCOUNT } from '../data/plans.js';

export function CycleToggle({ cycle, onChange }) {
  return (
    <div className="cycle-toggle" role="radiogroup" aria-label="Billing cycle">
      {['monthly', 'annual'].map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={cycle === c}
          className={cycle === c ? 'active' : ''}
          onClick={() => onChange(c)}
        >
          {c === 'monthly' ? 'Monthly' : `Yearly · save ${ANNUAL_DISCOUNT * 100}%`}
        </button>
      ))}
    </div>
  );
}

/**
 * Plan cards. `renderAction(plan)` returns the button for each card;
 * `selected` highlights one plan (used during signup and on the billing page).
 */
export default function PlanCards({ cycle, selected, renderAction }) {
  return (
    <div className="plan-grid">
      {PLANS.map((plan) => (
        <article key={plan.id} className={`plan-card${plan.popular ? ' popular' : ''}${selected === plan.id ? ' selected' : ''}`}>
          {plan.popular && <span className="plan-flag">Most popular</span>}
          <h3>{plan.name}</h3>
          <p className="plan-tagline">{plan.tagline}</p>
          <p className="plan-price">
            <strong>{formatMoney(seatPrice(plan.id, cycle))}</strong>
            <span>per agent / month{cycle === 'annual' ? ', billed yearly' : ''}</span>
          </p>
          <ul className="plan-features">
            {plan.highlights.map((h) => (
              <li key={h}><Check size={16} aria-hidden="true" />{h}</li>
            ))}
          </ul>
          {renderAction(plan)}
        </article>
      ))}
    </div>
  );
}
