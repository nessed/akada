import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'Akada: a free study planner for university students';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#1A1714';
const SOFT = '#4A443B';
const MUTED = '#6A6456';
const PAPER = '#FBF8EF';
const LINE = '#E2DBCB';

/** A week of a Spring 2027 student's list, in the marks the app draws. */
const LIST = [
  { code: 'MATH 120', title: 'Quiz 2', due: 'Mon 8 Feb', worth: '5%', color: '#C98A6B' },
  { code: 'SS 100', title: 'Read chapter 3', due: 'Tue 9 Feb', worth: '20 pages', color: '#7F9A76' },
  { code: 'CS 100', title: 'Assignment 2', due: 'Thu 11 Feb', worth: '8%', color: '#7C93B5' },
  { code: 'ECON 111', title: 'Midterm exam', due: 'Sat 20 Feb', worth: '30%', color: '#B58FA8' },
];

// The picture a WhatsApp group shows under a link to Akada. Rendered once at
// build time. The two faces are cut from the app's own files (the weight and
// the letters this needs), because the renderer cannot read a woff2.
export default async function OpengraphImage() {
  const face = (name: string) => readFile(join(process.cwd(), 'app/fonts/og', name));
  const [fraunces, inter] = await Promise.all([face('fraunces-500.woff'), face('inter-500.woff')]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#F5F1E8',
          color: INK,
          padding: '0 72px',
          fontFamily: 'Inter',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', width: 500 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <svg width="52" height="64" viewBox="10 2 44 60">
              <path fill={INK} d="M10 2H54V62L32 50L10 62Z" />
              <path
                fill={PAPER}
                d="M26.7 31.5Q25.9 32.8 26 33.7Q26.2 34.5 27 34.8L27.8 35.1Q28.2 35.3 28.3 35.5Q28.5 35.7 28.5 36Q28.5 36.4 28.1 36.7Q27.8 37 27.2 37H21.3Q20.7 37 20.4 36.8Q20.1 36.5 20.1 36.1Q20.1 35.7 20.4 35.4Q20.6 35.1 21.3 34.7Q22 34.4 22.8 33.4Q23.5 32.5 24.3 31.1L32.4 17.8Q34.7 14.3 37.2 12.6Q39.7 11 42.5 11Q43.5 11 43.9 11.3Q44.4 11.6 44.4 12Q44.4 12.4 44.2 12.6Q44.1 12.8 43.7 13Q42.9 13.3 42.5 13.9Q42 14.5 42 15.7Q42 16.4 42 17.5Q42 18.6 41.9 20Q41.9 21.4 41.9 22.9Q41.9 24.4 41.8 25.9Q41.8 27.5 41.8 28.8Q41.8 30.1 41.8 31.1Q41.8 32.1 41.8 32.6Q41.8 33.3 41.9 33.7Q42 34.1 42.3 34.5Q42.6 34.8 43.2 35Q43.8 35.4 43.8 36Q43.8 36.4 43.4 36.7Q43.1 37 42.5 37H34Q33.4 37 33.2 36.7Q32.9 36.5 32.9 36.1Q32.9 35.7 33.2 35.4Q33.4 35.2 33.9 35L34.8 34.8Q35.4 34.6 35.7 34Q35.9 33.5 36 32.7Q36 32 36 30.9Q36 29.9 36.1 28.5Q36.1 27.1 36.1 25.6Q36.2 24.1 36.2 22.5Q36.3 21 36.3 19.5Q36.3 18.1 36.3 16.9Q36.4 15.7 36.4 14.9L37.6 15.2Q37.2 15.4 36.7 15.8Q36.3 16.2 35.7 16.9Q35.1 17.7 34.2 18.9ZM27 28.9 27.4 27.1H37.8L37.6 28.9Z"
              />
            </svg>
            <div style={{ fontFamily: 'Fraunces', fontSize: 44 }}>Akada</div>
          </div>
          <div
            style={{
              fontFamily: 'Fraunces',
              fontSize: 60,
              lineHeight: 1.1,
              letterSpacing: '-0.02em',
              marginTop: 40,
            }}
          >
            Every deadline this semester, on one page.
          </div>
          <div style={{ fontSize: 26, lineHeight: 1.45, color: SOFT, marginTop: 26 }}>
            A free study planner for university students. Claude reads your course outline and adds
            the deadlines.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: 480,
            background: PAPER,
            border: `2px solid ${LINE}`,
            borderRadius: 16,
            padding: '30px 34px 14px',
          }}
        >
          <div style={{ fontFamily: 'Fraunces', fontSize: 34, paddingBottom: 14 }}>Due soon</div>
          {LIST.map((item) => (
            <div
              key={item.code}
              style={{
                display: 'flex',
                alignItems: 'center',
                borderTop: `2px solid ${LINE}`,
                padding: '17px 0',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
                <div style={{ fontSize: 26 }}>{item.title}</div>
                <div style={{ display: 'flex', alignItems: 'center', marginTop: 6 }}>
                  <div style={{ width: 16, height: 5, borderRadius: 2, background: item.color }} />
                  <div style={{ fontSize: 20, color: MUTED, marginLeft: 10 }}>
                    {`${item.code} · ${item.worth}`}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 22, color: SOFT }}>{item.due}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Fraunces', data: fraunces, weight: 500, style: 'normal' },
        { name: 'Inter', data: inter, weight: 500, style: 'normal' },
      ],
    },
  );
}
