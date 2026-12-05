import type { ApplicationSource, ApplicationStatus, ReminderType } from "../generated/prisma/enums";

/** One status transition. `daysAgo` is relative to the moment the seed runs. */
export type SeedStage = {
  status: ApplicationStatus;
  daysAgo: number;
  note?: string;
};

export type SeedContact = {
  name: string;
  role?: string;
  email?: string;
  linkedinUrl?: string;
  phone?: string;
  notes?: string;
};

export type SeedReminder = {
  type: ReminderType;
  /** Negative = overdue, positive = upcoming. */
  dueInDays: number;
  note: string;
  completed?: boolean;
};

export type SeedApplication = {
  company: string;
  role: string;
  jobUrl?: string;
  location: string;
  source: ApplicationSource;
  salaryMin?: number;
  salaryMax?: number;
  resumeVersion?: string;
  notes?: string;
  /**
   * Full stage path, oldest first. The first entry is the card's creation
   * (written with `fromStatus: null`); the last entry is the current status.
   */
  stages: SeedStage[];
  contacts?: SeedContact[];
  reminders?: SeedReminder[];
};

/**
 * 30 applications modelling roughly five months of a realistic search.
 *
 * Deliberate properties, so the analytics page has something true to show:
 *  - referrals and warm intros convert further than cold job-board applies
 *  - every rejection drops out at a different stage, giving a real funnel
 *  - stage gaps vary from 2 to 20 days, so "average days per stage" differs
 *  - a few reminders are overdue and a few are upcoming, for the digest
 */
