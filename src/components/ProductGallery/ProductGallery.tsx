import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProductImage } from '../../data/products';
import './ProductGallery.css';

interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
  placeholderLabel: string;
}

const HOVER_ZOOM_FACTOR = 2.75;
const LIGHTBOX_MIN_SCALE = 1;
const LIGHTBOX_MAX_SCALE = 4;
const LIGHTBOX_STEP = 0.75;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Computes the actual rendered rectangle of an `object-fit: contain` image
 * inside its container element, accounting for letterboxing/pillarboxing.
 */
function getContainedImageBox(
  containerWidth: number,
  containerHeight: number,
  naturalWidth: number,
  naturalHeight: number,
) {
  if (
    containerWidth <= 0 ||
    containerHeight <= 0 ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    return null;
  }

  const containerRatio = containerWidth / containerHeight;
  const imageRatio = naturalWidth / naturalHeight;

  if (imageRatio > containerRatio) {
    const width = containerWidth;
    const height = containerWidth / imageRatio;
    return {
      offsetX: 0,
      offsetY: (containerHeight - height) / 2,
      width,
      height,
    };
  }

  const height = containerHeight;
  const width = containerHeight * imageRatio;
  return {
    offsetX: (containerWidth - width) / 2,
    offsetY: 0,
    width,
    height,
  };
}

