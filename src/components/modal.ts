import type { AnimeItem } from '../types';
import { store } from '../state/store';

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatSourceLabel(sources: AnimeItem['sources']): string {
  if (sources.includes('anilist') && sources.includes('instagram')) return 'AniList + IG';
  if (sources.includes('instagram')) return 'Instagram';
  return 'AniList';
}

export class AnimeDetailModal {
  private backdrop: HTMLDivElement;
  private current: AnimeItem | null = null;
  private onToast: (msg: string) => void;

  constructor(onToast: (msg: string) => void) {
    this.onToast = onToast;
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.current) this.close();
    });
    document.body.appendChild(this.backdrop);
  }

  open(anime: AnimeItem) {
    this.current = anime;
    this.render();
    this.backdrop.classList.add('open');
  }

  close() {
    this.current = null;
    this.backdrop.classList.remove('open');
  }

  private render() {
    const a = this.current;
    if (!a) return;
    const state = store.get();
    const inQueue = state.queue.includes(a.id);
    const watched = !!state.watched[a.id];
    const myStars = state.ratings[a.id] || 0;

    const alText = a.anilistScore != null ? `AL ${a.anilistScore}%` : 'AL N/A';
    const malChip = a.malScore != null ? `<span class="score-chip mal">MAL ${a.malScore.toFixed(2)}</span>` : '';
    const epsText = a.episodes ? `${a.episodes} eps${a.duration ? ` · ${a.duration}m` : ''}` : a.format;
    const bannerStyle = a.bannerImage
      ? `background-image: linear-gradient(180deg, rgba(14,12,29,0.2), rgba(14,12,29,0.75)), url('${escapeHtml(a.bannerImage)}')`
      : '';

    this.backdrop.innerHTML = `
      <div class="modal-box">
        <div class="modal-banner" style="${bannerStyle}">
          <button type="button" class="modal-close" aria-label="Close">×</button>
        </div>
        <div class="modal-inner">
          <div class="modal-head">
            ${a.coverImage
              ? `<img class="modal-poster" src="${escapeHtml(a.coverImage)}" alt="${escapeHtml(a.title)}" />`
              : `<div class="modal-poster" style="display:flex;align-items:center;justify-content:center;padding:10px;text-align:center;background:linear-gradient(135deg,#241e59,#ff5fa8);color:#fff;font-weight:900;font-size:12px;">${escapeHtml(a.title)}</div>`}
            <div>
              <span class="eyebrow">${escapeHtml([formatSourceLabel(a.sources), ...(a.igTags || [])].join(' · '))}</span>
              <h2 class="modal-title">${escapeHtml(a.title)}</h2>
              <p class="modal-sub">${escapeHtml([a.titleRomaji !== a.title ? a.titleRomaji : '', a.studios.join(', '), a.seasonYear ? `${a.season || ''} ${a.seasonYear}`.trim() : ''].filter(Boolean).join(' · '))}</p>
            </div>
          </div>

          <div class="score-row">
            <span class="score-chip al">${escapeHtml(alText)}</span>
            ${malChip}
            <span class="score-chip eps">${escapeHtml(epsText)}</span>
            ${a.malRank ? `<span class="score-chip eps">MAL #${a.malRank}</span>` : ''}
          </div>

          <div class="genre-row">
            ${a.genres.map((g) => `<span class="genre-tag">${escapeHtml(g)}</span>`).join('')}
          </div>

          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            <span class="control-label">Your Rating:</span>
            <sakuga-star-rating value="${myStars}"></sakuga-star-rating>
          </div>

          <p class="modal-desc">${escapeHtml(a.description || 'No synopsis available.')}</p>

          <div class="modal-links">
            <sakuga-button id="modal-queue-btn">${inQueue ? 'Remove from Queue' : 'Add to Watch Queue'}</sakuga-button>
            <sakuga-button id="modal-watch-btn" variant="secondary">${watched ? 'Watched ✓' : 'Mark Watched'}</sakuga-button>
            ${a.trailerUrl ? `<a class="mini-btn" href="${escapeHtml(a.trailerUrl)}" target="_blank" rel="noopener">Watch Trailer ▶</a>` : ''}
          </div>
        </div>
      </div>
    `;

    this.backdrop.querySelector('.modal-close')?.addEventListener('click', () => this.close());
    this.backdrop.querySelector('sakuga-star-rating')?.addEventListener('change', (e: Event) => {
      const val = (e as CustomEvent).detail?.value;
      if (typeof val === 'number') {
        store.setRating(a.id, val);
        this.onToast(`Rated "${a.title}" ${val}/5 ★`);
      }
    });
    this.backdrop.querySelector('#modal-queue-btn')?.addEventListener('click', () => {
      if (store.get().queue.includes(a.id)) {
        store.removeFromQueue(a.id);
        this.onToast(`Removed "${a.title}" from Watch Queue`);
      } else {
        store.addToQueue(a.id, true);
        this.onToast(`Added "${a.title}" to top of Watch Queue!`);
      }
      this.render();
    });
    this.backdrop.querySelector('#modal-watch-btn')?.addEventListener('click', () => {
      store.toggleWatched(a.id);
      this.onToast(store.get().watched[a.id] ? `Marked "${a.title}" as Watched` : `Unmarked "${a.title}"`);
      this.render();
    });
  }
}
