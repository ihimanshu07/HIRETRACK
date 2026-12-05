import type { Metadata } from "next";
import Link from "next/link";

import {
  Facts,
  GuideSection,
  Key,
  Note,
  Steps,
} from "@/components/guide/guide-parts";
import { APPLICATION_STATUSES, STAGE_MARK, STATUS_LABELS } from "@/lib/applications/constants";
import { isLlmSuggestionsConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Guide",
  description:
    "How HireTrack works: the six stages, the board, reminders, the daily email, and what your time zone changes.",
};

/** What each stage means, in the user's terms rather than the schema's. */
const STAGE_MEANINGS: Record<(typeof APPLICATION_STATUSES)[number], string> = {
  WISHLIST:
    "Somewhere you intend to apply but have not yet. Park roles here while you decide; nothing in Wishlist counts towards your response rate.",
  APPLIED:
    "You have sent it. Moving a card here for the first time sets the applied date automatically, which is what every later calculation about response time is measured from.",
  ONLINE_ASSESSMENT:
    "A take-home, a coding test, a questionnaire — anything you have to complete and send back before a human talks to you.",
  INTERVIEW:
    "You are talking to people. Keep it here through every round rather than making a stage per round; the history already records when each move happened.",
  OFFER: "They want you. The only stage with its own colour, because it is the point of all this.",
  REJECTED:
    "It ended. Rejected applications stay on your board and in your numbers on purpose — a response rate calculated only from the ones that went well is not a response rate.",
};