function getPointerDistance(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function ProductGallery({
  images,
  productName,
  placeholderLabel,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [erroredUrls, setErroredUrls] = useState<Record<string, true>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hoverCapable, setHoverCapable] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
      : false,
  );
  const [lightboxScaleState, setLightboxScaleState] = useState(1);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const zoomTriggerRef = useRef<HTMLButtonElement>(null);
  const mainImgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const zoomPanelRef = useRef<HTMLDivElement>(null);
  const zoomImgRef = useRef<HTMLImageElement>(null);
  const lightboxCloseRef = useRef<HTMLButtonElement>(null);
  const lightboxViewportRef = useRef<HTMLDivElement>(null);
  const lightboxImgRef = useRef<HTMLImageElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);

  // Imperative refs for pan/pinch zoom inside the lightbox (avoids re-render per frame)
  const lightboxTransformRef = useRef({ scale: 1, x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map(),
  );
  const pinchStartRef = useRef<{ distance: number; scale: number } | null>(
    null,
  );
  const lastTapTimeRef = useRef(0);

  const count = images.length;
  const safeIndex = count > 0 ? Math.min(activeIndex, count - 1) : 0;
  const current = count > 0 ? images[safeIndex] : undefined;
  const currentHasError = current ? Boolean(erroredUrls[current.url]) : false;
  const canZoom = Boolean(current) && !currentHasError;

  const applyLightboxTransform = useCallback(
    (nextScale: number, nextX: number, nextY: number) => {
      const clampedScale = clamp(
        nextScale,
        LIGHTBOX_MIN_SCALE,
        LIGHTBOX_MAX_SCALE,
      );
      let clampedX = 0;
      let clampedY = 0;

      if (clampedScale > 1.01) {
        const viewport = lightboxViewportRef.current;
        const img = lightboxImgRef.current;
        if (viewport && img) {
          const vpRect = viewport.getBoundingClientRect();
          const maxX = Math.max(
            0,
            (img.offsetWidth * clampedScale - vpRect.width) / 2,
          );
          const maxY = Math.max(
            0,
            (img.offsetHeight * clampedScale - vpRect.height) / 2,
          );
          clampedX = clamp(nextX, -maxX, maxX);
          clampedY = clamp(nextY, -maxY, maxY);
        }
      }

      lightboxTransformRef.current = {
        scale: clampedScale,
        x: clampedX,
        y: clampedY,
      };

      if (lightboxImgRef.current) {
        lightboxImgRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0) scale(${clampedScale})`;
      }

      setLightboxScaleState((prev) =>
        Math.abs(prev - clampedScale) > 0.01 ? clampedScale : prev,
      );
    },
    [],
  );

  const resetLightboxZoom = useCallback(() => {
    activePointersRef.current.clear();
    pinchStartRef.current = null;
    applyLightboxTransform(1, 0, 0);
  }, [applyLightboxTransform]);

  const markError = useCallback((url: string) => {
    setErroredUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  }, []);

  const showPrev = useCallback(() => {
    if (count <= 1) return;
    resetLightboxZoom();
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count, resetLightboxZoom]);

  const showNext = useCallback(() => {
    if (count <= 1) return;
    resetLightboxZoom();
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count, resetLightboxZoom]);

  const hideHoverMagnifier = useCallback(() => {
    if (lensRef.current) {
      lensRef.current.style.opacity = '0';
      lensRef.current.style.visibility = 'hidden';
    }
    if (zoomPanelRef.current) {
      zoomPanelRef.current.style.opacity = '0';
      zoomPanelRef.current.style.visibility = 'hidden';
    }
  }, []);

  const openLightbox = () => {
    if (!canZoom) return;
    hideHoverMagnifier();
    setLightboxOpen(true);
  };

  const closeLightbox = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const handleDialogClose = useCallback(() => {
    resetLightboxZoom();
    setLightboxOpen(false);
    zoomTriggerRef.current?.focus({ preventScroll: true });
  }, [resetLightboxZoom]);

  // Track pointer hover capability dynamically (e.g. hybrid tablet/laptops)
  useEffect(() => {
    const mql = window.matchMedia('(hover: hover) and (pointer: fine)');
    const handleChange = (e: MediaQueryListEvent) => {
      setHoverCapable(e.matches);
      if (!e.matches) hideHoverMagnifier();
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, [hideHoverMagnifier]);

  // Desktop hover magnifier: update lens & zoom panel transforms via DOM refs
  const updateHoverMagnifier = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      const img = mainImgRef.current;
      const lens = lensRef.current;
      const panel = zoomPanelRef.current;
      const zoomImg = zoomImgRef.current;
      if (!stage || !img || !lens || !panel || !zoomImg) return;

      const stageRect = stage.getBoundingClientRect();
      const box = getContainedImageBox(
        stageRect.width,
        stageRect.height,
        img.naturalWidth,
        img.naturalHeight,
      );
      if (!box) {
        hideHoverMagnifier();
        return;
      }

      const pointerX = clientX - stageRect.left - box.offsetX;
      const pointerY = clientY - stageRect.top - box.offsetY;

      // Hide lens/panel when cursor is over empty letterbox margins
      if (
        pointerX < 0 ||
        pointerX > box.width ||
        pointerY < 0 ||
        pointerY > box.height
      ) {
        hideHoverMagnifier();
        return;
      }

      const margin = 16;
      const headerOffset = 72;
      const availRight = window.innerWidth - (stageRect.right + margin) - margin;

      if (availRight < 240) {
        hideHoverMagnifier();
        return;
      }

      const panelW = Math.min(540, availRight);
      const panelH = Math.min(
        stageRect.height,
        window.innerHeight - headerOffset - margin,
      );
      const panelTop = clamp(
        stageRect.top,
        headerOffset,
        Math.max(headerOffset, window.innerHeight - panelH - margin),
      );
      const panelLeft = stageRect.right + margin;

      const lensW = Math.min(box.width, panelW / HOVER_ZOOM_FACTOR);
      const lensH = Math.min(box.height, panelH / HOVER_ZOOM_FACTOR);

      const lensX = clamp(
        pointerX - lensW / 2,
        0,
        Math.max(0, box.width - lensW),
      );
      const lensY = clamp(
        pointerY - lensH / 2,
        0,
        Math.max(0, box.height - lensH),
      );

      lens.style.visibility = 'visible';
      lens.style.opacity = '1';
      lens.style.width = `${lensW}px`;
      lens.style.height = `${lensH}px`;
      lens.style.transform = `translate3d(${box.offsetX + lensX}px, ${box.offsetY + lensY}px, 0)`;

      panel.style.visibility = 'visible';
      panel.style.opacity = '1';
      panel.style.left = `${panelLeft}px`;
      panel.style.top = `${panelTop}px`;
      panel.style.width = `${panelW}px`;
      panel.style.height = `${panelH}px`;

      zoomImg.style.width = `${box.width * HOVER_ZOOM_FACTOR}px`;
      zoomImg.style.height = `${box.height * HOVER_ZOOM_FACTOR}px`;
      zoomImg.style.transform = `translate3d(${-lensX * HOVER_ZOOM_FACTOR}px, ${-lensY * HOVER_ZOOM_FACTOR}px, 0)`;
    },
    [hideHoverMagnifier],
  );

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hoverCapable || !canZoom || e.pointerType !== 'mouse') return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('.product-gallery__arrow')) {
      hideHoverMagnifier();
      return;
    }

    updateHoverMagnifier(e.clientX, e.clientY);
  };

  const handleStagePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    hideHoverMagnifier();
  };

  // Open native modal dialog after lightbox children render, manage scroll lock & arrows
  useEffect(() => {
    if (!lightboxOpen) return;

    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      lightboxCloseRef.current?.focus({ preventScroll: true });
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (count <= 1) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableTarget(e.target)) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        showPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        showNext();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen, count, showNext, showPrev]);

  // Keep active thumbnail visible within horizontal strip without scrolling the page
  useEffect(() => {
    const strip = thumbsRef.current;
    if (!strip || count <= 1) return;

    const activeThumb = strip.children[safeIndex] as HTMLElement | undefined;
    if (!activeThumb) return;

    const thumbLeft = activeThumb.offsetLeft;
    const thumbRight = thumbLeft + activeThumb.offsetWidth;
    const viewLeft = strip.scrollLeft;
    const viewRight = viewLeft + strip.clientWidth;

    if (thumbLeft < viewLeft || thumbRight > viewRight) {
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      const targetLeft =
        thumbLeft - (strip.clientWidth - activeThumb.offsetWidth) / 2;
      strip.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [safeIndex, count]);

  const handleGalleryKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1 || lightboxOpen) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (isEditableTarget(e.target)) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showNext();
    }
  };

  // Lightbox pointer handlers (pinch-to-zoom, pan when enlarged, double-tap toggle)
  const handleLightboxPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    if ((e.target as HTMLElement | null)?.closest('button')) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
    });

    if (activePointersRef.current.size === 2) {
      const [p1, p2] = Array.from(activePointersRef.current.values());
      pinchStartRef.current = {
        distance: getPointerDistance(p1, p2),
        scale: lightboxTransformRef.current.scale,
      };
      return;
    }

    if (activePointersRef.current.size === 1 && e.pointerType === 'touch') {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        lastTapTimeRef.current = 0;
        if (lightboxTransformRef.current.scale > 1.01) {
          resetLightboxZoom();
        } else {
          applyLightboxTransform(2.25, 0, 0);
        }
      } else {
        lastTapTimeRef.current = now;
      }
    }
  };

  const handleLightboxPointerMove = (
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    const pointers = activePointersRef.current;
    const prev = pointers.get(e.pointerId);
    if (!prev) return;

    const next = { x: e.clientX, y: e.clientY };

    if (pointers.size === 2 && pinchStartRef.current) {
      pointers.set(e.pointerId, next);
      const [p1, p2] = Array.from(pointers.values());
      const dist = getPointerDistance(p1, p2);
      if (pinchStartRef.current.distance > 0) {
        const nextScale =
          pinchStartRef.current.scale * (dist / pinchStartRef.current.distance);
        applyLightboxTransform(
          nextScale,
          lightboxTransformRef.current.x,
          lightboxTransformRef.current.y,
        );
      }
      return;
    }

    if (pointers.size === 1 && lightboxTransformRef.current.scale > 1.01) {
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      pointers.set(e.pointerId, next);
      applyLightboxTransform(
        lightboxTransformRef.current.scale,
        lightboxTransformRef.current.x + dx,
        lightboxTransformRef.current.y + dy,
      );
    } else {
      pointers.set(e.pointerId, next);
    }
  };

  const handleLightboxPointerUpOrCancel = (
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleLightboxWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!lightboxOpen || currentHasError) return;
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.35 : -0.35;
      applyLightboxTransform(
        lightboxTransformRef.current.scale + delta,
        lightboxTransformRef.current.x,
        lightboxTransformRef.current.y,
      );
    }
  };

  const isLightboxZoomed = lightboxScaleState > 1.01;

  return (
    <div
      className="product-gallery"
      role="region"
      aria-label={`${productName} image gallery`}
      onKeyDown={handleGalleryKeyDown}
    >
      <div
        ref={stageRef}
        className="product-gallery__stage"
        onPointerMove={handleStagePointerMove}
        onPointerLeave={handleStagePointerLeave}
      >
        {canZoom && current ? (
          <button
            ref={zoomTriggerRef}
            type="button"
            className="product-gallery__zoom-btn"
            aria-label={`Enlarge ${current.alt ?? productName}`}
            onClick={openLightbox}
          >
            <img
              key={current.url}
              ref={mainImgRef}
              src={current.url}
              alt={current.alt ?? productName}
              className="product-gallery__main-img"
              onError={() => markError(current.url)}
            />
            <span className="product-gallery__zoom-hint" aria-hidden="true">
              {hoverCapable ? 'Hover or click to zoom' : 'Tap to zoom'}
            </span>
          </button>
        ) : (
          <div
            className="product-gallery__placeholder"
            role="img"
            aria-label={`${productName} — photography coming soon`}
          >
            <span className="product-gallery__placeholder-label">
              {placeholderLabel}
            </span>
          </div>
        )}

        {hoverCapable && canZoom && (
          <div
            ref={lensRef}
            className="product-gallery__lens"
            aria-hidden="true"
          />
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              className="product-gallery__arrow product-gallery__arrow--prev"
              aria-label="Previous image"
              onClick={showPrev}
            >
              ‹
            </button>
            <button
              type="button"
              className="product-gallery__arrow product-gallery__arrow--next"
              aria-label="Next image"
              onClick={showNext}
            >
              ›
            </button>
          </>
        )}
      </div>

      {hoverCapable && canZoom && current && (
        <div
          ref={zoomPanelRef}
          className="product-gallery__zoom-panel"
          aria-hidden="true"
        >
          <img
            ref={zoomImgRef}
            src={current.url}
            alt=""
            className="product-gallery__zoom-panel-img"
          />
        </div>
      )}

      {count > 1 && (
        <div
          ref={thumbsRef}
          className="product-gallery__thumbs"
          role="group"
          aria-label="Product image views"
        >
          {images.map((img, index) => {
            const isActive = index === safeIndex;
            const thumbFailed = Boolean(erroredUrls[img.url]);
            const viewLabel = img.label ?? `View ${index + 1}`;

            return (
              <button
                key={img.url}
                type="button"
                className={`product-gallery__thumb ${isActive ? 'is-active' : ''}`}
                aria-label={`${viewLabel} (${index + 1} of ${count})`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => {
                  resetLightboxZoom();
                  setActiveIndex(index);
                }}
              >
                {thumbFailed ? (
                  <span className="product-gallery__thumb-fallback">
                    {index + 1}
                  </span>
                ) : (
                  <img
                    src={img.url}
                    alt=""
                    className="product-gallery__thumb-img"
                    onError={() => markError(img.url)}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Accessible Image Lightbox (<dialog>) ───────────────── */}
      <dialog
        ref={dialogRef}
        className="product-gallery__lightbox"
        aria-label={`${productName} enlarged image view`}
        onClose={handleDialogClose}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeLightbox();
        }}
      >
        {lightboxOpen && current && (
          <div className="product-gallery__lightbox-inner">
            <div className="product-gallery__lightbox-bar">
              <p className="product-gallery__lightbox-caption">
                {current.label ?? productName}
                {count > 1 ? ` · ${safeIndex + 1} / ${count}` : ''}
              </p>

              <div className="product-gallery__lightbox-actions">
                {!currentHasError && (
                  <>
                    <button
                      type="button"
                      className="product-gallery__lightbox-tool"
                      aria-label="Zoom out"
                      disabled={lightboxScaleState <= LIGHTBOX_MIN_SCALE + 0.01}
                      onClick={() =>
                        applyLightboxTransform(
                          lightboxTransformRef.current.scale - LIGHTBOX_STEP,
                          lightboxTransformRef.current.x,
                          lightboxTransformRef.current.y,
                        )
                      }
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="product-gallery__lightbox-tool product-gallery__lightbox-tool--reset"
                      aria-label="Reset zoom"
                      disabled={!isLightboxZoomed}
                      onClick={resetLightboxZoom}
                    >
                      {isLightboxZoomed
                        ? `${Math.round(lightboxScaleState * 100)}% · Reset`
                        : '100%'}
                    </button>
                    <button
                      type="button"
                      className="product-gallery__lightbox-tool"
                      aria-label="Zoom in"
                      disabled={lightboxScaleState >= LIGHTBOX_MAX_SCALE - 0.01}
                      onClick={() =>
                        applyLightboxTransform(
                          lightboxTransformRef.current.scale + LIGHTBOX_STEP,
                          lightboxTransformRef.current.x,
                          lightboxTransformRef.current.y,
                        )
                      }
                    >
                      +
                    </button>
                  </>
                )}
                <button
                  ref={lightboxCloseRef}
                  type="button"
                  className="product-gallery__lightbox-close"
                  aria-label="Close image preview"
                  onClick={closeLightbox}
                >
                  ×
                </button>
              </div>
            </div>

            <div
              ref={lightboxViewportRef}
              className={`product-gallery__lightbox-stage ${isLightboxZoomed ? 'is-zoomed' : ''}`}
              onPointerDown={handleLightboxPointerDown}
              onPointerMove={handleLightboxPointerMove}
              onPointerUp={handleLightboxPointerUpOrCancel}
              onPointerCancel={handleLightboxPointerUpOrCancel}
              onWheel={handleLightboxWheel}
              onDoubleClick={() => {
                if (currentHasError) return;
                if (lightboxTransformRef.current.scale > 1.01) {
                  resetLightboxZoom();
                } else {
                  applyLightboxTransform(2.25, 0, 0);
                }
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget && !isLightboxZoomed) {
                  closeLightbox();
                }
              }}
            >
              {count > 1 && (
                <button
                  type="button"
                  className="product-gallery__arrow product-gallery__arrow--prev product-gallery__arrow--lightbox"
                  aria-label="Previous image"
                  onClick={showPrev}
                >
                  ‹
                </button>
              )}

              {currentHasError ? (
                <div
                  className="product-gallery__placeholder product-gallery__placeholder--lightbox"
                  role="img"
                  aria-label={`${productName} — image unavailable`}
                >
                  <span className="product-gallery__placeholder-label">
                    {placeholderLabel}
                  </span>
                </div>
              ) : (
                <img
                  ref={lightboxImgRef}
                  src={current.url}
                  alt={current.alt ?? productName}
                  draggable={false}
                  className="product-gallery__lightbox-img"
                  onError={() => markError(current.url)}
                />
              )}

              {count > 1 && (
                <button
                  type="button"
                  className="product-gallery__arrow product-gallery__arrow--next product-gallery__arrow--lightbox"
                  aria-label="Next image"
                  onClick={showNext}
                >
                  ›
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
