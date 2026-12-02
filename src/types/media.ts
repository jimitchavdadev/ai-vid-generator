export type MediaKind = "image" | "video" | "audio";

export interface MediaCandidate {
  kind: MediaKind;
  source: "openverse" | "wikimedia" | "nasa" | "archive" | "pexels";
  query: string;
  deliverableId?: string;
  title: string;
  remoteUrl: string;
  width?: number;
  height?: number;
  durationSec?: number;
  license?: string;
}

export interface MediaAsset extends MediaCandidate {
  id: string;
  localRelPath: string;
  localAbsPath: string;
  frameRelPaths?: string[];
}

export interface MediaManifest {
  enabled: boolean;
  queries: string[];
  assets: MediaAsset[];
  bgAudioPath?: string;
}
