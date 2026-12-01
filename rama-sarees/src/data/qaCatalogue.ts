import type { Product } from './products';

/**
 * Development-only sample fixtures used exclusively when `import.meta.env.DEV`
 * is true and `?preview=qa` is active. Never treat as real inventory.
 */
export const qaCatalogue: Product[] = [
  {
    id: 'qa-silk-wine',
    sku: 'QA-RS-001',
    name: 'QA Silk Wine',
    category: 'silk',
    price: 4500,
    imageUrl: '/dev/qa-products/qa-silk-wine.svg',
    images: [
      {
        url: '/dev/qa-products/qa-silk-wine.svg',
        alt: 'QA Silk Wine — development sample full drape illustration',
        label: 'Full Drape (QA)',
      },
      {
        url: '/dev/qa-products/qa-silk-wine-pallu.svg',
        alt: 'QA Silk Wine — development sample pallu illustration',
        label: 'Pallu Detail (QA)',
      },
      {
        url: '/dev/qa-products/qa-silk-wine-border.svg',
        alt: 'QA Silk Wine — development sample border illustration',
        label: 'Border Detail (QA)',
      },
    ],
    colour: 'Wine',
    fabric: 'Silk',
    occasion: 'Wedding',
    inStock: true,
    publishedAt: '2026-11-10',
    description:
      'Development QA sample fixture for testing the multi-image gallery, specifications layout, and video viewing request flow.',
    sareeLength: '5.5 metres (QA sample)',
    blousePiece: '0.8 metres unstitched (QA sample)',
    designDetails: 'Geometric zari-inspired border illustration (QA sample)',
    careInstructions: 'Dry clean only (QA sample)',
    additionalSpecifications: [
      { label: 'Fixture Type', value: 'Development QA Sample' },
    ],
  },
  {
    id: 'qa-cotton-ivory',
    sku: 'QA-RS-002',
    name: 'QA Cotton Ivory',
    category: 'cotton',
    price: 1800,
    imageUrl: '/dev/qa-products/qa-cotton-ivory.svg',
    colour: 'Ivory',
    fabric: 'Cotton',
    occasion: 'Everyday',
    inStock: true,
    publishedAt: '2026-11-15',
    description:
      'Development QA sample fixture for testing single-image presentation and cotton category filtering.',
    sareeLength: '5.5 metres (QA sample)',
    blousePiece: '0.8 metres unstitched (QA sample)',
    careInstructions: 'Gentle wash separately (QA sample)',
  },
  {
    id: 'qa-festive-green',
    sku: 'QA-RS-003',
    name: 'QA Festive Green',
    category: 'festive',
    price: 8500,
    imageUrl: '/dev/qa-products/qa-festive-green.svg',
    colour: 'Green',
    fabric: 'Silk',
    occasion: 'Festive',
    inStock: false,
    publishedAt: '2026-11-20',
    description:
      'Development QA sample fixture for testing out-of-stock availability presentation and disabled purchase actions.',
    sareeLength: '5.5 metres (QA sample)',
    careInstructions: 'Dry clean only (QA sample)',
  },
  {
    id: 'qa-everyday-blue',
    sku: 'QA-RS-004',
    name: 'QA Everyday Blue',
    category: 'everyday',
    price: 2500,
    imageUrl: '/dev/qa-products/qa-everyday-blue.svg',
    colour: 'Blue',
    fabric: 'Cotton',
    occasion: 'Work',
    inStock: true,
    publishedAt: '2026-11-25',
    description:
      'Development QA sample fixture for testing everyday category navigation and optional specification omission.',
  },
];
