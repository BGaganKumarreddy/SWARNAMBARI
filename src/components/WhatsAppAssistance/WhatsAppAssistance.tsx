import { useId } from 'react';
import {
  buildGeneralWhatsAppMessage,
  buildVideoViewingMessage,
  buildWhatsAppUrl,
  isWhatsAppConfigured,
} from '../../utils/whatsapp';
import './WhatsAppAssistance.css';

interface WhatsAppAssistanceProps {
  productName: string;
  sku?: string;
  productPath?: string;
}

export function WhatsAppAssistance({
  productName,
  sku,
  productPath,
}: WhatsAppAssistanceProps) {
  const configured = isWhatsAppConfigured();
  const statusNoteId = useId();

  const videoViewingUrl = buildWhatsAppUrl(
    buildVideoViewingMessage({ name: productName, sku, productPath }),
  );
  const generalUrl = buildWhatsAppUrl(buildGeneralWhatsAppMessage());

  return (
    <div className="wa-assist" aria-label="Personal shopping assistance">
      <div className="wa-assist__card">
        <p className="wa-assist__eyebrow">Personal Shopping Concierge</p>
        <h2 className="wa-assist__title">Request a Video Viewing</h2>
        <p className="wa-assist__copy">
          Want a closer look? Connect with our team and request a video viewing
          of this saree.
        </p>

        {configured && videoViewingUrl ? (
          <a
            href={videoViewingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="wa-assist__btn wa-assist__btn--primary"
          >
            Request a Video Viewing
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="wa-assist__btn wa-assist__btn--primary"
            aria-describedby={statusNoteId}
          >
            Request a Video Viewing
          </button>
        )}

        <p className="wa-assist__process">
          Opens WhatsApp with your saree details so you can review and send the
          message. Our team confirms availability and coordinates the WhatsApp
          video call.
        </p>
      </div>

      <div className="wa-assist__general">
        {configured && generalUrl ? (
          <a
            href={generalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="wa-assist__btn wa-assist__btn--secondary"
          >
            Need help choosing? Chat with us.
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="wa-assist__btn wa-assist__btn--secondary"
            aria-describedby={statusNoteId}
          >
            Need help choosing? Chat with us.
          </button>
        )}

        {!configured && (
          <p id={statusNoteId} className="wa-assist__unconfigured">
            WhatsApp assistance will be enabled once our official store WhatsApp
            number is configured.
          </p>
        )}
      </div>
    </div>
  );
}
