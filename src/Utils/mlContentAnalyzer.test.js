import { 
  analyzeSentiment, 
  extractTopics, 
  generateRecommendations, 
  processContentAnalysis, 
  batchProcessContent,
  contentCache,
  sanitizeContent 
} from './mlContentAnalyzer';

describe('ML Content Analysis Integration', () => {
  beforeEach(() => {
    contentCache.clear();
  });

  test('sanitizes sensitive data for compliance', () => {
    const raw = "Contact test@example.com or call 9876543210 for career opportunities.";
    const sanitized = sanitizeContent(raw);
    expect(sanitized).not.toContain('test@example.com');
    expect(sanitized).not.toContain('9876543210');
    expect(sanitized).toContain('[REDACTED_EMAIL]');
    expect(sanitized).toContain('[REDACTED_PHONE]');
  });

  test('analyzes sentiment correctly', () => {
    const positiveText = "This is an exciting and great opportunity to win and succeed!";
    const result = analyzeSentiment(positiveText);
    expect(result.sentiment).toBe('positive');
    expect(result.score).toBeGreaterThan(0);
  });

  test('extracts topics accurately', () => {
    const text = "Join our career mentorship and coding tech workshop.";
    const topics = extractTopics(text);
    const topicNames = topics.map(t => t.topic);
    expect(topicNames).toContain('career');
    expect(topicNames).toContain('technology');
    expect(topicNames).not.toContain('finance');
    expect(topicNames).not.toContain('design');
  });

  test('generates smart content recommendations', () => {
    const recommendations = generateRecommendations(['finance']);
    expect(recommendations.length).toBeGreaterThan(0);
    expect(recommendations[0].category).toBe('finance');
    expect(recommendations[0].title).toBe("TradeStorm Mock Trading");
  });

  test('processes content analysis with caching', async () => {
    const content = "Build your future with innovative startup mentorship programs.";
    
    const firstRun = await processContentAnalysis(content);
    expect(firstRun.fromCache).toBe(false);
    expect(firstRun.category).toBeDefined();

    const secondRun = await processContentAnalysis(content);
    expect(secondRun.fromCache).toBe(true);
  });

  test('handles at least 100 concurrent analysis requests with distinct results', async () => {
    const requests = Array.from({ length: 100 }, (_, i) => {
      if (i % 2 === 0) {
        return `Request ${i} about stock trading and market finance.`;
      } else {
        return `Request ${i} about creative design and marketing adsavvy.`;
      }
    });
    const startTime = Date.now();
    const results = await batchProcessContent(requests);
    const duration = Date.now() - startTime;

    expect(results.length).toBe(100);
    expect(results[0].category).toBe('finance');
    expect(results[1].category).toBe('design');
    expect(duration).toBeLessThan(3000);
  });
});