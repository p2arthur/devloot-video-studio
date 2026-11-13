# Instagram Reel publishing

The studio posts finished MP4 exports directly through Meta's Instagram API. It does not require insta-p8, Supabase, a public video bucket, or a tunnel into this computer. The first version supports one configured Instagram account, explicit publish-now requests, and a persistent local schedule. Rendering a video does not automatically publish it.

## Connect an account

1. Use an Instagram **Business or Creator** account connected to a Facebook Page that you manage.
2. Create/configure a Meta developer app for **Instagram API with Facebook Login / Facebook Login for Business**. This is the login path Meta documents for uploading local video files. An Instagram Login token is not interchangeable with a Facebook Page token here.
3. Grant the app `instagram_basic`, `instagram_content_publish`, and `pages_read_engagement`. Obtaining the Page token through your list of Pages can also require `pages_show_list`. Meta may require additional permissions for accounts managed through Business Manager; follow its setup guide. Development mode is for accounts with the appropriate app roles; accounts outside those roles require the relevant access level and app review.
4. Obtain a Facebook **Page access token** for the Page linked to the Instagram account, and the linked Instagram professional account ID. Use a token with an appropriate lifetime for scheduling. The studio does not implement OAuth login or automatic token renewal yet.
5. Put these values in `.env` (never in a caption or a browser field):

   ```dotenv
   INSTAGRAM_ACCOUNT_ID=your_numeric_instagram_account_id
   INSTAGRAM_PAGE_ACCESS_TOKEN=your_facebook_page_access_token
   INSTAGRAM_API_VERSION=v27.0
   ```

6. Restart the studio. Open **Instagram → Verify account**. The studio reads the Page's linked Instagram account, checks it matches the configured ID, and displays its username. It also checks the current publishing quota. This verifies account access, not every publishing permission; Meta validates those when the container is created and published.

Secrets remain server-side, outside project recipes, SQLite post records, and browser responses. Provider error bodies are not logged or returned, because they can contain credentials. Replace an expired/revoked token in `.env` and restart before explicitly retrying a failed upload.

Official references: [Facebook Login setup](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/), [content publishing and resumable upload](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/content-publishing/), [Meta's Reel publishing sample](https://github.com/fbsamples/reels_publishing_apis/tree/main/insta_reels_publishing_api_sample). The publishing guide covers both login paths; its resumable-upload endpoint requires Facebook Login for Business. The version is configurable; the current guide uses v27.0.

## Automatic comment replies

1. For Unified Login, connect the Meta app to the business portfolio that owns the Instagram profile. Issue a system-user token for the profile with `instagram_basic`, `instagram_manage_comments`, and `instagram_manage_messages` and set `INSTAGRAM_SYSTEM_USER_ACCESS_TOKEN` in `.env`. The studio uses this token for replies. For an existing Facebook Login setup, the worker can use the Page token with `instagram_manage_comments`. Confirm Instagram message access is enabled for connected tools and verify delivery with a test comment from another Instagram account.
2. Set `INSTAGRAM_COMMENT_REPLIES=true` in `.env` and restart the studio.
3. Use the studio's repo-link invitation in the final narration or caption. If both ask for a keyword, they must agree. Save the published guide URL on the Instagram Sprint episode or enter it in the publisher. For an invitation such as `Comment "arrow" and I'll DM you the repo link and a quick-start guide.`, the studio saves the keyword and both links when the Reel is queued.

The rule starts after Meta publishes the Reel. The studio checks new Reels about once a minute and checks them every 15 minutes after the first day. It matches a whole keyword, sends one private reply per matching top-level comment, and posts the public confirmation only after Meta accepts the DM. Comments must be within Meta's seven-day private reply window. The computer needs to stay awake and the studio needs to stay running for replies to go out. It catches up on eligible comments after restarting.

For a Reel posted outside the studio, save its Instagram Reel URL and published guide URL on the corresponding **Instagram** Sprint episode. The worker verifies the Reel belongs to the configured account and takes the keyword from the live caption. This also works for an uncertain studio publish once you confirm the Reel is live and save its URL.

The Instagram screen shows how many DMs and public replies Meta accepted for studio-published and linked Reels. The studio saves each send claim before calling Meta. If a request times out or the studio stops mid-send, review the conversation and comment in Instagram. The worker skips that claim to avoid a duplicate. To pause the worker, set `INSTAGRAM_COMMENT_REPLIES=false` and restart.

[Meta comment moderation](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/comment-moderation/) · [Meta private replies](https://developers.facebook.com/docs/instagram-platform/private-replies/)

## Publish or schedule

Generate a full video, then choose **Publish to Instagram** in the Workbench, or open **Instagram** in the sidebar.

- Select the project and the exact finished export. Preview it and edit the caption (up to 2,200 characters).
- Choose whether to share to the feed and disclose AI-generated content. AI disclosure defaults on because studio narration is synthetic.
- Select **Publish now** or a future date/time. The date picker uses the browser's displayed local timezone; the server stores UTC.
- Select **Publish Reel now** or **Schedule Reel**. This authorizes publishing that video and caption to the verified account. Subsequent project edits and renders do not replace the selected export.

The local worker uploads the file directly to Meta, waits for processing, then publishes the Reel. A successful response saves the media ID; the history links to the Reel when the permalink lookup succeeds. Processing is checked once per minute, up to five times. Publishing is serialized, independently of video rendering.

Keep the server running and the computer awake. Scheduled posts survive restarts and **overdue queued posts are sent when the studio next runs**. Closing the browser is fine. Sleeping, shutting down, or stopping the server delays posts. Cancel a queued post before its upload starts. Failed/cancelled entries can be explicitly queued again immediately with their original caption and video; editing or rescheduling an existing entry is not implemented in this first version.

## Failure and duplicate handling

Posting history is stored in the `instagram_posts` table in `data/studio.sqlite`. It includes the selected export, file hash, caption, destination account, UTC schedule, upload container ID, and eventual media ID. The MP4 must remain in the artifact directory and must match its scheduled hash.

Each export can have only one posting record per account. Duplicate clicks and repeated requests cannot create a second record. Failed uploads can be retried from that record. Retrying creates a fresh unpublished container; it does not retry an uncertain publish request.

- An interruption before the publish request becomes **failed**, with an explicit retry available.
- The worker saves **publishing** before sending the irreversible request. A timeout, unreadable publish response, or restart at that point becomes **uncertain**. This state blocks retrying and submitting another record for the same export.
- **Check Instagram status** makes read-only calls. If Meta confirms `PUBLISHED`, the record becomes published. Other container states leave it uncertain: they are not sufficient proof that a prior publish failed. Inspect the Instagram profile before further action. There is intentionally no force-repost control in this version.
- A failed permalink lookup does not undo a successful publication or permit a retry.
- Changing the configured account never redirects existing scheduled posts to the new account; those posts fail until the original account is restored.

The worker checks Meta's current quota before creating a container and never automatically retries a failed upload or publish. Meta remains authoritative for account eligibility, permissions, media validation, and rate limits. Live publishing must be tested after configuring your account; the automated suite uses mock responses and sends no posts to Instagram.
