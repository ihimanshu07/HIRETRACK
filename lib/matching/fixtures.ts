/**
 * Test corpus: five job descriptions and two resumes.
 *
 * These are written to be realistic rather than convenient. They use the
 * section headings job ads actually use, bury requirements in prose as often
 * as in bullets, and spell technologies inconsistently ("Postgres" in one
 * place, "PostgreSQL" in another) — because that inconsistency is the thing
 * the taxonomy exists to absorb, and a fixture that spells everything
 * canonically would never prove it works.
 *
 * The five jobs are chosen to span the engine's behaviour:
 *
 *   frontendReact   — a strong match for one resume, a weak one for the other
 *   dataAnalyst     — the mirror image: strong for the other resume
 *   platformDevOps  — adjacent to both, matching neither well
 *   seniorFullStack — a broad role where each resume covers a corner of it,
 *                     producing the partial scores that sit between the two
 *                     extremes
 *   careSupervisor  — names no technology at all, exercising the
 *                     no-skills-recognised path
 *
 * Exported from a plain module rather than a `__fixtures__` folder so the
 * test files import them the same way the application imports anything else.
 */

/** React-heavy frontend role. Clear Requirements / Nice to have split. */
export const FRONTEND_REACT_JD = `Senior Frontend Engineer (React)

We are rebuilding our customer dashboard and need someone who has done this
before. You will own the component library, work directly with our designer,
and set the standard for how we write TypeScript.

Requirements:
- 5+ years building production web applications
- Deep React experience, including hooks and the rendering model
- TypeScript, not as a nice-to-have but as the way you write JavaScript
- CSS that holds up: responsive layouts, Tailwind or similar
- Experience with Next.js and server-side rendering
- You have shipped an accessible interface and can explain what that took

Nice to have:
- Testing with Jest and Playwright
- Figma literacy
- GraphQL
- Experience with Storybook

About the work: React is the centre of this role. You will be writing React
every day, reviewing React, and deciding how our React codebase is organised.
We use TypeScript everywhere, Next.js for the app, and Tailwind for styling.`;

/** Analytics role. Python and SQL required, BI tools emphasised. */
export const DATA_ANALYST_JD = `Data Analyst

Our commercial team makes decisions on instinct and we would like them to
make decisions on evidence. You will be the person who makes that possible.

What we need from you:
- Strong SQL. You will write it every day against Postgres
- Python for analysis — pandas, and enough statistics to know when a
  difference is real
- Experience building dashboards in Tableau or Power BI
- The ability to explain a finding to someone who does not want to hear it

Bonus points:
- dbt
- Airflow
- Some exposure to machine learning

Day to day you will be in SQL and Python. We run everything on Postgres,
report in Tableau, and the analytics team owns its own dbt models. Excel is
still how the commercial team wants its numbers, so you will not escape it.`;

/** Infrastructure role. Deliberately adjacent to both resumes. */
export const PLATFORM_DEVOPS_JD = `Platform Engineer

You will own the infrastructure our product runs on. This is a hands-on role
with a lot of Terraform in it.

Minimum qualifications:
- 4+ years in a platform, SRE or DevOps role
- Kubernetes in production, not in a tutorial
- Terraform. We have a large estate and you will be living in it
- AWS, specifically EC2, S3, RDS and IAM
- Docker
- CI/CD pipelines, ideally GitHub Actions

Desirable:
- Go
- Prometheus and Grafana
- Experience with incident response and on-call

Terraform and Kubernetes are the two things we cannot compromise on.`;

/** Broad role, so most candidates match something. Few hard requirements. */
export const SENIOR_FULLSTACK_JD = `Senior Full Stack Engineer

A small team, a large product, and not much appetite for specialists. You
will work across the stack: React on the front, Node and Postgres behind it,
and AWS underneath.

We are looking for someone comfortable with TypeScript on both sides, who has
designed a database schema they are not ashamed of, and who treats testing as
part of writing code rather than a separate activity.

Things we use daily: TypeScript, React, Node.js, PostgreSQL, Docker, AWS,
and GitHub Actions for CI. Things we use occasionally: Python for scripts,
Redis for caching, and Terraform for the bits of infrastructure we own.

It would be a plus if you have worked with Kubernetes, but our deployment is
simple and you would not be using it on day one.

You should be able to communicate clearly in writing — we are mostly async.`;

