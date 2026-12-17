/**
 * The leave guard moved to `ui/forms/useUnsavedChanges.ts` in UX-012. This file only forwards to
 * it, so an import that still names the old place keeps working; new code imports from
 * `ui/forms`.
 */
export * from "../ui/forms/useUnsavedChanges";
