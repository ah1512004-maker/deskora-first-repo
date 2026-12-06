import { useState } from 'react';
import { Link } from 'react-router-dom';
import PlanCards, { CycleToggle } from '../../components/PlanCards.jsx';
import { TRIAL_DAYS } from '../../data/plans.js';
import { useDocumentTitle } from '../../lib/hooks.js';

export const FAQ = [
  ['How does the free trial work?', `You get ${TRIAL_DAYS} days of your chosen plan. We ask for a card at signup but do not charge it until the trial ends, and you can cancel before then.`],
  ['What is an agent seat?', 'Every team member who can log in to your workspace (owner, admins and agents) uses one seat. Your customers are always free.'],
  ['Can I change plans later?', 'Yes. Switch plans or move between monthly and yearly billing at any time from the Billing page.'],
  ['Is this a real payment?', 'Not yet. Deskora is a student project in demo mode. No card is ever charged and only the last 4 digits are saved.'],
  ['Who can use Deskora?', 'Four kinds of users: platform super admins, company admins who run the workspace, support agents who answer tickets, and customers who follow their own requests.'],
  ['Where is my data stored?', 'In this prototype everything is saved in your own browser. Nothing is sent to a server.'],
];

export default function Pricing() {
  useDocumentTitle('Pricing');
  const [cycle, setCycle] = useState('monthly');
  return (
    <>
      <section className="section">
        <div className="section-head">
          <h1>Simple pricing per agent</h1>
          <p>Every plan starts with a {TRIAL_DAYS}-day free trial. Customers and help center visitors are always free.</p>
          <CycleToggle cycle={cycle} onChange={setCycle} />
        </div>
        <PlanCards
          cycle={cycle}
          renderAction={(plan) => (
            <Link to={`/signup?plan=${plan.id}&cycle=${cycle}`} className={`btn ${plan.popular ? 'btn-primary' : 'btn-outline'} btn-block`}>
              Start free trial
            </Link>
          )}
        />
      </section>
      <section className="section section-alt">
        <div className="section-head"><h2>Questions</h2></div>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
