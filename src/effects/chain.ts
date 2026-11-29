// The declarations' chains (.Scope(…), .Knock(…), .Text(…)…): each returns a copy with one field set, keeping its
// chains (its prototype), so a declaration kept in a const and chained in two items is never changed under either.

/** A copy of o (its chains too) with field k set to v. */
export function withField<T extends object>(o: T, k: string, v: unknown): T {
  return Object.assign(Object.create(Object.getPrototypeOf(o)) as T, o, { [k]: v });
}
