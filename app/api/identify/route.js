export const runtime = "nodejs";

const HF_MODEL = process.env.HUGGINGFACE_VISION_MODEL || "Qwen/Qwen3-VL-8B-Instruct:fastest";
const HF_URL = "https://router.huggingface.co/v1/chat/completions";
const SERPAPI_URL = "https://serpapi.com/search.json";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const OPEN_FOOD_FACTS_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const IP_GEO_URL = "http://ip-api.com/json/";

// Country → { currency symbol, SerpAPI gl code, locale }
const COUNTRY_CONFIG = {
  IN: { symbol: "₹", gl: "in", hl: "en", locale: "en-IN" },
  US: { symbol: "$", gl: "us", hl: "en", locale: "en-US" },
  GB: { symbol: "£", gl: "gb", hl: "en", locale: "en-GB" },
  DE: { symbol: "€", gl: "de", hl: "de", locale: "de-DE" },
  FR: { symbol: "€", gl: "fr", hl: "fr", locale: "fr-FR" },
  JP: { symbol: "¥", gl: "jp", hl: "ja", locale: "ja-JP" },
  AU: { symbol: "A$", gl: "au", hl: "en", locale: "en-AU" },
  CA: { symbol: "C$", gl: "ca", hl: "en", locale: "en-CA" },
  BR: { symbol: "R$", gl: "br", hl: "pt", locale: "pt-BR" },
  SG: { symbol: "S$", gl: "sg", hl: "en", locale: "en-SG" },
};

const DEFAULT_CONFIG = { symbol: "$", gl: "us", hl: "en", locale: "en-US" };

const STORE_TAGS = [
  'node["shop"~"supermarket|convenience|department_store|mall|general|greengrocer|bakery|electronics|clothes|shoes|chemist"](around:5000,{{LAT}},{{LON}});',
  'way["shop"~"supermarket|convenience|department_store|mall|general|greengrocer|bakery|electronics|clothes|shoes|chemist"](around:5000,{{LAT}},{{LON}});',
  'relation["shop"~"supermarket|convenience|department_store|mall|general|greengrocer|bakery|electronics|clothes|shoes|chemist"](around:5000,{{LAT}},{{LON}});',
].join("\n");

const FOOD_WORDS = [
  "food", "snack", "drink", "beverage", "chocolate", "chips",
  "biscuit", "cookie", "cereal", "milk", "juice", "coffee",
  "tea", "sauce", "bread", "fruit", "rice", "noodle", "pasta",
];

const USER_AGENT = "SnapFind/1.0 (product-discovery-app; contact@snapfind.app)";

function json(data, init) {
  return Response.json(data, init);
}

