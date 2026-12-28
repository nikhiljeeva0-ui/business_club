// The first run seeds only plans. Actual dates, progress and recaps belong to the club.
export const phases = [
  ['Learn', 'Learn & explore', [50, 30, 10, 10]],
  ['Collaborate', 'Apply & collaborate', [25, 35, 30, 10]],
  ['Build', 'Build & execute', [15, 25, 15, 45]]
];

export const months = [
  ['Business fundamentals', 'Research a local business. How does it earn money, and what does one sale cost?', 'Try a small selling challenge and calculate the profit per item.'],
  ['Analysis & communication', 'Compare two businesses using SWOT. Practise presenting a case and negotiating with another team.', 'Present a case, defend a decision and record the strongest counterargument.'],
  ['Financial literacy', 'Explore budgeting, cash flow, investments and business profitability with a finance educator.', 'Prepare a monthly budget and spot a possible cash shortage.'],
  ['Team challenges', 'Pilot one or two partnerships with other campus clubs. Work together on a small event.', 'Compare predicted demand with actual interest.'],
  ['Marketing basics', 'Study brands, buying behaviour, digital marketing and sales. Compare two offers for the same product.', 'Choose an audience and explain why they might buy again.'],
  ['Campaigns & sales', 'Develop a campaign with a brand strategist. Test how pricing and promotion change demand.', 'Create a brand, set a price, make an ad and pitch it. Measure the result.'],
  ['Campus partnerships', 'Support another club with promotion and operations. Agree on shared credit and let the partner keep control of its accounts.', 'Follow the journey from campaign reach to attendance. Review it with the partner.'],
  ['Business development', 'Practise sponsor outreach and negotiation. Build a media kit from real campaign results.', 'Write a sponsorship proposal and a backup budget without sponsorship.'],
  ['Entrepreneurship', 'Find a campus problem, form a team and learn from a founder about bootstrapping and testing demand.', 'Interview the people affected and pitch a solution worth testing.'],
  ['Validation & prototypes', 'Survey potential customers, choose a business model and test a price.', 'Build a small prototype and record what customers would pay.'],
  ['Market testing', 'With campus approval, try the first sales. Listen to customer feedback and improve the offer.', 'Run a pilot and explain what changed after the first trial.'],
  ['Launch & review', 'Run a student venture at the expo with college approval. Manage branding, pricing and customer service.', 'Share revenue, costs, profit, customer feedback and lessons from launch.']
];

export const artwork = {
  coins: 'Rupee coins', bull: 'Market bull', rocket: 'Rocket',
  marketing: 'Megaphone', coffee: 'Coffee cup', stall: 'Campus stall'
};
export const labs = {
  business: 'Business case', marketing: 'Campaign studio', startup: 'Zero to Hero',
  budget: 'Budget builder', trading: 'Trading floor'
};
export const statusNames = { planned: 'Upcoming', completed: 'Completed', draft: 'Draft' };
export const monthStates = { planned: 'Planned', current: 'In progress', completed: 'Completed' };
export const events = [
  [3, 'Finance 101', 'Workshop', 'coins', 'Build a budget.', 'Explore personal finance and investment basics, then compare cash flow with profit. Try planning a month on a fictional income.', 'budget'],
  [3, 'Trading floor', 'Simulation', 'bull', 'Read a stock chart.', 'Follow 25 sessions of Campus Coffee, a fictional company. Compare each opening and closing price and see how they form a candlestick.', 'trading'],
  [9, 'Zero to Hero', 'Startup programme', 'rocket', 'Run a campus business.', 'Follow a student idea from a long coffee queue to a working stall. This example spans months 9 to 12.', 'startup'],
  [6, 'Market Masters', 'Challenge', 'marketing', 'Launch and measure a campaign.', 'Teams choose a product, shape the brand, set a price and make an ad. Pitch your offer and compare customer responses across channels.', ''],
  [9, 'Zero to Founder', 'Workshop', 'coffee', 'Pitch a problem worth solving.', 'Form a team around an everyday problem. Ask potential customers about it, test your assumptions and present a business model you can start with limited resources.', ''],
  [12, 'Campus Startup Expo', 'Showcase', 'stall', 'Open for business on campus.', 'With college approval, launch a small venture. Manage orders, pricing and service. Present sales, costs, profitability and customer feedback at the end of the day.', '']
];

export const notes = {
  review: [
    'Monthly review',
    'Participation, retention and skills\n\nProjects and practical outcomes\n\nReach, engagement and campaigns\n\nCampus partnerships and industry connections\n\nCustomers, revenue, costs and feedback\n\nEvent learning and satisfaction\n\nNext steps and workload during exams'
  ],
  playbook: [
    'Club playbook',
    `Weekly: run a learning session or practical challenge. Monthly: organise a small activity and review progress. Quarterly: host a flagship event. Ease the schedule during exams.

Assign a lead and a backup for research, marketing, finance, operations, entrepreneurship and corporate relations.

Secure college permission for events, sales and sponsorship. Agree spending limits, approve budgets and keep transaction records.

With permission, help clubs improve their accounts, publish useful content and engage students. Measure reach, prepare a media kit and approach approved partners. The partner club retains ownership and shares credit.

Keep procedures, learning resources, finance records, partner contacts, campaign results and project lessons ready for the next handover. Store sensitive records in the college’s approved systems.`
  ]
};
