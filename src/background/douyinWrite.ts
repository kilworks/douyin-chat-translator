/**
 * Runs in the PAGE's world (chrome.scripting, world: 'MAIN'), so it must stay
 * self-contained: no imports, no outer variables, it is sent as source text.
 *
 * For an editable message box only: a textarea is written from the content script
 * (content/composeUi). The content is selected and replaced by `insertText`, the
 * path a real keystroke takes, so an editor that keeps its own model sees it.
 * Douyin's box needs a Douyin account, so this never ran against the real one
 * (recon 2026-12-14, anonymous).
 *
 * `box` is the mark of this very write (content/composeUi writeFromPage): gone, the text changed since or
 * the wait is over. It is taken before the words move, and given back when nothing did.
 *
 * Returns false when there is no box, when it no longer holds `before` (the viewer typed
 * on), or when the browser refused the insert: the caller then falls back to a DOM write,
 * then to the clipboard.
 */
export function writeToDouyinComposer(text: string, before: string, box: string): boolean {
  const el = document.querySelector<HTMLElement>(`[data-kt-composer="${CSS.escape(box)}"]`);
  const sel = window.getSelection();
  if (!el || !sel || el.textContent !== before) return false;
  el.removeAttribute('data-kt-composer');
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(range);
  if (document.execCommand('insertText', false, text)) return true;
  if (el.textContent === before) el.dataset.ktComposer = box;
  return false;
}
