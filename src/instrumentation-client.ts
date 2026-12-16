export function onRouterTransitionStart(url: string) {
  window.dispatchEvent(new CustomEvent("app:navigation", { detail: url }));
}
