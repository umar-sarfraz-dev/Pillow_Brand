import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Header } from "./Header";

export interface StorefrontLayoutProps {
  children: ReactNode;
}

export function StorefrontLayout({ children }: StorefrontLayoutProps) {
  return (
    <div className="storefront-layout">
      <Header />
      <div className="storefront-layout__content">{children}</div>
      <Footer />
    </div>
  );
}
