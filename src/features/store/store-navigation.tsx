"use client";

import {
  createContext,
  useContext,
  useMemo,
  useLayoutEffect,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import type { Cart } from "./shop";

type Navigation = ReturnType<typeof useRouter>;
const Navigate = createContext<Navigation | null>(null);
const Header = createContext<Dispatch<SetStateAction<ReactNode>> | null>(null);
const HasHeader = createContext(false);

function useBasketState() {
  const [cart, update] = useState<Cart>([]);
  const [wish, favorite] = useState<string[]>([]);
  return useMemo(() => ({ cart, update, wish, favorite }), [cart, wish]);
}
const Basket = createContext<ReturnType<typeof useBasketState> | null>(null);
export function useStoreBasket() {
  const preview = useBasketState();
  return useContext(Basket) ?? preview;
}

// SSR and dashboard previews render inline. On the live site React reconciles
// subsequent headers in the same layout slot, outside the changing route.
export function StoreHeader({ children }: { children: ReactNode }) {
  const publish = useContext(Header);
  const mounted = useContext(HasHeader);
  useLayoutEffect(() => {
    publish?.(children);
  }, [publish, children]);
  // The layout owns the slot. A departing route must never clear it while
  // the next route is still streaming.
  return mounted ? null : children;
}

export const useStoreNavigate = () => useContext(Navigate)?.push;
export const useStoreRefresh = () => useContext(Navigate)?.refresh;

export function StoreNavigation({ children }: { children: ReactNode }) {
  const router = useRouter();
  const basket = useBasketState();
  const [header, publish] = useState<ReactNode>(null);
  return (
    <Navigate.Provider value={router}>
      <div
        className="store-navigation"
        onClick={(event) => {
          // Next links already handled their own clicks. Keep native behaviour
          // for external links, downloads, fragments and opening new tabs.
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !(event.target instanceof Element)
          )
            return;
          const link = event.target.closest("a[href]");
          if (
            !(link instanceof HTMLAnchorElement) ||
            link.hasAttribute("download") ||
            (link.target && link.target !== "_self") ||
            link.origin !== location.origin ||
            (link.hash &&
              link.pathname === location.pathname &&
              link.search === location.search) ||
            link.pathname.startsWith("//") ||
            !["http:", "https:"].includes(link.protocol)
          )
            return;
          event.preventDefault();
          router.push(link.pathname + link.search + link.hash);
        }}
      >
        <Header.Provider value={publish}>
          {header}
          <HasHeader.Provider value={!!header}>
            <Basket.Provider value={basket}>{children}</Basket.Provider>
          </HasHeader.Provider>
        </Header.Provider>
      </div>
    </Navigate.Provider>
  );
}
