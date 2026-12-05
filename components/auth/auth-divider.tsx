/**
 * The rule between the password form and the Google button.
 *
 * Sentence case, not "OR": tracked-out capitals for a two-letter word is
 * chrome, and the word is doing nothing that the rule does not already say.
 */
export function AuthDivider() {
  return (
    <div className="flex items-center gap-3" aria-hidden>
      <span className="h-px flex-1 bg-border" />
      <span className="text-xs text-muted-foreground">or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