export default function GuidePage() {
  return (
    <article className="flex flex-col gap-14">
      <header className="flex flex-col gap-4">
        <h1 className="display text-[2.75rem]">How HireTrack works</h1>
        <p className="prose-reading max-w-[36rem] text-muted-foreground">
          Everything in this guide is about one thing: keeping an honest record
          of a job search that will run for months, so that nothing is lost and
          nobody is left waiting on a reply you meant to send.
        </p>
      </header>

      <GuideSection id="what-it-is" title="What HireTrack is">
        <p>
          HireTrack is a private tracker for your own job applications. You add
          each role you apply to, move it along as things happen, and set dates
          for the follow-ups you owe people. In return you get a board that
          shows the whole search at a glance, one email each morning listing
          what needs you today, and numbers that tell you which parts of the
          search are working.
        </p>
        <p>
          Nobody else can see your applications. There is no employer side to
          this product and no recruiter is reading it — it is a notebook, not a
          job site.
        </p>
      </GuideSection>

      <GuideSection id="first-five-minutes" title="Your first five minutes">
        <Steps
          items={[
            {
              title: "Create an account",
              body: (
                <p>
                  Email and a password, or{" "}
                  <span className="whitespace-nowrap">Continue with Google</span>{" "}
                  if the deployment has it configured. Nothing else is asked for.
                </p>
              ),
            },
            {
              title: "Set your time zone",
              body: (
                <p>
                  Open <Link href="/settings" className="underline underline-offset-4">Settings</Link>{" "}
                  and pick the zone you actually live in, or press{" "}
                  <em>Use this browser&rsquo;s zone</em>. This is worth doing
                  first because it decides what &ldquo;due today&rdquo; means
                  everywhere else.
                </p>
              ),
            },
            {
              title: "Add one application",
              body: (
                <p>
                  Only the company and the role are required. Add the rest —
                  link, location, salary, which résumé you sent — whenever it
                  becomes useful.
                </p>
              ),
            },
            {
              title: "Give it a date",
              body: (
                <p>
                  Add a reminder to chase it in a week. That one habit is the
                  difference between a search you are running and a search that
                  is happening to you.
                </p>
              ),
            },
          ]}
        />
      </GuideSection>

      <GuideSection id="an-application" title="What an application holds">
        <p>
          An application is the central record; everything else in the product
          hangs off one. Two fields are required and the rest exist because
          they answer a question you will eventually ask.
        </p>

        <Facts
          items={[
            { term: "Company", description: "Required." },
            { term: "Role", description: "Required. The title as they advertised it." },
            {
              term: "Stage",
              description:
                "Where it stands. Changing this is recorded in the application's history.",
            },
            {
              term: "Source",
              description:
                "Where you found it — LinkedIn, a referral, the company's own site. This is what makes it possible to say later which sources are worth your evenings.",
            },
            { term: "Job posting link", description: "Pasted bare, without https, works fine." },
            { term: "Location", description: "Free text, so “Remote (EU)” is a valid answer." },
            {
              term: "Salary range",
              description:
                "Minimum, maximum, currency. Whole numbers; either bound on its own is fine.",
            },
            {
              term: "Résumé version",
              description:
                "Which CV you sent, for when one version starts getting replies and another does not.",
            },
            {
              term: "Applied date",
              description:
                "Set for you the first time the application reaches Applied or beyond. You can correct it by hand.",
            },
            {
              term: "Job description",
              description:
                "The posting itself. Filled in for you when you import a job link, and kept so you can score a résumé against it later without finding the advert again.",
            },
            { term: "Notes", description: "Anything. Line breaks are kept." },
          ]}
        />
      </GuideSection>

      <GuideSection id="import" title="Importing a job from its link">
        <p>
          Typing the same six fields out of a job advert is the dullest part of
          keeping a tracker honest, so you do not have to. On{" "}
          <Link href="/applications/new">New application</Link>, paste the
          posting&rsquo;s link and press <strong>Fetch details</strong>.
        </p>

        <Steps
          items={[
            {
              title: "Paste the link",
              body: "The address of the posting itself, not a search results page. A bare host works — you do not need to type https.",
            },
            {
              title: "Pick a résumé, if you like",
              body: "Choose one and the skill gap appears next to the result, before you save anything. It is the same score you would get from Resume Match, so you can decide whether the job is worth the evening.",
            },
            {
              title: "Check it, then save",
              body: "Nothing is written until you press Add. The import fills the form in; everything in it is yours to correct first.",
            },
          ]}
        />

        <p>
          How much comes back depends on the advert. Many employers publish
          their postings in a format search engines read, and when they do the
          title, the company, the location and the pay are taken straight from
          what the employer wrote. When they do not, the fields are read off
          the page as best they can be, and anything that could not be found is
          named so you know what still needs typing.
        </p>

        <Note>
          Pay is always stored as a yearly figure. An advert quoting an hourly
          rate, a monthly salary or <strong>12 LPA</strong> is converted, so
          two cards sitting next to each other on the board can be compared.
        </Note>

        <p>
          Some of the big job boards refuse to be read by anything that is not
          a person with a browser. There is nothing to be done about that from
          this side: open the posting, copy the description, and paste it into
          the job description box. Everything else works the same afterwards.
        </p>
      </GuideSection>

      <GuideSection id="stages" title="The six stages">
        <p>
          The stages are fixed, in this order, and they are a funnel: an
          application moves right as the company commits more. The colours run
          up a single hue for exactly that reason.
        </p>

        <ol className="flex flex-col">
          {APPLICATION_STATUSES.map((status) => (
            <li key={status} className="flex flex-col gap-1.5 border-t py-4">
              <p className="flex items-center gap-2 font-sans text-sm font-medium">
                <span
                  className={`size-2 shrink-0 rounded-full ${STAGE_MARK[status]}`}
                  aria-hidden
                />
                {STATUS_LABELS[status]}
              </p>
              <p className="text-[1rem] leading-[1.6] text-muted-foreground">
                {STAGE_MEANINGS[status]}
              </p>
            </li>
          ))}
        </ol>

        <Note>
          Rejected is grey, not red. It is the most common outcome of any job
          search, and a board that alarms you about a third of your own work is
          not telling you anything useful.
        </Note>
      </GuideSection>

      <GuideSection id="board" title="Using the board">
        <p>
          The <Link href="/board" className="underline underline-offset-4">board</Link> shows one
          column per stage and one card per application. Cards keep the order
          you leave them in, so you can push the three you care about most to
          the top of a column.
        </p>
        <p>There are three ways to move a card, and they all do exactly the same thing:</p>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            <strong>Drag it.</strong> Grab the handle on the left of the card.
            The rest of the card is not a drag target, so its links and its menu
            stay clickable.
          </li>
          <li>
            <strong>Use the keyboard.</strong> Tab to the handle, press{" "}
            <Key>Space</Key> to pick the card up, move it with the arrow keys,
            and press <Key>Space</Key> again to drop it. <Key>Esc</Key> cancels
            and puts it back.
          </li>
          <li>
            <strong>Use the card&rsquo;s menu.</strong> The button at the top
            right lists every other stage. This is the quickest way on a phone.
          </li>
        </ul>
        <p>
          A move is saved immediately and written to that application&rsquo;s
          history. If the save fails, the card returns to where it was and you
          get told — the board never shows you a position that is not really
          stored.
        </p>
      </GuideSection>

      <GuideSection id="history" title="History">
        <p>
          Every stage change is appended to the application&rsquo;s history with
          the time it happened, where it came from, and where it went. Nothing
          is overwritten and nothing is deleted, which is what makes it possible
          to answer questions like &ldquo;how long did Stripe take between the
          assessment and the first call?&rdquo; months later.
        </p>
        <p>
          You will find it on the right of any application, under <em>History</em>.
        </p>
      </GuideSection>

      <GuideSection id="people" title="People">
        <p>
          Each application can list the people attached to it — the recruiter,
          whoever referred you, the hiring manager you met. Name, role, email,
          LinkedIn, phone and a note; only the name is required.
        </p>
        <p>
          The point is not a contact book. It is that when you decide to chase
          something after two weeks of silence, you already know who to write
          to.
        </p>
      </GuideSection>

      <GuideSection id="resumes" title="Your resumes">
        <p>
          Most people send more than one version of their resume — a
          backend-leaning one, a version with the consulting work pushed up.{" "}
          <Link href="/resumes" className="underline underline-offset-4">The resumes page</Link>{" "}
          keeps them, so you can check any of them against any job.
        </p>
        <p>
          Upload a PDF or a DOCX up to 5&nbsp;MB and the words are read out of
          it on the server. The file itself is not kept — only the text, which
          is all the matcher needs. You can also paste the text directly, and
          for a scanned resume you have to: a scan is a picture of words, with
          no words in it for a computer to find.
        </p>
        <Note>
          Your resume text is never written to a log and never leaves this
          application. Nothing is sent to an outside service.
        </Note>
      </GuideSection>

      <GuideSection id="resume-match" title="Checking a resume against a job">
        <p>
          Open any application and find <strong>Resume match</strong>. Paste
          the job description, pick one of your resumes, and press{" "}
          <strong>Check match</strong>. You get a score out of 100, the skills
          you have, the skills you are missing, and at most five suggestions.
        </p>
        <p>
          No model works out the score. It is arithmetic you can check
          yourself, which is the whole reason it is built this way — a number
          you cannot interrogate is a number you have no reason to believe.
          Open <strong>How this score was calculated</strong> under any result
          and the full sum is there.
        </p>
        <Facts
          items={[
            {
              term: "Skill overlap",
              description:
                "70% of the score. Every skill the job names is weighted by three things: how much knowing it actually tells someone, how often this job repeats it, and whether the job calls it required or merely nice to have. Your score is the share of that total weight your resume covers.",
            },
            {
              term: "Wording similarity",
              description:
                "30% of the score. How much vocabulary the two documents share, once ordinary English and job-advert boilerplate — “experience”, “team”, “candidate” — is thrown away. This is what catches the parts of a job that are not a technology: an industry, a kind of customer, a type of problem.",
            },
            {
              term: "Required versus nice to have",
              description:
                "Missing something under “Requirements” costs you much more than missing something under “Nice to have”. Scoring those alike is the fastest way to send someone off to learn the wrong thing.",
            },
            {
              term: "Re-running it",
              description:
                "Press Check again. The job description is still there, so you can edit your resume, re-upload it and compare. Only the newest result is shown, but older ones are kept.",
            },
          ]}
        />
        <Note>
          A score in the 70s is an excellent match, not a B grade. 100 is not
          reachable: covering every skill a job names earns 70, and the wording
          half contributes roughly 8 of its 30 even for a resume written
          specifically for that job, because no two documents are worded the
          same way. Compare scores against each other, not against 100.
        </Note>
        <p>
          Deleting a resume does not delete the scores it earned. Past results
          keep the name the resume had when they were made.
        </p>

        <h3 className="font-sans text-base font-medium">
          Having the advice rewritten
        </h3>
        {isLlmSuggestionsConfigured ? (
          <>
            <p>
              This deployment has the optional model pass switched on. Under
              any result you will find <strong>Rewrite with Claude</strong>.
              Pressing it sends that job description and the full text of the
              resume it was scored against to the Anthropic API, which rewrites
              the five suggestions against the actual lines on your resume —
              which bullet to move, which phrase to reuse. It is the only
              thing in HireTrack that sends your data anywhere.
            </p>
            <p>
              The score does not change, and neither do the skills or the sum:
              the model is given the findings and asked to phrase them better,
              not to judge anything. It is told never to suggest claiming
              experience you have not got. Once advice has been rewritten you
              can switch back to the rule-based version at any time — the link
              is next to the heading, and switching costs nothing because both
              versions are always available.
            </p>
          </>
        ) : (
          <p>
            There is an optional extra, switched off here: with an API key
            configured, a button appears under each result that has the advice
            rewritten by Claude against the actual lines on your resume. It
            never changes the score. It is off by default because it is the
            only thing in HireTrack that would send a job description and a
            resume outside this server, and that should be a decision somebody
            makes on purpose.
          </p>
        )}
      </GuideSection>

      <GuideSection id="analytics" title="What the numbers mean">
        <p>
          <Link href="/analytics" className="underline underline-offset-4">
            Analytics
          </Link>{" "}
          answers one question: not how many applications you have sent, but
          where they stop, who answers, and how long it takes. Every figure on
          it is read from your stage history rather than from where a card sits
          today — so an application that was rejected after an onsite still
          counts as having reached interview, which is the only way the
          numbers stay honest.
        </p>

        <Facts
          items={[
            {
              term: "Where applications drop out",
              description:
                "How many of your applications ever reached each stage, and the percentage that made it from one to the next. This is the chart that tells you which part of the process to work on: a low applied-to-assessment rate is a resume problem, a low interview-to-offer rate is not.",
            },
            {
              term: "Applications per week",
              description:
                "Sixteen weeks of volume, bucketed in your own time zone. Useful mostly for spotting the weeks you stopped, which are easy to forget about and easy to explain away.",
            },
            {
              term: "Which sources answer",
              description:
                "Response rate by where you found the role. A 100% rate from two applications is not a finding, so the counts sit next to the rates — read the counts first.",
            },
            {
              term: "How long each stage takes",
              description:
                "The median days a completed move took. A stage an application is sitting in right now has no duration yet and is not counted, so this measures what finished, not what you are waiting on.",
            },
            {
              term: "Resume match",
              description:
                "Your average score across every application you have scored, and — once there are enough of each — that average split by whether the application reached an interview. It refuses to draw the comparison below three in each group rather than making a claim out of two data points.",
            },
          ]}
        />

        <Note>
          Small numbers are small numbers. With a dozen applications these
          charts describe a dozen applications and nothing more general than
          that; the page says so where it matters. They become useful somewhere
          around thirty.
        </Note>
      </GuideSection>

      <GuideSection id="reminders" title="Reminders">
        <p>
          A reminder is a date and time attached to an application, with an
          optional note. Add one from the application itself; the{" "}
          <Link href="/reminders" className="underline underline-offset-4">reminders page</Link>{" "}
          then gathers all of them in one place, grouped into overdue, due
          today, upcoming and done.
        </p>

        <Facts
          items={[
            {
              term: "Follow up",
              description: "You owe them a message, or they have gone quiet and you want to nudge.",
            },
            { term: "Interview", description: "A call or an on-site at a fixed time." },
            {
              term: "Deadline",
              description: "Something must be submitted by then — a take-home, a form, a decision.",
            },
            { term: "Other", description: "Everything that is none of the above." },
          ]}
        />

        <p>
          Tick a reminder off when it is done, and untick it if you were too
          quick. Completed reminders stay on the record. Editing a
          reminder&rsquo;s date puts it back in the queue for the daily email,
          on the grounds that a reminder you have just moved is a new reminder.
        </p>
      </GuideSection>

      <GuideSection id="daily-email" title="The daily email">
        <p>
          Once a day HireTrack sends you one email: everything overdue, then
          everything due before the end of today. That is the whole content.
          There is no weekly summary, no digest of things you have already done,
          and nothing at all on a day with nothing due.
        </p>
        <p>
          Each line names the company, the role, the stage, the time it is due
          and your note, and links straight to the application. Times are shown
          in your time zone.
        </p>
        <p>
          A reminder appears in the email once. If you have not dealt with it by
          tomorrow it appears again, now listed as overdue, and it keeps
          appearing until you tick it off or change its date.
        </p>
        <Note>
          You can turn the email off in{" "}
          <Link href="/settings" className="underline underline-offset-4">Settings</Link> without
          losing your reminders — the page keeps working exactly as before.
        </Note>
      </GuideSection>

      <GuideSection id="time-zone" title="Your time zone">
        <p>
          &ldquo;Due today&rdquo; is a question about your calendar, not the
          server&rsquo;s, so HireTrack asks you which one to use and then uses
          it consistently: for the buckets on the reminders page, for the times
          printed in the email, and for reading the time you type into a
          reminder.
        </p>
        <p>
          That last one matters more than it sounds. If you type{" "}
          <strong>09:30</strong> into a reminder, it means 09:30 in your
          configured zone — and it will still read 09:30 when you open it from a
          laptop in a different country. Change the zone in Settings and the
          same reminder re-reads at the equivalent local time; the moment it
          points at never moves.
        </p>
        <p>
          Days that change clocks are handled properly, so a 23-hour spring
          morning does not push your evening reminders into tomorrow.
        </p>
      </GuideSection>

      <GuideSection id="your-data" title="Your data">
        <p>
          Your applications are yours. Every page and every action checks that
          the record you are asking for belongs to your account before it does
          anything, so there is no URL you can guess that will show you somebody
          else&rsquo;s search, and nothing you can submit that will edit it.
        </p>
        <p>
          Deleting an application deletes its history, its people and its
          reminders with it. That cannot be undone, so the confirmation asks you
          to mean it.
        </p>
        <p>
          Nothing here is locked in. <strong>Export CSV</strong> on the
          applications list gives you the lot as a spreadsheet, at any time,
          without asking for anything in return. The only data that ever
          leaves this server is what you deliberately send: a share link you
          create, and the resume text you send to be rewritten if this
          deployment has that switched on.
        </p>
      </GuideSection>

      <GuideSection id="appearance" title="Light and dark">
        <p>
          The sun or moon beside the account menu switches between light and
          dark in one press, and it is on the sign-in page and this guide too,
          so you do not need an account to use it.
        </p>
        <p>
          The account menu itself has the full choice under{" "}
          <strong>Appearance</strong>: light, dark, or follow the system.{" "}
          <em>System</em> is the default and means what it says — a laptop
          that turns dark at sunset takes HireTrack with it. The button always
          offers the opposite of what is on screen, so pressing it while you
          are following the system commits you to a fixed choice.
        </p>
        <p>
          The choice is remembered in your browser rather than your account,
          so it is per device. That is deliberate: the right answer on a
          phone at night is often not the right answer on a desk at noon.
        </p>
      </GuideSection>

      <GuideSection id="keyboard" title="Keyboard and screen readers">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            Everything is reachable with <Key>Tab</Key>, and whatever has focus
            shows it.
          </li>
          <li>
            The board can be operated entirely from the keyboard, and every drag
            is announced as it happens — picked up, which column it is over,
            where it landed.
          </li>
          <li>
            Dragging is never the only way to do something. Every move is also
            available from a menu, which is what a touch screen or a screen
            reader will use.
          </li>
          <li>
            Colour never carries meaning on its own: a stage is always written
            out next to its mark, so the board works in greyscale and for
            colour-blind readers.
          </li>
          <li>
            If you have asked your system to reduce motion, the interface stops
            animating.
          </li>
        </ul>
      </GuideSection>

      <GuideSection id="finding" title="Finding things">
        <p>
          The{" "}
          <Link href="/applications" className="underline underline-offset-4">
            applications list
          </Link>{" "}
          has a search box and three filters. They narrow the same list the
          page already shows, and they go into the address bar as you use
          them — so a view you find useful can be bookmarked, and the back
          button steps back through what you tried.
        </p>

        <Facts
          items={[
            {
              term: "Search",
              description:
                "Matches the company, the role, the location and your notes. Notes are included deliberately: “the one where they mentioned relocation” is a real way to look for an application, and your note is the only place that sentence exists.",
            },
            {
              term: "Stage and source",
              description:
                "Exactly what they say. Combine them with the search box — the filters narrow each other rather than replacing one another.",
            },
            {
              term: "Applied from / to",
              description:
                "A date range over the day you applied, read in your own time zone. Setting either one excludes anything you have not applied to yet, because a Wishlist row has no date to fall inside a range.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection id="export" title="Taking your data out">
        <p>
          <strong>Export CSV</strong> on the applications list downloads every
          application as a spreadsheet: company, role, stage, source,
          location, link, salary range, the three dates, the resume you used,
          the match score, how many contacts and reminders it has, and your
          notes. Dates are written as <code>2026-12-05</code> so a spreadsheet
          sorts them properly.
        </p>
        <Note>
          The export takes your filters with it. Filter to rejected
          applications and the file holds the rejected ones — which is usually
          what you wanted, and occasionally a surprise, so the page says so
          underneath the table whenever a filter is on.
        </Note>
      </GuideSection>

      <GuideSection id="sharing" title="Sharing your board">
        <p>
          <Link href="/settings#sharing" className="underline underline-offset-4">
            Settings
          </Link>{" "}
          can create a read-only link to your board for a mentor, a partner or
          a friend. Anyone holding the address can open it without an account,
          so send it to people rather than posting it anywhere.
        </p>

        <Facts
          items={[
            {
              term: "What a viewer sees",
              description:
                "The company, the role, the stage and the date you applied, grouped by stage. That is the whole of it.",
            },
            {
              term: "What they never see",
              description:
                "Your salary figures, your notes, your contacts, your reminders, your resumes and your match scores. These are left out of the query itself rather than hidden in the page, so there is no setting that can turn them on by accident.",
            },
            {
              term: "Closing one",
              description:
                "Press Close. It takes effect on the very next request — the page checks before it draws anything. The link stays in your list afterwards, closed, so you can still see whether anyone ever opened it.",
            },
            {
              term: "Expiry",
              description:
                "A link can be given 7, 30 or 90 days, or left open until you close it. An expired link tells the visitor it expired rather than pretending not to exist, so they know to ask you for a new one.",
            },
          ]}
        />

        <Note>
          Shared pages are marked <code>noindex</code>, so search engines are
          asked not to list them. An unguessable address is the real
          protection; treat the link itself as the secret.
        </Note>
      </GuideSection>

      <GuideSection id="problems" title="If something looks wrong">
        <Facts
          items={[
            {
              term: "No email arrived",
              description:
                "Check that the digest is switched on in Settings, and that something was actually overdue or due that day — a quiet day sends nothing. If the deployment has no mail server configured, the digest is written to the server log instead of being sent; the Settings page says so when that is the case.",
            },
            {
              term: "Times look shifted",
              description:
                "Your time zone in Settings is almost certainly not the one you are sitting in. Press “Use this browser’s zone” and save.",
            },
            {
              term: "A card snapped back",
              description:
                "The move did not save, and you will have seen a message saying so. The card is showing you the truth; try again.",
            },
            {
              term: "An application has vanished",
              description:
                "Deletion is immediate and permanent. If you did not delete it, check that you are signed in to the account you expect — the account menu at the top right shows which.",
            },
            {
              term: "Signed out unexpectedly",
              description: "Sessions last 30 days. Signing in again picks up exactly where you were.",
            },
          ]}
        />
      </GuideSection>
    </article>
  );
}
