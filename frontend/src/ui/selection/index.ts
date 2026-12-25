/**
 * Selection and bulk actions (§4.10, UX-007): one selection model for every list of similar
 * things, the floating bulk bar, the runner that loops over per-item endpoints (D-8), the result
 * dialog and the one dialog for bulk deletes. Every part is shown on /dev/ui.
 */
export { useSelection } from "./useSelection";
export type { ClickModifiers, Selection, SelectionKey, SelectionOf, UseSelectionOptions } from "./useSelection";
export { SelectableRow, SelectionCheckbox } from "./SelectableRow";
export { selectableRowProps } from "./selectableRowProps";
export type { RowSelectionProps } from "./selectableRowProps";
export type { SelectableRowProps, SelectionCheckboxProps } from "./SelectableRow";
export { SelectAllHeader } from "./SelectAllHeader";
export type { SelectAllHeaderProps } from "./SelectAllHeader";
export { BulkActionBar } from "./BulkActionBar";
export type { BulkAction, BulkActionBarProps } from "./BulkActionBar";
export { STOPPED_MESSAGE, countOf, outcomeSummary, runQueue } from "./runQueue";
export type { BulkNoun, BulkOutcome, BulkOutcomeStatus, BulkVerb, QueueStop, RunQueueOptions } from "./runQueue";
export { runBulk } from "./runBulk";
export type { BulkUndo, RunBulkOptions } from "./runBulk";
export { BulkResultDialog, BulkResultList } from "./BulkResultDialog";
export type { BulkResultDialogProps, BulkResultListProps } from "./BulkResultDialog";
export { openBulkResultDialog } from "./openBulkResultDialog";
export type { BulkResultDialogOptions } from "./openBulkResultDialog";
export { DeleteDialog } from "./DeleteDialog";
export type { DeleteAllResult, DeleteChoice, DeleteChoices, DeleteDialogItem, DeleteDialogProps } from "./DeleteDialog";
export { useListKeyboard } from "./useListKeyboard";
export type { ListKeyboard, UseListKeyboardOptions } from "./useListKeyboard";
export { isTypingTarget, overlayIsOpen } from "./keys";
