/**
 * Machine Learning Content Analysis and Recommendation Utility
 * Provides sentiment analysis, topic extraction, text categorization, 
 * performance caching, and smart recommendations for website content.
 */

// Simple in-memory LRU-like cache with TTL for performance optimization
class ContentCache {
  constructor(maxSize = 100, ttlMs = 1000 * 60 * 15) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
    this.cache = new Map();
  }

  get(key) {
    const item = this.cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    // Refresh access order
    this.cache.delete(key);
    this.cache.set(key, item);
    return item.value;
  }

  set(key, value) {
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      value,
      expiry: Date.now() + this.ttlMs
    });
  }

  clear() {
    this.cache.clear();
  }
}

export const contentCache = new ContentCache();

// Predefined topic keywords for extraction (using precise token boundaries / whole words)
const TOPIC_DICTIONARY = {
  career: ["career", "mentorship", "job", "internship", "placement", "guidance", "professional"],
  technology: ["tech", "software", "machine learning", "coding", "development", "digital"],
  entrepreneurship: ["startup", "entrepreneur", "business", "innovation", "venture", "pitch", "funding"],
  finance: ["trading", "stock", "market", "finance", "money", "investment", "wealth"],
  design: ["creative", "design", "adsavvy", "marketing", "content", "media", "storytelling"]
};

/**
 * Sanitizes input text for privacy and compliance (masks emails including + tags, and various phone formats)
 */
export function sanitizeContent(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\w.-]+(?:\+[\w.-]*)?@[\w.-]+\.\w+/g, '[REDACTED_EMAIL]')
    .replace(/(?:\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b|\b\d{10}\b/g, '[REDACTED_PHONE]');
}

/**
 * Performs sentiment analysis on input text taking negation into account
 */
export function analyzeSentiment(text) {
  const cleanText = sanitizeContent(text).toLowerCase();
  const positiveWords = ["great", "exciting", "success", "win", "opportunity", "best", "love", "awesome", "rewarding", "thrilling", "innovative", "shine"];
  const negativeWords = ["bad", "fail", "risk", "hard", "poor", "issue", "problem", "difficult"];
  const negations = ["not", "no", "never", "hardly", "scarcely", "without", "isn't", "aren't", "wasn't", "weren't"];

  const words = cleanText.split(/\W+/).filter(Boolean);
  let score = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const isNegated = i > 0 && negations.includes(words[i - 1]);

    if (positiveWords.includes(word)) {
      if (isNegated) score -= 1;
      else score += 1;
    } else if (negativeWords.includes(word)) {
      if (isNegated) score += 1;
      else score -= 1;
    }
  }

  let sentiment = 'neutral';
  if (score > 0) sentiment = 'positive';
  else if (score < 0) sentiment = 'negative';

  return {
    score,
    sentiment,
    confidence: Math.min(Math.abs(score) * 0.25 + 0.5, 0.99)
  };
}

/**
 * Extracts key topics from text based on topic dictionaries using word-boundary token matching
 */
export function extractTopics(text) {
  const cleanText = sanitizeContent(text).toLowerCase();
  const foundTopics = [];

  for (const [topic, keywords] of Object.entries(TOPIC_DICTIONARY)) {
    const matchedKeywords = keywords.filter(keyword => {
      const escaped = keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      return regex.test(cleanText);
    });

    if (matchedKeywords.length > 0) {
      foundTopics.push({
        topic,
        relevance: matchedKeywords.length / keywords.length,
        keywords: matchedKeywords
      });
    }
  }

  // Sort by relevance descending
  foundTopics.sort((a, b) => b.relevance - a.relevance);
  return foundTopics;
}

/**
 * Generates personalized content recommendations based on analyzed interests
 * Limited to valid site catalog events, filtering out zero scores and non-matching general items.
 */