export const SEED_APPLICATIONS: SeedApplication[] = [
  // ----- Offers -------------------------------------------------------------
  {
    company: "Stripe",
    role: "Software Engineer, Payments",
    jobUrl: "https://stripe.com/jobs/listing/software-engineer-payments/0001",
    location: "Remote (US)",
    source: "REFERRAL",
    salaryMin: 185000,
    salaryMax: 230000,
    resumeVersion: "backend-v2",
    notes:
      "Priya referred me directly to the hiring manager. System design round went well — walked through the idempotency-key design. Verbal offer, written one pending.",
    stages: [
      { status: "WISHLIST", daysAgo: 96 },
      { status: "APPLIED", daysAgo: 92 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 86, note: "CodeSignal, 70 min" },
      { status: "INTERVIEW", daysAgo: 74, note: "Onsite loop: 2x coding, system design, values" },
      { status: "OFFER", daysAgo: 9, note: "Verbal offer from HM" },
    ],
    contacts: [
      {
        name: "Priya Raghavan",
        role: "Staff Engineer (referrer)",
        email: "priya.raghavan@example.com",
        linkedinUrl: "https://www.linkedin.com/in/priya-raghavan-eng",
        notes: "Former colleague. Happy to answer team-fit questions.",
      },
      {
        name: "Daniel Okafor",
        role: "Engineering Manager, Payments",
        email: "d.okafor@example.com",
      },
    ],
    reminders: [
      {
        type: "DEADLINE",
        dueInDays: 3,
        note: "Respond to Stripe offer — deadline is end of day",
      },
      {
        type: "FOLLOW_UP",
        dueInDays: -2,
        note: "Ask Daniel for the written offer and equity breakdown",
      },
    ],
  },
  {
    company: "Supabase",
    role: "Developer Experience Engineer",
    jobUrl: "https://supabase.com/careers/dx-engineer",
    location: "Remote (Global)",
    source: "COLD_OUTREACH",
    salaryMin: 150000,
    salaryMax: 185000,
    resumeVersion: "fullstack-v4",
    notes:
      "Cold emailed the DX lead with a Postgres RLS blog post I wrote. That turned into the whole process. Smallest comp but the most interesting work.",
    stages: [
      { status: "WISHLIST", daysAgo: 71 },
      { status: "APPLIED", daysAgo: 68 },
      { status: "INTERVIEW", daysAgo: 55, note: "Take-home: build a realtime demo app" },
      { status: "OFFER", daysAgo: 14 },
    ],
    contacts: [
      {
        name: "Mara Lindqvist",
        role: "Head of Developer Experience",
        email: "mara@example.com",
        linkedinUrl: "https://www.linkedin.com/in/mara-lindqvist",
      },
    ],
    reminders: [
      {
        type: "DEADLINE",
        dueInDays: 6,
        note: "Supabase offer expires — decide against Stripe first",
      },
    ],
  },

  // ----- Interviewing -------------------------------------------------------
  {
    company: "Linear",
    role: "Product Engineer",
    jobUrl: "https://linear.app/careers/product-engineer",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 170000,
    salaryMax: 210000,
    resumeVersion: "frontend-v3",
    notes: "Craft interview next: rebuild a slice of the issue board. Reviewing their keyboard-first patterns.",
    stages: [
      { status: "WISHLIST", daysAgo: 48 },
      { status: "APPLIED", daysAgo: 45 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 38 },
      { status: "INTERVIEW", daysAgo: 26 },
    ],
    contacts: [
      {
        name: "Tom Asheby",
        role: "Technical Recruiter",
        email: "tom.asheby@example.com",
        phone: "+1-415-555-0142",
      },
    ],
    reminders: [
      { type: "INTERVIEW", dueInDays: 2, note: "Craft interview, 11:00 PT — 90 min, screen share" },
    ],
  },
  {
    company: "Figma",
    role: "Software Engineer, Design Systems",
    jobUrl: "https://figma.com/careers/swe-design-systems",
    location: "San Francisco, CA",
    source: "REFERRAL",
    salaryMin: 180000,
    salaryMax: 225000,
    resumeVersion: "frontend-v3",
    notes: "Two rounds down, two to go. Asked thoughtful questions about multiplayer rendering.",
    stages: [
      { status: "APPLIED", daysAgo: 40 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 33 },
      { status: "INTERVIEW", daysAgo: 19 },
    ],
    contacts: [
      {
        name: "Wei Chen",
        role: "Senior Engineer (referrer)",
        linkedinUrl: "https://www.linkedin.com/in/wei-chen-dev",
        notes: "Met at a local meetup. Submitted the internal referral.",
      },
    ],
    reminders: [
      { type: "INTERVIEW", dueInDays: 5, note: "Final loop — 3 rounds back to back, 1:00 PT" },
      { type: "FOLLOW_UP", dueInDays: -1, note: "Thank-you note to the design-systems panel" },
    ],
  },
  {
    company: "Ramp",
    role: "Full Stack Engineer",
    jobUrl: "https://ramp.com/careers/full-stack-engineer",
    location: "New York, NY",
    source: "RECRUITER",
    salaryMin: 175000,
    salaryMax: 215000,
    resumeVersion: "fullstack-v4",
    notes: "Recruiter reached out first. Fast process — three days between rounds.",
    stages: [
      { status: "APPLIED", daysAgo: 31 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 28 },
      { status: "INTERVIEW", daysAgo: 21 },
    ],
    contacts: [
      {
        name: "Jess Moreau",
        role: "Recruiting Lead",
        email: "jess.moreau@example.com",
        linkedinUrl: "https://www.linkedin.com/in/jess-moreau",
      },
    ],
    reminders: [
      { type: "FOLLOW_UP", dueInDays: -4, note: "No word in two weeks — nudge Jess" },
    ],
  },
  {
    company: "Zapier",
    role: "Backend Engineer, Platform",
    jobUrl: "https://zapier.com/jobs/backend-engineer-platform",
    location: "Remote (Global)",
    source: "COMPANY_SITE",
    salaryMin: 155000,
    salaryMax: 190000,
    resumeVersion: "backend-v2",
    notes: "Fully async process. Written exercise instead of a live coding round, which suited me.",
    stages: [
      { status: "APPLIED", daysAgo: 36 },
      { status: "INTERVIEW", daysAgo: 23 },
    ],
    reminders: [
      { type: "INTERVIEW", dueInDays: 8, note: "Manager conversation, 09:00 PT" },
    ],
  },
  {
    company: "Discord",
    role: "Software Engineer, Core Infrastructure",
    jobUrl: "https://discord.com/careers/swe-core-infra",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 170000,
    salaryMax: 205000,
    resumeVersion: "backend-v2",
    notes: "Elixir-heavy team. Brushing up on BEAM supervision trees before the next round.",
    stages: [
      { status: "WISHLIST", daysAgo: 34 },
      { status: "APPLIED", daysAgo: 30 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 24 },
      { status: "INTERVIEW", daysAgo: 11 },
    ],
    reminders: [
      { type: "INTERVIEW", dueInDays: 4, note: "Technical deep dive — bring the sharding writeup" },
    ],
  },

  // ----- Online assessment --------------------------------------------------
  {
    company: "Vercel",
    role: "Senior Frontend Engineer",
    jobUrl: "https://vercel.com/careers/senior-frontend-engineer",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 180000,
    salaryMax: 220000,
    resumeVersion: "frontend-v3",
    notes: "Take-home is a streaming-SSR exercise. Timebox it to six hours.",
    stages: [
      { status: "APPLIED", daysAgo: 17 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 8 },
    ],
    reminders: [
      { type: "DEADLINE", dueInDays: 1, note: "Submit the Vercel take-home before midnight" },
    ],
  },
  {
    company: "Databricks",
    role: "Software Engineer, Data Platform",
    jobUrl: "https://databricks.com/company/careers/swe-data-platform",
    location: "Seattle, WA",
    source: "JOB_BOARD",
    salaryMin: 175000,
    salaryMax: 215000,
    resumeVersion: "backend-v2",
    stages: [
      { status: "APPLIED", daysAgo: 22 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 12 },
    ],
    reminders: [
      { type: "FOLLOW_UP", dueInDays: 2, note: "Assessment link expires in a week — schedule it" },
    ],
  },
  {
    company: "Asana",
    role: "Full Stack Engineer",
    jobUrl: "https://asana.com/jobs/full-stack-engineer",
    location: "San Francisco, CA",
    source: "INDEED",
    salaryMin: 160000,
    salaryMax: 195000,
    resumeVersion: "fullstack-v4",
    notes: "Generic apply through Indeed; surprised it moved at all.",
    stages: [
      { status: "APPLIED", daysAgo: 26 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 15 },
    ],
  },
  {
    company: "Robinhood",
    role: "Backend Engineer, Brokerage",
    jobUrl: "https://robinhood.com/careers/backend-engineer-brokerage",
    location: "Menlo Park, CA",
    source: "CAREER_FAIR",
    salaryMin: 165000,
    salaryMax: 200000,
    resumeVersion: "backend-v2",
    notes: "Met the team at the Bay Area career fair; they fast-tracked me past the phone screen.",
    stages: [
      { status: "WISHLIST", daysAgo: 20 },
      { status: "APPLIED", daysAgo: 18 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 6 },
    ],
    contacts: [
      {
        name: "Alicia Brennan",
        role: "University Recruiter",
        email: "alicia.brennan@example.com",
      },
    ],
  },

  // ----- Applied, waiting ---------------------------------------------------
  {
    company: "Airbnb",
    role: "Full Stack Engineer, Host Tools",
    jobUrl: "https://careers.airbnb.com/positions/full-stack-host-tools",
    location: "Remote (US)",
    source: "COMPANY_SITE",
    salaryMin: 170000,
    salaryMax: 210000,
    resumeVersion: "fullstack-v4",
    stages: [
      { status: "WISHLIST", daysAgo: 16 },
      { status: "APPLIED", daysAgo: 13 },
    ],
    reminders: [
      { type: "FOLLOW_UP", dueInDays: 1, note: "Two weeks since applying — follow up" },
    ],
  },
  {
    company: "Cloudflare",
    role: "Systems Engineer, Workers",
    jobUrl: "https://cloudflare.com/careers/systems-engineer-workers",
    location: "Austin, TX",
    source: "LINKEDIN",
    salaryMin: 160000,
    salaryMax: 195000,
    resumeVersion: "backend-v2",
    notes: "Rust role. Honest about being a Rust beginner in the cover letter.",
    stages: [{ status: "APPLIED", daysAgo: 11 }],
  },
  {
    company: "Render",
    role: "Platform Engineer",
    jobUrl: "https://render.com/careers/platform-engineer",
    location: "Remote (US)",
    source: "JOB_BOARD",
    salaryMin: 150000,
    salaryMax: 180000,
    resumeVersion: "backend-v2",
    stages: [{ status: "APPLIED", daysAgo: 9 }],
  },
  {
    company: "Grammarly",
    role: "Software Engineer, Editor",
    jobUrl: "https://grammarly.com/jobs/software-engineer-editor",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 155000,
    salaryMax: 190000,
    resumeVersion: "frontend-v3",
    stages: [{ status: "APPLIED", daysAgo: 7 }],
    reminders: [
      { type: "FOLLOW_UP", dueInDays: 7, note: "Follow up if still silent" },
    ],
  },
  {
    company: "GitLab",
    role: "Backend Engineer, CI",
    jobUrl: "https://about.gitlab.com/jobs/backend-engineer-ci",
    location: "Remote (Global)",
    source: "COMPANY_SITE",
    salaryMin: 145000,
    salaryMax: 180000,
    resumeVersion: "backend-v2",
    notes: "All-remote, handbook-first. Read the engineering handbook before any call.",
    stages: [{ status: "APPLIED", daysAgo: 6 }],
  },
  {
    company: "Instacart",
    role: "Full Stack Engineer, Fulfillment",
    jobUrl: "https://instacart.careers/full-stack-fulfillment",
    location: "Remote (US)",
    source: "JOB_BOARD",
    salaryMin: 160000,
    salaryMax: 195000,
    resumeVersion: "fullstack-v4",
    stages: [{ status: "APPLIED", daysAgo: 5 }],
  },
  {
    company: "Reddit",
    role: "Software Engineer, Ads",
    jobUrl: "https://redditinc.com/careers/software-engineer-ads",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 165000,
    salaryMax: 200000,
    resumeVersion: "fullstack-v4",
    stages: [{ status: "APPLIED", daysAgo: 4 }],
  },
  {
    company: "Loom",
    role: "Senior Frontend Engineer",
    jobUrl: "https://loom.com/careers/senior-frontend-engineer",
    location: "Remote (US)",
    source: "REFERRAL",
    salaryMin: 170000,
    salaryMax: 205000,
    resumeVersion: "frontend-v3",
    notes: "Sam submitted the referral; recruiter said to expect a reply within a week.",
    stages: [
      { status: "WISHLIST", daysAgo: 6 },
      { status: "APPLIED", daysAgo: 3 },
    ],
    contacts: [
      {
        name: "Sam Whitfield",
        role: "Product Engineer (referrer)",
        email: "sam.whitfield@example.com",
        linkedinUrl: "https://www.linkedin.com/in/sam-whitfield",
      },
    ],
  },

  // ----- Wishlist -----------------------------------------------------------
  {
    company: "Notion",
    role: "Software Engineer, Databases",
    jobUrl: "https://notion.so/careers/software-engineer-databases",
    location: "San Francisco, CA",
    source: "COMPANY_SITE",
    salaryMin: 175000,
    salaryMax: 215000,
    notes: "Waiting on a warm intro from Hana before applying cold.",
    stages: [{ status: "WISHLIST", daysAgo: 12 }],
    contacts: [
      {
        name: "Hana Yamamoto",
        role: "Engineering Manager",
        linkedinUrl: "https://www.linkedin.com/in/hana-yamamoto",
        notes: "Spoke briefly at a conference. Follow up before applying.",
      },
    ],
    reminders: [
      { type: "FOLLOW_UP", dueInDays: -6, note: "Ask Hana about the databases team before the req closes" },
    ],
  },
  {
    company: "PlanetScale",
    role: "Database Engineer",
    jobUrl: "https://planetscale.com/careers/database-engineer",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 165000,
    salaryMax: 200000,
    notes: "Vitess internals are a stretch, but worth the prep.",
    stages: [{ status: "WISHLIST", daysAgo: 10 }],
  },
  {
    company: "Coinbase",
    role: "Backend Engineer, Payments",
    jobUrl: "https://coinbase.com/careers/backend-engineer-payments",
    location: "Remote (US)",
    source: "JOB_BOARD",
    salaryMin: 170000,
    salaryMax: 210000,
    stages: [{ status: "WISHLIST", daysAgo: 8 }],
  },
  {
    company: "Duolingo",
    role: "Software Engineer, Learning",
    jobUrl: "https://careers.duolingo.com/software-engineer-learning",
    location: "Pittsburgh, PA",
    source: "COMPANY_SITE",
    salaryMin: 150000,
    salaryMax: 185000,
    notes: "Would need to relocate — only worth it at the top of the band.",
    stages: [{ status: "WISHLIST", daysAgo: 5 }],
  },
  {
    company: "Retool",
    role: "Product Engineer",
    jobUrl: "https://retool.com/careers/product-engineer",
    location: "San Francisco, CA",
    source: "COLD_OUTREACH",
    salaryMin: 165000,
    salaryMax: 205000,
    notes: "Drafting a cold email to the founding engineer.",
    stages: [{ status: "WISHLIST", daysAgo: 2 }],
    reminders: [
      { type: "DEADLINE", dueInDays: 5, note: "Send the Retool cold email — stop polishing it" },
    ],
  },

  // ----- Rejected (each drops at a different stage) -------------------------
  {
    company: "Datadog",
    role: "Backend Engineer, Metrics",
    jobUrl: "https://datadoghq.com/careers/backend-engineer-metrics",
    location: "New York, NY",
    source: "JOB_BOARD",
    salaryMin: 165000,
    salaryMax: 200000,
    resumeVersion: "backend-v2",
    notes: "Failed the timed assessment — ran out of time on the second problem. Practise time-boxing.",
    stages: [
      { status: "APPLIED", daysAgo: 108 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 101 },
      { status: "REJECTED", daysAgo: 94, note: "Did not pass the online assessment" },
    ],
  },
  {
    company: "Shopify",
    role: "Senior Developer, Checkout",
    jobUrl: "https://shopify.com/careers/senior-developer-checkout",
    location: "Toronto, ON",
    source: "INDEED",
    salaryMin: 150000,
    salaryMax: 185000,
    resumeVersion: "fullstack-v4",
    notes: "Rejected at resume screen. Generic Indeed apply with no tailoring — lesson learned.",
    stages: [
      { status: "APPLIED", daysAgo: 118 },
      { status: "REJECTED", daysAgo: 112, note: "Rejected at resume screen" },
    ],
  },
  {
    company: "Atlassian",
    role: "Backend Engineer, Jira Platform",
    jobUrl: "https://atlassian.com/careers/backend-engineer-jira",
    location: "Austin, TX",
    source: "LINKEDIN",
    salaryMin: 160000,
    salaryMax: 195000,
    resumeVersion: "backend-v2",
    notes:
      "Got to the final loop and lost it on the system design round — under-specified the write path. Best rejection feedback so far.",
    stages: [
      { status: "APPLIED", daysAgo: 88 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 80 },
      { status: "INTERVIEW", daysAgo: 66 },
      { status: "REJECTED", daysAgo: 52, note: "Final loop — system design was the gap" },
    ],
    contacts: [
      {
        name: "Ravi Deshpande",
        role: "Technical Recruiter",
        email: "ravi.deshpande@example.com",
        notes: "Offered to flag me for other reqs in six months.",
      },
    ],
  },
  {
    company: "Twilio",
    role: "Software Engineer, Messaging",
    jobUrl: "https://twilio.com/careers/software-engineer-messaging",
    location: "Remote (US)",
    source: "JOB_BOARD",
    salaryMin: 155000,
    salaryMax: 185000,
    resumeVersion: "backend-v2",
    notes: "Req was closed mid-process due to a hiring freeze.",
    stages: [
      { status: "APPLIED", daysAgo: 76 },
      { status: "REJECTED", daysAgo: 61, note: "Role closed — hiring freeze" },
    ],
  },
  {
    company: "DoorDash",
    role: "Software Engineer, Logistics",
    jobUrl: "https://doordash.com/careers/software-engineer-logistics",
    location: "Remote (US)",
    source: "LINKEDIN",
    salaryMin: 165000,
    salaryMax: 200000,
    resumeVersion: "fullstack-v4",
    stages: [
      { status: "APPLIED", daysAgo: 64 },
      { status: "ONLINE_ASSESSMENT", daysAgo: 57 },
      { status: "REJECTED", daysAgo: 44, note: "No feedback given" },
    ],
  },
  {
    company: "Canva",
    role: "Frontend Engineer, Editor",
    jobUrl: "https://canva.com/careers/frontend-engineer-editor",
    location: "Remote (Global)",
    source: "RECRUITER",
    salaryMin: 150000,
    salaryMax: 180000,
    resumeVersion: "frontend-v3",
    notes: "Timezone overlap with Sydney was the blocker, not the interviews.",
    stages: [
      { status: "APPLIED", daysAgo: 58 },
      { status: "INTERVIEW", daysAgo: 47 },
      { status: "REJECTED", daysAgo: 35, note: "Needed four hours of AEST overlap" },
    ],
    contacts: [
      {
        name: "Elena Fischer",
        role: "Talent Partner",
        email: "elena.fischer@example.com",
      },
    ],
    reminders: [
      {
        type: "FOLLOW_UP",
        dueInDays: -20,
        note: "Ask Elena about US-timezone roles",
        completed: true,
      },
    ],
  },
];
