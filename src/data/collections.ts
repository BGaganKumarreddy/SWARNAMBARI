export type CollectionId = 'silk' | 'cotton' | 'festive' | 'everyday';

export interface Collection {
  id: CollectionId;
  title: string;
  subtitle: string;
  href: string;
}

export const collections: Collection[] = [
  {
    id: 'silk',
    title: 'Silk Sarees',
    subtitle: 'A considered choice for celebrations and special occasions.',
    href: '/shop?category=silk',
  },
  {
    id: 'cotton',
    title: 'Cotton Sarees',
    subtitle: 'Easy elegance for everyday moments.',
    href: '/shop?category=cotton',
  },
  {
    id: 'festive',
    title: 'Festive Collection',
    subtitle: 'Sarees for the moments worth celebrating.',
    href: '/shop?category=festive',
  },
  {
    id: 'everyday',
    title: 'Everyday Sarees',
    subtitle: 'Thoughtful styles for everyday dressing.',
    href: '/shop?category=everyday',
  },
];

const collectionTitleMap: Record<CollectionId, string> = {
  silk: 'Silk Sarees',
  cotton: 'Cotton Sarees',
  festive: 'Festive Collection',
  everyday: 'Everyday Sarees',
};

export function isCollectionId(value: string): value is CollectionId {
  return value in collectionTitleMap;
}

export function getCollectionTitle(id: CollectionId): string {
  return collectionTitleMap[id];
}
