# Homepage page-view counter

GitHub Pages serves the site. The `mk-homepage-views` Worker at the URL in `index.html` uses the `DB` binding to the D1 database of the same name. The only application records are two-letter country/region codes and cumulative view counts. Cloudflare processes requests; the Worker does not log requests or persist IP addresses. Unknown locations are skipped. Reloads and automated requests can count, so these are approximate page views, not unique visitors. CORS limits browser origins, not deliberate non-browser submissions.

To redeploy from `_counter/`, use `npx wrangler d1 list --json` in your own terminal to look up the database UUID. Copy `wrangler.example.jsonc` to the ignored `wrangler.jsonc` and fill in `database_id`. Run `node test.mjs` and `npx wrangler deploy --dry-run` before `npx wrangler deploy`. The table already exists; `schema.sql` is for first setup. Use GET `/views` with the site Origin header to verify reads without incrementing traffic. Never seed sample counts.

## Geography

`assets/visitors/map.html` contains simplified Robinson-projected Natural Earth shapes from `world-atlas@2.0.2` (110m). `centers.json` maps ISO alpha-2 codes to projected representative country points, derived from [world-countries 5.1.0](https://github.com/mledoze/countries) under the [ODbL](../assets/visitors/ODbL.txt). These are not visitor coordinates. Regions smaller than the map resolution use a small point. The country table includes counts even if geometry is unavailable.
