'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import { seedFrom } from '@/lib/fan';
import { buildJelly, PLAIN_BODY, drawJelly, jellyBeat, jellyFrame, jellyInk, jellyStartle, type JellyBody, type JellyShape } from '@/lib/jelly';
import { JellyAtContext } from '@/lib/ocean/jelly-at';
import { registerWallpaperLayer } from '@/lib/wallpaper';

interface Props {
  /** 0 to 1. At 1 the longest tentacle reaches the floor; in a block that is the target. */
  progress: number;
  /** Anything stable about the session. The same seed redraws the same jelly. */
  seed?: string | null;
  /** The course colour. The jelly is inked from it. */
  color?: string;
  /** Headroom above the bell, in CSS pixels. */
  padTop?: number;
  widthFill?: number;
  baseOffset?: number;
  /** Lift the ramp toward white, for the night paper. */
  light?: boolean;
  /** Whether it can be taken hold of and pulled. On by default. */
  interactive?: boolean;
  /** The pencil underdrawing of the shape still to come. For a block, which
      has a top to reach; an open session has no shape to sketch ahead. */
  sketch?: boolean;
  /** A drawn line for the jelly's floor. Pair it with a `baseOffset` of
      about 20 so the line has room under it. */
  ground?: boolean;
  /** The clock is held. The bell closes and the jelly hangs still, and it
      opens again when this goes false. Never touches progress. */
  resting?: boolean;
  /** The jelly's counts and proportions. Left out, it is the plain jelly;
      the ocean rolls one per block. */
  body?: JellyBody;
  className?: string;
}

const HISTORY = 64;
/* How closed a held bell is, and the spring that takes it there: slower and
   more damped than the hand's, because closing is a settling, not a swing. */
const FOLD_REST = 0.34;
const FOLD_STIFFNESS = 0.012;
const FOLD_DAMPING = 0.13;
/* The jelly's trails are sampled at this many points from the bell out to
   the tips, and each is this many frames behind the one before, so a pull
   moves the bell first and the tentacles follow it like a wake. */
const TRAIL_SAMPLES = 13;
const TRAIL_LAG = 2;
/* A jelly hangs in water: soft, and under-damped enough to bob back past
   where it started once, which is what the trails need to keep streaming
   after the bell has stopped; the water takes the rest out of it, so it
   settles rather than rings. */
const BOB_STIFFNESS = 0.028;
const BOB_DAMPING = 0.1;
/* A finger that goes down and comes up within this many milliseconds and this
   many pixels is a poke, not a pull. */
const POKE_MS = 350;
const POKE_PX = 6;

/**
 * One axis of the sway: a spring that remembers where it has been.
 *
 * `step` takes where a hand is holding it, or null once it has been let go.
 * Held, it follows the hand a little behind and keeps the speed of that
 * follow, so letting go mid-pull throws the jelly rather than dropping it.
 * `at` reads the position a few frames back, which is what the trails are
 * drawn from.
 */
function strand(stiffness: number, damping: number) {
  const past = new Float64Array(HISTORY);
  let i = 0;
  let x = 0;
  let v = 0;
  let quiet = 0;

  return {
    /** `rest` is where it springs back to once let go: zero, unless held. */
    step(held: number | null, rest = 0) {
      if (held == null) {
        v += -(x - rest) * stiffness - v * damping;
        x += v;
        if (Math.abs(x - rest) < 0.0004 && Math.abs(v) < 0.0004) {
          x = rest;
          v = 0;
        }
      } else {
        v = (held - x) * 0.22;
        x += v;
      }
      i = (i + 1) % HISTORY;
      past[i] = x;
      quiet = x === rest && v === 0 ? quiet + 1 : 0;
    },
    at(lag: number) {
      return past[(i - Math.min(lag, HISTORY - 1) + HISTORY) % HISTORY];
    },
    /** A shove: speed added on the spot, from a poke or a cursor brushing
        past. It springs back like anything else that was let go. */
    push(dv: number) {
      v += dv;
    },
    /** Pixels a frame, which is what a bell leans into. */
    get speed() {
      return v;
    },
    /** Frames of dead calm. The trails are drawn from where the spring was,
        not where it is, so the jelly is not at rest until the delay has run
        out behind it as well: park the loop on `x === 0` alone and the tips
        freeze mid-swing and stay there. */
    get quiet() {
      return quiet;
    },
  };
}

/**
 * The timer's jellyfish on a canvas, sized to its box and redrawn whenever
 * progress moves (the drawing itself is lib/jelly.ts).
 *
 * Progress is eased toward rather than snapped to, so a session that is
 * restored mid-way grows into place instead of appearing fully formed, and a
 * running timer's once-a-second tick reads as continuous growth rather than
 * a series of steps.
 *
 * It can also be taken hold of. The bell goes where the finger takes it, the
 * tentacles stream out behind, and letting go lets it drift back. The pull
 * never touches progress, so the clock is exactly where it was when the
 * jelly settles.
 */
