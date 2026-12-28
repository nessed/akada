'use client';

import type { SpanFigures, WeekPace } from '@/lib/stats-lens';
import { formatHM } from '@/lib/utils';

const W = 300;
const H = 120;
const PAD_X = 10;
const PAD_TOP = 10;
const PAD_BOTTOM = 8;
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * This week's hours, set beside last week's by the same day.
 *
 * In words first, then as two lines drawn on the same page: last week
 * pencilled in, the whole of it, and this week inked over it up to today.
 * Both are running totals, so where the two stand today is a distance you can
 * see. With nothing last week there is nothing to set it beside, so the
 * chart and the comparisons stay off and only the week is told.
 */
export default function ThisWeek({
  pace,
  now,
  before,
  accent,
}: {
  pace: WeekPace;
  now: SpanFigures;
  before: SpanFigures;
  accent: string;
}) {
  const { thisWeek, lastWeek, todayIndex } = pace;
  const soFar = thisWeek[todayIndex];
  const lastByNow = lastWeek[todayIndex];
  const lastTotal = lastWeek[6];
  const lead = soFar - lastByNow;
  const day = DAY_NAMES[todayIndex];

  return (
    <div className={lastTotal > 0 ? 'grid gap-x-12 gap-y-6 md:grid-cols-2' : ''}>
      <div className="min-w-0">
        {soFar > 0 ? (
          <p className="m-0 font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
            <span className="font-mono font-semibold tabular-nums tracking-[-0.03em]">{formatHM(soFar)}</span>{' '}
            {lastTotal > 0 ? 'this week' : 'studied'}
          </p>
        ) : (
          <p className="m-0 font-serif text-[22px] font-medium leading-tight tracking-[-0.01em] text-ink">
            No study time yet this week.
          </p>
        )}

        {lastTotal > 0 ? (
          <>
            <p className="m-0 mt-1.5 text-[13.5px] leading-[1.5] text-ink-soft">
              {Math.abs(lead) < 60
                ? `The same as last week by ${day}.`
                : `${formatHM(Math.abs(lead))} ${lead > 0 ? 'more' : 'less'} than last week by ${day}.`}{' '}
              <span className="text-muted">All of last week was {formatHM(lastTotal)}.</span>
            </p>
            <dl className="m-0 mt-5 grid grid-cols-3 gap-x-4">
              <Count label="Days studied" now={now.days} before={before.days} />
              <Count label="Sessions" now={now.sittings} before={before.sittings} />
              <Count label="Tasks finished" now={now.tasksDone} before={before.tasksDone} />
            </dl>
          </>
        ) : (
          now.sittings > 0 && (
            <p className="m-0 mt-1.5 text-[13.5px] text-muted">
              {now.sittings} {now.sittings === 1 ? 'session' : 'sessions'}
              {now.days > 1 && ` on ${now.days} days`}
            </p>
          )
        )}
      </div>

      {lastTotal > 0 && <Lines pace={pace} accent={accent} />}
    </div>
  );
}

/** A count for this week, with last week's by the same day under it. */
function Count({ label, now, before }: { label: string; now: number; before: number }) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow">{label}</dt>
      <dd className="m-0 mt-1.5">
        <span className="font-mono text-[22px] font-medium leading-none tabular-nums tracking-[-0.03em] text-ink">
          {now}
        </span>
        <span className="mt-1.5 block text-[12px] leading-snug text-muted">
          <span className="font-mono tabular-nums">{before}</span> by now last week
        </span>
      </dd>
    </div>
  );
}

function Lines({ pace, accent }: { pace: WeekPace; accent: string }) {
  const { thisWeek, lastWeek, todayIndex } = pace;
  const soFar = thisWeek[todayIndex];
  const lastByNow = lastWeek[todayIndex];
  const max = Math.max(3600, lastWeek[6], soFar) * 1.08;

  const x = (i: number) => PAD_X + (i / 6) * (W - PAD_X * 2);
  const y = (sec: number) => PAD_TOP + (1 - sec / max) * (H - PAD_TOP - PAD_BOTTOM);
  const line = (values: number[]) =>
    values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  return (
    <div className="min-w-0 max-w-[460px] md:ml-auto md:w-full">
      <svg
        viewBox={`0 0 ${W} ${H + 16}`}
        className="block h-auto w-full overflow-visible"
        role="img"
        aria-label={`This week ${formatHM(soFar)} so far. Last week ${formatHM(lastByNow)} by the same day and ${formatHM(lastWeek[6])} in all.`}
      >
        {/* The ruled baseline, and a faint rule for each day. */}
        {DAYS.map((_, i) => (
          <line
            key={i}
            x1={x(i)}
            x2={x(i)}
            y1={PAD_TOP}
            y2={H - PAD_BOTTOM}
            stroke="var(--line-soft)"
            strokeWidth={1}
          />
        ))}
        <line
          x1={PAD_X}
          x2={W - PAD_X}
          y1={H - PAD_BOTTOM}
          y2={H - PAD_BOTTOM}
          stroke="var(--line-strong)"
          strokeWidth={1}
        />

        {/* Last week, pencilled. */}
        <path
          d={line(lastWeek)}
          fill="none"
          stroke="var(--muted-soft)"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* This week, inked over it up to today. */}
        <path
          d={line(thisWeek.slice(0, todayIndex + 1))}
          fill="none"
          stroke={accent}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle
          cx={x(todayIndex)}
          cy={y(lastByNow)}
          r={3.5}
          fill="var(--paper)"
          stroke="var(--muted-soft)"
          strokeWidth={1.4}
        />
        <circle cx={x(todayIndex)} cy={y(soFar)} r={5} fill={accent} />

        {DAYS.map((d, i) => (
          <text
            key={i}
            x={x(i)}
            y={H + 12}
            textAnchor="middle"
            fontSize={9.5}
            fill={i === todayIndex ? 'var(--ink)' : 'var(--muted)'}
            fontWeight={i === todayIndex ? 600 : 400}
          >
            {d}
          </text>
        ))}
      </svg>

      <div className="mt-1.5 flex items-center justify-end gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="block h-[2px] w-4 rounded-full" style={{ background: accent }} />
          This week
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="block h-[2px] w-4 rounded-full bg-muted-soft" />
          Last week
        </span>
      </div>
    </div>
  );
}
