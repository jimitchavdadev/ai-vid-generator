export type ResearchSourceKind = "web" | "bing-news" | "google-news" | "hn" | "wikipedia";

export interface ResearchSource {
  title: string;
  url: string;
  source: ResearchSourceKind;
  publishedAt?: string;
  snippet: string;
  excerpt?: string;
}

export interface ResearchBrief {
  topicQuery: string;
  queriesUsed: string[];
  agentTrace: string[];
  sources: ResearchSource[];
  keyFacts: string[];
  statsAndMetrics: string[];
  recommendedAngles: string[];
}
