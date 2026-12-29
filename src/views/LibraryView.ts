import type { AnimeItem } from '../types';
import { store } from '../state/store';
import { escapeHtml, formatSourceLabel } from '../components/modal';

interface LibraryViewDeps {
  animeList: AnimeItem[];
  onInspect: (anime: AnimeItem) => void;
  onToast: (msg: string) => void;
}

export function renderLibraryView(container: HTMLElement, deps: LibraryViewDeps) {
  let searchTerm = '';
  let sourceFilter: 'all' | 'anilist' | 'instagram' | 'both' = 'all';
  let genreFilter = 'all';
  let tagFilter = 'all';
  let sortBy: 'combined' | 'anilist' | 'eps' | 'personal' | 'title' = 'combined';
  let mobileFiltersOpen = false;

  const allGenres = Array.from(new Set(deps.animeList.flatMap((a) => a.genres))).sort();
  const allTags = Array.from(new Set(deps.animeList.flatMap((a) => a.igTags || []))).sort();
  const byId = new Map(deps.animeList.map((a) => [a.id, a]));

  container.innerHTML = `
    <div class="library-toolbar">
      <div class="toolbar-top">
        <div class="toolbar-search">
          <sakuga-input id="lib-search" label="Search" placeholder="Search title, genre, studio, 2027..."></sakuga-input>
        </div>
        <button type="button" class="filter-toggle-btn" id="lib-filter-toggle" aria-expanded="false">
          Filters
        </button>
        <span class="pool-badge" id="lib-result-count"></span>
      </div>
      <div class="toolbar-selects" id="lib-selects-drawer">
        <sakuga-select id="lib-source" placeholder="Source">
          <option value="all" selected>All Sources (${deps.animeList.length})</option>
          <option value="anilist">AniList Planning</option>
          <option value="instagram">Instagram Saved</option>
          <option value="both">In Both Lists</option>
        </sakuga-select>
        <sakuga-select id="lib-tag" placeholder="Collection">
          <option value="all" selected>All Collections</option>
          ${allTags.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('')}
        </sakuga-select>
        <sakuga-select id="lib-genre" placeholder="Genre">
          <option value="all" selected>All Genres</option>
          ${allGenres.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('')}
        </sakuga-select>
        <sakuga-select id="lib-sort" placeholder="Sort By">
          <option value="combined" selected>Top Rated</option>
          <option value="personal">My Stars</option>
          <option value="eps">Shortest First</option>
          <option value="title">Title A-Z</option>
        </sakuga-select>
      </div>
    </div>
    <div id="lib-content"></div>
  `;

  const contentEl = container.querySelector('#lib-content') as HTMLElement;
  const countEl = container.querySelector('#lib-result-count') as HTMLElement;
  const filterToggleBtn = container.querySelector('#lib-filter-toggle') as HTMLButtonElement;
  const selectsDrawer = container.querySelector('#lib-selects-drawer') as HTMLElement;

  const updateFilterBadge = () => {
    const activeCount =
      (sourceFilter !== 'all' ? 1 : 0) +
      (tagFilter !== 'all' ? 1 : 0) +
      (genreFilter !== 'all' ? 1 : 0) +
      (sortBy !== 'combined' ? 1 : 0);
    filterToggleBtn.textContent = activeCount > 0 ? `Filters · ${activeCount}` : 'Filters';
    filterToggleBtn.classList.toggle('has-active', activeCount > 0 || mobileFiltersOpen);
  };

  filterToggleBtn.addEventListener('click', () => {
    mobileFiltersOpen = !mobileFiltersOpen;
    selectsDrawer.classList.toggle('open', mobileFiltersOpen);
    filterToggleBtn.setAttribute('aria-expanded', String(mobileFiltersOpen));
    updateFilterBadge();
  });

  const renderCatalog = () => {
    const st = store.get();
    const q = searchTerm.trim().toLowerCase();

    let list = deps.animeList.filter((a) => {
      if (sourceFilter === 'anilist' && !a.sources.includes('anilist')) return false;
      if (sourceFilter === 'instagram' && !a.sources.includes('instagram')) return false;
      if (sourceFilter === 'both' && a.sources.length < 2) return false;
      if (genreFilter !== 'all' && !a.genres.includes(genreFilter)) return false;
      if (tagFilter !== 'all' && !(a.igTags || []).includes(tagFilter)) return false;
      if (q) {
        const hay = `${a.title} ${a.titleRomaji} ${a.genres.join(' ')} ${a.studios.join(' ')} ${(a.igTags || []).join(' ')} ${a.seasonYear || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'personal') return (st.ratings[b.id] ?? 0) - (st.ratings[a.id] ?? 0);
      if (sortBy === 'eps') return (a.episodes ?? 9999) - (b.episodes ?? 9999);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      const ca = a.anilistScore ?? -1;
      const cb = b.anilistScore ?? -1;
      if (cb !== ca) return cb - ca;
      return a.title.localeCompare(b.title);
    });

    countEl.textContent = `${list.length} anime`;

    if (!list.length) {
      contentEl.innerHTML = `<div class="panel" style="text-align:center;padding:40px;"><h3 style="margin:0 0 6px;">No matching anime</h3><p class="section-sub" style="margin:0;">Try clearing your search or switching filters.</p></div>`;
      return;
    }

    contentEl.innerHTML = `<div class="anime-grid">${list
      .map((a) => {
        const inQueue = st.queue.includes(a.id);
        const watched = !!st.watched[a.id];
        const myStars = st.ratings[a.id] || 0;
        const srcCls = a.sources.length === 2 ? 'both' : a.sources.includes('instagram') ? 'ig' : 'al';
        const al = a.anilistScore != null ? `AL ${a.anilistScore}%` : a.status === 'NOT_YET_RELEASED' ? `${a.seasonYear || 'TBA'} Upcoming` : 'Rating TBA';
        const malChip = a.malScore != null ? `<span class="score-chip mal">MAL ${a.malScore.toFixed(2)}</span>` : '';
        const eps = a.episodes ? `${a.episodes} eps` : a.format;
        const posterHtml = a.coverImage
          ? `<img src="${escapeHtml(a.coverImage)}" alt="${escapeHtml(a.title)}" loading="lazy" />`
          : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;background:linear-gradient(135deg,#241e59,#ff5fa8);color:#fff;font-weight:900;font-size:15px;line-height:1.3;">${escapeHtml(a.title)}<span style="margin-top:8px;font-size:11px;opacity:.85;">${escapeHtml(a.seasonYear ? `${a.seasonYear} Anime` : 'Upcoming')}</span></div>`;

        return `
          <article class="anime-card ${watched ? 'is-watched' : ''}" data-id="${escapeHtml(a.id)}">
            <div class="card-poster-box" data-inspect="${escapeHtml(a.id)}">
              ${posterHtml}
              <div class="card-badges">
                <span class="source-pill ${srcCls}">${escapeHtml(formatSourceLabel(a.sources))}</span>
                <span class="source-pill">${escapeHtml(eps)}</span>
              </div>
            </div>
            <div class="card-content">
              <h3 class="card-title" data-inspect="${escapeHtml(a.id)}">${escapeHtml(a.title)}</h3>
              <div class="score-row">
                <span class="score-chip al">${escapeHtml(al)}</span>
                ${malChip}
              </div>
              <div class="genre-row">
                ${a.genres.slice(0, 3).map((g) => `<span class="genre-tag">${escapeHtml(g)}</span>`).join('')}
              </div>
              <div class="card-star-wrap">
                <sakuga-star-rating compact data-rate="${escapeHtml(a.id)}" value="${myStars}"></sakuga-star-rating>
              </div>
              <div class="card-actions">
                <button type="button" class="mini-btn ${inQueue ? 'in-queue' : 'primary'}" data-queue="${escapeHtml(a.id)}">${inQueue ? 'In Queue ✓' : '+ Queue'}</button>
                <button type="button" class="mini-btn" data-watch="${escapeHtml(a.id)}">${watched ? 'Watched ✓' : 'Watch'}</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('')}</div>`;

    contentEl.querySelectorAll('[data-inspect]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.inspect!;
        const a = byId.get(id);
        if (a) deps.onInspect(a);
      });
    });

    contentEl.querySelectorAll('sakuga-star-rating[data-rate]').forEach((el) => {
      el.addEventListener('change', (e: Event) => {
        const id = (el as HTMLElement).dataset.rate!;
        const val = (e as CustomEvent).detail?.value;
        const a = byId.get(id);
        if (typeof val === 'number') {
          store.setRating(id, val);
          if (a) deps.onToast(`Rated "${a.title}" ${val}/5 ★`);
        }
      });
    });

    contentEl.querySelectorAll('[data-queue]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.queue!;
        const a = byId.get(id);
        if (store.get().queue.includes(id)) {
          store.removeFromQueue(id);
          if (a) deps.onToast(`Removed "${a.title}" from Queue`);
        } else {
          store.addToQueue(id, false);
          if (a) deps.onToast(`Added "${a.title}" to Watch Queue!`);
        }
        renderCatalog();
      });
    });

    contentEl.querySelectorAll('[data-watch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.watch!;
        const a = byId.get(id);
        store.toggleWatched(id);
        if (a) deps.onToast(store.get().watched[id] ? `Marked "${a.title}" Watched` : `Unmarked "${a.title}"`);
        renderCatalog();
      });
    });
  };

  const searchInput = container.querySelector('#lib-search') as HTMLElement;
  searchInput?.addEventListener('input', (e: Event) => {
    searchTerm = (e.target as any)?.value ?? '';
    renderCatalog();
  });
  searchInput?.addEventListener('change', (e: Event) => {
    searchTerm = (e as CustomEvent).detail?.value ?? (e.target as any)?.value ?? '';
    renderCatalog();
  });

  container.querySelector('#lib-source')?.addEventListener('change', (e: Event) => {
    sourceFilter = ((e as CustomEvent).detail?.value || 'all') as any;
    updateFilterBadge();
    renderCatalog();
  });

  container.querySelector('#lib-tag')?.addEventListener('change', (e: Event) => {
    tagFilter = (e as CustomEvent).detail?.value || 'all';
    updateFilterBadge();
    renderCatalog();
  });

  container.querySelector('#lib-genre')?.addEventListener('change', (e: Event) => {
    genreFilter = (e as CustomEvent).detail?.value || 'all';
    updateFilterBadge();
    renderCatalog();
  });

  container.querySelector('#lib-sort')?.addEventListener('change', (e: Event) => {
    sortBy = ((e as CustomEvent).detail?.value || 'combined') as any;
    updateFilterBadge();
    renderCatalog();
  });

  updateFilterBadge();
  renderCatalog();
  return () => {};
}
