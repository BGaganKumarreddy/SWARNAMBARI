import storyTextileIllustration from '../../assets/story-textile.svg';
import { BRAND } from '../../data/brand';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import './Story.css';

export function Story() {
  const [innerRef, innerVisible] = useRevealOnScroll<HTMLDivElement>(
    0.16,
    '0px 0px -12% 0px',
  );

  return (
    <section
      id="story"
      className={`story ${innerVisible ? 'is-revealed' : ''}`}
      aria-label="Our story"
    >
      <div ref={innerRef} className="story__inner container">
        <div className="story__image-col">
          <div className="story__artwork-canvas">
            <img
              src={storyTextileIllustration}
              alt="Abstract layered editorial textile illustration in warm ivory, soft sand, muted wine, and antique brass"
              width={500}
              height={625}
              className="story__illustration"
              loading="lazy"
            />
          </div>
        </div>

        <div className="story__content">
          <p className="story__eyebrow">Our Story</p>
          <h2 className="story__heading">
            A drape that{' '}
            <em className="story__heading-accent">feels like you.</em>
          </h2>
          <p className="story__text">
            From everyday moments to meaningful celebrations, discover sarees
            that let you express your own sense of style. At{' '}
            {BRAND.displayName}, we want finding the right drape to feel
            personal, considered and effortless.
          </p>
          <a href="#collections" className="story__link">
            Discover {BRAND.displayName}
            <span className="story__link-arrow" aria-hidden="true">
              →
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
