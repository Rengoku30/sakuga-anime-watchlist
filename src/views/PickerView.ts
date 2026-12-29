import type { AnimeItem } from '../types';
import { store } from '../state/store';
import { escapeHtml, formatSourceLabel } from '../components/modal';

interface PickerViewDeps {
  animeList: AnimeItem[];
  onInspect: (anime: AnimeItem) => void;
  onToast: (msg: string) => void;
}

export function renderPickerView(container: HTMLElement, deps: PickerViewDeps) {
  const allGenres = Array.from(
    new Set(deps.animeList.flatMap((a) => a.genres))
  ).sort();

  let sourceFilter: 'All' | 'AniList' | 'Instagram' = 'All';
  let genreFilter = 'all';
  let minScore = 70;
  let maxEps: 'any' | '13' | '26' | 'movie' = 'any';
  let currentWinner: AnimeItem | null = null;

  container.innerHTML = `
    <div class="picker-grid">
      <section class="panel picker-controls">
        <div>
          <span class="eyebrow">Smart Watch Picker</span>
          <h2 class="section-title">Tune Your Vibe</h2>
          <p class="section-sub">Set your mood filters, then charge the Sakuga Hold Button to summon your next anime.</p>
        </div>

        <div class="control-group">
          <span class="control-label">Source</span>
          <sakuga-segmented id="pick-source" options="All,AniList,Instagram"></sakuga-segmented>
        </div>

        <div class="control-group">
          <span class="control-label">Genre</span>
          <sakuga-select id="pick-genre" placeholder="Any Genre">
            <option value="all" selected>Any Genre</option>
            ${allGenres.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('')}
          </sakuga-select>
        </div>

        <div class="control-group">
          <span class="control-label">Minimum Rating (<span id="min-score-val">70</span>%)</span>
          <sakuga-slider id="pick-score" min="0" max="90" step="5" value="70" label="Min Score" unit="%"></sakuga-slider>
        </div>

        <div class="control-group">
          <span class="control-label">Length</span>
          <div class="chip-bar" style="justify-content:flex-start;" id="pick-eps-chips">
            <button type="button" class="chip-btn active" data-eps="any">Any Length</button>
            <button type="button" class="chip-btn" data-eps="13">Short ≤13 eps</button>
            <button type="button" class="chip-btn" data-eps="26">Medium ≤26 eps</button>
            <button type="button" class="chip-btn" data-eps="movie">Movies / OVA</button>
          </div>
        </div>
      </section>

      <section class="panel summon-arena">
        <span class="pool-badge" id="pick-pool-count">0 anime match</span>
        <sakuga-hold-button id="pick-hold-btn" label="Hold to Summon" done-label="Summoned!"></sakuga-hold-button>
        <p class="section-sub" style="margin:0;font-size:12.5px;">Press &amp; hold until the button shatters, or click Quick Roll below.</p>
        <sakuga-button id="pick-quick-btn" variant="secondary">Quick Roll 🎲</sakuga-button>
        <div id="pick-winner-slot" style="width:100%;"></div>
      </section>
    </div>
  `;

  const poolBadge = container.querySelector('#pick-pool-count') as HTMLElement;
  const minScoreVal = container.querySelector('#min-score-val') as HTMLElement;
  const holdBtn = container.querySelector('#pick-hold-btn') as any;
  const winnerSlot = container.querySelector('#pick-winner-slot') as HTMLElement;

  const getPool = () => {
    const st = store.get();
    return deps.animeList.filter((a) => {
      if (st.watched[a.id]) return false;
      if (sourceFilter === 'AniList' && !a.sources.includes('anilist')) return false;
      if (sourceFilter === 'Instagram' && !a.sources.includes('instagram')) return false;
      if (genreFilter !== 'all' && !a.genres.includes(genreFilter)) return false;
      const effScore = Math.max(a.anilistScore ?? 0, a.malScore ? Math.round(a.malScore * 10) : 0);
      if (minScore > 0 && effScore < minScore) return false;
      if (maxEps === '13' && (a.episodes == null || a.episodes > 13)) return false;
      if (maxEps === '26' && (a.episodes == null || a.episodes > 26)) return false;
      if (maxEps === 'movie' && a.format !== 'MOVIE' && a.format !== 'OVA') return false;
      return true;
    });
  };

  const updatePool = () => {
    const pool = getPool();
    poolBadge.textContent = `${pool.length} anime match your vibe`;
  };

  const renderWinner = (anime: AnimeItem) => {
    currentWinner = anime;
    const al = anime.anilistScore != null ? `AL ${anime.anilistScore}%` : 'AL N/A';
    const malChip = anime.malScore != null ? `<span class="score-chip mal">MAL ${anime.malScore.toFixed(2)}</span>` : '';
    const eps = anime.episodes ? `${anime.episodes} eps` : anime.format;
    const inQueue = store.get().queue.includes(anime.id);

    winnerSlot.innerHTML = `
      <div class="winner-card">
        ${anime.coverImage
          ? `<img class="winner-poster" src="${escapeHtml(anime.coverImage)}" alt="${escapeHtml(anime.title)}" />`
          : `<div class="winner-poster" style="display:flex;align-items:center;justify-content:center;padding:8px;text-align:center;background:linear-gradient(135deg,#241e59,#ff5fa8);color:#fff;font-weight:900;font-size:11px;">${escapeHtml(anime.title)}</div>`}
        <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;">
          <span class="eyebrow" style="margin:0;align-self:flex-start;">${escapeHtml(formatSourceLabel(anime.sources))} · Tonight's Pick</span>
          <h3 style="margin:0;font-size:18px;font-weight:800;line-height:1.2;">${escapeHtml(anime.title)}</h3>
          <div class="score-row">
            <span class="score-chip al">${escapeHtml(al)}</span>
            ${malChip}
            <span class="score-chip eps">${escapeHtml(eps)}</span>
          </div>
          <div class="genre-row">
            ${anime.genres.slice(0, 4).map((g) => `<span class="genre-tag">${escapeHtml(g)}</span>`).join('')}
          </div>
          <div class="card-actions">
            <button type="button" class="mini-btn primary" id="win-queue">${inQueue ? 'In Queue ✓' : '+ Top of Queue'}</button>
            <button type="button" class="mini-btn" id="win-details">Full Details</button>
          </div>
        </div>
      </div>
    `;

    winnerSlot.querySelector('#win-queue')?.addEventListener('click', () => {
      store.addToQueue(anime.id, true);
      deps.onToast(`Slammed "${anime.title}" to #1 in Watch Queue!`);
      renderWinner(anime);
    });
    winnerSlot.querySelector('#win-details')?.addEventListener('click', () => deps.onInspect(anime));
  };

  const summon = () => {
    const pool = getPool();
    if (!pool.length) {
      deps.onToast('No anime match those filters — lower the min score or broaden genres!');
      if (holdBtn?.reset) setTimeout(() => holdBtn.reset(), 600);
      return;
    }
    const candidates = pool.length > 1 && currentWinner ? pool.filter((a) => a.id !== currentWinner!.id) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    renderWinner(pick);
    deps.onToast(`Summoned: ${pick.title}!`);
    if (holdBtn?.reset) setTimeout(() => holdBtn.reset(), 1100);
  };

  container.querySelector('#pick-source')?.addEventListener('change', (e: Event) => {
    const val = (e as CustomEvent).detail?.value;
    if (val === 'All' || val === 'AniList' || val === 'Instagram') {
      sourceFilter = val;
      updatePool();
    }
  });

  container.querySelector('#pick-genre')?.addEventListener('change', (e: Event) => {
    const val = (e as CustomEvent).detail?.value;
    if (val) {
      genreFilter = val;
      updatePool();
    }
  });

  container.querySelector('#pick-score')?.addEventListener('change', (e: Event) => {
    const val = Number((e as CustomEvent).detail?.value ?? (e.target as any)?.value ?? 0);
    minScore = val;
    minScoreVal.textContent = String(val);
    updatePool();
  });

  container.querySelectorAll('#pick-eps-chips .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      maxEps = (btn as HTMLElement).dataset.eps as any;
      container.querySelectorAll('#pick-eps-chips .chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      updatePool();
    });
  });

  holdBtn.addEventListener('confirm', summon);
  container.querySelector('#pick-quick-btn')?.addEventListener('click', summon);

  updatePool();
  return () => {};
}
