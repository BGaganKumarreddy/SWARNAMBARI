import { Link } from 'react-router';
import swarnambariLogoTransparent from '../../assets/swarnambari-logo-transparent.png';
import { BRAND } from '../../data/brand';
import { footerNav } from '../../data/navigation';
import {
  getConfiguredContactEmail,
  getConfiguredContactPhone,
} from '../../utils/contact';
import './Footer.css';

const footerColumns: { key: keyof typeof footerNav; title: string }[] = [
  { key: 'shop', title: 'Shop' },
  { key: 'about', title: 'About' },
  { key: 'help', title: 'Help' },
];

export function Footer() {
  const currentYear = new Date().getFullYear();
  const contactEmail = getConfiguredContactEmail();
  const contactPhone = getConfiguredContactPhone();

  return (
    <footer id="contact" className="footer" aria-label="Site footer">
      <div className="footer__inner container">
        {/* ── Brand column ─────────────────────────────────── */}
        <div className="footer__brand-col">
          <img
            src={swarnambariLogoTransparent}
            alt={BRAND.logoAlt}
            width={499}
            height={488}
            className="footer__logo"
            loading="lazy"
          />
          {(contactEmail || contactPhone) && (
            <address className="footer__contact">
              {contactEmail && (
                <p>
                  <a
                    href={`mailto:${contactEmail}`}
                    className="footer__contact-link"
                  >
                    {contactEmail}
                  </a>
                </p>
              )}
              {contactPhone && (
                <p>
                  <a href={contactPhone.href} className="footer__contact-link">
                    {contactPhone.display}
                  </a>
                </p>
              )}
            </address>
          )}
        </div>

        {/* ── Link columns ─────────────────────────────────── */}
        <nav className="footer__nav" aria-label="Footer">
          {footerColumns.map(({ key, title }) => (
            <div key={key} className="footer__col">
              <h2 className="footer__col-title">{title}</h2>
              <ul>
                {footerNav[key].map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith('/') ? (
                      <Link to={link.href} className="footer__link">
                        {link.label}
                      </Link>
                    ) : (
                      <a href={link.href} className="footer__link">
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* ── Bottom bar ───────────────────────────────────── */}
      <div className="footer__bottom container">
        <p className="footer__copy">
          &copy; {currentYear} {BRAND.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
