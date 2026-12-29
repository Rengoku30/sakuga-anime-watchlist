import './styles/theme.css';
import './styles/app.css';
import animeData from './data/anime.json';
import type { ActiveTab, AnimeCatalog } from './types';
import { store } from './state/store';
import { AnimeDetailModal } from './components/modal';
import { renderSwipeView } from './views/SwipeView';
import { renderPickerView } from './views/PickerView';
import { renderQueueView } from './views/QueueView';
import { renderLibraryView } from './views/LibraryView';

const catalog = animeData as AnimeCatalog;

const app = document.getElementById('app')!;
let activeTab: ActiveTab = 'swipe';
let cleanupView: (() => void) | null = null;

app.innerHTML = `
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-head">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">作</div>
          <div class="brand-text">
            <h1>SAKUGA WATCHLIST</h1>
            <p>${catalog.stats.anilistPlanningCount} AniList · ${catalog.stats.instagramAnimeCount} Instagram</p>
          </div>
        </div>

        <div class="topbar-right" title="Toggle Dark Mode">
          <div class="toggle-slot">
            <sakuga-toggle id="theme-toggle" label="Dark Mode"></sakuga-toggle>
          </div>
        </div>
      </div>

      <nav class="topbar-nav" aria-label="Main navigation">
        <sakuga-segmented id="main-nav" full options="Swipe,Pick,Queue,Library"></sakuga-segmented>
      </nav>
    </header>

    <section class="stats-ribbon" aria-label="Watchlist summary">
      <div class="stat-card">
        <span class="stat-label">Total Anime</span>
        <span class="stat-value">${catalog.stats.totalAnime}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">From Instagram</span>
        <span class="stat-value">${catalog.stats.instagramAnimeCount}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Watch Queue</span>
        <span class="stat-value accent" id="stat-queue-count">0</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Rated / Watched</span>
        <span class="stat-value" id="stat-rated-count">0</span>
      </div>
    </section>

    <main id="view-root"></main>
  </div>

  <div class="toast-anchor">
    <sakuga-toast id="app-toast"></sakuga-toast>
  </div>
`;

const viewRoot = document.getElementById('view-root')!;
const navEl = document.getElementById('main-nav') as any;
const themeToggle = document.getElementById('theme-toggle') as any;
const toastEl = document.getElementById('app-toast') as any;
const statQueue = document.getElementById('stat-queue-count')!;
const statRated = document.getElementById('stat-rated-count')!;

function showToast(msg: string) {
  if (toastEl?.show) {
    toastEl.show(msg);
  }
}

const modal = new AnimeDetailModal(showToast);

function syncStats() {
  const st = store.get();
  statQueue.textContent = String(st.queue.length);
  const ratedCount = Object.keys(st.ratings).length;
  const watchedCount = Object.keys(st.watched).length;
  statRated.textContent = `${ratedCount}★ / ${watchedCount}✓`;
}

function switchTab(tab: ActiveTab) {
  activeTab = tab;
  if (cleanupView) {
    cleanupView();
    cleanupView = null;
  }

  const tabOrder: ActiveTab[] = ['swipe', 'pick', 'queue', 'library'];
  const idx = tabOrder.indexOf(tab);
  if (navEl?.select && idx >= 0) {
    try {
      if (navEl.index !== idx) navEl.select(idx);
    } catch {
      // Ignore if not upgraded yet
    }
  }

  if (tab === 'swipe') {
    cleanupView = renderSwipeView(viewRoot, {
      animeList: catalog.items,
      onInspect: (a) => modal.open(a),
      onToast: showToast,
      onJumpToQueue: () => switchTab('queue'),
    });
  } else if (tab === 'pick') {
    cleanupView = renderPickerView(viewRoot, {
      animeList: catalog.items,
      onInspect: (a) => modal.open(a),
      onToast: showToast,
    });
  } else if (tab === 'queue') {
    cleanupView = renderQueueView(viewRoot, {
      animeList: catalog.items,
      onInspect: (a) => modal.open(a),
      onToast: showToast,
      onJumpToSwipe: () => switchTab('swipe'),
    });
  } else {
    cleanupView = renderLibraryView(viewRoot, {
      animeList: catalog.items,
      onInspect: (a) => modal.open(a),
      onToast: showToast,
    });
  }
}

navEl.addEventListener('change', (e: CustomEvent) => {
  const idx = e.detail?.index;
  const tabs: ActiveTab[] = ['swipe', 'pick', 'queue', 'library'];
  if (typeof idx === 'number' && tabs[idx] && tabs[idx] !== activeTab) {
    switchTab(tabs[idx]);
  }
});

requestAnimationFrame(() => {
  if (store.get().theme === 'dark') {
    themeToggle.setAttribute('checked', '');
  }
});

themeToggle.addEventListener('change', (e: Event) => {
  const isDark = Boolean((e as CustomEvent).detail?.checked ?? (e.target as any)?.checked);
  store.setTheme(isDark ? 'dark' : 'light');
  showToast(isDark ? 'Midnight Anime Dark Mode' : 'Sakuga Studio Light Mode');
});

store.subscribe(syncStats);
syncStats();
switchTab('swipe');
