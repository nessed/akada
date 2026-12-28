import type { Metadata } from 'next';
import Link from 'next/link';
import { CONTACT_EMAIL, CONTROLLER_NAME } from '@/lib/contact';
import LegalPage, { Section } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy',
  description:
    'What Akada stores, why, who processes it, and how to get it back or have it deleted.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="28 December 2026">
      <Section title="Who holds your data">
        <p>
          Akada is run by {CONTROLLER_NAME}. Anything in this policy, and any request
          about your data, reaches a person at{' '}
          <a className="hand-underline text-ink" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>

      <Section title="What is stored">
        <p>Only what the planner needs to work:</p>
        <ul>
          <li>
            Your email address and password. The password is hashed by Supabase and is
            never seen by Akada.
          </li>
          <li>Your display name and, if you upload one, an avatar.</li>
          <li>
            Your courses, including the code, title, section, instructor and meeting time
            you picked from the catalog.
          </li>
          <li>Your tasks, their due dates and whether they are done.</li>
          <li>Your study sessions: date, duration and any note you wrote on one.</li>
          <li>Your semester dates and your weekly and daily goals.</li>
          <li>
            The marks you record and how each course is graded, your notes, your quizzes
            with their answers and marks, and your weak points.
          </li>
          <li>
            If you used Recall, which Akada no longer has, the questions you kept and how
            you answered them. Akada does not show them, and they are deleted with their
            course or with your account.
          </li>
        </ul>
        <p>
          Your hosting and database providers also keep ordinary server logs, which
          include your IP address and browser. If the app crashes, it sends the error
          and the page it happened on to its own log so the fault can be found. None of
          that is used to profile you and none of it is sold.
        </p>
      </Section>

      <Section title="Counting which screens are opened">
        <p>
          Akada counts how often each screen is opened, to see which parts of the app
          people use. When you open a screen, its name is sent to Vercel, which hosts the
          site: &ldquo;Stats&rdquo;, or &ldquo;a course page&rdquo;. It never says which
          course, note or quiz, or what is in it, and it is not linked to your account.
          Nothing is counted on the sign-in pages or while you connect Claude.
        </p>
        <p>
          Vercel adds the time, your country, region and city, and the kind of device and
          browser. It uses no cookie. To tell one visitor from two, it makes a
          code from the request, and throws the code away after 24 hours.
        </p>
      </Section>

      <Section title="Why it is stored">
        <p>
          The planner content and your account exist because you asked for a planner:
          without them there is no service to provide. Crash logs and server logs exist
          so the app can be kept working and abuse can be stopped. The count of opened
          screens exists so unused parts can be removed and used ones made better. There is
          no advertising and no tracking across other sites.
        </p>
      </Section>

      <Section title="Cookies and local storage">
        <p>
          Akada sets a sign-in cookie so you stay signed in, and it keeps your
          appearance settings and any timer you have running on your own device. That is
          all. Because every one of those is either the sign-in itself or a setting you
          chose, none of it needs a consent banner, and you will not see one.
        </p>
        <p>
          One script on the site is not written by Akada: Vercel&rsquo;s, which does the
          counting above. It and the fonts are served from Akada&rsquo;s own domain, not
          fetched from anyone else.
        </p>
      </Section>

      <Section title="Who else touches it">
        <p>
          Three companies process data on Akada&rsquo;s behalf: <strong>Supabase</strong>,
          which holds the database and runs sign-in, <strong>Vercel</strong>, which
          hosts the site and counts opened screens, and <strong>Resend</strong>, which delivers the sign-up and
          password emails and so receives your email address. All three keep server
          logs. None uses your data for anything of their own. Nobody else receives it, unless you connect an assistant yourself,
          as below.
        </p>
      </Section>

      <Section id="assistants" title="If you connect Claude or another assistant">
        <p>
          Akada can be connected to an AI assistant such as Claude, so the assistant can
          read and write your planner for you. Nothing is shared until you connect one,
          and it happens only with the assistant you connected, through your own sign-in.
        </p>
        <ul>
          <li>
            <strong>What the assistant can see and do.</strong>{' '}Everything in your
            planner: courses, tasks, study sessions, marks, notes, quizzes and weak points. It
            can add, change and delete them. It never sees your password or anyone
            else&apos;s planner, and it cannot delete your account. Here is{' '}
            <Link className="hand-underline text-ink" href="/docs">
              the full list of what Claude can do
            </Link>
            .
          </li>
          <li>
            <strong>What happens when it deletes something.</strong>{' '}Akada keeps a copy
            of a task, session, note, quiz or weak point the assistant deletes, so you can
            restore it for 30 days in Settings, Claude. After that it cannot be restored,
            and the copy is deleted. Deleting your data or your account deletes the copies
            straight away.
          </li>
          <li>
            <strong>What goes to the assistant&apos;s company.</strong>{' '}Whatever a tool
            returns in answer to a request is sent to the assistant, so it becomes part
            of your conversation there. From then on it is handled by that company under
            its own privacy policy (for Claude, Anthropic&apos;s), not by Akada.
          </li>
          <li>
            <strong>What Akada receives.</strong>{' '}Only the requests the assistant
            makes of Akada, such as &ldquo;add these tasks&rdquo;, and what they write.
            Akada never sees the rest of your conversation.
          </li>
          <li>
            <strong>What is stored for the connection.</strong>{' '}Connecting starts a
            sign-in of its own with Supabase, the same kind your browser has. The
            assistant holds an encrypted, expiring key to it. Akada keeps no copy of that
            key, and uses it for nothing except answering that assistant&apos;s
            requests.
          </li>
          <li>
            <strong>How long it lasts.</strong>{' '}Each key works for at most an hour and
            is renewed while the assistant keeps using it. Left unused for thirty days,
            the connection ends. Removing the connector in the assistant ends it at once,
            and so does deleting your Akada account. If a request fails, the error is
            written to Akada&apos;s server log so it can be fixed, and ages out with the
            rest of that log.
          </li>
        </ul>
      </Section>

      <Section title="How long it is kept">
        <p>
          For as long as your account exists. Delete the account and the courses, tasks,
          sessions, semesters, marks, notes, quizzes, weak points, old Recall answers and
          settings are deleted along with it, immediately and by the database itself, and any connected
          assistant loses its access. Server and crash logs age out on the providers&rsquo; own
          schedules, within weeks.
        </p>
      </Section>

      <Section title="What you can do">
        <ul>
          <li>
            <strong>See it</strong>: everything Akada holds about you is on the screen
            when you are signed in.
          </li>
          <li>
            <strong>Take it</strong>: Settings exports your study sessions as a CSV.
          </li>
          <li>
            <strong>Correct it</strong>: every field is editable in the app.
          </li>
          <li>
            <strong>Delete it</strong>: Settings has both &ldquo;Reset the planner&rdquo;, which
            empties the planner and keeps the account, and &ldquo;Delete your account&rdquo;,
            which removes the account and everything attached to it.
          </li>
        </ul>
        <p>
          If you would rather someone did any of that for you, or you want to object to
          how something is handled, write to {CONTACT_EMAIL} and it will be done.
        </p>
      </Section>

      <Section title="Age">
        <p>
          Akada is for university students. Do not create an account if you are under 16.
        </p>
      </Section>

      <Section title="Changes">
        <p>
          If this policy changes in a way that affects what is collected or who sees it,
          the date at the top changes with it.
        </p>
      </Section>

      <p className="mt-10 mb-0 text-[13px] text-muted">
        <Link className="hand-underline" href="/terms">
          Terms
        </Link>{' '}
        ·{' '}
        <Link className="hand-underline" href="/">
          Back to Akada
        </Link>
      </p>
    </LegalPage>
  );
}
