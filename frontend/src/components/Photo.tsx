import { useState } from 'react';
export function Photo({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return (
    <div className="photo fallback" role="img" aria-label={alt}>
      <svg width="72" viewBox="0 0 48 48" fill="none" stroke="currentColor"><path d="M8 42V22a16 16 0 0 1 32 0v20M16 42V23a8 8 0 0 1 16 0v19M4 42h40" /></svg>
    </div>
  );
  return <img className="photo" src={src} alt={alt} onError={() => setBroken(true)} />;
}
