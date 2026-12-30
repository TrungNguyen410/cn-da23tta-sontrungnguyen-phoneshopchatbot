import { useEffect, useRef, useState } from 'react';
import { useDebounce } from './useDebounce';

// The keyword of a catalogue page lives in the address (?q=). The filter box shows it, and writes back only what the
// customer types there: on 29/12/2026 the box also wrote its old text over a keyword searched from the header.
export const useUrlSearch = (searchParams, setSearchParams) => {
  const keyword = searchParams.get('q') || '';
  // Text typed in the box and not in the address yet; null while the box follows the address.
  const [typed, setTyped] = useState(null);
  const debounced = useDebounce(typed);
  const written = useRef(null);

  useEffect(() => {
    if (typed === null || debounced !== typed) return;
    written.current = typed;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (typed) next.set('q', typed);
      else next.delete('q');
      return next;
    }, { replace: true });
  }, [debounced, setSearchParams, typed]);

  useEffect(() => {
    // Letters typed after our own write stay in the box; a keyword from elsewhere replaces whatever was there.
    const ownWrite = written.current === keyword;
    written.current = null;
    setTyped((current) => (ownWrite && current !== keyword ? current : null));
  }, [keyword]);

  return {
    keyword,
    search: typed ?? keyword,
    setSearch: (value) => setTyped(value === keyword ? null : value),
  };
};
