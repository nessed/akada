import type { Metadata } from 'next';
import Link from 'next/link';
import ChatSketch from '@/components/claude/ChatSketch';
import AkadaMark from '@/components/notebook/AkadaMark';
import AppShot from '@/components/public/AppShot';
import { CONTACT_EMAIL } from '@/lib/contact';
import { SETUP_TIME } from '@/lib/claude-page';

export const metadata: Metadata = {
  // The one indexable page, so it carries the brand itself rather than
  // relying on the layout's '%s - Akada' template.
  title: 'Akada: every deadline this semester, on one page',
  description:
    'A free study planner for university students. Claude reads your course outline and adds every '
    + 'quiz, reading and exam. Then Akada tells you what to study next.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Akada: every deadline this semester, on one page',
    description:
      'A free study planner for university students. Claude reads your course outline and adds the '
      + 'deadlines for you.',
    url: '/',
  },
};

// What a reader would not find by looking at the pictures. Each one has a
// section in the guide, which the line under the list goes to.
const ALSO: { title: string; text: string }[] = [
  {
    title: 'How long your readings will take',
    text: 'Add the number of pages. Akada learns how fast you read and tells you the hours: 24 pages is about 1h 12m.',
  },
  {
    title: 'Your grade so far',
    text: 'Add your marks when you get them. Akada shows your grade on the work marked so far, and what you need on the final.',
  },
  {
    title: 'Revision questions',
    text: 'The day after you finish a reading, Akada asks you about it. If you remember, it waits longer before it asks again.',
  },
];

// Every section shares one measure and one gap, so the margin rule and the
// content keep the same distance all the way down.
const WRAP = 'relative mx-auto max-w-[1120px] pl-8 pr-5 sm:px-10 lg:px-14';
const GAP = 'pt-24 sm:pt-32';
const H2 = 'm-0 font-serif text-[31px] font-normal leading-[1.12] tracking-[-0.02em] sm:text-[42px]';
const BODY = 'mb-0 mt-5 max-w-[500px] font-serif text-[17px] leading-[1.6] text-ink-soft sm:text-[18.5px]';
const CTA =
  'block rounded-[12px] bg-primary px-8 py-4 text-center text-[16px] font-medium text-primary-contrast sm:inline-block';

