# NOVOCAIN V2

A responsive anime discovery and viewing interface built around AniList metadata and Supabase account/episode services.

## Current features
- Popular, top-rated, discover, anime movie, My List, and History pages.
- Anime artwork, descriptions, genres, scores, studios, and episode counts from AniList.
- Dedicated anime detail pages.
- My List and History with per-account Supabase cloud sync and local-device fallback.
- Supabase email/password registration, sign-in, session restoration, and sign-out.
- Episode records loaded from the `anime_episodes` table.
- Built-in HTML5 player for HTTPS episode sources, separate download links, and saved episode resume positions.
- Admin-only episode publishing and removal controls, gated by the `is_novocain_admin` RPC.
- Responsive mobile navigation, account forms, and episode controls.
- Dark purple/black visual theme and the existing light-theme foundation.

## Supabase configuration
The browser client uses the project URL and publishable key in `app.js`. The Supabase JS v2 browser library is loaded from jsDelivr.

The project expects:
- Supabase Auth with email/password enabled.
- An `anime_episodes` table with the fields used by the original NOVOCAIN schema: `id`, `anime_id`, `source`, `tmdb_id`, `media_type`, `episode_number`, `episode_title`, `watch_url`, and `download_url`.
- An `is_novocain_admin` RPC that returns a boolean for the signed-in user.
- Row Level Security policies that permit public/appropriate episode reads and restrict episode inserts/deletes to administrators.

**Important:** the frontend checks the admin RPC before showing management controls, but Supabase RLS must independently enforce authorization. Do not rely on frontend checks as database security. Confirm the deployed project's RLS policies and Auth email-confirmation settings in Supabase.

## Data and playback notes
- My List and History sync to `user_anime_library` for signed-in users; local storage remains available as a fallback.
- Episode URLs are never guessed. Only URLs already stored in `anime_episodes` are displayed, and the player accepts HTTPS URLs.
- Browser playback depends on the remote host allowing direct media playback and CORS/range requests. Some streaming pages are not direct video files and will not play in the HTML5 player.
- Admin episode writes depend on the deployed database schema and RLS policies.

- Continue Watching stores episode position and duration in `user_episode_progress` for signed-in users, with local-device fallback for guests. The homepage links back to the exact episode and resumes at the saved position.

## External services
- AniList GraphQL provides catalogue and anime metadata.
- Supabase provides authentication and episode records.
- TMDB integration from the earlier app is not currently part of the rebuilt catalogue flow.

## Deployment checks
1. Deploy the repository to your static host.
2. Confirm the Supabase Auth redirect/site URL settings include the deployed domain.
3. Confirm the `anime_episodes` table and RLS policies.
4. Test account registration, sign-in, sign-out, episode loading, and admin writes using real project accounts.
5. Test on a mobile browser after deployment.

No favicon has been added yet.


## My List and History cloud sync

The frontend can merge the device-local `novo-list` and `novo-history` IDs with the signed-in user's rows in `public.user_anime_library`. Local entries are retained and merged; a missing cloud table or an RLS error does not erase the device copy.

Before enabling account sync, run `supabase/migrations/202612230001_user_anime_library.sql` in the Supabase Dashboard SQL Editor. It creates the table with a per-user primary key and Row Level Security policies so authenticated users can read, add, and remove only their own rows. Do not disable RLS. The frontend uses `user_id`, `anime_id`, `list_type`, and `created_at`.

After applying the migration, sign in and open My List or History to merge existing device entries with the cloud library. The cloud library table has been applied to the connected Supabase project. Continue Watching uses `supabase/migrations/202612230002_user_episode_progress.sql`; the migration is applied to the connected project and enables per-user RLS for playback progress.


## Find Episodes with YouTube

The anime detail page provides a **Find Episodes** action. It invokes the authenticated Supabase Edge Function `anime-sources`, which searches the YouTube Data API for embeddable and externally playable video matches for the selected anime in Uganda. The user chooses a result and it plays in the official YouTube privacy-enhanced embed player inside NOVOCAIN.

Configure the `YOUTUBE_API_KEY` secret in Supabase Dashboard → Edge Functions → Secrets. The key stays server-side and must never be added to browser JavaScript or committed to GitHub. The Edge Function requires a signed-in Supabase user to protect the project's YouTube API quota.

Search results are only matches, not verified full episodes or proof of distribution rights. Results can include trailers, clips, fan uploads or unrelated videos. YouTube can restrict embedding or regional playback and may show its own advertisements. The app does not extract video streams, bypass restrictions, or rehost YouTube videos.
