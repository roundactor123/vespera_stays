import { useRef, useState } from 'react';
import { searchHotels } from './api/hotelApi';
import { Header } from './components/Header';
import { HeroCarousel } from './components/HeroCarousel';
import { SearchForm } from './components/SearchForm';
import { LoadingState } from './components/LoadingState';
import { ResultCard } from './components/ResultCard';
import { heroSlides, pageBackdrop } from './data/hotelVisuals';
import type { SearchInput, ComparisonResult } from './types/hotel';

type State = { kind: 'idle' | 'loading' } | { kind: 'done'; result: ComparisonResult; input: SearchInput } | { kind: 'error'; message: string; input: SearchInput };

export default function App() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const abort = useRef<AbortController>();
  async function search(input: SearchInput) {
    abort.current?.abort();
    const controller = (abort.current = new AbortController());
    setState({ kind: 'loading' });
    try {
      const result = await searchHotels(input, controller.signal);
      if (!controller.signal.aborted) setState({ kind: 'done', result, input });
    } catch (e) {
      if (!controller.signal.aborted) setState({ kind: 'error', message: e instanceof TypeError ? 'Cannot reach the server. Check that the API is running.' : (e as Error).message, input });
    }
  }
  return (
    <>
      <div className="page-bg" style={{ backgroundImage: `url(${pageBackdrop})` }} aria-hidden="true" />
      <Header />
      <main>
        <HeroCarousel slides={heroSlides} title="A quieter way to find your rate" />
        <SearchForm busy={state.kind === 'loading'} onSearch={search} />
        {state.kind === 'loading' && <LoadingState onCancel={() => { abort.current?.abort(); setState({ kind: 'idle' }); }} />}
        {state.kind === 'done' && <ResultCard result={state.result} input={state.input} />}
        {state.kind === 'error' && <section className="card note error" role="alert"><p>{state.message}</p><button onClick={() => search(state.input)}>Try again</button></section>}
      </main>
    </>
  );
}
