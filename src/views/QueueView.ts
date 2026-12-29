import type { AnimeItem } from '../types';
import { store } from '../state/store';

interface QueueViewDeps {
  animeList: AnimeItem[];
  onInspect: (anime: AnimeItem) => void;
  onToast: (msg: string) => void;
  onJumpToSwipe: () => void;
}

export function renderQueueView(container: HTMLElement, deps: QueueViewDeps) {
  const byId = new Map(deps.animeList.map((a) => [a.id, a]));

  container.innerHTML = `
    <section class="panel">
      <div class="queue-header">
        <div>
          <span class="eyebrow">Mecha-Lock Watch Queue</span>
          <h2 class="section-title">Your Ranked Priority List</h2>
          <p class="section-sub" style="margin-bottom:0;">Drag rows (or use ↑ / ↓ arrow keys) to lock your exact watch order. Persisted automatically.</p>
        </div>
        <div class="queue-stats">
          <span class="pool-badge" id="q-summary">0 anime · 0 eps</span>
          <sakuga-copy id="q-copy" value="" label="Copy List"></sakuga-copy>
          <sakuga-button id="q-clear" variant="secondary">Clear Queue</sakuga-button>
        </div>
      </div>

      <div style="margin-top:20px;max-width:780px;">
        <sakuga-sortable id="full-queue-sortable"></sakuga-sortable>
      </div>

      <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <sakuga-button id="q-autofill">Auto-Fill Top 5 Rated</sakuga-button>
        <sakuga-button id="q-go-swipe" variant="secondary">Discover More in Swipe Deck</sakuga-button>
        <sakuga-button id="q-export-btn" variant="secondary">Export Backup</sakuga-button>
        <sakuga-button id="q-import-btn" variant="secondary">Import Backup</sakuga-button>
        <input id="q-import-file" type="file" accept="application/json,.json" style="display:none;" />
      </div>
    </section>
  `;

  const sortableEl = container.querySelector('#full-queue-sortable') as any;
  const summaryEl = container.querySelector('#q-summary') as HTMLElement;
  const copyEl = container.querySelector('#q-copy') as HTMLElement;

  const sync = () => {
    const st = store.get();
    const queuedAnime = st.queue
      .map((id) => byId.get(id))
      .filter((a): a is AnimeItem => !!a);

    const totalEps = queuedAnime.reduce((sum, a) => sum + (a.episodes ?? 0), 0);
    const estHours = Math.round((totalEps * 24) / 60);
    summaryEl.textContent = `${queuedAnime.length} anime · ${totalEps} eps (~${estHours}h)`;

    const exportText = queuedAnime.length
      ? queuedAnime
          .map((a, i) => `${i + 1}. ${a.title} (AL ${a.anilistScore ?? 'N/A'}% | MAL ${a.malScore?.toFixed(2) ?? 'N/A'})`)
          .join('\n')
      : 'My Sakuga Watch Queue is empty.';
    copyEl.setAttribute('value', exportText);

    const rows = queuedAnime.map((a) => ({
      id: a.id,
      title: a.title,
      coverImage: a.coverImage,
      meta: [
        a.anilistScore != null ? `AL ${a.anilistScore}%` : null,
        a.malScore != null ? `MAL ${a.malScore.toFixed(2)}` : null,
        a.episodes ? `${a.episodes} eps` : a.format,
        a.genres.slice(0, 2).join(', '),
      ]
        .filter(Boolean)
        .join(' · '),
    }));

    if (sortableEl?.setItems) sortableEl.setItems(rows);
  };

  sortableEl.addEventListener('reorder', (e: CustomEvent) => {
    const items = e.detail?.items || [];
    store.setQueueOrder(items.map((it: any) => it.id));
    deps.onToast('Priority order locked!');
  });

  sortableEl.addEventListener('remove', (e: CustomEvent) => {
    const id = e.detail?.id;
    if (id) {
      store.removeFromQueue(id);
      deps.onToast('Removed from Watch Queue');
      sync();
    }
  });

  container.querySelector('#q-clear')?.addEventListener('click', () => {
    store.setQueueOrder([]);
    deps.onToast('Watch Queue cleared');
    sync();
  });

  container.querySelector('#q-autofill')?.addEventListener('click', () => {
    const st = store.get();
    const top5 = deps.animeList
      .filter((a) => !st.watched[a.id] && !st.queue.includes(a.id))
      .slice(0, 5);
    for (const a of top5) store.addToQueue(a.id, false);
    deps.onToast(`Added top ${top5.length} highest-rated anime to Queue!`);
    sync();
  });

  container.querySelector('#q-go-swipe')?.addEventListener('click', () => deps.onJumpToSwipe());

  container.querySelector('#q-export-btn')?.addEventListener('click', () => {
    const blob = new Blob([store.exportBackup()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakuga-watchlist-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    deps.onToast('Watchlist backup downloaded!');
  });

  const fileInput = container.querySelector('#q-import-file') as HTMLInputElement;
  container.querySelector('#q-import-btn')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = store.importBackup(text);
    fileInput.value = '';
    if (res.ok) {
      deps.onToast('Backup restored!');
      sync();
    } else {
      deps.onToast(res.error || 'Import failed');
    }
  });

  requestAnimationFrame(sync);
  return store.subscribe(sync);
}
