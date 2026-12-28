'use client';

// Postmark-style stamp pill, slightly tilted. Used for "Done" and "Skipped"
// on an open task and for a finished semester's name.

interface Props {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export default function Stamp({ children, className = '', style }: Props) {
  return (
    <span className={`stamp ${className}`} style={style}>
      {children}
    </span>
  );
}
