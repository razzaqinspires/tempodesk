export type InvoiceLineInput = { quantity: number; unitPrice: number };
export function calculateLineTotal(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Quantity must be positive.');
  if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) throw new Error('Unit price must be a non-negative integer.');
  const lineTotal = Math.round(quantity * unitPrice);
  if (!Number.isSafeInteger(lineTotal)) throw new Error('Line total exceeds the safe integer range.');
  return lineTotal;
}
export function calculateInvoiceTotal(lines: InvoiceLineInput[]): number {
  if (lines.length === 0) throw new Error('At least one invoice line is required.');
  const total = lines.reduce((sum, line) => sum + calculateLineTotal(line.quantity, line.unitPrice), 0);
  if (!Number.isSafeInteger(total)) throw new Error('Invoice total exceeds the safe integer range.');
  return total;
}
export function getOutstandingBalance(totalAmount: number, paidAmount: number): number {
  if (!Number.isSafeInteger(totalAmount) || !Number.isSafeInteger(paidAmount) || totalAmount < 0 || paidAmount < 0) throw new Error('Amounts must be non-negative safe integers.');
  return Math.max(0, totalAmount - paidAmount);
}
