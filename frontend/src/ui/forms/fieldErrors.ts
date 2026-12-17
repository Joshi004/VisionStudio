import { ApiError, describeError } from "../../api/errors";

/**
 * How the server names each field at the start of its `detail` messages ("Generation width must
 * be a multiple of 64."). One label may name several fields ("Generation size must be wider than
 * tall…" is about the width and the height).
 */
export type FieldLabels<F extends string> = Partial<Record<F, readonly string[]>>;

export type ServerError<F extends string> = {
  /** The message, as the server wrote it (or the readable message of a network error). */
  message: string;
  /** The fields it names; empty when it names none, so it is shown with the form, not a field. */
  fields: F[];
};

function startsWithLabel(message: string, label: string): boolean {
  if (!message.toLowerCase().startsWith(label.toLowerCase())) {
    return false;
  }
  // "Name must…" names the name; "Names of…" does not.
  const next = message.charAt(label.length);
  return next === "" || /[\s.,:;]/.test(next);
}

/**
 * The fields a failed save names (§4.15 "errors appear at the field … when the server's `detail`
 * names a field"). The longest matching label wins, so "Presenter outfit" beats "Presenter".
 * FastAPI's own validation answers (a list) carry no readable message: they stay with the form.
 */
export function serverError<F extends string>(
  error: unknown,
  labels: FieldLabels<F>,
): ServerError<F> {
  const message = describeError(error);
  if (!(error instanceof ApiError) || (error.status !== 400 && error.status !== 422)) {
    return { message, fields: [] };
  }
  let best: { length: number; fields: F[] } | null = null;
  for (const [field, names] of Object.entries(labels) as [F, readonly string[] | undefined][]) {
    for (const name of names ?? []) {
      if (!startsWithLabel(message, name)) {
        continue;
      }
      if (best === null || name.length > best.length) {
        best = { length: name.length, fields: [field] };
      } else if (name.length === best.length && !best.fields.includes(field)) {
        best.fields.push(field);
      }
    }
  }
  return { message, fields: best?.fields ?? [] };
}

/** The message for one field, when the error names it. */
export function errorFor<F extends string>(
  error: ServerError<F> | null,
  field: F,
): string | undefined {
  return error !== null && error.fields.includes(field) ? error.message : undefined;
}
