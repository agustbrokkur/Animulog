# Design review

A review of how the frontend looks, from December 2026. It was done by loading every main page in headless Chrome at 1600×1000 and at 400×850 (phone width), then checking the styling code behind what showed up.

The base is solid: the dark palette works, covers carry the grid pages, and giving each status group its own colour is a good idea. Most findings are about restraint and consistency, not a redesign.

**Suggested order:** 1, 2 and 5 first (small and safe), then 6 and 8 (biggest change in feel), then 10 and 11 (polish).

## Bugs that look like design problems

- [x] **1. The fonts never load.** `--font-display` (Bebas Neue), `--font-body` (Syne) and `--font-mono` (JetBrains Mono) are declared in [GlobalStyle.ts](apps/frontend/src/GlobalStyle.ts) and [index.css](apps/frontend/src/index.css), but nothing loads them: there's no `@font-face` and no font link in [index.html](apps/frontend/index.html). Everything falls back to Arial, Segoe UI or Consolas, so the logo and page titles aren't the intended look.
  - Either self-host them (for example `@fontsource/bebas-neue`) or remove the variables.
  - Suggestion: Bebas Neue for the logo and page titles, a plain sans for body text. Syne is a quirky face for dense lists.

- [x] **2. The bottom sidebar links are underlined.** Search, Statistics, Source Manager and Settings render as default underlined links in a hardcoded grey (`#9ca3af`). They also don't highlight the current page, unlike the main nav above them (the Settings page shows nothing selected).
  - In [BottomNav.tsx](apps/frontend/src/components/layout/sidebar/BottomNav.tsx): add `text-decoration: none`, use the theme colour variables, and reuse the main nav's active style.

- [x] **3. There is no layout for narrow windows.** The frontend has no `@media` queries. At 400px the 240px sidebar stays, the content gets about 160px, and the breadcrumb runs under the toolbar search box. Even half a laptop screen is tight.
  - Collapse the sidebar into a drawer (opened from a menu button in the toolbar) below about 900px.

- [x] **4. The Statistics stat cards overflow.** At 1600px the row of stat cards runs off the right edge (the 7th card is cut off), and labels are truncated ("Episodes watc…").
  - Use `grid-template-columns: repeat(auto-fit, minmax(…, 1fr))` so the cards wrap.
  - *Unverified:* the Status breakdown and Media type cards had an empty left half where the donut charts should be. This may only be the headless capture missing the chart animation, so check it in a real browser.
  > Done: the stat-card row and the donuts are gone (items 15 and 16), replaced by headline cards that wrap and stacked bars. recharts is no longer used and was removed.

- [x] **5. The theme setup is duplicated.** [index.css](apps/frontend/src/index.css) and [GlobalStyle.ts](apps/frontend/src/GlobalStyle.ts) define the same variables twice. index.css also:
  - uses `var(--text-h)` for headings, a variable that doesn't exist;
  - sets `color-scheme: light dark`, so on a light-mode OS the native scrollbars and form controls can turn light in this dark-only app.
  - Keep one source of tokens and set `color-scheme: dark`.

## Visual hierarchy

- [x] **6. The sidebar is too busy.** It has four coloured count pills, a red-tinted box around the nav, and a tinted box for every section group. With every block coloured, nothing stands out, and the red tint makes the whole nav look selected. The section list is also cut off behind the bottom links ("Saved For Later" is half visible).
  - Use plain backgrounds and put the colour only in the icon or dot.
  - Consider making the section groups collapsible.

- [x] **7. Overview repeats the same numbers.** The status counts appear in the sidebar pills, the six status tiles, the "All sections" grid and the sidebar section list. The "All sections" cards are tall and mostly empty.
  - Drop the "All sections" grid, since the Sections page already covers it.
  - Make the Watching row a proper "Continue watching" strip: bigger covers, the progress bar and a +1 episode button. The current cards are mostly empty space next to a small thumbnail.

- [x] **8. Red means too many things.** The same red is the brand colour, the selected nav item, the Add button, the Dropped status and every Delete button. On the Sections page that's 10 loud red Delete buttons, which draws the eye to the most destructive action on the page.
  - Move Edit and Delete into a "⋯" menu, or show them on hover.
  - Give destructive actions their own colour, separate from the brand.
  - The numbered column on the left of each Sections card also takes space for little value.
  > Done: Edit, Move up / Move down (which replace the order box for keyboard use) and Delete are in a ⋯ menu on Sections and Franchises. Delete buttons elsewhere are quiet: red text on a neutral button, filled only in the confirm dialog. Destructive actions use `--color-danger`, and the selected nav item is no longer red. Dropped keeps its red status colour.

