// Subscription plans. Prices are in Turkish lira (TL, ₺) per agent seat, per month.
// Annual billing gives 20% off and is charged once a year.

export const ANNUAL_DISCOUNT = 0.2;
export const TRIAL_DAYS = 14;

export const PLANS = [
  {
    id: 'starter',
    name: 'Starter',
    price: 499,
    tagline: 'For small teams answering their first customers.',
    maxAgents: 3,
    features: { knowledgeBase: false, reports: false },
    highlights: [
      'Up to 3 agents',
      'Shared ticket inbox',
      'Customer help center with ticket form',
      'Internal notes and assignments',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 1299,
    tagline: 'For growing teams that want customers to help themselves.',
    maxAgents: 25,
    popular: true,
    features: { knowledgeBase: true, reports: true },
    highlights: [
      'Up to 25 agents',
      'Everything in Starter',
      'Knowledge base articles',
      'Dashboard reports',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    price: 2599,
    tagline: 'For support organizations running at scale.',
    maxAgents: Infinity,
    features: { knowledgeBase: true, reports: true },
    highlights: [
      'Unlimited agents',
      'Everything in Growth',
      'Priority support',
      'Custom help center color',
    ],
  },
];

export function getPlan(id) {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

/** Price per seat per month for a billing cycle. */
export function seatPrice(planId, cycle) {
  const { price } = getPlan(planId);
  return cycle === 'annual' ? +(price * (1 - ANNUAL_DISCOUNT)).toFixed(2) : price;
}

/** What one billing period costs for a number of seats. */
export function periodTotal(planId, cycle, seats) {
  const perMonth = seatPrice(planId, cycle) * seats;
  return +(cycle === 'annual' ? perMonth * 12 : perMonth).toFixed(2);
}

export function planAllows(planId, feature) {
  return Boolean(getPlan(planId).features[feature]);
}

export function formatMoney(amount) {
  return amount.toLocaleString('en-US', { style: 'currency', currency: 'TRY', currencyDisplay: 'narrowSymbol', minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
}
