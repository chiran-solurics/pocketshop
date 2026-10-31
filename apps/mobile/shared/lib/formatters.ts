const lkr = new Intl.NumberFormat('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Money is kept as a number of rupees with 2 decimals, e.g. 1250.5 -> "Rs 1,250.50".
export function formatLKR(amount: number): string {
  return `Rs ${lkr.format(amount)}`;
}

// Quantities can be fractional (kg, litres), up to 3 decimals.
export function formatQty(quantity: number, unit = ''): string {
  const text = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(3).replace(/0+$/, '');
  return unit ? `${text} ${unit}` : text;
}
