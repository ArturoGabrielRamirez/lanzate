/**
 * Who may see a shift's closing ticket (spec §7, "Ticket de cierre"): the
 * cashier of the shift, whoever closed it, and supervisors (`isSupervisor`
 * already includes the owner, R5). A cashier sees only their own. The
 * release flag and the shift being closed are checked by the page.
 */
export function canViewCashShiftReceipt(input: {
  viewerUserId: string;
  isSupervisor: boolean;
  openedByUserId: string;
  closedByUserId: string | null;
}): boolean {
  if (input.isSupervisor) return true;
  return input.viewerUserId === input.openedByUserId || input.viewerUserId === input.closedByUserId;
}
