export const platformFeePercent = 10;

export function checkoutAmount(price: number) {
  const cents = Math.round(price * 100);
  return Number.isSafeInteger(cents) && cents >= 50 && cents <= 99_999_999 ? cents : null;
}

export function platformFeeCents(amount: number) {
  return Math.round(amount * platformFeePercent / 100);
}
