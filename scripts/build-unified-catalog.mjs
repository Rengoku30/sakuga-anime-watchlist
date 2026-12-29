#!/usr/bin/env node
/**
 * Builds the complete, 100% self-contained unified anime catalog (src/data/anime.json)
 * combining:
 *  - All 34 AniList Planning entries (diablo003)
 *  - Every single anime extracted from all 24 Instagram Saved posts (captions + all 105 carousel slides)
 * Enriched via AniList GraphQL with fallback metadata for brand-new/indie titles not yet on AniList.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANIME_JSON = path.join(ROOT, 'src', 'data', 'anime.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Load existing 34 AniList Planning records from previous extraction
const existing = JSON.parse(fs.readFileSync(ANIME_JSON, 'utf8'));
const anilistPlanningItems = existing.items.filter((a) => a.sources.includes('anilist'));
console.log(`Loaded ${anilistPlanningItems.length} AniList Planning anime.`);

// Complete list of every anime extracted from all 24 Instagram saved posts (reels, captions, and all 105 carousel slides)
const INSTAGRAM_ANIME = [
  // Single-anime reels & announcements
  { search: 'Uchi no Otoutodomo ga Sumimasen', fallbackTitle: 'Please Excuse My Younger Brothers', tag: 'Instagram Reel' },
  { search: 'A Sign of Affection', tag: 'Instagram Reel' },
  { search: 'In the Clear Moonlit Dusk', tag: 'Instagram Saved' },
  { search: 'Megane, Tokidoki, Yankee-kun', fallbackTitle: 'Glasses With a Chance of Delinquent', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy', 'School'], studios: ['Studio Flad', 'Wao World'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'Hiro Momose wants to enjoy a peaceful high school life, until she crosses paths with Dan Ichikura, a quiet boy with glasses who is actually a former delinquent.' } },
  { search: 'The Guy She Was Interested in Wasn\'t a Guy at All', tag: '2027 Upcoming' },
  { search: 'Jirai nandesu ka? Chihara-san', fallbackTitle: 'Are You a Jirai Girl, Chihara-san?', tag: '2027 Upcoming', fallback: { genres: ['Comedy', 'Romance'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'Everyone thinks Chihara is a walking red flag because of her intimidating jirai-kei style, but Kuroki discovers her unexpectedly sweet side.' } },
  { search: 'Bless', fallbackTitle: 'Bless', tag: '2027 Upcoming', fallback: { genres: ['Drama', 'Romance', 'Slice of Life'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'Aia Udagawa dreams of becoming a makeup artist while Jun Sumisaki dreams of becoming a model despite lacking confidence. Together they enter a school fashion contest and chase their dreams.' } },
  { search: 'I Want to Eat Your Pancreas', tag: 'Emotional Picks' },
  { search: 'Saijo no Osewa', fallbackTitle: 'Rich Girl Caretaker', tag: 'Instagram Reel', fallback: { genres: ['Romance', 'Comedy', 'School'], status: 'NOT_YET_RELEASED', description: 'Itsuki Tomonari, an ordinary student, rescues wealthy heiress Hinako Konohana from kidnappers and secretly becomes her personal caregiver at an elite school.' } },
  { search: 'Kimi to Hanabi to Yakusoku to', fallbackTitle: 'You, Fireworks, and Our Promise', tag: '2026 Movie', fallback: { format: 'MOVIE', episodes: 1, genres: ['Romance', 'Drama'], studios: ['SynergySP', 'The Answer Studio'], seasonYear: 2026, status: 'NOT_YET_RELEASED', description: 'Makoto Natsume is suddenly confessed to by Aki Hayama, who brings up a painting of fireworks and her grandmother\'s story about meeting a boy named Makoto Natsume in the future.' } },
  { search: 'Neko to Ryuu', fallbackTitle: 'The Cat and the Dragon', tag: 'Instagram Reel', fallback: { genres: ['Adventure', 'Fantasy', 'Comedy'], seasonYear: 2026, description: 'A heartwarming fantasy adventure following a fire-breathing dragon raised by a mother cat and the magical bond they share.' } },
  { search: 'Tetsunabe no Jan!', fallbackTitle: 'Iron Wok Jan', tag: 'Instagram Reel', fallback: { genres: ['Action', 'Comedy', 'Gourmet'], description: 'Jan Akiyama is a ruthless culinary genius who believes cooking is a battlefield where only the strongest survive, challenging rival chefs in high-stakes Chinese cuisine duels.' } },
  { search: 'Zhen Hun Jie', fallbackTitle: 'Rakshasa Street', tag: 'Instagram Reel' },
  { search: 'Wasted Chef', fallbackTitle: 'Wasted Chef (Suterareta Ryourinin)', tag: 'Original Film', fallback: { format: 'MOVIE', episodes: 1, genres: ['Adventure', 'Fantasy', 'Drama'], studios: ['CLAP'], seasonYear: 2026, status: 'NOT_YET_RELEASED', description: 'A young chef chasing a lost flavor lands in a ruined city without taste. Saved by a girl named Kasumi, his cooking awakens forgotten memories as a dark force threatens to erase all desire.' } },
  { search: '__CUSTOM__Life as a Wanted Person', fallbackTitle: 'Life as a Wanted Person', tag: 'Instagram Reel', fallback: { format: 'ONA', episodes: 12, genres: ['Action', 'Drama', 'Thriller'], studios: ['Trimz Inc.'], status: 'RELEASING', description: 'After being framed for a high-profile crime he didn\'t commit, an ordinary man is thrust into a brutal world of survival, evading lethal bounty hunters and corrupt authorities to clear his name.' } },

  // DZiH4xaCEll — "Anime You Can't Stop Watching"
  { search: 'Pluto', tag: 'Can\'t Stop Watching' },
  { search: 'Odd Taxi', tag: 'Can\'t Stop Watching' },
  { search: 'Terror in Resonance', tag: 'Can\'t Stop Watching' },
  { search: 'ID: INVADED', tag: 'Can\'t Stop Watching' },
  { search: 'Summer Time Rendering', tag: 'Can\'t Stop Watching' },
  { search: 'Akudama Drive', tag: 'Can\'t Stop Watching' },
  { search: 'My Home Hero', tag: 'Can\'t Stop Watching' },
  { search: 'Mob Psycho 100', tag: 'Can\'t Stop Watching' },
  { search: 'Baccano!', tag: 'Can\'t Stop Watching' },
  { search: '91 Days', tag: 'Can\'t Stop Watching' },

  // DgVC3FUDSNy — "15 Romantic Anime That Will Make Your Heart Beat Faster"
  { search: 'The Fragrant Flower Blooms with Dignity', tag: 'Romantic Anime' },
  { search: 'Horimiya', tag: 'Romantic Anime' },
  { search: 'My Love Story!!', tag: 'Romantic Anime' },
  { search: 'My Love Story with Yamada-kun at Lv999', tag: 'Romantic Anime' },
  { search: 'My Dress-Up Darling', tag: 'Romantic Anime' },
  { search: 'The Dangers in My Heart', tag: 'Romantic Anime' },
  { search: 'Tsuki ga Kirei', tag: 'Romantic Anime' },
  { search: 'Tsurezure Children', tag: 'Romantic Anime' },
  { search: 'Kimi ni Todoke', tag: 'Romantic Anime' },
  { search: 'Insomniacs After School', tag: 'Romantic Anime' },
  { search: 'Boarding School Juliet', tag: 'Romantic Anime' },
  { search: 'Toradora!', tag: 'Romantic Anime' },
  { search: 'Blue Box', tag: 'Romantic Anime' },
  { search: 'The Ice Guy and His Cool Female Colleague', tag: 'Romantic Anime' },
  { search: 'Kaguya-sama: Love is War', tag: 'Romantic Anime' },

  // DadPsZVl6Mw — "Romcom anime part2"
  { search: 'Rent-a-Girlfriend', tag: 'Romcom Picks' },
  { search: 'Komi Can\'t Communicate', tag: 'Romcom Picks' },
  { search: 'My Teen Romantic Comedy SNAFU', tag: 'Romcom Picks' },
  { search: 'The Angel Next Door Spoils Me Rotten', tag: 'Romcom Picks' },
  { search: 'Smoking Behind the Supermarket with You', tag: 'Romcom Picks' },

  // DcwVjZEE4DN — "Underrated Romance / Drama"
  { search: 'Just Because!', tag: 'Hidden Gems' },
  { search: 'Sing "Yesterday" for Me', tag: 'Hidden Gems' },
  { search: 'A Lull in the Sea', tag: 'Hidden Gems' },
  { search: 'Her Blue Sky', tag: 'Hidden Gems' },
  { search: 'Words Bubble Up Like Soda Pop', tag: 'Hidden Gems' },
  { search: 'Iroduku: The World in Colors', tag: 'Hidden Gems' },
  { search: 'The Anthem of the Heart', tag: 'Hidden Gems' },
  { search: 'Taisho Otome Fairy Tale', tag: 'Hidden Gems' },
  { search: 'Waiting in the Summer', tag: 'Hidden Gems' },

  // Dd4CFxigC-9 — "Best Slow Burn Romance Anime"
  { search: 'Snow White with the Red Hair', tag: 'Slow Burn Romance' },
  { search: 'Recovery of an MMO Junkie', tag: 'Slow Burn Romance' },
  { search: 'Bloom Into You', tag: 'Slow Burn Romance' },
  { search: 'Skip and Loafer', tag: 'Slow Burn Romance' },
  { search: 'Fruits Basket (2019)', tag: 'Slow Burn Romance' },
  { search: 'Ouran High School Host Club', tag: 'Slow Burn Romance' },
  { search: 'Yona of the Dawn', tag: 'Slow Burn Romance' },
  { search: 'Lovely Complex', tag: 'Slow Burn Romance' },
  { search: 'Rascal Does Not Dream of Bunny Girl Senpai', tag: 'Slow Burn Romance' },
  { search: 'Yakuza Fiancé', tag: 'Slow Burn Romance' },

  // DgprVzzk-Kd — "Best Anime of the Last 5 Years"
  { search: 'To Be Hero X', tag: 'Best of Last 5 Years' },
  { search: 'Witch Hat Atelier', tag: 'Best of Last 5 Years' },
  { search: 'Lord of Mysteries', tag: 'Best of Last 5 Years' },
  { search: 'Kaiju No. 8', tag: 'Best of Last 5 Years' },
  { search: 'Buddy Daddies', tag: 'Best of Last 5 Years' },
  { search: 'Look Back', tag: 'Best of Last 5 Years' },
  { search: 'The Summer Hikaru Died', tag: 'Best of Last 5 Years' },
  { search: 'Sonny Boy', tag: 'Best of Last 5 Years' },
  { search: 'Shangri-La Frontier', tag: 'Best of Last 5 Years' },
  { search: 'Sakamoto Days', tag: 'Best of Last 5 Years' },
  { search: '86 EIGHTY-SIX', tag: 'Best of Last 5 Years' },
  { search: 'Cyberpunk: Edgerunners', tag: 'Best of Last 5 Years' },
  { search: 'SPY x FAMILY', tag: 'Best of Last 5 Years' },
  { search: 'BLUE LOCK', tag: 'Best of Last 5 Years' },
  { search: 'Clevatess', tag: 'Best of Last 5 Years' },

  // DgrLJV3CNnd — "Romance Anime to Look Forward to in 2027"
  { search: 'Alya Sometimes Hides Her Feelings in Russian', tag: '2027 Upcoming' },
  { search: 'Bride of the Barrier Master', tag: '2027 Upcoming' },
  { search: 'Fall in Love, You False Angels', tag: '2027 Upcoming' },
  { search: 'The Remarried Empress', tag: '2027 Upcoming' },
  { search: 'King\'s Proposal', tag: '2027 Upcoming' },
  { search: 'Tune In to the Midnight Heart', tag: '2027 Upcoming' },
  { search: 'Medaka Kuroiwa Is Impervious to My Charms', tag: '2027 Upcoming' },
  { search: 'Spice and Wolf: Merchant Meets the Wise Wolf', tag: '2027 Upcoming' },
  { search: 'Kanan-sama wa Akumade Choroi', fallbackTitle: 'Mistress Kanan Is Devilishly Easy', tag: '2027 Upcoming' },
  { search: 'Beat & Motion', tag: '2027 Upcoming' },
  { search: 'The World\'s Finest Assassin Gets Reincarnated in Another World as an Aristocrat', tag: '2027 Upcoming' },
  { search: 'Though I Am an Inept Villainess', tag: '2027 Upcoming' },
  { search: 'Spirit Circle', tag: '2027 Upcoming' },
  { search: 'Studio Cabana', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Music', 'Drama'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A tender high school romance centered around music, unspoken feelings, and a quiet bandmate at Studio Cabana.' } },
  { search: 'Now That We Draw', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy', 'Slice of Life'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'Two aspiring manga artists team up to create a romance manga together while learning what real love feels like.' } },
  { search: 'Isshiki-san wa Koi wo Shiritai', fallbackTitle: 'Isshiki-san Wants to Know About Love', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A serious police inspector starts fake-dating a gentle detective so she can understand what falling in love actually feels like.' } },
  { search: 'Dengeki Daisy', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy', 'Drama'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'After her brother passes away, Teru finds comfort in mysterious text messages from "DAISY", unaware that he is closer than she thinks.' } },
  { search: 'Kusunoki-san wa Koukou Debut ni Shippai shite Iru', fallbackTitle: 'Kusunoki\'s Flunking Her High School Glow-Up', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy', 'School'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A former shy girl attempts a high school glow-up, only to run into a classmate who remembers her past self.' } },
  { search: 'Seibetsu Mona Lisa no Kimi e', fallbackTitle: 'Just Like Mona Lisa', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Drama'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'In a world where everyone chooses their gender at age 12, Hinase remains genderless at 18 — until two childhood friends confess their love.' } },
  { search: 'Nanatsuya: Shinobu no Housekibako', fallbackTitle: 'Nanatsu-ya: Shinobu and Her Jewelry Box', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Mystery', 'Slice of Life'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A pawnshop heiress who can sense the auras of gemstones teams up with a brilliant gemologist to uncover the stories behind precious jewels.' } },
  { search: 'Hime Kishi-sama no Himo', fallbackTitle: 'The Kept Man of the Princess Knight', tag: '2027 Upcoming' },
  { search: 'My Crush\'s Crush', fallbackTitle: 'My Crush\'s Crush', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Comedy', 'School'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A heartfelt romantic comedy about navigating unrequited feelings and unexpected friendships.' } },
  { search: 'Tales of Matsurika', fallbackTitle: 'Tales of Matsurika', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Fantasy', 'Historical'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'A young woman with a photographic memory becomes entangled in imperial court intrigue and romance.' } },
  { search: 'Wound & Bandage', fallbackTitle: 'Wound & Bandage', tag: '2027 Upcoming', fallback: { genres: ['Romance', 'Drama'], seasonYear: 2027, status: 'NOT_YET_RELEASED', description: 'An emotional drama exploring healing, vulnerability, and quiet connection.' } },

  // DdOxLgVE-OI — "Emotional / Must-Watch Classics"
  { search: 'Violet Evergarden', tag: 'Emotional Picks' },
  { search: 'Angel Beats!', tag: 'Emotional Picks' },
  { search: 'Anohana: The Flower We Saw That Day', tag: 'Emotional Picks' },
  { search: 'DARLING in the FRANXX', tag: 'Emotional Picks' },
  { search: 'Your Lie in April', tag: 'Emotional Picks' },
  { search: 'Akame ga Kill!', tag: 'Emotional Picks' },
  { search: 'Grave of the Fireflies', tag: 'Emotional Picks' },
  { search: 'Your Name.', tag: 'Emotional Picks' },
  { search: 'The Promised Neverland', tag: 'Emotional Picks' },
  { search: 'CLANNAD: After Story', tag: 'Emotional Picks' },
  { search: 'DEVILMAN crybaby', tag: 'Emotional Picks' },
];

const ANILIST_FIELDS = `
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

async function searchAniList(term) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          query: `query($s: String) { Media(search: $s, type: ANIME) { ${ANILIST_FIELDS} } }`,
          variables: { s: term },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 429) {
        const wait = Number(res.headers.get('retry-after') || 15) * 1000;
        console.log(`  [AniList 429] pausing ${Math.round(wait / 1000)}s...`);
        await sleep(wait + 500);
        continue;
      }
      if (!res.ok) return null;
      const json = await res.json();
      return json.data?.Media || null;
    } catch {
      await sleep(700);
    }
  }
  return null;
}

function normalize(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function matchConfidence(query, media) {
  const q = normalize(query);
  const candidates = [media.title?.english, media.title?.romaji, media.title?.native]
    .filter(Boolean)
    .map(normalize);
  for (const c of candidates) {
    if (!c) continue;
    if (c === q || c.includes(q) || q.includes(c)) return true;
    const qw = q.split(' ').filter((w) => w.length > 2);
    const cw = new Set(c.split(' ').filter((w) => w.length > 2));
    if (qw.length >= 2 && qw.filter((w) => cw.has(w)).length / qw.length >= 0.6) return true;
  }
  return false;
}

async function main() {
  const byId = new Map();
  for (const item of anilistPlanningItems) {
    byId.set(item.id, {
      ...item,
      sources: ['anilist'],
      igTags: [],
    });
  }

  let matchedCount = 0;
  let customCount = 0;
  const seenCustom = new Set();

  console.log(`Resolving ${INSTAGRAM_ANIME.length} Instagram anime titles against AniList GraphQL...`);

  for (let i = 0; i < INSTAGRAM_ANIME.length; i++) {
    const entry = INSTAGRAM_ANIME[i];
    let media = null;

    if (!entry.search.startsWith('__CUSTOM__')) {
      const m = await searchAniList(entry.search);
      if (m && (matchConfidence(entry.search, m) || (entry.fallbackTitle && matchConfidence(entry.fallbackTitle, m)))) {
        media = m;
      }
      await sleep(680); // Stay comfortably under AniList's 90 req/min limit
    }

    if (media) {
      matchedCount++;
      const key = `al-${media.id}`;
      if (byId.has(key)) {
        const cur = byId.get(key);
        if (!cur.sources.includes('instagram')) cur.sources.push('instagram');
        if (entry.tag && !cur.igTags.includes(entry.tag)) cur.igTags.push(entry.tag);
      } else {
        byId.set(key, {
          id: key,
          anilistId: media.id,
          malId: media.idMal ?? null,
          title: media.title?.english || media.title?.romaji || media.title?.native || entry.fallbackTitle || entry.search,
          titleRomaji: media.title?.romaji || '',
          titleNative: media.title?.native || '',
          anilistScore: media.averageScore ?? media.meanScore ?? null,
          malScore: null,
          malScoredBy: null,
          malRank: null,
          malUrl: media.idMal ? `https://myanimelist.net/anime/${media.idMal}` : null,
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
          sources: ['instagram'],
          igPostCodes: [],
          igTags: entry.tag ? [entry.tag] : [],
        });
      }
    } else if (entry.fallback || entry.fallbackTitle) {
      const title = entry.fallbackTitle || entry.search;
      const slug = normalize(title).replace(/\s+/g, '-');
      const key = `ig-${slug}`;
      if (!seenCustom.has(key)) {
        seenCustom.add(key);
        customCount++;
        const fb = entry.fallback || {};
        byId.set(key, {
          id: key,
          anilistId: 0,
          malId: null,
          title,
          titleRomaji: title,
          titleNative: '',
          anilistScore: null,
          malScore: null,
          malScoredBy: null,
          malRank: null,
          malUrl: null,
          anilistUrl: '',
          episodes: fb.episodes ?? null,
          duration: null,
          format: fb.format || 'TV',
          status: fb.status || 'NOT_YET_RELEASED',
          season: null,
          seasonYear: fb.seasonYear ?? 2027,
          genres: fb.genres || ['Romance'],
          studios: fb.studios || [],
          description: fb.description || 'Saved from your Instagram anime collection.',
          coverImage: '',
          accentColor: '#ff5fa8',
          bannerImage: null,
          trailerUrl: null,
          sources: ['instagram'],
          igPostCodes: [],
          igTags: entry.tag ? [entry.tag] : [],
        });
      }
    }

    if ((i + 1) % 20 === 0 || i === INSTAGRAM_ANIME.length - 1) {
      console.log(`  Progress: ${i + 1}/${INSTAGRAM_ANIME.length} (AniList matched: ${matchedCount}, upcoming/custom: ${customCount})`);
    }
  }

  const items = Array.from(byId.values()).sort((a, b) => {
    const sa = a.anilistScore ?? -1;
    const sb = b.anilistScore ?? -1;
    if (sb !== sa) return sb - sa;
    return a.title.localeCompare(b.title);
  });

  const anilistCount = items.filter((a) => a.sources.includes('anilist')).length;
  const instagramCount = items.filter((a) => a.sources.includes('instagram')).length;
  const overlapCount = items.filter((a) => a.sources.length === 2).length;

  fs.writeFileSync(
    ANIME_JSON,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        stats: {
          totalAnime: items.length,
          anilistPlanningCount: anilistCount,
          instagramAnimeCount: instagramCount,
          overlapCount,
        },
        items,
      },
      null,
      2
    )
  );

  console.log(`\nDONE! Unified catalog: ${items.length} unique anime (${anilistCount} AniList, ${instagramCount} Instagram, ${overlapCount} in both).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
