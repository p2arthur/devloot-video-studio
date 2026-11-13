# TikTok uploads and content experiments

## Studio API workflow

The TikTok workspace uploads generated videos to the creator's inbox and tracks the published results. Final publishing happens in TikTok: open the inbox notification, review/edit the video, paste the saved caption, set privacy and interaction controls, apply the AI-generated/commercial-content labels that apply, and publish.

This uses TikTok's **Upload API**, not unattended public Direct Post. TikTok's Direct Post guidelines exclude private utilities used only for accounts the developer or their team manages. Unaudited Direct Post clients also have private-viewing restrictions. Switching to an open-source uploader does not remove those API requirements. Upload API access still requires TikTok approval and user authorization; installing this studio does not grant API access.

## Setup

1. Register a TikTok developer app with **Desktop Login Kit**, Content Posting API, and Display API. Obtain approval for `user.info.basic`, `video.upload`, and `video.list`. A normal TikTok account or a Safari login does not grant developer API access.
2. Register the exact redirect URI displayed under **TikTok → TikTok connection setup**. At the default port it is `http://127.0.0.1:4318/api/tiktok/oauth/callback`. TikTok's Desktop Login Kit supports loopback HTTP callbacks with PKCE; Web Login Kit is a different configuration. No public tunnel to the studio is needed. Register a new callback if you change `PORT`.
3. Configure the app credentials on the server:

   ```dotenv
   TIKTOK_CLIENT_KEY=your_app_client_key
   TIKTOK_CLIENT_SECRET=your_app_client_secret
   ```

4. Restart the studio, open `http://127.0.0.1:4318/#tiktok`, and choose **Connect TikTok**. Sign in to your intended TikTok account and authorize the three requested permissions. The button remains disabled until both app credentials are configured; their presence does not prove TikTok has approved the app.
5. TikTok returns to the studio. Choose **Verify account**, confirm the name, then select an export to upload. Tokens and the account's open ID are saved automatically under `DATA_DIR/private-tiktok/tokens.json`; there is no need to copy tokens into `.env`. The connection survives restarts and renews automatically. Reconnect TikTok to renew a revoked/expired authorization; reconnecting cannot change the existing account destination.

