import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { BRAND } from '../../data/brand';
import { navLinks } from '../../data/navigation';
import { CartBadge } from '../CartBadge/CartBadge';
import './Header.css';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const { pathname, hash } = useLocation();

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const handleNavClick = useCallback(
    (href: string) => {
      closeMenu();
      if (href.startsWith('/#') && pathname === '/' && hash === href.slice(1)) {
        document.getElementById(href.slice(2))?.scrollIntoView();
      }
    },
    [closeMenu, pathname, hash],
  );

  useEffect(() => {
    if (!menuOpen) return;

    // ── 1. Preserve and restore body overflow ──────────────────────────────
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // ── 2. Make background siblings inert (keyboard + AT focus prevention) ─
    //       Record which elements were already inert so we only remove what
    //       we added — never blindly strip a pre-existing inert attribute.
    const background = Array.from(
      document.querySelectorAll<HTMLElement>('main, footer'),
    );
    const wasAlreadyInert = background.map((el) => el.hasAttribute('inert'));
    background.forEach((el, i) => {
      if (!wasAlreadyInert[i]) el.setAttribute('inert', '');
    });

    // ── 3. Focus the first nav link once the overlay transition completes ──
    //       The nav transitions opacity (400ms = --duration-normal).
    //       We listen for transitionend on the nav element and filter to
    //       the opacity property so we fire exactly once at the right moment.
    //       A 450ms safety timeout fires if transitionend never arrives
    //       (e.g. element detached, browser anomaly).
    //       prefers-reduced-motion collapses transition-duration to 0.01ms,
    //       so transitionend still fires — just almost immediately.
    let didFocus = false;
    const focusFirstLink = () => {
      if (didFocus) return;
      didFocus = true;
      navRef.current?.querySelector<HTMLElement>('a')?.focus();
    };

    const nav = navRef.current;
    const handleTransitionEnd = (e: TransitionEvent) => {
      if (e.target === navRef.current && e.propertyName === 'opacity') focusFirstLink();
    };
    nav?.addEventListener('transitionend', handleTransitionEnd);
    const focusFallback = window.setTimeout(focusFirstLink, 450);

    // ── 4. Auto-close when viewport grows past the mobile breakpoint ───────
    const mql = window.matchMedia('(min-width: 769px)');
    const handleBreakpoint = (e: MediaQueryListEvent) => {
      if (e.matches) closeMenu();
    };
    mql.addEventListener('change', handleBreakpoint);

    // ── 5. Escape → close menu and return focus to the toggle button ───────
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    // ── Cleanup: remove all listeners, timers and temporary DOM mutations ──
    return () => {
      clearTimeout(focusFallback);
      nav?.removeEventListener('transitionend', handleTransitionEnd);
      document.removeEventListener('keydown', handleKeyDown);
      mql.removeEventListener('change', handleBreakpoint);
      // Only remove inert from elements that were not already inert before
      // this menu session began.
      background.forEach((el, i) => {
        if (!wasAlreadyInert[i]) el.removeAttribute('inert');
      });
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen, closeMenu]);

  return (
    <header className="header">
      <div className="header__inner container">
        <Link
          to="/"
          className="header__brand"
          aria-label={`${BRAND.name} — Home`}
          onClick={closeMenu}
        >
          <img
            src="/favicon.png"
            alt=""
            width={38}
            height={38}
            className="header__emblem"
            aria-hidden="true"
          />
          <span className="header__wordmark">{BRAND.name}</span>
        </Link>

        <nav
          id="primary-nav"
          ref={navRef}
          className={`header__nav ${menuOpen ? 'is-open' : ''}`}
          aria-label="Primary"
        >
          <ul className="header__nav-list">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link
                  to={link.href}
                  className="header__nav-link"
                  onClick={() => handleNavClick(link.href)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="header__actions">
          <CartBadge onNavigate={closeMenu} />
          <button
            ref={toggleRef}
            type="button"
            className={`header__menu-toggle ${menuOpen ? 'is-open' : ''}`}
            aria-expanded={menuOpen}
            aria-controls="primary-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span className="header__menu-bar" />
            <span className="header__menu-bar" />
          </button>
        </div>
      </div>
    </header>
  );
}