/** No technology at all. Exercises the no-skills-recognised path. */
export const CARE_SUPERVISOR_JD = `Residential Care Supervisor

We run a twelve-bed residential home and are looking for a supervisor for the
late shift. This is a job about people, patience and keeping your head.

You will be responsible for a team of six care assistants, the medication
round, and being the person who decides what happens when something goes
wrong at two in the morning.

What matters to us:
- You have worked in residential care before and know what the work is
- You are calm when things are not
- You can write a clear incident report
- You treat the residents as adults with lives, not as tasks on a list

Shifts are four nights on, four off. We pay for your NVQ if you do not have
one yet.`;

/** Frontend-leaning engineer. Strong for the React job, weak for analytics. */
export const FRONTEND_RESUME = `Priya Raman
Frontend Engineer, London

SUMMARY
Six years building web applications, the last four almost entirely in React
and TypeScript. I care about interfaces that stay fast and usable as they
grow, and I have rebuilt two design systems from the ground up.

EXPERIENCE

Senior Frontend Engineer, Loomwork — 2022 to present
Owned the component library used by four product teams. Migrated the
application from Create React App to Next.js, cutting first-load JavaScript
by 40%. Introduced TypeScript to a codebase that had none and took it to
full coverage over eighteen months. Set up Playwright for end-to-end tests
and Jest for the component layer. Rewrote the checkout flow to meet WCAG AA,
working from an accessibility audit.

Frontend Engineer, Hartside Digital — 2019 to 2022
Built customer-facing interfaces in React and Redux. Styled with Tailwind
CSS after leading the move away from hand-written SCSS. Worked daily in
Figma with two designers. Added Storybook so the design team could review
components without a deploy.

Junior Developer, Mellor & Co — 2018 to 2019
HTML, CSS and jQuery on a large legacy site. Learned more about browser
compatibility than I wanted to.

SKILLS
React, TypeScript, JavaScript, Next.js, Tailwind CSS, HTML, CSS, Redux,
Jest, Playwright, Storybook, Figma, Git, GraphQL, accessibility, responsive
design, Node.js`;

/** Analytics-leaning. The mirror image: strong for the data job. */
export const DATA_RESUME = `Daniel Okonjo
Data Analyst, Manchester

PROFILE
Five years turning messy operational data into things people actually
decide with. Comfortable owning a question end to end: pulling the data,
checking whether the answer is real, and presenting it to the people whose
budget it affects.

EXPERIENCE

Senior Data Analyst, Brightfold Retail — 2021 to present
Own the commercial reporting suite. Rebuilt the weekly trading pack in
Tableau, replacing a 40-tab Excel workbook that took a day to produce.
Write SQL against a PostgreSQL warehouse daily. Built and maintain 60+ dbt
models covering sales, stock and returns. Ran the pricing experiment that
set our discount policy, using Python and pandas for the analysis and a
proper significance test rather than eyeballing the chart.

Data Analyst, Northgate Insurance — 2019 to 2021
Claims analysis in SQL and Python. Built the first churn model the team had,
a logistic regression in scikit-learn that was accurate enough to be useful
and simple enough to explain. Automated the monthly reporting run with
Airflow, which gave three days a month back to the team.

Analyst, Kerrigan Logistics — 2018 to 2019
Excel and Power BI reporting for the operations team. Learned SQL here.

SKILLS
SQL, Python, pandas, PostgreSQL, Tableau, Power BI, dbt, Airflow, Excel,
scikit-learn, statistics, data visualisation, A/B testing, Git`;

/** Everything, for tests that sweep the corpus. */
export const JOB_DESCRIPTIONS = {
  frontendReact: FRONTEND_REACT_JD,
  dataAnalyst: DATA_ANALYST_JD,
  platformDevOps: PLATFORM_DEVOPS_JD,
  seniorFullStack: SENIOR_FULLSTACK_JD,
  careSupervisor: CARE_SUPERVISOR_JD,
} as const;

export const RESUMES = {
  frontend: FRONTEND_RESUME,
  data: DATA_RESUME,
} as const;

export type JobKey = keyof typeof JOB_DESCRIPTIONS;
export type ResumeKey = keyof typeof RESUMES;