export function generateRecommendations(userInterests = []) {
  const catalog = [
    { id: 1, title: "TradeStorm Mock Trading", category: "finance", description: "Test your trading skills in a risk-free simulated stock market environment." },
    { id: 2, title: "POWERPLAY DRAFT", category: "entrepreneurship", description: "Ultimate strategic showdown for team building and bidding." },
    { id: 3, title: "ADSAVVY Marketing Challenge", category: "design", description: "Unleash your creativity, marketing skills, and storytelling." }
  ];

  if (!userInterests || userInterests.length === 0 || userInterests.includes('general')) {
    return catalog.slice(0, 3).map(item => ({ ...item, score: 1 }));
  }

  const scoredCatalog = catalog.map(item => {
    let score = 0;
    if (userInterests.includes(item.category)) {
      score += 5;
    }
    return { ...item, score };
  });

  const filtered = scoredCatalog.filter(item => item.score > 0);
  filtered.sort((a, b) => b.score - a.score);
  return filtered;
}

// Privacy-safe cryptographic hash for cache keys to prevent memory bloat and PII exposure
async function generateCacheKey(input) {
  const str = typeof input === 'string' ? input : JSON.stringify(input);
  const prefix = typeof input === 'string' ? 'str:' : 'obj:';
  if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
    const encoder = new TextEncoder();
    const data = encoder.encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return prefix + hashHex;
  }
  // Fallback simple hash
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return prefix + Math.abs(hash).toString(36);
}

// Simple in-memory LRU-like cache with TTL and autonomous cleanup
class ContentCache {
  constructor(maxSize = 100, ttlMs = 1000 * 60 * 15) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
    this.cache = new Map();
  }

  _cleanup() {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiry) {
        this.cache.delete(key);
      }
    }
  }

  get(key) {
    this._cleanup();
    const item = this.cache.get(key);
    if (!item) return null;
    if (Date.now() > item.expiry) {
      this.cache.delete(key);
      return null;
    }
    this.cache.delete(key);
    this.cache.set(key, item);
    return JSON.parse(JSON.stringify(item.value));
  }

  set(key, value) {
    this._cleanup();
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      value: JSON.parse(JSON.stringify(value)),
      expiry: Date.now() + this.ttlMs
    });
  }

  clear() {
    this.cache.clear();
  }
}

export const contentCache = new ContentCache();

/**
 * Model-backed or robust ML simulation analysis step
 */
async function runModelInference(text) {
  const sentiment = analyzeSentiment(text);
  const topics = extractTopics(text);
  const primaryCategory = topics.length > 0 ? topics[0].topic : 'general';
  const recommendations = generateRecommendations([primaryCategory]);
  return { sentiment, topics, primaryCategory, recommendations };
}

/**
 * Main ML Content Processing Pipeline with Caching, Privacy-safe keys, and Concurrency readiness
 */
export async function processContentAnalysis(contentInput) {
  if (!contentInput) {
    throw new Error("Content input is required for ML analysis");
  }

  const cacheKey = await generateCacheKey(contentInput);
  const cachedResult = contentCache.get(cacheKey);
  if (cachedResult) {
    return { ...cachedResult, fromCache: true };
  }

  const text = typeof contentInput === 'string' ? contentInput : (contentInput.text || '');
  
  const inference = await runModelInference(text);

  const result = {
    analyzedAt: new Date().toISOString(),
    sentiment: inference.sentiment,
    topics: inference.topics,
    category: inference.primaryCategory,
    recommendations: inference.recommendations,
    fromCache: false
  };

  contentCache.set(cacheKey, result);
  return result;
}

/**
 * Batch processor to handle high concurrency requests with bounded concurrency and resilient error handling
 */
export async function batchProcessContent(requests = [], concurrencyLimit = 10) {
  if (!Array.isArray(requests)) {
    throw new Error("Batch requests must be an array");
  }
  
  const results = new Array(requests.length);
  let index = 0;

  async function worker() {
    while (index < requests.length) {
      const currentIndex = index++;
      const req = requests[currentIndex];
      try {
        if (!req) {
          results[currentIndex] = { error: "Invalid request item" };
          continue;
        }
        const res = await processContentAnalysis(req);
        results[currentIndex] = res;
      } catch (err) {
        results[currentIndex] = { error: err.message || "Analysis failed" };
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrencyLimit, requests.length || 1) }, () => worker());
  await Promise.all(workers);
  return results;
}