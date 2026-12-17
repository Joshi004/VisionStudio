import type { RelationInput } from "../../api/characterRelations";

export type RelationKind = RelationInput["kind"];

/** What `character` is to `of`, in words. `child` and `grandchild` are only for editing. */
export const RELATION_TEXT: Record<RelationKind, string> = {
  younger_self: "is the younger self of",
  older_self: "is the older self of",
  twin: "is the identical twin of",
  parent: "is a parent of",
  child: "is a child of",
  sibling: "is a brother or sister of",
  grandparent: "is a grandparent of",
  grandchild: "is a grandchild of",
};

/** The same relation read from the other character's side. */
export const RELATION_TEXT_BACK: Record<RelationKind, string> = {
  younger_self: "is the older self of",
  older_self: "is the younger self of",
  twin: "is the identical twin of",
  parent: "is a child of",
  child: "is a parent of",
  sibling: "is a brother or sister of",
  grandparent: "is a grandchild of",
  grandchild: "is a grandparent of",
};

/** The kinds that make two characters one face: the pictures are drawn from the base's picture. */
export const SAME_FACE: readonly string[] = ["younger_self", "older_self", "twin"];