The authorization flow uses a ten-minute, single-use state bound to an HttpOnly SameSite cookie, Desktop PKCE (TikTok's documented SHA256 hex encoding), and a server-side code exchange. It rejects cross-origin connection starts, wrong-browser callbacks, missing permissions, and account changes. Callback codes and token responses are not logged or returned to the browser. A server restart invalidates unfinished login attempts; start again from Connect TikTok.

### Existing credentials (optional)

Existing integrations can still supply the account's app-specific open ID and user access token:

   ```dotenv
   TIKTOK_OPEN_ID=your_authorized_open_id
   TIKTOK_ACCESS_TOKEN=your_user_access_token
   ```

For scheduled work and ongoing analytics, also configure:

   ```dotenv
   TIKTOK_REFRESH_TOKEN=your_refresh_token
   TIKTOK_CLIENT_KEY=your_app_client_key
   TIKTOK_CLIENT_SECRET=your_app_client_secret
   ```

Restart and open **TikTok → Verify account**. Confirm the displayed account name. The server checks the token's open ID against the configured destination before uploading, checking status, linking videos, or collecting metrics. Identity verification does not prove the app has every upload/analytics permission; TikTok validates those on the corresponding requests.

With complete refresh credentials, the server renews access on demand five minutes before the returned expiry. It uses TikTok's `expires_in` and `refresh_expires_in` values rather than assuming fixed lifetimes. Concurrent requests share one renewal. Rotated credentials are saved to `DATA_DIR/private-tiktok/tokens.json` (directory mode 700, file mode 600), outside the served `artifacts` folder. Keep the data directory private and out of Git.

A `refresh-pending` marker prevents repeating a token rotation after an uncertain response or process exit. If refresh fails, use **Reconnect TikTok** with the same account; a successfully saved new authorization clears that marker. For manual credentials, replace the credentials in `.env`, and remove only that account's `private-tiktok/refresh-pending` marker before restarting. Reusing an old refresh token can fail after rotation. Changing app/seed credentials causes the saved token cache to be ignored; it does not silently reuse another account's tokens.

Without refresh credentials, the access token must be replaced manually when it expires. Revoked permissions or expired refresh authorization require reauthorization. No credentials or signed upload URLs appear in browser responses, posting records, or exported performance JSON.

## Upload a video

1. Generate narration/full video in the Workbench, then choose **Render TikTok copy**. It reuses existing narration, renders a final copy with the studio branding overlay removed, and leaves the project's normal branding setting intact. It does not buy new narration. Review source visuals, captions, and music in the preview; removing the studio overlay does not review the rest of the content for you.
2. Open **Upload & track on TikTok** or **TikTok** in the sidebar. Select the project and exact finished copy. Branded studio exports and silent drafts are rejected.
3. Review the caption and experiment tags. The inbox API uploads the MP4 only: the caption is stored locally and can be copied from upload history, but is not automatically applied in TikTok. The AI label must also be set in TikTok when finishing the post.
4. Explicitly authorize the upload and select **Upload to TikTok inbox** or **Schedule inbox upload**. The schedule is the upload time, not the eventual public posting time.
5. Finish in TikTok when the inbox notification arrives. Uploading/processing/inbox delivery are distinct from publication. The studio polls for publication and saves any public video IDs returned by TikTok.

Keep the studio running and the machine awake. Queued uploads survive restarts; overdue entries run at the next startup. Cancel before upload begins. Server-side requests are serialized and uploaded in sequential chunks following TikTok's file-transfer rules. Signed URLs are used only in memory, with HTTPS host validation, no redirects, and no bearer token forwarded to the upload host.

The queue stores one record per export and account, a hash of the MP4, and a snapshot of its original recipe. Repeated clicks cannot create duplicate records. Editing the project later cannot substitute a different video or rewrite its recorded creative settings. An account change fails queued work rather than redirecting it. Before-initialization failures can be explicitly retried; ambiguous initialization/upload outcomes cannot. A saved upload ID can be checked until TikTok confirms failure, inbox delivery, or publication. Repeated status clicks respect the saved cooldown. Mid-upload restarts become uncertain; no second upload is sent automatically.

If public video IDs are not returned, use **Link a published video** and enter the digits after `/video/` in its URL. Confirm this is the video made from the selected export. The studio verifies ownership through TikTok before linking it. It cannot verify that your TikTok edit matches the uploaded video byte-for-byte. A single inbox draft may produce multiple public videos; each gets its own metrics. Private/unavailable videos may not expose a public ID or metrics.

## What gets tracked

Every upload retains the selected export's original narration/opening, configured script provider/model, voice ID/model, music track/level, duration, renderer recipe version, and input/file hashes. The recipe describes production settings, not proof of which model authored every manually edited sentence. You can add content pillar, hook type, experiment name, variant, CTA, and a hypothesis before uploading.

| Source | Metrics | Meaning |
| --- | --- | --- |
| TikTok Display API | Views, likes, comments, shares | Cumulative counts at a recorded observation time; actual publication time comes from the video object |
| TikTok Studio, entered manually | Average watch seconds, full-video completion %, saves, profile visits, video-attributed followers; optional likes/comments/shares | Separate timestamped observations, including the views denominator at that same time |
| Computed | Engagement, share, save, follow rates; average watch / video length | Explicit denominators, no invented values for missing data |

Engagement is `(likes + comments + shares) / views × 100`. Share/save/follow rates divide the corresponding count by views from the same observation. Average watch ratio is average watch seconds divided by the published video's duration; it can exceed 100% with repeat watching. Completion is entered as TikTok reports it, not estimated from average watch time. Account-wide follower changes are never attributed to individual videos. Unknown or zero-denominator rates display a dash.

The collector saves hourly API snapshots for linked videos during their first 30 days, in batches of up to 20 (up to 100 oldest observations per cycle). Status polls are bounded and backed off on failures. Collection cooldowns survive restarts and manual refresh clicks. An unavailable video retains its old observations and shows the collection warning; it is not turned into a zero-view result. Collection pauses while the server is stopped. There is no historical backfill or fabricated first-day count.

## Use the experiments dashboard

**Performance & experiments** groups results by hook, pillar, duration band, voice, music, script configuration, or experiment/variant.

- **24 hours** uses the actual API snapshot nearest 24 hours after publication, within ±6 hours.
- **7 days** uses the nearest snapshot within ±12 hours of day seven.
- **Latest** shows the newest available snapshot and mixes post ages; use it for monitoring, not a fair ranking.
- Videos lacking an observation in the chosen age window remain visible but are excluded from group comparisons.
- Group rates are weighted by total views, not averages of individual percentages. Sample counts are displayed; fewer than five videos is labeled a small sample. Even larger groups remain observational, not causal A/B test results.
- Manual retention observations are displayed separately with their timestamps. They are not silently mixed into API rankings or treated as age-matched observations.

Start with one hypothesis, such as “a problem-first opening improves completion compared with a question.” Keep topic, duration, voice, music, and CTA as similar as practical, tag the variants, and repeat across several videos. Compare completion/watch time for attention, shares/saves for usefulness, and video-attributed follows for the CTA. Record edits made in TikTok in observation notes; the creative record describes the studio export, and final-platform edits can confound comparisons. The dashboard does not automatically rewrite prompts or claim an optimal posting time from a small sample.

Use **Export data** to download all local upload records, linked video metadata, and raw metric snapshots as JSON for further analysis. SQLite tables are `tiktok_posts`, `tiktok_videos`, `tiktok_metrics`, and `tiktok_sync` in `DATA_DIR/studio.sqlite`. Credentials are stored separately. Analytics currently covers TikTok; the existing Instagram publisher is unchanged.

## References and verification

- [TikTok content-sharing guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines)
- [Upload API setup and approval](https://developers.tiktok.com/docs/en/content-posting-api-get-started-upload-content)
- [File-transfer and chunk rules](https://developers.tiktok.com/docs/en/content-posting-api-media-transfer-guide)
- [Posting status and public video IDs](https://developers.tiktok.com/docs/en/content-posting-api-reference-get-video-status)
- [Display API video fields and ownership checks](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-query)
- [Token renewal and rotation](https://developers.tiktok.com/docs/en/oauth-refresh-a-user-access-token)
- [Desktop Login Kit, loopback callbacks, and PKCE](https://developers.tiktok.com/docs/en/login-kit-desktop)
- [Installed TikTok marketing skill source](https://github.com/claude-office-skills/skills/tree/main/tiktok-marketing)

Run `npm test` and `npm run build`. TikTok tests use mock provider responses and temporary local files/databases; they never upload or publish to a real account. Live approval, authorization, upload delivery, and analytics access must be verified with your TikTok app and account after setup.
