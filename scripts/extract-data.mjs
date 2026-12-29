#!/usr/bin/env node
/**
 * Extracts:
 *  1. AniList Planning list (diablo003) from the logged-in Brave tab
 *  2. Instagram Saved "Anime" collection (17995594355969584) from the logged-in Brave tab
 * Enriches all anime with AniList GraphQL metadata + Jikan (MAL) ratings,
 * caches Instagram thumbnails locally in public/ig-thumbs/, and writes:
 *  - src/data/anime.json
 *  - src/data/instagram-vault.json
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CDP_SCRIPT = 'C:\\Users\\ninja\\.gemini\\config\\skills\\brave-cdp-browser\\scripts\\brave-cdp.mjs';
const IG_COLLECTION_ID = '17995594355969584';
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const THUMBS_DIR = path.join(ROOT, 'public', 'ig-thumbs');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(THUMBS_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cdp(args) {
  const out = execFileSync(process.execPath, [CDP_SCRIPT, ...args], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });
  return JSON.parse(out);
}

function findTabs() {
  const tabs = cdp(['tabs']);
  const anilistTab = tabs.find((t) => t.url.includes('anilist.co/user/diablo003'));
  const igTab = tabs.find((t) => t.url.includes(`instagram.com/chetan__30__/saved/anime/${IG_COLLECTION_ID}`));
  if (!anilistTab) throw new Error('AniList Planning tab not found in Brave.');
  if (!igTab) throw new Error('Instagram Saved Anime tab not found in Brave.');
  return { anilistTab, igTab };
}

function extractAniListIds(tabId) {
  console.log('[1/5] Extracting AniList Planning list from Brave...');
  const expr = `(async () => {
    const seen = new Map();
    const collect = () => {
      for (const a of document.querySelectorAll('a[href*="/anime/"]')) {
        const m = a.href.match(/\\/anime\\/(\\d+)\\//);
        if (m) {
          const id = Number(m[1]);
          const title = a.textContent.trim();
          if (title && !seen.has(id)) seen.set(id, title);
        }
      }
    };
    collect();
    let prev = 0;
    for (let i = 0; i < 20; i++) {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise(r => setTimeout(r, 350));
      collect();
      if (seen.size === prev && i >= 3) break;
      prev = seen.size;
    }
    window.scrollTo(0, 0);
    return Array.from(seen.entries()).map(([id, title]) => ({ id, title }));
  })()`;
  const list = cdp(['eval', expr, '--tab', tabId]);
  console.log(`   -> Found ${list.length} AniList Planning anime.`);
  return list;
}

async function extractInstagramCollection(tabId) {
  console.log('[2/5] Paginating Instagram Saved Anime collection from Brave...');
  const items = [];
  const seenCodes = new Set();
  let maxId = null;
  let page = 0;

  while (page < 60) {
    page++;
    const urlPath = maxId
      ? `/api/v1/feed/collection/${IG_COLLECTION_ID}/posts/?max_id=${encodeURIComponent(maxId)}`
      : `/api/v1/feed/collection/${IG_COLLECTION_ID}/posts/`;

    const expr = `(async () => {
      const res = await fetch(${JSON.stringify(urlPath)}, {
        headers: { 'x-ig-app-id': '936619743392459' },
        credentials: 'include'
      });
      if (!res.ok) return { ok: false, status: res.status };
      const json = await res.json();
      const items = (json.items || []).map(entry => {
        const m = entry.media || entry;
        if (!m || !m.code) return null;
        const mediaType = m.media_type === 8 ? 'carousel' : (m.media_type === 2 ? 'reel' : 'photo');
        const thumbUrl =
          m.image_versions2?.candidates?.[0]?.url ||
          m.carousel_media?.[0]?.image_versions2?.candidates?.[0]?.url ||
          '';
        return {
          code: m.code,
          url: 'https://www.instagram.com/' + (mediaType === 'reel' ? 'reel/' : 'p/') + m.code + '/',
          username: m.user?.username || '',
          fullName: m.user?.full_name || '',
          mediaType,
          carouselCount: Array.isArray(m.carousel_media) ? m.carousel_media.length : 1,
          takenAt: m.taken_at ? m.taken_at * 1000 : null,
          likeCount: m.like_count ?? null,
          caption: m.caption?.text || '',
          thumbUrl
        };
      }).filter(Boolean);
      return { ok: true, more_available: !!json.more_available, next_max_id: json.next_max_id || null, items };
    })()`;

    const res = cdp(['eval', expr, '--tab', tabId]);
    if (!res?.ok) break;
    for (const item of res.items || []) {
      if (!seenCodes.has(item.code)) {
        seenCodes.add(item.code);
        items.push(item);
      }
    }
    if (!res.more_available || !res.next_max_id) break;
    maxId = res.next_max_id;
    await sleep(350);
  }
  console.log(`   -> Fetched ${items.length} Instagram saved posts across ${page} page(s).`);
  return items;
}

async function cacheThumbnails(igPosts) {
  console.log('[3/5] Caching Instagram thumbnails locally...');
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  const concurrency = 6;
  let idx = 0;

  async function worker() {
    while (idx < igPosts.length) {
      const post = igPosts[idx++];
      const fileName = `${post.code}.jpg`;
      const dest = path.join(THUMBS_DIR, fileName);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 500) {
        post.localThumb = `./ig-thumbs/${fileName}`;
        skipped++;
        continue;
      }
      if (!post.thumbUrl) {
        post.localThumb = null;
        continue;
      }
      try {
        const res = await fetch(post.thumbUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        fs.writeFileSync(dest, buf);
        post.localThumb = `./ig-thumbs/${fileName}`;
        downloaded++;
      } catch {
        post.localThumb = null;
        failed++;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`   -> Thumbnails: ${downloaded} downloaded, ${skipped} cached, ${failed} unavailable.`);
}

const GENERIC_BLACKLIST = new Set([
  'anime', 'animes', 'manga', 'otaku', 'weeb', 'crunchyroll', 'netflix', 'aniplex',
  'shonen', 'shounen', 'seinen', 'shoujo', 'isekai', 'romance', 'action', 'fantasy',
  'comedy', 'drama', 'sliceoflife', 'animeedits', 'animereels', 'animerecommendations',
  'animerecommendation', 'animenews', 'animecommunity', 'animelover', 'animefan',
  'animeworld', 'animeart', 'animegirl', 'animeboy', 'amv', 'sakuga', 'fyp', 'viral',
  'explore', 'trending', 'reels', 'instagram', 'japan', 'japanese', 'kawaii', 'waifu',
  'husbando', 'top10', 'bestanime', 'newanime', 'upcominganime', 'anime2025', 'anime2026',
  'anime2027', 'watch', 'episode', 'season', 'trailer', 'teaser', 'pv', 'op', 'ed',
  'part', 'part1', 'part2', 'part3', 'hidden', 'gems', 'underrated', 'overrated',
  'mustwatch', 'watchlist', 'recommendations', 'rec', 'recs', 'sauce'
]);

function cleanCandidate(raw) {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/^[\s\-–—•*:|.,#0-9()]+/, '')
    .replace(/[\s\-–—•*:|.,!?"'()]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCandidatesFromCaption(caption) {
  if (!caption) return [];
  const candidates = new Set();

  // 1. Japanese brackets 『...』
  for (const m of caption.matchAll(/『([^』]{2,60})』/g)) {
    const c = cleanCandidate(m[1]);
    if (c.length >= 2) candidates.add(c);
  }

  // 2. Explicit labels: Sauce:, Anime:, Title:, Name:, Show:
  for (const m of caption.matchAll(/(?:^|\n|\s)(?:sauce|anime|title|name|show)\s*[:：\-–—]\s*([^\n#|•]{2,70})/gi)) {
    const c = cleanCandidate(m[1]);
    if (c.length >= 2 && c.length <= 65 && !GENERIC_BLACKLIST.has(c.toLowerCase())) {
      candidates.add(c);
    }
  }

  // 3. "Watch <Title> on Crunchyroll / Netflix / HIDIVE / Prime / Disney+"
  for (const m of caption.matchAll(/watch\s+([^\n!?.]{2,65}?)\s+on\s+(?:crunchyroll|netflix|hidive|prime|disney|hulu|ani-one|muse)/gi)) {
    const c = cleanCandidate(m[1]);
    if (c.length >= 2 && !GENERIC_BLACKLIST.has(c.toLowerCase())) {
      candidates.add(c);
    }
  }

  // 4. Numbered list lines like "1. Frieren: Beyond Journey's End" or "1) Blue Box"
  for (const m of caption.matchAll(/(?:^|\n)\s*(?:1?\d)[.)\-:]\s*([^\n#@]{3,70})/g)) {
    const c = cleanCandidate(m[1].split(/\s[-–—|]\s/)[0]);
    if (c.length >= 3 && c.length <= 65 && !GENERIC_BLACKLIST.has(c.toLowerCase())) {
      candidates.add(c);
    }
  }

  // 5. Quoted titles "Title"
  for (const m of caption.matchAll(/[""「]([^""」\n]{3,55})[""」]/g)) {
    const c = cleanCandidate(m[1]);
    if (c.length >= 3 && !GENERIC_BLACKLIST.has(c.toLowerCase()) && !/^part\s*\d/i.test(c)) {
      candidates.add(c);
    }
  }

  return Array.from(candidates).slice(0, 6);
}

const ANILIST_MEDIA_FIELDS = `
  id
  idMal
  title { romaji english native }
  averageScore
  meanScore
  popularity
  episodes
  duration
  format
  status
  season
  seasonYear
  genres
  description(asHtml: false)
  coverImage { extraLarge large color }
  bannerImage
  siteUrl
  trailer { id site }
  studios(isMain: true) { nodes { name } }
`;

async function anilistQuery(query, variables) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after') || 15) * 1000;
      console.log(`   [AniList 429] waiting ${Math.round(wait / 1000)}s...`);
      await sleep(wait + 500);
      continue;
    }
    if (!res.ok) return null;
    const json = await res.json();
    return json.data || null;
  }
  return null;
}

async function fetchAniListByIds(ids) {
  const results = new Map();
  for (let i = 0; i < ids.length; i += 25) {
    const chunk = ids.slice(i, i + 25);
    const data = await anilistQuery(
      `query($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { ${ANILIST_MEDIA_FIELDS} } } }`,
      { ids: chunk }
    );
    for (const m of data?.Page?.media || []) {
      results.set(m.id, m);
    }
    await sleep(450);
  }
  return results;
}

function normalizeTitle(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, ' ')
    .trim();
}

function isReasonableMatch(queryStr, media) {
  const q = normalizeTitle(queryStr);
  if (!q || q.length < 3) return false;
  const titles = [media.title?.english, media.title?.romaji, media.title?.native]
    .filter(Boolean)
    .map(normalizeTitle);
  for (const t of titles) {
    if (!t) continue;
    if (t === q || t.includes(q) || q.includes(t)) return true;
    const qWords = q.split(' ').filter((w) => w.length > 2);
    const tWords = new Set(t.split(' ').filter((w) => w.length > 2));
    if (qWords.length >= 2) {
      const overlap = qWords.filter((w) => tWords.has(w)).length;
      if (overlap / qWords.length >= 0.7) return true;
    }
  }
  return false;
}

async function searchAniListTitle(title) {
  const data = await anilistQuery(
    `query($s: String) { Page(perPage: 3) { media(search: $s, type: ANIME, sort: SEARCH_MATCH) { ${ANILIST_MEDIA_FIELDS} } } }`,
    { s: title }
  );
  const candidates = data?.Page?.media || [];
  for (const m of candidates) {
    if (isReasonableMatch(title, m)) return m;
  }
  return null;
}

async function fetchJikanMalScore(idMal) {
  if (!idMal) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`https://api.jikan.moe/v4/anime/${idMal}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (res.status === 429) {
        await sleep(1200 * (attempt + 1));
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      const d = json.data;
      if (!d) return null;
      return {
        score: d.score ?? null,
        scoredBy: d.scored_by ?? null,
        rank: d.rank ?? null,
        url: d.url || `https://myanimelist.net/anime/${idMal}`,
      };
    } catch {
      await sleep(500);
    }
  }
  return null;
}

function stripHtml(text) {
  return (text || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function toAnimeRecord(media, sources, igPostCodes, malData) {
  return {
    id: `al-${media.id}`,
    anilistId: media.id,
    malId: media.idMal ?? null,
    title: media.title?.english || media.title?.romaji || media.title?.native || 'Unknown',
    titleRomaji: media.title?.romaji || '',
    titleNative: media.title?.native || '',
    anilistScore: media.averageScore ?? media.meanScore ?? null,
    malScore: malData?.score ?? null,
    malScoredBy: malData?.scoredBy ?? null,
    malRank: malData?.rank ?? null,
    malUrl: malData?.url || (media.idMal ? `https://myanimelist.net/anime/${media.idMal}` : null),
    anilistUrl: media.siteUrl || `https://anilist.co/anime/${media.id}`,
    episodes: media.episodes ?? null,
    duration: media.duration ?? null,
    format: media.format || 'TV',
    status: media.status || 'UNKNOWN',
    season: media.season || null,
    seasonYear: media.seasonYear || null,
    genres: media.genres || [],
    studios: (media.studios?.nodes || []).map((s) => s.name),
    description: stripHtml(media.description),
    coverImage: media.coverImage?.extraLarge || media.coverImage?.large || '',
    accentColor: media.coverImage?.color || '#ff5fa8',
    bannerImage: media.bannerImage || null,
    trailerUrl:
      media.trailer?.site === 'youtube' && media.trailer?.id
        ? `https://www.youtube.com/watch?v=${media.trailer.id}`
        : null,
    sources: Array.from(sources),
    igPostCodes: Array.from(igPostCodes),
  };
}

async function main() {
  const { anilistTab, igTab } = findTabs();
  const anilistRaw = extractAniListIds(anilistTab.id);
  const igPosts = await extractInstagramCollection(igTab.id);

  await cacheThumbnails(igPosts);

  console.log('[4/5] Enriching AniList Planning & matching Instagram captions...');
  const anilistIds = anilistRaw.map((x) => x.id);
  const mediaById = await fetchAniListByIds(anilistIds);

  // Track source sets and linked IG posts per anilistId
  const sourcesMap = new Map();
  const igLinksMap = new Map();
  for (const id of mediaById.keys()) {
    sourcesMap.set(id, new Set(['anilist']));
    igLinksMap.set(id, new Set());
  }

  // Match Instagram captions against AniList
  const searchCache = new Map();
  let matchedPostsCount = 0;

  for (const post of igPosts) {
    const candidates = extractCandidatesFromCaption(post.caption);
    post.extractedTitles = candidates;
    post.matchedAnimeIds = [];

    for (const cand of candidates) {
      const key = normalizeTitle(cand);
      let matched = searchCache.get(key);
      if (matched === undefined) {
        matched = await searchAniListTitle(cand);
        searchCache.set(key, matched);
        await sleep(750);
      }
      if (matched) {
        if (!mediaById.has(matched.id)) {
          mediaById.set(matched.id, matched);
          sourcesMap.set(matched.id, new Set(['instagram']));
          igLinksMap.set(matched.id, new Set());
        } else {
          sourcesMap.get(matched.id).add('instagram');
        }
        igLinksMap.get(matched.id).add(post.code);
        const animeKey = `al-${matched.id}`;
        if (!post.matchedAnimeIds.includes(animeKey)) {
          post.matchedAnimeIds.push(animeKey);
        }
      }
    }
    if (post.matchedAnimeIds.length > 0) matchedPostsCount++;
  }

  console.log(
    `   -> Total unique anime: ${mediaById.size} (${anilistIds.length} from AniList, ${matchedPostsCount}/${igPosts.length} IG posts matched to AniList).`
  );

  console.log('[5/5] Checking Jikan (MAL) API availability...');
  let jikanAvailable = false;
  try {
    const probe = await fetch('https://api.jikan.moe/v4/anime/5114', {
      signal: AbortSignal.timeout(3000),
    });
    jikanAvailable = probe.ok;
  } catch {
    jikanAvailable = false;
  }

  if (!jikanAvailable) {
    console.log('   -> Jikan API is currently unreachable (timeout). Saving AniList scores + direct MAL links.');
  }

  const animeList = [];
  let done = 0;
  for (const [id, media] of mediaById.entries()) {
    const malData = jikanAvailable ? await fetchJikanMalScore(media.idMal) : null;
    animeList.push(toAnimeRecord(media, sourcesMap.get(id), igLinksMap.get(id), malData));
    done++;
    if (jikanAvailable && (done % 10 === 0 || done === mediaById.size)) {
      console.log(`   -> MAL ratings fetched: ${done}/${mediaById.size}`);
    }
    if (jikanAvailable) await sleep(450);
  }

  // Sort by highest combined score (MAL*10 + AniList average) descending
  animeList.sort((a, b) => {
    const scoreA = ((a.anilistScore ?? 0) + (a.malScore ? a.malScore * 10 : a.anilistScore ?? 0)) / 2;
    const scoreB = ((b.anilistScore ?? 0) + (b.malScore ? b.malScore * 10 : b.anilistScore ?? 0)) / 2;
    return scoreB - scoreA;
  });

  const vaultOutput = igPosts.map(({ thumbUrl, ...rest }) => rest);

  fs.writeFileSync(
    path.join(DATA_DIR, 'anime.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        stats: {
          totalAnime: animeList.length,
          anilistPlanningCount: anilistIds.length,
          instagramPostsCount: vaultOutput.length,
          instagramMatchedPostsCount: matchedPostsCount,
          overlapCount: animeList.filter((a) => a.sources.length === 2).length,
        },
        items: animeList,
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(DATA_DIR, 'instagram-vault.json'),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        collectionId: IG_COLLECTION_ID,
        count: vaultOutput.length,
        items: vaultOutput,
      },
      null,
      2
    )
  );

  console.log('Done! Wrote src/data/anime.json and src/data/instagram-vault.json.');
}

main().catch((err) => {
  console.error('Extraction failed:', err);
  process.exit(1);
});
