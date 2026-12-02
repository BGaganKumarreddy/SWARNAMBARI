import { useEffect } from 'react';
import { Outlet, Route, Routes, useLocation } from 'react-router';
import { AnnouncementBar } from './components/AnnouncementBar/AnnouncementBar';
import { Footer } from './components/Footer/Footer';
import { Header } from './components/Header/Header';
import { CartProvider } from './context/CartContext';
import { CartPage } from './pages/CartPage/CartPage';
import { CataloguePage } from './pages/CataloguePage/CataloguePage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage/NotFoundPage';
import { ProductDetailPage } from './pages/ProductDetailPage/ProductDetailPage';

function RootLayout() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const rafId = requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView();
      });
      return () => cancelAnimationFrame(rafId);
    }

    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <AnnouncementBar />
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

function App() {
  return (
    <CartProvider>
      <Routes>
        <Route element={<RootLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/shop" element={<CataloguePage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </CartProvider>
  );
}

export default App;
