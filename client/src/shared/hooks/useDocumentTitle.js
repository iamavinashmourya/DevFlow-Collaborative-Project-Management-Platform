import { useEffect } from 'react';

/** Set the tab title while the page is shown, and restore the previous one when it closes. */
export function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
