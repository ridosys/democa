export const deliverySteps = ["PREPARING", "SHIPPED", "DELIVERED"] as const;

export function nextDeliveryStep(stage: string) {
  switch (stage) {
    case "CONFIRMED":
      return "PREPARING";
    case "PREPARING":
      return "SHIPPED";
    case "SHIPPED":
      return "DELIVERED";
  }
}

export function canAssign(stage: string, delivery: unknown) {
  return (
    delivery === "delivery" &&
    (stage === "PENDING" || !!nextDeliveryStep(stage))
  );
}
