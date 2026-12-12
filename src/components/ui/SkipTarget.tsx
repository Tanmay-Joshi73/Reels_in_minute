/** Where "Skip to content" lands: placed right after a page's navigation, so the next Tab is past it. */
export function SkipTarget() {
  return <div id="content" tabIndex={-1} className="outline-none" />;
}
