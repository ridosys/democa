export type OrderSnapshot = {
  numbers: string[];
  totalPending: number;
};

export function canReceiveOrders(
  enabled: boolean,
  permissions:
    "full" | { has(permission: "ORDERS_VIEW" | "ECOMMERCE_VIEW"): boolean },
) {
  return (
    enabled &&
    (permissions === "full" ||
      (permissions.has("ECOMMERCE_VIEW") && permissions.has("ORDERS_VIEW")))
  );
}

export function orderChanges(previous: string[], current: string[]) {
  const before = new Set(previous),
    after = new Set(current);
  return {
    arrivals: current.filter((number) => !before.has(number)),
    resolved: previous.filter((number) => !after.has(number)),
  };
}
