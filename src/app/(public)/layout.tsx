import StoreLoading from "./store-loading";
import { StoreNavigation } from "@/features/store/store-navigation";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { liveStore } from "@/features/store/service";
import { templates } from "@/features/store/config";
import { tokens } from "@/features/store/presentation";
import "./states.css";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Share the request-cached configuration with metadata and the page.
  // Let the page boundary handle a failed read using neutral fallback colors.
  const store = await liveStore().catch(() => null);
  const colors = store && tokens(store.colors);
  const theme = store?.template ?? "modern";
  return (
    <div
      className="shop-shell"
      data-store={theme}
      style={
        colors
          ? ({
              "--shop-bg": colors.background,
              "--shop-text": colors.text,
              "--shop-action": colors.button,
              "--shop-ink": colors.buttonText,
              "--shop-radius": store?.sizes.radius + "px",
              "--shop-cols": store?.sizes.desktop ?? templates[theme].columns,
            } as CSSProperties)
          : undefined
      }
    >
      <StoreNavigation>
        {/* A stable boundary retains the visible storefront during route transitions. */}
        <Suspense fallback={<StoreLoading />}>{children}</Suspense>
      </StoreNavigation>
    </div>
  );
}
