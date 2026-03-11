# Amazon Listings Parser (Flyscrape)

This project contains a Flyscrape script that extracts Amazon search listings.

## File

- `amazon.listings.js`

## Output fields

Each listing is returned with:

- `asin`
- `avg_rating`
- `price`
- `review_count`
- `title`

## Run

```bash
flyscrape run amazon.listings.js
```

Run against any other Amazon search URL:

```bash
flyscrape run amazon.listings.js --url "https://www.amazon.com/s?k=wireless+earbuds"
```

Run and save all crawled pages:

```bash
flyscrape run amazon.listings.js \
  --url "https://www.amazon.com/s?k=wireless+earbuds" \
  --output.file amazon-results.json
```

Convert the saved JSON output to CSV (without changing parser code):

```bash
node export-csv.js amazon-results.json amazon-results.csv
```

Default paths if no arguments are passed:
- input: `amazon-results.json`
- output: `amazon-results.csv`

Flatten all page-level `data` arrays into one single list:

```bash
node -e 'const fs=require("fs");const o=JSON.parse(fs.readFileSync("amazon-results.json","utf8"));const all=o.flatMap(p=>p.data||[]);console.log(JSON.stringify(all,null,2));'
```

## Notes

- The script is tuned for Amazon search result pages (`/s?k=...`).
- Pagination is enabled (`depth: 50` + `follow: a.s-pagination-next[href]`) to crawl until the last available page (or depth limit).
- Output is page-based by Flyscrape design: one top-level object per crawled page, each with its own `data` array.
- The script requests US locale/currency defaults with:
  - URL params: `currency=USD&language=en_US` (default config URL)
  - Headers: `Accept-Language: en-US` and cookie `i18n-prefs=USD`
- If Amazon serves a CAPTCHA or anti-bot page, no listings will be extracted until a normal results page is returned.

## Troubleshooting Empty Results

If you get:

```json
"data": []
```

Amazon likely returned an anti-bot page instead of listings HTML.

Try these in order:

1. Use browser mode with local browser cookies:

```bash
flyscrape run amazon.listings.js \
  --url "https://www.amazon.com/s?k=wireless+earbuds" \
  --cookies chrome \
  --headless false
```

2. If still blocked, use a proxy (prefer residential US):

```bash
flyscrape run amazon.listings.js \
  --url "https://www.amazon.com/s?k=wireless+earbuds" \
  --cookies chrome \
  --proxy "http://USER:PASS@HOST:PORT"
```

3. Keep locale aligned with the target domain:
- Use `.com` URLs for US inventory and ratings text.