export default function LandingPage() {
  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-bg text-ink [&_a:focus-visible]:outline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-ink">
      <span aria-hidden className="margin-rule left-3 sm:left-4 xl:left-[calc(50%-594px)]" />

      <header className={`${WRAP} flex h-[72px] items-center justify-between gap-3 sm:h-24`}>
        <Link href="/" className="flex items-center gap-2.5 text-ink">
          <AkadaMark size={26} />
          <span className="font-serif text-[21px] font-medium leading-none tracking-[-0.02em] sm:text-[23px]">
            Akada
          </span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3">
          <Link href="/guide" className="hidden px-3 py-2.5 text-[14.5px] text-ink-soft hover:text-ink sm:inline">
            How it works
          </Link>
          <Link
            href="/auth"
            className="whitespace-nowrap rounded-[11px] border border-line-strong px-4 py-2.5 text-[14.5px] text-ink hover:border-ink-soft"
          >
            Sign in
          </Link>
        </nav>
      </header>

      {/* What it does, that Claude does the typing, any university, free: all
          of it on the first screen of a 390x844 phone. */}
      <section
        className={`${WRAP} grid items-center gap-12 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20`}
      >
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-[41px] font-normal leading-[1.05] tracking-[-0.03em] sm:text-[60px] lg:text-[62px]">
            Every deadline this semester, <span className="hl whitespace-nowrap">on one page</span>
          </h1>
          <p className="mb-0 mt-5 max-w-[540px] font-serif text-[18px] leading-[1.55] text-ink-soft sm:mt-6 sm:text-[20px]">
            Akada is a free study planner for university students. Give your course outline to
            Claude, an AI app like ChatGPT, and it adds every quiz, reading and exam with its
            date. Then Akada tells you what to study next.
          </p>
          <div className="mt-7 sm:flex sm:items-center sm:gap-7">
            <Link href="/auth?mode=signup" className={CTA}>
              Create account
            </Link>
            <a href="#claude" className="hidden text-[15.5px] text-ink sm:inline">
              <span className="hand-underline">See how it works with Claude</span>
            </a>
          </div>
          <p className="mb-0 mt-5 max-w-[500px] text-[15px] leading-[1.55] text-ink-soft">
            It works for any university. LUMS courses are already listed. If you study somewhere
            else, type yours in.
          </p>
          <p className="mb-0 mt-2 text-[15px] leading-[1.55] text-ink-soft">
            Free. No card needed.
          </p>
        </div>

        <figure className="m-0 min-w-0">
          <AppShot
            first
            name="timer"
            width={880}
            height={1040}
            alt="The Akada timer at 41 minutes on ECON 100. A pale green jellyfish swims down through a dark sea, 808 metres deep, with a school of fish and smaller jellyfish around it."
          />
          <figcaption className="mt-3 max-w-[440px] text-[15px] leading-[1.55] text-ink-soft">
            The study timer. Start it for any course. The longer you study, the deeper the
            jellyfish goes and the more animals you meet. When you finish, the time is saved to
            that course.
          </figcaption>
        </figure>
      </section>

      <section
        id="claude"
        className={`${WRAP} ${GAP} grid scroll-mt-0 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20`}
      >
        <div className="min-w-0">
          <h2 className={H2}>Claude reads your outline and adds the deadlines</h2>
          <p className={BODY}>
            Send Claude the outline your teacher gave you, as a PDF or a clear photo. It finds
            every quiz, assignment, reading and exam and puts them in Akada. You check the dates.
          </p>
          <p className={BODY}>
            You connect Claude to Akada one time. Claude calls this a connector. A connector is a
            key: Claude can open your Akada. Akada can&apos;t open your Claude.
          </p>
          <p className={BODY}>
            The free version of Claude is enough. You can also type your deadlines in yourself.
          </p>
          <Link href="/claude" className="mt-6 inline-block py-2 text-[15.5px] text-ink">
            <span className="hand-underline">How to connect Claude</span>
          </Link>
        </div>
        <div className="min-w-0 [&>figure]:my-0">
          <ChatSketch />
        </div>
      </section>

      <section
        className={`${WRAP} ${GAP} grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20`}
      >
        <div className="min-w-0">
          <h2 className={H2}>Akada tells you what to study next</h2>
          <p className={BODY}>
            Open Today and the first thing to do is at the top, with how long to give it. Work
            due soon comes first. When an exam is close, that course comes up more often.
          </p>
          <p className={BODY}>Press Start and the timer runs.</p>
        </div>
        <div className="min-w-0">
          <AppShot
            name="today"
            width={880}
            height={1523}
            alt="The Today page in Akada, Tuesday 9 February, week 5 of 18. Up next is an ECON 100 reading, chapter 4, due tomorrow, with a button that says Start 45 min."
          />
        </div>
      </section>

      <section className={`${WRAP} ${GAP}`}>
        <h2 className={H2}>What else it does</h2>
        <dl className="m-0 mt-8 border-t border-line-strong">
          {ALSO.map((item) => (
            <div
              key={item.title}
              className="border-b border-line py-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-20"
            >
              <dt className="font-serif text-[20px] leading-[1.25] tracking-[-0.01em] sm:text-[23px]">{item.title}</dt>
              <dd className="m-0 mt-2 max-w-[560px] text-[15.5px] leading-[1.6] text-ink-soft lg:mt-0">{item.text}</dd>
            </div>
          ))}
        </dl>
        <Link href="/guide" className="mt-6 inline-block py-2 text-[15.5px] text-ink">
          <span className="hand-underline">Read how it all works</span>
        </Link>
      </section>

      {/* Anyone who read this far should not have to scroll back up to act. */}
      <section className={`${WRAP} ${GAP} pb-24 sm:pb-32`}>
        <h2 className={H2}>Start with one course</h2>
        <p className={BODY}>Setting up takes {SETUP_TIME}. Akada is free.</p>
        <div className="mt-7">
          <Link href="/auth?mode=signup" className={CTA}>
            Create account
          </Link>
        </div>
      </section>

      <footer className={WRAP}>
        <div className="flex flex-col gap-6 border-t border-line-strong py-8 sm:flex-row sm:items-center sm:justify-between">
          <nav className="grid grid-cols-2 gap-x-6 text-[14.5px] text-ink-soft sm:flex sm:flex-wrap sm:gap-x-7">
            <Link className="py-2 hover:text-ink" href="/guide">How it works</Link>
            <Link className="py-2 hover:text-ink" href="/claude">Akada in Claude</Link>
            <Link className="py-2 hover:text-ink" href="/docs">What Claude can do</Link>
            <Link className="py-2 hover:text-ink" href="/privacy">Privacy</Link>
            <Link className="py-2 hover:text-ink" href="/terms">Terms</Link>
            <a className="py-2 hover:text-ink" href={`mailto:${CONTACT_EMAIL}`}>Contact</a>
          </nav>
          <p className="m-0 text-[14.5px] text-muted">Made by a student at LUMS.</p>
        </div>
      </footer>
    </main>
  );
}
