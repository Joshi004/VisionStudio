// Forms and editors (UX-012, §4.15).
export { FieldLabel, FormSection, FormShell, LOCKED_LATER, LockMark, LockedValue, SaveBar } from "./FormShell";
export type { FormSectionProps, FormShellProps, LockedValueProps, SaveBarProps } from "./FormShell";
export { ChoiceCards, ShapeFrame } from "./ChoiceCards";
export type { ChoiceCardsProps, ChoiceOption } from "./ChoiceCards";
export { errorFor, serverError } from "./fieldErrors";
export type { FieldLabels, ServerError } from "./fieldErrors";
export { useFormDraft } from "./useFormDraft";
export type { FormDraft } from "./useFormDraft";
export { GuardedDrawer, GuardedModal } from "./guardedOverlays";
export { useGuardedClose, useRequestClose } from "./guardedClose";
export type { GuardedDrawerProps, GuardedModalProps } from "./guardedOverlays";
export {
  DISCARD_CHANGES,
  UnsavedScopeContext,
  confirmDiscardChanges,
  hasUnsavedChanges,
  hasUnsavedChangesInSiblings,
  leavePrompt,
  useDraftChanged,
  useNewUnsavedScope,
  useScopeHasUnsavedChanges,
  useUnsavedChanges,
  useUnsavedDraft,
} from "./useUnsavedChanges";
export type { UnsavedScope } from "./useUnsavedChanges";
