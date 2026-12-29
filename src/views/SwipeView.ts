import type { AnimeItem } from '../types';
import { store } from '../state/store';
import { escapeHtml, formatSourceLabel } from '../components/modal';

type DeckFilter = 'all' | 'high' | 'short' | 'anilist' | 'instagram';

interface SwipeViewDeps {
  animeList: AnimeItem[];
  onInspect: (anime: AnimeItem) => void;
  onToast: (msg: string) => void;
  onJumpToQueue: () => void;
}

export function renderSwipeView(container: HTMLElement, deps: SwipeViewDeps) {
  let activeFilter: DeckFilter = 'all';
  let lastAction: { id: string; dir: number; title: string } | null = null;

  container.innerHTML = `
    <div class="swipe-layout">
      <section class="panel swipe-stage">
        <div style="text-align:center;">
          <span class="eyebrow">Wind-Smear Swipe Deck</span>
          <h2 class="section-title">Decide What to Watch Next</h2>
          <p class="section-sub">Flick right to add to your Watch Queue, left to skip, or use ← / → arrow keys.</p>
        </div>
        <div class="chip-bar" id="deck-chips">
          <button type="button" class="chip-btn active" data-f="all">All Unqueued</button>
          <button type="button" class="chip-btn" data-f="high">Top Rated 8+</button>
          <button type="button" class="chip-btn" data-f="short">Short ≤13 eps</button>
          <button type="button" class="chip-btn" data-f="anilist">AniList</button>
          <button type="button" class="chip-btn" data-f="instagram">Instagram</button>
        </div>
        <sakuga-swipe-deck id="main-swipe-deck"></sakuga-swipe-deck>
        <div class="swipe-meta-bar">
          <span id="deck-count-label"></span>
          <sakuga-button id="btn-undo-swipe" variant="secondary">Undo Last</sakuga-button>
          <sakuga-button id="btn-reset-skips" variant="secondary">Reset Skipped</sakuga-button>
        </div>
      </section>

      <aside class="panel">
        <div class="queue-header">
          <div>
            <span class="eyebrow">Mecha-Lock Priority Queue</span>
            <h2 class="section-title" style="font-size:21px;">Up Next</h2>
          </div>
          <sakuga-button id="btn-open-queue" variant="secondary">Full Queue ↗</sakuga-button>
        </div>
        <p class="section-sub">Drag rows to lock your watch order. Changes save automatically.</p>
        <sakuga-sortable id="swipe-side-sortable"></sakuga-sortable>
      </aside>
    </div>
  `;

  const deckEl = container.querySelector('#main-swipe-deck') as any;
  const sortableEl = container.querySelector('#swipe-side-sortable') as any;
  const countLabel = container.querySelector('#deck-count-label') as HTMLElement;
  const byId = new Map(deps.animeList.map((a) => [a.id, a]));

  const getFilteredDeck = () => {
    const st = store.get();
    const exclude = new Set([...st.queue, ...st.skipped]);
    return deps.animeList.filter((a) => {
      if (exclude.has(a.id) || st.watched[a.id]) return false;
      if (activeFilter === 'high') {
        return (a.malScore ?? 0) >= 8.0 || (a.anilistScore ?? 0) >= 80;
      }
      if (activeFilter === 'short') {
        return a.episodes != null && a.episodes <= 13;
      }
      if (activeFilter === 'anilist') return a.sources.includes('anilist');
      if (activeFilter === 'instagram') return a.sources.includes('instagram');
      return true;
    });
  };

  const syncDeck = () => {
    const cards = getFilteredDeck().map((a) => ({
      ...a,
      sourceLabel: formatSourceLabel(a.sources),
    }));
    if (deckEl?.setCards) deckEl.setCards(cards);
    countLabel.textContent = `${cards.length} anime in deck`;
  };

  const syncSideQueue = () => {
    const st = store.get();
    const rows = st.queue
      .map((id) => byId.get(id))
      .filter((a): a is AnimeItem => !!a)
      .slice(0, 6)
      .map((a) => ({
        id: a.id,
        title: a.title,
        coverImage: a.coverImage,
        meta: [
          a.anilistScore != null ? `AL ${a.anilistScore}%` : null,
          a.malScore != null ? `MAL ${a.malScore.toFixed(2)}` : null,
          a.episodes ? `${a.episodes} eps` : a.format,
        ]
          .filter(Boolean)
          .join(' · '),
      }));
    if (sortableEl?.setItems) sortableEl.setItems(rows);
  };

  container.querySelectorAll('#deck-chips .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = (btn as HTMLElement).dataset.f as DeckFilter;
      container.querySelectorAll('#deck-chips .chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      syncDeck();
    });
  });

  deckEl.addEventListener('swipe', (e: CustomEvent) => {
    const { dir, card, remaining } = e.detail || {};
    if (!card) return;
    lastAction = { id: card.id, dir, title: card.title };
    if (dir > 0) {
      store.addToQueue(card.id, false);
      deps.onToast(`Queued "${card.title}"!`);
    } else {
      store.skipAnime(card.id);
    }
    countLabel.textContent = `${remaining} anime in deck`;
    syncSideQueue();
  });

  deckEl.addEventListener('inspect', (e: CustomEvent) => {
    const card = e.detail?.card;
    if (card && byId.has(card.id)) deps.onInspect(byId.get(card.id)!);
  });

  sortableEl.addEventListener('reorder', (e: CustomEvent) => {
    const items = e.detail?.items || [];
    const topIds = items.map((it: any) => it.id);
    const rest = store.get().queue.slice(topIds.length);
    store.setQueueOrder([...topIds, ...rest]);
    deps.onToast('Watch Queue order locked!');
  });

  sortableEl.addEventListener('remove', (e: CustomEvent) => {
    const id = e.detail?.id;
    if (id) {
      store.removeFromQueue(id);
      syncSideQueue();
      syncDeck();
      deps.onToast('Removed from Watch Queue');
    }
  });

  container.querySelector('#btn-undo-swipe')?.addEventListener('click', () => {
    if (!lastAction) {
      deps.onToast('Nothing to undo yet');
      return;
    }
    if (lastAction.dir > 0) store.removeFromQueue(lastAction.id);
    else store.unskipAnime(lastAction.id);
    deps.onToast(`Undid "${lastAction.title}"`);
    lastAction = null;
    syncDeck();
    syncSideQueue();
  });

  container.querySelector('#btn-reset-skips')?.addEventListener('click', () => {
    store.resetSkipped();
    deps.onToast('Skipped cards restored to deck!');
    syncDeck();
  });

  container.querySelector('#btn-open-queue')?.addEventListener('click', () => deps.onJumpToQueue());

  // Initial sync after custom element upgrade
  requestAnimationFrame(() => {
    syncDeck();
    syncSideQueue();
  });

  return store.subscribe(() => {
    syncSideQueue();
  });
}

export { escapeHtml };
