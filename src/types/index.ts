// OpenProject Types
export interface OpenProjectProject {
  id: number;
  name: string;
  description?: {
    raw: string;
  };
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OpenProjectWorkPackage {
  id: number;
  subject: string;
  description?: {
    raw: string;
  };
  _links?: {
    status?: {
      title: string;
    };
    priority?: {
      title: string;
    };
    type?: {
      title: string;
    };
    assignee?: {
      href: string;
    };
  };
  createdAt?: string;
  updatedAt?: string;
  date?: string;
  estimatedTime?: number;
  spentTime?: number;
}

export interface OpenProjectUser {
  id: number;
  name: string;
  email?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OpenProjectTimeEntry {
  id: number;
  hours: number;
  date: string;
  comment?: {
    raw: string;
  };
  _links?: {
    user?: {
      href: string;
    };
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface OpenProjectAttachment {
  id: number;
  fileName: string;
  description?: string;
  contentType: string;
  fileSize: number;
  _links?: {
    downloadLocation?: {
      href: string;
    };
  };
  createdAt?: string;
}

// Huly Types
export interface HulyProject {
  _id?: string;
  name: string;
  description: string;
  identifier: string;
  defaultIssueStatus: string;
  sequence: number;
  metadata: {
    openproject_id: number;
    imported_from: string;
  };
}

export interface HulyTask {
  _id?: string;
  title: string;
  description: string;
  status: string;
  number: number;
  kind: string;
  identifier: string;
  priority: string;
  assignee?: string;
  component?: string;
  estimation: number;
  remainingTime: number;
  reportedTime: number;
  reports: number;
  subIssues: number;
  parents: string[];
  childInfo: any[];
  dueDate?: string;
  rank: string;
  labels?: string[]; // Thêm labels
  metadata: {
    openproject_id: number;
    openproject_type: string;
    imported_from: string;
    project_name?: string; // Thêm project_name
  };
}

export interface HulyChannel {
  provider: string;
  value: string;
}

export interface HulyUser {
  _id?: string;
  name: string;
  city: string;
  avatarType: string;
  channels?: HulyChannel[];
  metadata: {
    openproject_id: number;
    imported_from: string;
  };
}

export interface HulyTimeEntry {
  _id?: string;
  task: string;
  user: string;
  hours: number;
  date: string;
  description: string;
  metadata: {
    openproject_id: number;
    imported_from: string;
  };
}

// Configuration Types
export interface Config {
  openproject: {
    url: string;
    apiKey: string;
    username: string;
  };
  huly: {
    url: string;
    email: string;
    password: string;
    workspace: string;
  };
  app: {
    logLevel: string;
    batchSize: number;
    delayBetweenRequests: number;
  };
}

// Migration Types
export interface MigrationStats {
  users: number;
  projects: number;
  tasks: number;
  userMap: Record<string, string>;
  projectMap: Record<string, string>;
  taskMap: Record<string, string>;
}

// API Response Types
export interface OpenProjectResponse<T> {
  _embedded: {
    elements: T[];
  };
}

export interface WorkPackageFilters {
  status?: string;
}