- [x] **9. The entry page says things twice.** Status appears as the DROPPED pill and as the Status card. Progress appears as the bar with "1 / 12" and as the Episodes card. Keep one of each. The Added and Released dates are tiny, dim monospace and hard to read.

## Consistency and readability

- [x] **10. Some text is too dim to read.** `--text-dimmer` (`#55555f`) has a contrast ratio of about 2.6:1 on `--bg`, and less on the card background `--bg-3`. WCAG asks for at least 4.5:1 for normal text. It's used for dates, hints and the Settings descriptions, which are also only 11–12px.
  - Reaching 4.5:1 on `--bg-3` takes about `#85858f`, which is nearly `--text-dim` (`#8888a0`). So the simplest fix is to use `--text-dim` for all readable text and keep `--text-dimmer` for borders, separators and other decoration.

- [x] **11. The type scale and tokens have drifted.**
  - 14 different font sizes are in use, mostly 11–14px, so much of the interface reads as small on a large screen. Settle on about 5 sizes as variables.
  - `--radius` and `--radius-lg` exist but are mostly bypassed: 2, 3, 4, 5, 6, 10 and 20px all appear.
  - About 25 hardcoded colours mix Tailwind's cool greys and yellow (`#9ca3af`, `#d1d5db`, `#a1a1aa`, `#fbbf24`) with the theme's purple-tinted greys. Replace them with theme variables.

- [x] **12. Missing covers show as an empty dark box.** One card in the Library grid had no cover at all. A placeholder (the title on a gradient, or an initial) would look intentional.
  - *Unverified:* some Overview thumbnails were also blank, which may be lazy loading in the headless capture.

## Statistics page: layout and content

The Statistics page mostly reports on how the library is filed, not on what gets watched, and about half of it is empty. Meanwhile 794 of 900 entries have AniList data (air dates, community score, episode count and length) that the page barely uses.

Numbers below were computed from the library on 2026-12-01.

**Ground rule:** Statistics uses only what is already stored in the library: your own fields (status, progress, dates, scores, sections, relations) and the AniList data already saved in each entry's `source`. It never looks anything up on AniList, and it doesn't show anime that isn't in the library or information that changes over time, such as what's airing now. Entries without AniList data (106 of 900) still count wherever your own fields are enough; where a stat needs AniList data, say how many entries it covers.

### What isn't working

- [x] **13. About half the page is empty or a dash.** Average rating, Favorites, Rated, Rewatches, Year in Review, Rating Distribution, Top Franchises and Most Rewatched all show nothing, because no entry has a score or a finish date yet (the 480 watched entries came in with the April 2026 import).
  - Hide modules that have no data. Replace them with one small card saying what would turn them on, for example "Score entries to see your rating distribution".

- [x] **14. "Entries added vs. finished" can't say anything useful yet.** 898 of 900 entries were added in April 2026, so the chart is one spike for the import month, and "finished" is zero everywhere. It only becomes useful once finish dates build up. Until then, hide it or show finishes only.

