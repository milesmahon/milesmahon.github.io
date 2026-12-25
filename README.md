# Miles Mahon

[milesmahon.com](https://milesmahon.com) runs on Cloudflare Workers Static Assets.
GitHub hosts the source. The GitHub Actions workflow checks the build and tests.

## Build and deploy

Use Node 22 and Yarn 1.22.22. Run `yarn install --frozen-lockfile`, `yarn build`,
then `node --test`. The build prerenders the homepage into `dist/`.

For a manual release from a checked-out production commit, run
`npx wrangler@4.177.0 deploy` after building and authenticating with Cloudflare.
Use the same command as the Workers Builds deploy command with `master` as the
production branch and `yarn build` as the build command. Deploy the Worker
along with the assets so the Terrapin video supports HTTP byte ranges.

The apex uses a proxied placeholder A record (`192.0.2.0`) and the Worker route
in `wrangler.jsonc`. Cloudflare redirects `www` and HTTP to the HTTPS apex.
Web Analytics is injected by the zone. To roll back a release, select a previous
working version under **Workers & Pages → milesmahon-portfolio → Deployments**.

## Earlier designs

<div style="text-align:center;">
        <img width="100%" height="100%" src="readme_img/readme_screenshot.png" alt="Site screenshot from 2010s" />
        <img width="100%" height="100%" src="readme_img/updated_readme_screenshot.png" alt="Site screenshot from early 2020s" />
        <img width="100%" height="100%" src="readme_img/2025_readme_screenshot.png" alt="Site screenshot from 2025" />
</div>
