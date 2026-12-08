export interface SignInPromptProps {
  /** Heading. Defaults to "Sign in to continue". */
  title?: string;
  /** One line under the heading explaining what signing in unlocks. */
  description: string;
  /** `page` = large landing (dashboard); `section` = compact, inside a page. */
  size?: 'page' | 'section';
}
