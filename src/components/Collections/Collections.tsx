import { Link } from 'react-router';
import silkArtwork from '../../assets/collection-silk.svg';
import cottonArtwork from '../../assets/collection-cotton.svg';
import festiveArtwork from '../../assets/collection-festive.svg';
import everydayArtwork from '../../assets/collection-everyday.svg';
import { collections, type CollectionId } from '../../data/collections';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import './Collections.css';

const collectionArtworks: Record<
  CollectionId,
  { src: string; alt: string; width: number; height: number }
> = {
  silk: {
    src: silkArtwork,
    alt: 'Abstract silk-inspired textile illustration with layered wine and ivory folds and fine brass linework',
    width: 400,
    height: 500,
  },
  cotton: {
    src: cottonArtwork,
    alt: 'Minimal geometric textile illustration in warm ivory and soft sand with crisp woven line accents',
    width: 360,
    height: 480,
  },
  festive: {
    src: festiveArtwork,
    alt: 'Celebratory abstract textile composition featuring a muted wine backdrop, ivory arch, and brass motifs',
    width: 400,
    height: 500,
  },
  everyday: {
    src: everydayArtwork,
    alt: 'Calm organic textile wave illustration in soft sand and ivory with restrained wine and brass threads',
    width: 360,
    height: 480,
  },
};

export function Collections() {
  const [gridRef, gridVisible] = useRevealOnScroll<HTMLDivElement>(
    0.12,
    '0px 0px -12% 0px',
  );

  return (
    <section
      id="collections"
      className="collections"
      aria-label="Shop by collection"
    >
      <div className="collections__inner container">
        <header className="collections__header">
          <div className="collections__heading-group">
            <p className="collections__eyebrow">Curated Edits</p>
            <h2 className="collections__title">Our Collections</h2>
          </div>
          <p className="collections__intro">
            Each collection is a curated expression of India's textile heritage,
            reimagined for the contemporary woman.
          </p>
        </header>

        <div
          ref={gridRef}
          className={`collections__grid ${gridVisible ? 'is-revealed' : ''}`}
        >
          {collections.map((col, i) => {
            const artwork = collectionArtworks[col.id];
            return (
              <Link
                key={col.id}
                to={col.href}
                className="collections__card"
                style={{ '--reveal-delay': `${i * 100}ms` } as React.CSSProperties}
              >
                <div className="collections__card-image">
                  <img
                    src={artwork.src}
                    alt={artwork.alt}
                    width={artwork.width}
                    height={artwork.height}
                    className="collections__card-img"
                    loading="lazy"
                  />
                </div>
                <div className="collections__card-body">
                  <h3 className="collections__card-title">{col.title}</h3>
                  <p className="collections__card-subtitle">{col.subtitle}</p>
                  <span className="collections__card-action" aria-hidden="true">
                    Explore →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
