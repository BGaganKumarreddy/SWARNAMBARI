import heroTextileIllustration from '../../assets/hero-textile.svg';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import './Hero.css';

export function Hero() {
  const [headingRef, headingVisible] = useRevealOnScroll<HTMLHeadingElement>(
    0.05,
    '0px',
  );
  const [imageRef, imageVisible] = useRevealOnScroll<HTMLDivElement>(0.05, '0px');

  return (
    <section className="hero" aria-label="Campaign hero">
      <div className="hero__inner container">
        <div className="hero__content">
          <p className={`hero__eyebrow ${headingVisible ? 'is-revealed' : ''}`}>
            Contemporary Indian Textiles
          </p>
          <h1
            ref={headingRef}
            className={`hero__heading ${headingVisible ? 'is-revealed' : ''}`}
          >
            <span className="hero__heading-line">The Art of</span>
            <span className="hero__heading-line">Draping</span>
            <span className="hero__heading-line hero__heading-line--accent">
              Elegance
            </span>
          </h1>
          <p className={`hero__subtext ${headingVisible ? 'is-revealed' : ''}`}>
            Contemporary Indian sarees thoughtfully curated for modern wardrobes.
            Where heritage weaves meet quiet refinement.
          </p>
          <div className="hero__cta">
            <span
              className={`hero__cta-item hero__cta-item--primary ${headingVisible ? 'is-revealed' : ''}`}
            >
              <a href="#collections" className="hero__button hero__button--primary">
                Explore Collections
              </a>
            </span>
            <span
              className={`hero__cta-item hero__cta-item--secondary ${headingVisible ? 'is-revealed' : ''}`}
            >
              <a href="#story" className="hero__link">
                Our Story
                <span className="hero__link-arrow" aria-hidden="true">→</span>
              </a>
            </span>
          </div>
        </div>

        <div
          ref={imageRef}
          className={`hero__image-wrapper ${imageVisible ? 'is-revealed' : ''}`}
        >
          <div className="hero__image-frame">
            <div className="hero__image-accent" aria-hidden="true" />
            <div className="hero__artwork-canvas">
              <img
                src={heroTextileIllustration}
                alt="Flowing silk-inspired abstract textile illustration in warm ivory, muted wine, soft sand, and antique brass"
                width={600}
                height={800}
                className="hero__illustration"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