export default function StudyFan({
  progress,
  seed,
  color = '#A8B89B',
  padTop = 45,
  widthFill = 0.86,
  baseOffset = -2,
  light = false,
  interactive = true,
  sketch = false,
  ground = false,
  resting = false,
  body,
  className = '',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jellyRef = useRef<JellyShape | null>(null);
  const shownRef = useRef(0);
  const targetRef = useRef(progress);
  const rafRef = useRef<number | null>(null);
  const kickRef = useRef<() => void>(() => {});

  /* The hand. `from` is where the finger went down and `held` is the pull it
     is asking for; the whole thing goes null once it has been let go. */
  const handRef = useRef<{
    from: { x: number; y: number };
    held: { x: number; y: number };
    /* When it went down and how far it has travelled since, to tell
       a poke from a pull when the finger comes up. */
    at: number;
    moved: number;
    /* Where the jelly's bell already was when it was taken, in the hand's
       own terms, so a jelly caught mid-bob is held where it is caught. */
    base: { x: number; y: number };
  } | null>(null);
  /* The jelly's own springs. Sideways and vertical are separate, and both
     hold pixels, not radians: the bell goes where the finger takes it. */
  const bellXRef = useRef(strand(BOB_STIFFNESS, BOB_DAMPING));
  const bellYRef = useRef(strand(BOB_STIFFNESS, BOB_DAMPING));
  const startleRef = useRef(-1e9);
  const foldRef = useRef(strand(FOLD_STIFFNESS, FOLD_DAMPING));
  const restingRef = useRef(resting);
  // Where the bell is, for an ocean drawn round it (see lib/ocean/jelly-at).
  const jellyAt = useContext(JellyAtContext);

  /* Whether it answers a hand at all. Decided on the client, because it
     turns on the reader's reduced-motion setting: someone who has asked for
     less movement is not given a jelly that swings. */
  const [physics, setPhysics] = useState(false);
  useEffect(() => {
    setPhysics(
      interactive && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );
  }, [interactive]);

  // The draw loop reads the target off a ref rather than a closure, so a
  // progress tick never has to tear down and rebuild the animation frame.
  //
  // It never runs backwards. "+5 min" lengthens a block, which lowers its
  // fraction; the drawing holds where it stands until the clock catches up,
  // since a drawing that shrank would be telling the reader they had lost time.
  // Only a new seed (a new block) starts it from nothing again.
  const floorRef = useRef({ seed, at: 0 });
  useEffect(() => {
    const p = Math.min(1, Math.max(0, progress));
    if (floorRef.current.seed !== seed) floorRef.current = { seed, at: 0 };
    const target = Math.max(p, floorRef.current.at);
    floorRef.current.at = target;
    targetRef.current = target;
    // A parked loop has to be woken for the tick to be drawn at all.
    kickRef.current();
  }, [progress, seed]);

  // Holding the clock closes the bell, and letting it go opens it.
  useEffect(() => {
    restingRef.current = resting;
    kickRef.current();
  }, [resting]);

  // Rebuilding the geometry is the expensive half, so it only happens when
  // the shape itself changes, never on a progress tick.
  useEffect(() => {
    jellyRef.current = buildJelly(seedFrom(seed), body ?? PLAIN_BODY);
    shownRef.current = 0;
  }, [seed, body]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    /* The pencil and the paper the jelly is mixed toward. Read off the page
       so a block frame on the night paper gets night pencil; the open screen
       inverts with literal values, so `light` names them outright. */
    const page = getComputedStyle(canvas);
    const pencil = light ? '#4A4438' : page.getPropertyValue('--line-strong').trim() || '#C9C0A8';
    const paper = light ? '#1A1815' : page.getPropertyValue('--paper').trim() || '#FBF8EF';
    // In the deep the jelly is inked like the rest of that sea.
    const ink = jellyInk(color, paper, light);
    const drift = new Array<number>(TRAIL_SAMPLES).fill(0);
    let contractNow = 0;
    let riseNow = 0;
    let tiltNow = 0;
    const lagMax = Math.round(TRAIL_SAMPLES * TRAIL_LAG);
    let disposed = false;
    // A wallpaper being drawn: its own density, the bell open, no pencil.
    let override: number | null = null;
    let overrideSize: { w: number; h: number } | null = null;

    /* The canvas is sized in device pixels so the strokes stay crisp on a
       retina screen, and re-measured on resize because an open session's
       jelly is sized to the viewport rather than to a fixed frame. */
    const fit = () => {
      const rect = overrideSize ? { width: overrideSize.w, height: overrideSize.h } : canvas.getBoundingClientRect();
      const dpr = override ?? Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return dpr;
    };

    const paint = () => {
      if (disposed) return;
      const ctx = canvas.getContext('2d');
      const shape = jellyRef.current;
      if (!ctx || !shape) return;
      const dpr = fit();
      // A held jelly with no hand to settle it (reduced motion, or a
      // drawing nobody can pull) is simply closed.
      const closed = override != null ? 0 : physics ? contractNow : restingRef.current ? 1 : 0;
      drawJelly(ctx, shape, canvas.width, canvas.height, {
        progress: shownRef.current,
        ink,
        padTop: padTop * dpr,
        widthFill,
        baseOffset: baseOffset * dpr,
        px: dpr,
        contract: closed,
        // The beat, and over it whatever a touch has set off.
        pulse: reduced
          ? 0
          : Math.max(jellyBeat(performance.now()), jellyStartle(performance.now() - startleRef.current)),
        // The wave, the bubbles and the snow run on the clock; reduced
        // motion gets them standing still.
        time: reduced ? undefined : performance.now(),
        bubbles: true,
        drift: physics ? drift : undefined,
        rise: physics ? riseNow : 0,
        tilt: physics ? tiltNow : 0,
        sketch: sketch && override == null ? pencil : undefined,
        ground: ground && override == null ? pencil : undefined,
      });
    };

    /* One frame of the jelly's give. The bell has its own two springs and the
       trails read the sideways one a few frames back, so they stream out
       behind it; the lean is how fast the bell is going. */
    const settle = () => {
      const hand = handRef.current;
      const bx = bellXRef.current;
      const by = bellYRef.current;
      const closing = foldRef.current;
      bx.step(hand ? hand.held.x : null);
      by.step(hand ? hand.held.y : null);
      closing.step(null, restingRef.current ? FOLD_REST : 0);
      for (let i = 0; i < TRAIL_SAMPLES; i++) drift[i] = bx.at(Math.round(i * TRAIL_LAG));
      riseNow = by.at(0);
      const c = canvasRef.current;
      if (jellyAt && c && c.clientWidth > 0 && c.clientHeight > 0) {
        const f = jellyFrame(c.clientWidth, c.clientHeight, { padTop, widthFill, baseOffset, aspect: jellyRef.current?.aspect });
        jellyAt.current = {
          x: (f.cx + bx.at(0)) / c.clientWidth,
          y: (f.y0 + f.R * 0.45 + by.at(0)) / c.clientHeight,
          r: f.R / c.clientWidth,
        };
      }
      const lean = Math.max(-0.32, Math.min(0.32, bx.speed * 0.022));
      tiltNow += (lean - tiltNow) * 0.16;
      if (Math.abs(tiltNow) < 0.001 && !hand) tiltNow = 0;
      contractNow = Math.min(1, Math.max(0, closing.at(0) / FOLD_REST));
      return (
        hand == null &&
        tiltNow === 0 &&
        bx.quiet > lagMax &&
        by.quiet > lagMax &&
        closing.quiet > lagMax
      );
    };

    const step = () => {
      if (disposed) return;
      const target = targetRef.current;
      const shown = shownRef.current;
      const gap = target - shown;
      const grown = reduced || Math.abs(gap) < 0.0004;
      const rested = physics ? settle() : true;

      if (grown) shownRef.current = target;
      // Ease toward the target rather than tracking it exactly: it
      // catches up over about a second, which is what makes it grow.
      else shownRef.current = shown + gap * 0.045;

      paint();

      /* A jelly swims for as long as it is open, so its loop never parks
         while the clock runs. A hidden tab gets no frames anyway. */
      const swimming = !reduced && !restingRef.current && interactive;
      if (grown && rested && !swimming) {
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    const kick = () => {
      if (rafRef.current == null) rafRef.current = requestAnimationFrame(step);
    };
    kickRef.current = kick;

    const onResize = () => {
      paint();
      kick();
    };

    window.addEventListener('resize', onResize);
    kick();

    // The deep's jelly is the one hero a wallpaper takes along with the water.
    const unregister = registerWallpaperLayer({
      canvas,
      render: (ratio, size) => {
        override = ratio;
        overrideSize = size;
        paint();
      },
      restore: () => {
        override = null;
        overrideSize = null;
        paint();
      },
    });

    return () => {
      disposed = true;
      // Effects that run between this cleanup and the next mount (holding
      // the clock) call the kick; left pointing here it would book a frame for a loop that is already gone, and that
      // stale booking would keep the next loop from ever starting.
      kickRef.current = () => {};
      unregister();
      window.removeEventListener('resize', onResize);
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [color, light, padTop, widthFill, baseOffset, physics, sketch, ground, interactive, jellyAt]);

  /* Where the jelly is in the canvas, for a hand to land on. It is a thing in
     the water, and a finger on empty water goes through it. Generous at the
     edges, because a fingertip is not a pin. */
  const frameOf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const f = jellyFrame(rect.width, rect.height, { padTop, widthFill, baseOffset, aspect: jellyRef.current?.aspect });
    return { rect, f };
  };
  const overJelly = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const fr = frameOf();
    if (!fr) return false;
    const { rect, f } = fr;
    const x = e.clientX - rect.left - f.cx - bellXRef.current.at(0);
    const y = e.clientY - rect.top - bellYRef.current.at(0);
    const slop = e.pointerType === 'mouse' ? 10 : 22;
    const bottom = f.rimFull + f.maxL * Math.max(0.15, shownRef.current);
    return Math.abs(x) < f.R * 1.25 + slop && y > f.y0 - slop && y < bottom + slop;
  };

  /* Taking hold. The bell goes where the finger takes it, close to one for
     one, easing off only as it nears the edge of what the frame can spare,
     and the tentacles stream out behind it. */
  /* The jelly's reach. Up is short (the bell must stay under the header)
     and down is short (the trails have a floor); sideways gets the most. A
     pull is eased through `tanh` toward these, never past them. */
  const jellyReach = (f: { R: number; y0: number }) => ({
    side: f.R * 1.5,
    up: Math.max(8, Math.min(f.R * 0.7, f.y0 * 0.85)),
    down: f.R * 0.8,
  });
  const soft = (d: number, lim: number) => lim * Math.tanh(d / lim);
  const unsoft = (v: number, lim: number) => lim * Math.atanh(Math.max(-0.995, Math.min(0.995, v / lim)));

  const grab = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!physics || !overJelly(e)) return;
    // Caught mid-bob, the jelly stays where it was caught: the hand's pull
    // starts from there rather than snapping the bell back to its rest.
    const fr = frameOf();
    const lim = fr ? jellyReach(fr.f) : null;
    const bx = bellXRef.current.at(0);
    const by = bellYRef.current.at(0);
    handRef.current = {
      from: { x: e.clientX, y: e.clientY },
      held: { x: bx, y: by },
      at: performance.now(),
      moved: 0,
      base: lim ? { x: unsoft(bx, lim.side), y: by < 0 ? -unsoft(-by, lim.up) : unsoft(by, lim.down) } : { x: 0, y: 0 },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.style.cursor = 'grabbing';
    // Touched, the bell clenches.
    startleRef.current = performance.now();
    kickRef.current();
  };

  const drag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hand = handRef.current;
    if (!hand) {
      // A cursor going past with no button down does nothing to the jelly;
      // it only shows a hand over it, so a click is what moves it.
      if (physics && e.pointerType === 'mouse') {
        e.currentTarget.style.cursor = overJelly(e) ? 'grab' : '';
      }
      return;
    }
    const dx = e.clientX - hand.from.x;
    const dy = e.clientY - hand.from.y;
    hand.moved = Math.max(hand.moved, Math.hypot(dx, dy));
    const fr = frameOf();
    if (!fr) return;
    const lim = jellyReach(fr.f);
    const x = hand.base.x + dx;
    const y = hand.base.y + dy;
    hand.held = {
      x: soft(x, lim.side),
      y: y < 0 ? -soft(-y, lim.up) : soft(y, lim.down),
    };
  };

  const release = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const hand = handRef.current;
    if (!hand) return;
    handRef.current = null;
    e.currentTarget.style.cursor = e.pointerType === 'mouse' && overJelly(e) ? 'grab' : '';
    if (hand.moved < POKE_PX && performance.now() - hand.at < POKE_MS && e.type === 'pointerup') {
      // A poke. The clench that met the finger is the stroke; this is what
      // it does: jet up and away from the side that was touched, then drift
      // back. A jelly does not stay where it is pushed.
      const fr = frameOf();
      const side = fr ? (e.clientX - fr.rect.left - fr.f.cx - bellXRef.current.at(0)) / fr.f.R : 0;
      bellYRef.current.push(-3.4);
      bellXRef.current.push(-Math.max(-1, Math.min(1, side)) * 1.6);
      startleRef.current = performance.now();
    }
    kickRef.current();
  };

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      // A hand on the drawing is the drawing's, never the margin doodle's.
      data-no-doodle
      className={className}
      onPointerDown={physics ? grab : undefined}
      onPointerMove={physics ? drag : undefined}
      onPointerUp={physics ? release : undefined}
      onPointerCancel={physics ? release : undefined}
      // A jelly goes any way it is taken, up and down included, so a finger
      // on the canvas is the jelly's and not the page's.
      style={physics ? { touchAction: 'none' } : undefined}
    />
  );
}
