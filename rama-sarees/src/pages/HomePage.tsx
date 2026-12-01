import { Collections } from '../components/Collections/Collections';
import { Hero } from '../components/Hero/Hero';
import { ProductSection } from '../components/ProductSection/ProductSection';
import { Story } from '../components/Story/Story';
import { BRAND } from '../data/brand';
import { bestsellers, newArrivals } from '../data/products';

export function HomePage() {
  return (
    <>
      <Hero />
      <Collections />
      <ProductSection
        id="bestsellers"
        title="Bestsellers"
        description={`Selected pieces featured by ${BRAND.displayName}.`}
        products={bestsellers}
        emptyMessage="Products will appear here as they become available."
        variant="alt"
      />
      <ProductSection
        id="new-arrivals"
        title="New Arrivals"
        description={`Discover what's new at ${BRAND.displayName}.`}
        products={newArrivals}
        emptyMessage="New additions will appear here when they are available."
      />
      <Story />
    </>
  );
}
