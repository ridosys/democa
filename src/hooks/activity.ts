// Concurrent work shares one indicator. Each owner releases only its own task.
const subscribers = new Set<() => void>();
let pending = 0;
let visible = false;
let delay: ReturnType<typeof setTimeout> | undefined;

export function subscribeActivity(listener: () => void) {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

export function hasActivity() {
  return visible;
}

function show(next: boolean) {
  if (visible === next) return;
  visible = next;
  subscribers.forEach((notify) => notify());
}

export function beginActivity() {
  if (++pending === 1) delay = setTimeout(() => show(true), 150);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--pending === 0) {
      clearTimeout(delay);
      show(false);
    }
  };
}

export function navigateDocument(href: string) {
  window.dispatchEvent(new CustomEvent("app:navigation", { detail: href }));
  location.assign(href);
}
