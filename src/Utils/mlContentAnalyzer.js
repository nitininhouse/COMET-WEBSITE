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

// Predefined topic keywords for extraction
const TOPIC_DICTIONARY = {
  career: ["career", "mentorship", "job", "internship", "placement", "guidance", "professional"],
  technology: ["tech", "software", "ai", "machine learning", "coding", "development", "digital"],
  entrepreneurship: ["startup", "entrepreneur", "business", "innovation", "venture", "pitch", "funding"],
  finance: ["trading", "stock", "market", "finance", "money", "investment", "prize", "wealth"],
  design: ["creative", "design", "adsavvy", "marketing", "content", "media", "storytelling"]
};

/**
 * Sanitizes input text for privacy and compliance
 */
export function sanitizeContent(text) {
  if (typeof text !== 'string') return '';
  // Strip potential sensitive patterns (basic PII masking placeholder logic)
  return text
    .replace(/[\w.-]+@[\w.-]+\.\w+/g, '[REDACTED_EMAIL]')
    .replace(/\b\d{10}\b/g, '[REDACTED_PHONE]');
}

/**
 * Performs sentiment analysis on input text
 */
export function analyzeSentiment(text) {
  const cleanText = sanitizeContent(text).toLowerCase();
  const positiveWords = ["great", "exciting", "success", "win", "opportunity", "best", "love", "awesome", "rewarding", "thrilling", "innovative", "shine"];
  const negativeWords = ["bad", "fail", "risk", "hard", "poor", "issue", "problem", "difficult"];

  let score = 0;
  positiveWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = cleanText.match(regex);
    if (matches) score += matches.length;
  });

  negativeWords.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    const matches = cleanText.match(regex);
    if (matches) score -= matches.length;
  });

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
 * Extracts key topics from text based on topic dictionaries
 */
export function extractTopics(text) {
  const cleanText = sanitizeContent(text).toLowerCase();
  const foundTopics = [];

  for (const [topic, keywords] of Object.entries(TOPIC_DICTIONARY)) {
    const matchedKeywords = keywords.filter(keyword => cleanText.includes(keyword));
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
 */
export function generateRecommendations(userInterests = []) {
  const catalog = [
    { id: 1, title: "TradeStorm Mock Trading", category: "finance", description: "Test your trading skills in a risk-free simulated stock market environment." },
    { id: 2, title: "POWERPLAY DRAFT", category: "entrepreneurship", description: "Ultimate strategic showdown for team building and bidding." },
    { id: 3, title: "ADSAVVY Marketing Challenge", category: "design", description: "Unleash your creativity, marketing skills, and storytelling." },
    { id: 4, title: "Career & Mentorship Workshops", category: "career", description: "Guidance from industry leaders and emerging talents." },
    { id: 5, title: "AI & Tech Symposium", category: "technology", description: "Explore machine learning integrations and digital innovations." }
  ];

  if (!userInterests || userInterests.length === 0) {
    return catalog.slice(0, 3);
  }

  const scoredCatalog = catalog.map(item => {
    let score = 0;
    if (userInterests.includes(item.category)) {
      score += 5;
    }
    return { ...item, score };
  });

  scoredCatalog.sort((a, b) => b.score - a.score);
  return scoredCatalog;
}

/**
 * Main ML Content Processing Pipeline with Caching and Concurrency readiness
 */
export async function processContentAnalysis(contentInput) {
  if (!contentInput) {
    throw new Error("Content input is required for ML analysis");
  }

  const cacheKey = typeof contentInput === 'string' ? contentInput : JSON.stringify(contentInput);
  const cachedResult = contentCache.get(cacheKey);
  if (cachedResult) {
    return { ...cachedResult, fromCache: true };
  }

  // Simulate async ML inference latency and scalability handling
  const text = typeof contentInput === 'string' ? contentInput : (contentInput.text || '');
  
  const sentiment = analyzeSentiment(text);
  const topics = extractTopics(text);
  const primaryCategory = topics.length > 0 ? topics[0].topic : 'general';
  const recommendations = generateRecommendations([primaryCategory]);

  const result = {
    analyzedAt: new Date().toISOString(),
    sentiment,
    topics,
    category: primaryCategory,
    recommendations,
    fromCache: false
  };

  contentCache.set(cacheKey, result);
  return result;
}

/**
 * Batch processor to handle high concurrency requests (>= 100 requests)
 */
export async function batchProcessContent(requests = []) {
  if (!Array.isArray(requests)) {
    throw new Error("Batch requests must be an array");
  }
  
  const promises = requests.map(req => processContentAnalysis(req));
  return Promise.all(promises);
}