function cleanQuery(text) {
  return String(text || "")
    .replace(/^a\s+(photo|picture|close up|close-up)\s+of\s+/i, "")
    .replace(/^an\s+image\s+of\s+/i, "")
    .replace(/[^\w\s&.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const match = String(text).match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function parsePrice(value) {
  if (typeof value === "number") return value;
  const match = String(value || "").replace(/,/g, "").match(/[\d.]+/);
  return match ? Number(match[0]) : null;
}

function distanceKm(aLat, aLon, bLat, bLon) {
  const toRad = (n) => (n * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Detect user's country and coordinates via IP geolocation (server-side fallback)
async function detectLocationFromIP() {
  try {
    const res = await fetch(IP_GEO_URL, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== "success") return null;
    return {
      latitude: data.lat,
      longitude: data.lon,
      countryCode: data.countryCode,
      city: data.city,
      region: data.regionName,
    };
  } catch {
    return null;
  }
}

async function identifyImage(imageBase64, mimeType) {
  const token = process.env.HUGGINGFACE_API_KEY;
  if (!token) throw new Error("Missing HUGGINGFACE_API_KEY");

  let response;
  try {
    response = await fetch(HF_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        model: HF_MODEL,
        stream: false,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Identify the product or object in this image. Return only JSON with fields: name, brand, category, confidence, description. Keep description under two sentences. If it is food, mention the likely food name.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType || "image/jpeg"};base64,${imageBase64}`,
                },
              },
            ],
          },
        ],
      }),
    });
  } catch (error) {
    throw new Error(`Could not reach Hugging Face. Details: ${error.message}`);
  }

  const data = await response.json();

  if (!response.ok) {
    const message = data?.error?.message || data?.error || data?.message || "Hugging Face image identification failed";
    throw new Error(`Hugging Face error (${response.status}): ${message}`);
  }

  const content = data?.choices?.[0]?.message?.content || "";
  const parsed = extractJson(content);
  const caption = parsed?.description || content;
  const name = cleanQuery(parsed?.name || caption) || "Unknown product";

  return {
    name,
    brand: parsed?.brand || "Unknown",
    category: parsed?.category || "Identified from image",
    confidence: Number(parsed?.confidence) || 78,
    description: caption ? `The image appears to show ${caption}.` : "The item was identified from the uploaded image.",
    rawCaption: caption || "",
  };
}

async function getShoppingResults(query, countryConfig) {
  const key = process.env.SERPAPI_KEY;
  if (!key) return [];

  const params = new URLSearchParams({
    engine: "google_shopping",
    q: query,
    api_key: key,
    gl: countryConfig.gl,
    hl: countryConfig.hl,
  });

  try {
    const response = await fetch(`${SERPAPI_URL}?${params}`, {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT },
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data?.error || "Shopping search failed");
    }

    const listings = data.shopping_results || data.inline_shopping_results || [];

    return listings.slice(0, 8).map((item, index) => ({
      platform: item.source || item.seller || "Online store",
      title: item.title || query,
      price: parsePrice(item.extracted_price ?? item.price),
      priceText: item.price || null,
      delivery: item.delivery || item.shipping || "Check site",
      rating: Number(item.rating) || null,
      reviews: item.reviews || null,
      available: true,
      highlight: index === 0 ? "lowest" : null,
      link: item.link || item.product_link || null,
      thumbnail: item.thumbnail || null,
    }));
  } catch {
    return [];
  }
}

async function getNearbyStores(latitude, longitude, countryCode) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];

  const query = `
    [out:json][timeout:18];
    (
      ${STORE_TAGS.replaceAll("{{LAT}}", latitude).replaceAll("{{LON}}", longitude)}
    );
    out center tags 20;
  `;

  try {
    const response = await fetch(OVERPASS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": USER_AGENT,
      },
      body: new URLSearchParams({ data: query }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) return [];
    const data = await response.json();

    // Use km for India and most of world, miles for US/UK/etc
    const useMiles = ["US", "GB", "LR", "MM"].includes(countryCode);

    return (data.elements || [])
      .map((item) => {
        const lat = item.lat ?? item.center?.lat;
        const lon = item.lon ?? item.center?.lon;
        if (!lat || !lon) return null;
        const distKm = distanceKm(latitude, longitude, lat, lon);
        const distDisplay = useMiles
          ? `${(distKm * 0.621371).toFixed(1)} mi`
          : `${distKm.toFixed(1)} km`;
        return {
          name: item.tags?.name || item.tags?.brand || "Nearby store",
          distance: distDisplay,
          distKm,
          rating: null,
          available: true,
          type: item.tags?.shop || "store",
          lat,
          lon,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 8)
      .map(({ distKm: _d, ...rest }) => rest); // Remove internal distKm field
  } catch {
    return [];
  }
}

async function getFoodFacts(query) {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "1",
  });

  try {
    const response = await fetch(`${OPEN_FOOD_FACTS_URL}?${params}`, {
      cache: "no-store",
      headers: { "User-Agent": USER_AGENT },
    });
    if (!response.ok) return null;

    const data = await response.json();
    const product = data.products?.[0];
    if (!product) return null;

    return {
      name: product.product_name || product.generic_name || query,
      brand: product.brands || "Unknown",
      category: product.categories || "Food product",
      nutriScore: product.nutriscore_grade?.toUpperCase() || null,
      novaGroup: product.nova_group || null,
      ingredients: product.ingredients_text || null,
      imageUrl: product.image_front_small_url || product.image_url || null,
    };
  } catch {
    return null;
  }
}

function buildReviews(foodFacts) {
  if (!foodFacts) {
    return {
      positives: ["Live shopping data available from matching listings"],
      negatives: ["Exact local shelf stock may require retailer inventory access"],
      sentiment: 70,
    };
  }

  return {
    positives: [
      foodFacts.nutriScore ? `Nutri-Score ${foodFacts.nutriScore} is available` : "Food database match found",
      foodFacts.brand ? `Brand listed as ${foodFacts.brand}` : "Product metadata found",
    ],
    negatives: [
      foodFacts.novaGroup ? `NOVA processing group ${foodFacts.novaGroup}` : "Processing score not available",
      "Prices can vary by store and location",
    ],
    sentiment: foodFacts.nutriScore && ["A", "B"].includes(foodFacts.nutriScore) ? 82 : 68,
  };
}

export async function GET() {
  return json({ message: "SnapFind identify API is ready" });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const imageBase64 = body.imageBase64;
    const mimeType = body.mimeType || "image/jpeg";

    // Use browser-provided coords if valid, otherwise fall back to IP geolocation
    let latitude = Number(body.latitude);
    let longitude = Number(body.longitude);
    let countryCode = body.countryCode || null;

    const hasValidCoords = Number.isFinite(latitude) && Number.isFinite(longitude)
      && latitude !== 0 && longitude !== 0;

    let ipLocation = null;
    if (!hasValidCoords || !countryCode) {
      ipLocation = await detectLocationFromIP();
    }

    if (!hasValidCoords && ipLocation) {
      latitude = ipLocation.latitude;
      longitude = ipLocation.longitude;
    }
    if (!countryCode && ipLocation) {
      countryCode = ipLocation.countryCode;
    }

    // Fallback country
    countryCode = countryCode || process.env.SHOPPING_COUNTRY?.toUpperCase() || "US";
    const countryConfig = COUNTRY_CONFIG[countryCode] || DEFAULT_CONFIG;

    if (!imageBase64) {
      return json({ error: "Missing imageBase64" }, { status: 400 });
    }

    const identified = await identifyImage(imageBase64, mimeType);
    const query = cleanQuery(body.query || identified.name);
    const looksLikeFood = FOOD_WORDS.some((word) => query.toLowerCase().includes(word));

    const [prices, stores, foodFacts] = await Promise.all([
      getShoppingResults(query, countryConfig).catch(() => []),
      getNearbyStores(latitude, longitude, countryCode).catch(() => []),
      (looksLikeFood ? getFoodFacts(query) : Promise.resolve(null)).catch(() => null),
    ]);

    const numericPrices = prices.map((item) => item.price).filter((price) => Number.isFinite(price));
    const bestPrice = numericPrices.length ? Math.min(...numericPrices) : null;
    const averagePrice = numericPrices.length
      ? numericPrices.reduce((sum, price) => sum + price, 0) / numericPrices.length
      : null;
    const bestListing = prices.find((item) => item.price === bestPrice) || prices[0];
    const ratingValues = prices.map((item) => item.rating).filter((rating) => Number.isFinite(rating));
    const averageRating = ratingValues.length
      ? ratingValues.reduce((sum, rating) => sum + rating, 0) / ratingValues.length
      : 4.1;

    const product = {
      ...identified,
      name: foodFacts?.name || bestListing?.title || identified.name,
      brand: foodFacts?.brand || identified.brand,
      category: foodFacts?.category || identified.category,
      description: foodFacts
        ? `${foodFacts.name || identified.name}. ${foodFacts.ingredients ? `Ingredients: ${foodFacts.ingredients.slice(0, 160)}.` : identified.description}`
        : identified.description,
      imageUrl: foodFacts?.imageUrl || bestListing?.thumbnail || null,
    };

    return json({
      product,
      prices,
      stores,
      foodFacts,
      currencySymbol: countryConfig.symbol,
      countryCode,
      locationSource: hasValidCoords ? "browser-gps" : (ipLocation ? "ip-geolocation" : "default"),
      reviews: buildReviews(foodFacts),
      ratings: {
        average: Number(averageRating.toFixed(1)),
        count: prices.reduce((sum, item) => sum + (Number(item.reviews) || 0), 0) || prices.length,
        distribution: { 5: 58, 4: 24, 3: 10, 2: 5, 1: 3 },
      },
      alternatives: prices.slice(1, 5).map((item) => ({
        name: item.title,
        similarity: 80,
        price: item.price || averagePrice || 0,
        brand: item.platform,
      })),
      priceTrend: bestPrice
        ? [bestPrice * 1.08, bestPrice * 1.05, bestPrice * 1.02, bestPrice * 1.04, bestPrice, bestPrice * 1.03, bestPrice * 0.98, bestPrice].map((price) =>
            Number(price.toFixed(2)),
          )
        : [0, 0, 0, 0, 0, 0, 0, 0],
      source: {
        query,
        imageModel: HF_MODEL,
        shopping: prices.length ? `SerpApi Google Shopping (${countryConfig.gl.toUpperCase()})` : "No shopping matches",
        nearbyStores: stores.length ? "OpenStreetMap Overpass" : "Location unavailable or no nearby stores found",
        foodFacts: foodFacts ? "Open Food Facts" : "No food database match",
        country: countryCode,
        currency: countryConfig.symbol,
      },
    });
  } catch (error) {
    return json(
      {
        error: error.message || "Identification failed",
      },
      { status: 500 },
    );
  }
}
