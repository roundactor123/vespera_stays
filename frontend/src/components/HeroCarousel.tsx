import { useEffect, useState } from 'react';
import type { HeroSlide } from '../data/hotelVisuals';
import { Photo } from './Photo';

export function HeroCarousel({ slides, title }: { slides: HeroSlide[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = slides.length;
  const step = (delta: number) => setIndex(i => (i + delta + count) % count);

  useEffect(() => {
    if (paused || count <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setIndex(i => (i + 1) % count), 5000);
    return () => window.clearInterval(id);
  }, [paused, count]);

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured hotels"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      <div className="carousel-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((slide, i) => (
          <div className="carousel-slide" key={slide.src} aria-hidden={i !== index}>
            <Photo src={slide.src} alt={slide.alt} />
          </div>
        ))}
      </div>

      <span className="hero-tag" aria-live="polite">{slides[index].label}</span>
      <h1>{title}</h1>

      <button type="button" className="carousel-arrow prev" onClick={() => step(-1)} aria-label="Previous slide">
        &#8249;
      </button>
      <button type="button" className="carousel-arrow next" onClick={() => step(1)} aria-label="Next slide">
        &#8250;
      </button>

      <div className="carousel-dots" role="tablist" aria-label="Choose a featured hotel slide">
        {slides.map((slide, i) => (
          <button
            type="button"
            key={slide.label}
            role="tab"
            aria-selected={i === index}
            aria-label={`Slide ${i + 1}: ${slide.label}`}
            className={i === index ? 'carousel-dot active' : 'carousel-dot'}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </section>
  );
}
