import { BRAND } from '../../data/brand';
import './AnnouncementBar.css';

export function AnnouncementBar() {
  return (
    <div className="announcement-bar" role="region" aria-label="Store announcement">
      <p className="announcement-bar__text">{BRAND.announcement}</p>
    </div>
  );
}