- [x] **15. Ten equal stat cards give no hierarchy.** "Genres tracked", "Studios tracked" and "Metadata synced" are as large as hours watched. They are trivia or housekeeping; Metadata synced belongs on Source Manager.
  - The row also always overflows: the grid is fixed at 10 columns of at least 200px ([StatisticsPage.tsx:24-28](apps/frontend/src/pages/StatisticsPage.tsx#L24-L28)). See also item 4.

- [x] **16. The donuts say little.** TV is 786 of 900, so the Media Type donut is one big slice. The status split already shows on Overview and in the sidebar. A single stacked horizontal bar per breakdown says the same in a fifth of the space.

- [x] **17. "Entries by Section" is 21 bars about folders.** It repeats the sidebar and the Sections page. Remove it, or move it to the Sections page.

- [x] **18. Top Genres by raw count mostly reflects what anime gets made.** Action is first because most anime is Action. Share finished per genre (below) says more about taste.

### Better things to show, from data that already exists

- [x] **19. The backlog measured in time.** 341 entries, 5,451 episodes, about 2,205 hours (92 days of viewing). Watched so far: 3,397 hours (142 days), the figure the page already shows. Show watch time in days as well as hours, as MAL and AniList do.

- [x] **20. Backlog by length.** 217 of the 341 backlog entries are 13 episodes or fewer; 9 are over 100 episodes.

  | Episodes | 1–6 | 7–13 | 14–26 | 27–52 | 53–100 | 100+ |
  |---|---|---|---|---|---|---|
  | Backlog entries | 65 | 152 | 56 | 5 | 3 | 9 |

- [x] **21. Share finished by decade aired** (from `source.airedFrom`), as stacked bars per decade:

  | Decade | Watched / total | Share |
  |---|---|---|
  | 1960s | 0 / 3 | 0% |
  | 1970s | 1 / 6 | 17% |
  | 1980s | 7 / 24 | 29% |
  | 1990s | 18 / 31 | 58% |
  | 2000s | 68 / 102 | 67% |
  | 2010s | 178 / 297 | 60% |
  | 2020s | 175 / 328 | 53% |

- [x] **22. Share finished by genre instead of raw counts.** Mystery 65% (73 / 113), Supernatural 60%, Comedy 59%, Action 57%, Slice of Life 57%, Romance 56%, Drama 53%, Fantasy 53%, Sci-Fi 52%, Adventure 51%.

- [x] **23. Community score by status.** Backlog averages 7.47 on AniList, on hold 7.68, watched 7.23, dropped 6.98. The backlog is better rated than what has been watched.

- [x] **24. Once entries have scores:** personal score against community score (which titles you disagree with most), plus mean score and spread. MAL shows a score distribution, and MALgraph adds mean, standard deviation and whether some scores are overused.

- [x] **25. Once finish dates exist:** a GitHub-style calendar heatmap of finishes, a chart by the year something was watched (not the year it aired), and streaks. That's when Activity and the "Watched in" years (item 44) earn their space.

- [x] **34. Sequels waiting.** 62 entries continue something already watched (from the `sequel` relations): 1,558 episodes, 615 hours, 43 of them 13 episodes or fewer, averaging 7.54 on AniList against 7.47 for the whole backlog. Show the totals, then the 10 highest rated as examples (starting with Haikyuu!! Second Season, Boku no Kokoro no Yabai Yatsu 2nd Season, Shouwa Genroku Rakugo Shinjuu: Sukeroku Futatabi-hen, all 8.6), with a link that opens all 62 in the Library. Uses only the relations between entries in the library (including ones added by hand), not AniList's links to anime outside it.

- [x] **35. Release year, not just decade.** By year aired, 2023 is the best covered (60 of 80 watched) and 2024 the biggest gap (82 entries, 14 watched).

- [x] **36. AniList score spread, watched vs. backlog.** 27% of the backlog scores 8 or higher, against 16% of watched entries. Show both as shares of their group, side by side per half-point bucket.

- [x] **37. When shows get dropped.** 14 of the 27 dropped entries with a progress value stopped at episode 3; 21 stopped by episode 3. Under the chart, the 10 furthest before dropping as examples, starting with Kamisama Hajimemashita (episode 8 of 13), Quanzhi Gaoshou (8 of 12), Yozakura-san Chi no Daisakusen (5 of 27).

- [x] **38. Drop rate by genre** (of entries finished or dropped): Romance 11%, Slice of Life 11%, Comedy 8% … Action 3%, Psychological 2%, Mystery 1%.

- [x] **39. AniList scores of what gets dropped**, as shares next to what gets watched: 25% of drops score under 6.5 against 12% of watched entries, yet 11 of the 28 drops score above the watched average (7.23). Under it, the 10 highest-rated drops as examples, starting with Kamisama Hajimemashita (8.1, stopped at 8), Maoujou de Oyasumi (7.8, stopped at 3), Shoujo☆Kageki Revue Starlight (7.7, stopped at 3).

- [x] **40. Where the watch time went**, by length: shows of 13 episodes or fewer are 45% of watched hours, the 9 shows over 100 episodes 21%. Under it, those 9 with their hours: Bleach 146 h, Dragon Ball Z 116 h, Yu-Gi-Oh! Duel Monsters 86 h, Naruto 84 h, Yu-Gi-Oh! GX 72 h, Dragon Ball 64 h, Fist of the North Star 45 h, Yu Yu Hakusho 45 h, Slam Dunk 39 h.

- [x] **41. How shows end, by length** (everything started, split into watched / on hold or watching / dropped): 26 of the 28 drops are 13 episodes or fewer, while long shows get paused instead (5 of the 14 over 100 episodes are on hold or still going).

- [x] **42. Overview cards built from totals:** "In progress" by how far along (4 not started, 11 under a quarter in with 1,568 episodes left, 4 further along, 1 with every episode seen; 775 hours left, 478 of them One Piece), with the 10 furthest along as examples (starting with Acro Trip 6 of 12, Hunter X Hunter (2011) 60 of 148, Uchuu Kyoudai 25 of 99). Next to it, "Sequels waiting" from item 34. (An "Airing now" card was considered and dropped: it would go stale unless sources are refetched.)

- [x] **43. A "Library housekeeping" card** in place of the Metadata synced stat, as five tiles: 31 unsorted, 106 without AniList data, 7 pairs sharing an AniList match (item 45), 1 entry with every episode seen but still On hold (Kara no Kyoukai, 1 / 1), 0 tags used. Each tile links to where it gets fixed.

- [x] **44. Replace Year in Review with a "Years" tab.** Today it's a dropdown and one empty card, because it depends entirely on finish dates and none exist yet. Instead:
  - **A year strip instead of a dropdown:** every year as a small bar (height = entries, green = watched), newest first, with ‹ › to step between years.
  - **Two modes:**
    - **Aired in** works now, from the AniList data already saved on each entry. For the chosen year: a summary sentence (count, share watched against the 53% library average, how the year ranks by size), totals (entries by type, watched, in backlog, hours), the four seasons with watched / total, genres and studios that year (top 5 each), and what's left from it (below).
    - **Watched in** is the real year in review, built from finish dates. Until any exist, it explains why and lists what each year will show. Once they exist: finished / started / episodes / hours / rewatched / dropped, finished per month next to the year before, a calendar heatmap, days from start to finish as a distribution, finishes by day of the week, how much was new that year against older backlog, and genres compared with the all-time mix.
  - **What's left from a year** (in Aired in): how many not watched yet, episodes and hours left, how many are 13 episodes or fewer, and their average AniList score against what's been watched from that year, then the 10 best-rated still to watch (all of them, for years with fewer). For 2024: 68 left, 887 episodes, 353 hours, 7.42 against 6.79; best rated starting with Boku no Kokoro no Yabai Yatsu 2nd Season (8.6), Chi. Chikyuu no Undou ni Tsuite (8.6), Dungeon Meshi (8.5).
  - Everything here comes from what each entry stores: `firstStarted` / `lastStarted`, `firstFinished` / `lastFinished`, `finishedCount` and `lastDropped`. Per-episode watch dates aren't stored, so episodes per day or per week can't be shown.
  > Done differently: "What's left" counts entries that aren't watched or dropped, so 2024 shows 62 left, not 68. The review's 887 episodes, 353 hours and 7.42 already left the 6 dropped entries out; only its count included them.

- [x] **45. Entries sharing an AniList match.** 7 pairs of entries have the same `source.externalId`. Some look like real duplicates (Howl's Moving Castle twice in the backlog, Freezing Vibration twice in Watched). Others look like a later season matched to its first season (Hajime no Ippo: Rising, Tensei shitara Ken deshita 2, Yahari Ore no Seishun Love Comedy wa Machigatteiru. Zoku). Those wrong matches also skew genre, year and hour stats. Show the count on the Housekeeping card and link it to a Source Manager view of the pairs.

- [x] **46. Backlog: entries and hours, by length.** Two bars per length band, share of entries and share of hours: the 9 shows over 100 episodes are 3% of backlog entries but 31% of its hours. Under the bars, the 9 shows over 100 episodes with their hours (Naruto Shippuden 192 h, Dr. Slump: Arale-chan 101 h …). Below that, a length × AniList score grid (50 entries are 13 episodes or fewer and score 8+), with the 10 best of those as examples (starting with Violet Evergarden Movie, THE FIRST SLAM DUNK, Bocchi the Rock!, all 8.7). Each square opens the Library filtered to it.

- [x] **47. Highest and lowest rated you've watched**, by AniList score until personal scores exist, as a pair of cards on the Taste tab, 10 each. Highest, starting with: Fullmetal Alchemist: Brotherhood (2009, 9.0), Monster (2004, 8.8), Cowboy Bebop (1998, 8.6), Mushishi (2005, 8.5), Attack on titan (SnK) (Season 1) (2013, 8.5). Lowest, starting with: Pupa (2014, 2.7), Big Order (2016, 4.8), Tsuujou Kougeki ga Zentai Kougeki de Ni-kai Kougeki no Okaasan wa Suki Desu ka? (2019, 5.2), Seikon no Qwaser (2010, 5.5), Yosuga no Sora (2010, 5.5).

### Design rules for the page

- **Ten examples where possible.** When a card lists example entries, show 10. If fewer than 10 exist, show all of them (the 9 shows over 100 episodes, for instance). The example names in the items above are the start of each list of 10.
- **Lead with the statistic; entries back it up.** Each card starts with a total, a share or a distribution. Entries can then appear under it as examples of what it's about: the furthest-along shows under "In progress", the highest-rated sequels under "Sequels waiting", the 9 shows behind "over 100 episodes", the highest-rated drops under the drop scores. Lists that are interesting in their own right, such as the highest and lowest rated entries you've watched, can be cards of their own. What doesn't work is a bare list with nothing to say about it. Each card also links to the Library for the full set.
- **No gaps between cards.** Cards side by side are paired to hold about the same amount, stretch to the row's height, and push their footer to the bottom. When one is a little shorter, its rows spread evenly over the height. A card with no partner of similar size spans the full width.
- **Neutral wording about watching.** Describe the backlog plainly ("13 episodes or fewer", "Longest in your backlog", "In your backlog"). Avoid wording that makes watching sound like a chore: "quick wins", "big commitments", "sat through", "backlog left", "nonstop", or "at this pace it'll take N years".

### Proposed layout

- [x] **26. A headline row of 3–4 big numbers with context:** "142 days watched", "480 of 900 finished (53%)", "Backlog: 92 days", "20 in progress", with one stacked status bar under them.
- [x] **27. Tabs instead of one long scroll.** MAL splits its statistics into sub-pages the same way.
  - **Overview:** headline numbers, status and type bars, In progress, Sequels waiting, what's still to unlock, housekeeping (items 13, 16, 26, 34, 42, 43).
  - **Backlog:** hours, entries and hours by length, length × score, backlog sections (items 17, 19, 46).
  - **Taste:** years aired, genres, studios, AniList score spreads, highest and lowest rated watched (items 22, 23, 35, 36, 47).
  - **Habits:** when shows get dropped, scores of drops, drop rate by genre, how shows end, where the watch time went (items 37–41).
  - **Years** (item 44).
- [x] **28. Every bar is clickable.** A genre, decade or length bar opens the Library with that filter applied. The filters already exist, so this turns the page from a report into a way to navigate.
  > Done: three Library filters were added so every link lands on the right set: AniList score, Episodes seen, and Sequel to something watched (also usable in smart sections). Where a set can't be expressed as a filter (the "under a quarter in" bucket, "From start to finish"), the bar opens the nearest filter with a fitting sort, or isn't a link.
- [x] **29. A metric switch on the rankings:** Count / Hours / % finished.
  > Done: "% watched" (the default) ranks the 10 most common genres or studios by share watched, which reproduces the item 22 list; Hours is hours watched.

## Layout ideas for other pages

- [x] **30. Overview as a home page:** a "Continue watching" row with big covers and a +1 episode button, then "Short and highly rated" from your backlog, then "Recently added". Drop the section-card grid, which repeats the sidebar.
- [x] **31. Entry page:** a blurred copy of the cover as a banner behind the header (as AniList does with banner images). Fit the seven fact boxes into one compact line under the title. Put status, episodes, score and favorite as controls next to the title, so the page reads "what is it → what do I do" from the top.
- [x] **32. Grid cards show "0 / 1" on watched films.** On Watched Films, finished entries whose progress was never set show "0 / 1" in the corner. Statistics already counts those as fully watched ([computeStatistics.ts `episodesSeen`](apps/frontend/src/utils/computeStatistics.ts)), so the cards should show "1 / 1" or nothing.
- [x] **33. Sections page:** compact rows (name, count, ⋯ menu) instead of tall cards with two buttons each. All 21 sections would then fit on one screen.

## References

- [Statistics redesign mockup](https://claude.ai/artifact/WpZtFhsMCG7LNQBM1DQZht): the clickable Design canvas showing all of the above with the library's real numbers from 2026-12-01 (private until shared from its Share menu).

- [MyAnimeList profile statistics](https://myanimelist.net/profile/AniArchive/statistics/overview): Overview, Scores and Genres sub-pages
- [MALgraph](https://github.com/morr/malgraph): mean score, standard deviation, favourite years and decades
- AniList and Letterboxd comparisons are from general knowledge of those sites, not checked against them on the review date.
