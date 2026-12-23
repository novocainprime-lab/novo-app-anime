# NOVOCAIN V2

A modern anime discovery homepage built with a responsive interface and a purple-first visual identity.

## Homepage features
- Anime discovery and artwork from AniList and TMDB.
- A top-rated anime carousel powered by AniList community scores.
- Popular anime catalogue, anime movie recommendations and cross-source search.
- Dark purple/black theme and light white/purple theme.
- Responsive navigation and page-section links.
- Lucide iconography and an updated app-shell service worker.

## Configuration
- Supabase project URL and publishable client key are retained in `app.js` for the next authentication and account integration phase.
- AniList GraphQL is used for anime catalogue and score data.
- TMDB is used for supplementary animation/movie artwork and search. Restrict the public API key to the deployed website origins in the TMDB dashboard.

## Notes
The homepage currently provides discovery and navigation foundations. Account pages, saved lists, playback and downloads will be integrated in later build stages. No favicon has been added yet, as requested.
