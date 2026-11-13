# Hosted trend collector

Railway runs GitHub discovery and stores star and fork history in SQLite. The studio still opens at `http://127.0.0.1:4318` and keeps projects, media, and publishing credentials on your machine. The Trends tab uses the same controls in both modes. In hosted mode, saved and dismissed repositories live on Railway, and existing local project links are matched by repository name inside the studio.

The service starts with a fresh `trends.sqlite`. It does not copy the studio database or its trend history. It checks up to 10 repositories every 30 minutes without GitHub credentials, or up to 300 every 15 minutes with GitHub authentication. `TRENDS_MAX_REPOS` adjusts that authenticated limit. GH Archive downloads are off by default. Set `TRENDS_ARCHIVE_ENABLED=true` if you want them and have configured GitHub authentication.

## Deploy on Railway

1. Create an empty project and service in the DevLoot workspace. Attach a [persistent volume](https://docs.railway.com/volumes) at `/data`. Keep one replica, leave Serverless off, set the [health check](https://docs.railway.com/deployments/healthchecks) to `/healthz`, and set the restart policy to Always.
2. Generate a random token with `openssl rand -hex 32` and set it as `TRENDS_API_TOKEN` in the service variables. For the larger watchlist, set `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_INSTALLATION_ID`, and `GITHUB_APP_PRIVATE_KEY` to the App client ID, installation ID, and complete multiline PEM. The service renews its installation token automatically. You can also use `GITHUB_TOKEN` with a single-line access token limited to reading public repository metadata.
3. From the studio repository, run `npm ci` and `sh scripts/stage-trends.sh`. The script prints a temporary directory containing the Dockerfile, server bundle, and runtime dependency manifest. Deploy only that directory. It excludes `.env`, the studio database, and studio assets.
4. From the staged directory, use the [Railway CLI](https://docs.railway.com/cli/deploying) signed in to DevLoot or scoped to the new project. Run `railway up --project <project-id> --environment production --service <service-name>`. Generate a [Railway domain](https://docs.railway.com/networking/public-networking) in the service's Networking settings. The domain serves HTTPS. `/healthz` is public and reports process readiness; all trend routes require `Authorization: Bearer <token>`.

## Connect the studio

Set `TRENDS_REMOTE_URL=https://<railway-domain>` and the matching `TRENDS_API_TOKEN` in the studio's `.env`. Restart the studio and open **Trends**. The studio stops its local collector in this mode, and its server forwards requests to Railway. The browser does not receive the token. Check that the collector status shows a completed run; star growth windows fill in as new observations arrive.

To switch back to the existing local database and collector, clear `TRENDS_REMOTE_URL` and restart the studio. This does not stop the Railway service.

## Approximate hourly baselines

The ~1h metric uses the nearest stored observation to one hour before the latest sample, within ±12 minutes (48–72 minutes apart). Equal-distance ties choose the older observation. This accommodates the time spent scanning between collection waits without interpolating or extrapolating star counts. The displayed delta is the actual difference between those two observations; internal hourly rates account for the actual elapsed time. No qualifying sample means null, and stale latest observations still suppress growth. Six-hour and daily metrics retain their full-window rule and existing maximum 30-minute excess.
