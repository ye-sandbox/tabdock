export type OpenMode = 'embed' | 'tab';

export type SleepPolicy = 'never' | 'idle';

export type SurfaceStatus = 'sleeping' | 'live';

export type StageMode = 'surface' | 'add-service' | 'settings';

export interface ServiceGroup {
  id: string;
  name: string;
  collapsed: boolean;
  order: number;
}

export interface ServiceItem {
  id: string;
  groupId: string;
  name: string;
  url: string;
  pinned: boolean;
  openMode: OpenMode;
  sleepPolicy: SleepPolicy;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSnapshotV1 {
  version: 1;
  groups: ServiceGroup[];
  services: ServiceItem[];
  activeServiceId: string | null;
  updatedAt: string;
}

export interface CreateServiceInput {
  groupId: string;
  name: string;
  url: string;
  pinned?: boolean;
  openMode?: OpenMode;
  notes?: string;
}
