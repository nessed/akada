/**
 * A real screen of the app on a public page, made by
 * scripts/landing-shots.mjs from the app itself. Always the night paper, the
 * tone the app opens on, so it is framed like a picture on a light page. The
 * size is given so nothing moves when it arrives.
 */
export default function AppShot({
  name,
  width,
  height,
  alt,
  first = false,
  className = '',
}: {
  name: 'timer' | 'today' | 'coming';
  /** The file's own size, as the script prints it. Shown at half, or less. */
  width: number;
  height: number;
  alt: string;
  /** Near the top of the page, so it is fetched straight away. */
  first?: boolean;
  className?: string;
}) {
  return (
    // The files are already the right size and format for every screen.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/landing/${name}.webp`}
      width={width}
      height={height}
      alt={alt}
      loading={first ? 'eager' : 'lazy'}
      decoding="async"
      className={`block h-auto w-full rounded-[14px] border border-line-strong bg-[#1A1815] ${className}`}
      style={{ maxWidth: width / 2 }}
    />
  );
}
