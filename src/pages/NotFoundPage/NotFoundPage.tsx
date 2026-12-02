import { Link } from 'react-router';
import './NotFoundPage.css';

export function NotFoundPage() {
  return (
    <section className="not-found" aria-labelledby="not-found-heading">
      <div className="not-found__inner container">
        <p className="not-found__eyebrow">Page Not Found</p>
        <h1 id="not-found-heading" className="not-found__heading">
          This page could not be found
        </h1>
        <p className="not-found__text">
          The page you are looking for may have moved or is no longer available.
        </p>
        <div className="not-found__actions">
          <Link to="/" className="not-found__btn not-found__btn--primary">
            Return Home
          </Link>
          <Link to="/shop" className="not-found__btn not-found__btn--secondary">
            Visit Shop
          </Link>
        </div>
      </div>
    </section>
  );
}
