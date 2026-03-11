export const config = {
  url: "https://www.amazon.com/s?k=Headphones&currency=USD&language=en_US",
  browser: true,
  headless: true,
  depth: 50,
  follow: ["a.s-pagination-next[href]"],
  headers: {
    "Accept-Language": "en-US,en;q=0.9",
    "Cookie": "i18n-prefs=USD; lc-main=en_US",
    "User-Agent":
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  },
};

function cleanText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function firstNonEmpty(values) {
  for (const value of values) {
    const normalized = cleanText(value);
    if (normalized) {
      return normalized;
    }
  }

  return "";
}

function normalizeASIN(value) {
  const asin = cleanText(value).toUpperCase();
  return /^[A-Z0-9]{10}$/.test(asin) ? asin : "";
}

function normalizeRating(value) {
  const text = cleanText(value);
  const match = text.match(/\d(?:\.\d)? out of 5 stars/i);
  return match ? match[0] : "";
}

function normalizeReviewCount(value) {
  const text = cleanText(value).replace(/[()]/g, "");
  if (!text) {
    return "";
  }

  const compactMatch = text.match(/(\d+(?:\.\d+)?)\s*([KM])/i);
  if (compactMatch) {
    const amount = Number(compactMatch[1]);
    const unit = compactMatch[2].toUpperCase();
    const multiplier = unit === "M" ? 1000000 : 1000;
    const absolute = String(Math.round(amount * multiplier));
    return absolute.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  const integerMatch = text.match(/\d[\d,]*/);
  return integerMatch ? integerMatch[0] : "";
}

function normalizePrice(value) {
  const text = cleanText(value);
  const symbolMatch = text.match(/[$€£¥₹]\s?\d[\d,.]*/);
  if (symbolMatch) {
    return symbolMatch[0].replace(/\s+/g, "");
  }

  const codeMatch = text.match(/\b[A-Z]{3}\s?\d[\d,.]*/);
  return codeMatch ? codeMatch[0].replace(/\s+/g, " ") : "";
}

function isBlockedAmazonPage(doc) {
  const title = cleanText(doc.find("title").text()).toLowerCase();
  const body = cleanText(doc.find("body").text()).toLowerCase();

  if (!title && !body) {
    return false;
  }

  return (
    title.includes("sorry") ||
    title.includes("robot check") ||
    body.includes("automated access") ||
    body.includes("enter the characters you see below")
  );
}

function pickItemNodes(doc) {
  const primary = doc.find(
    "div.s-main-slot div[data-component-type='s-search-result'][data-asin]"
  );

  if (primary.length > 0) {
    return primary;
  }

  return doc.find(
    "[data-component-type='s-search-result'][data-asin], [data-asin][data-index]"
  );
}

export default function ({ doc }) {
  if (isBlockedAmazonPage(doc)) {
    console.error(
      "Amazon blocked this request (captcha/anti-bot page). Try --cookies chrome and/or a residential US proxy."
    );
    return [];
  }

  const items = pickItemNodes(doc);

  return items
    .map((item) => {
      const asin = normalizeASIN(item.attr("data-asin"));

      const title = firstNonEmpty([
        item.find("h2 a span").first().text(),
        item.find("h2 span").first().text(),
        item.find("h2").first().attr("aria-label"),
        item.find("[data-cy='title-recipe'] h2 a span").first().text(),
      ]);

      const avgRating = normalizeRating(
        firstNonEmpty([
          item.find("i.a-icon-star-small span.a-icon-alt").first().text(),
          item.find("span.a-icon-alt").first().text(),
          item.find("[aria-label$='out of 5 stars']").first().attr("aria-label"),
          item.find("[data-cy='reviews-ratings-slot']").first().text(),
        ])
      );

      const reviewCount = normalizeReviewCount(
        firstNonEmpty([
          item.find("a[href*='customerReviews'] span").last().text(),
          item.find("a[href*='/product-reviews/'] span").last().text(),
          item.find("span.a-size-base.s-underline-text").first().text(),
          item.find("[data-cy='reviews-ratings-slot']").first().text(),
        ])
      );

      const price = normalizePrice(
        firstNonEmpty([
          item.find("[data-cy='price-recipe'] .a-price .a-offscreen").first().text(),
          item.find(".a-price .a-offscreen").first().text(),
          item.find(".a-price > span.a-offscreen").first().text(),
        ])
      );

      return {
        asin,
        avg_rating: avgRating,
        price,
        review_count: reviewCount,
        title,
      };
    })
    .filter((listing) => listing.asin && listing.title);
}
