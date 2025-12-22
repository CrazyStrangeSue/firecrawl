/**
 * Ubuntu Integration Interface Stubs
 * 
 * This module defines the interface contracts for future Ubuntu integration
 * without providing actual implementation. These interfaces establish the
 * contract between Firecrawl and Ubuntu Redis communication layer.
 * 
 * TODO: Ubuntu integration here - implement actual Redis communication
 */

/**
 * Abstract base for Ubuntu/Windows Redis communication
 * Handles pub/sub messaging and task delegation between environments
 */
export interface RedisConnector {
  /**
   * Connect to Redis instance
   * TODO: Ubuntu integration here - implement connection logic
   */
  connect(): Promise<void>;

  /**
   * Disconnect from Redis instance
   * TODO: Ubuntu integration here - implement disconnection logic
   */
  disconnect(): Promise<void>;

  /**
   * Publish message to Redis channel
   * @param channel - Redis channel name (e.g., 'genesis:task:ubuntu', 'genesis:task:windows')
   * @param message - JSON-serializable message object
   * TODO: Ubuntu integration here - implement pub/sub messaging
   */
  publish(channel: string, message: unknown): Promise<boolean>;

  /**
   * Subscribe to Redis channel
   * @param channel - Redis channel pattern (e.g., 'genesis:result:*')
   * @param callback - Message handler function
   * TODO: Ubuntu integration here - implement subscription handling
   */
  subscribe(channel: string, callback: (message: unknown) => void): Promise<void>;

  /**
   * Check connection health
   * TODO: Ubuntu integration here - implement health check logic
   */
  isHealthy(): boolean;
}

/**
 * Coordinates task execution on Ubuntu side
 * Manages task queue, resource allocation, and execution pipelines
 */
export interface ExecutionManager {
  /**
   * Submit a task for execution
   * @param taskId - Unique task identifier
   * @param taskData - Task payload following JSON schema
   * TODO: Ubuntu integration here - implement task submission logic
   */
  submitTask(taskId: string, taskData: unknown): Promise<string>;

  /**
   * Get task execution status
   * @param taskId - Unique task identifier
   * TODO: Ubuntu integration here - implement status retrieval
   */
  getTaskStatus(taskId: string): Promise<TaskStatus>;

  /**
   * Cancel a running task
   * @param taskId - Unique task identifier
   * TODO: Ubuntu integration here - implement task cancellation
   */
  cancelTask(taskId: string): Promise<boolean>;

  /**
   * Get available execution resources
   * TODO: Ubuntu integration here - implement resource discovery
   */
  getAvailableResources(): Promise<ResourceInfo>;

  /**
   * Register an execution result handler
   * @param handler - Function to process execution results
   * TODO: Ubuntu integration here - implement result handling
   */
  onExecutionComplete(handler: (result: ExecutionResult) => void): void;
}

/**
 * Synchronizes discussions and results between Ubuntu and Windows environments
 * Handles bidirectional knowledge transfer and state synchronization
 */
export interface KnowledgeBaseSyncer {
  /**
   * Sync knowledge base from source to target environment
   * @param sourceEnv - Source environment ('ubuntu' | 'windows')
   * @param targetEnv - Target environment ('ubuntu' | 'windows')
   * TODO: Ubuntu integration here - implement KB sync logic
   */
  syncKnowledgeBase(sourceEnv: string, targetEnv: string): Promise<void>;

  /**
   * Subscribe to knowledge updates from a specific environment
   * @param environment - Environment to monitor for updates
   * @param callback - Handler for knowledge updates
   * TODO: Ubuntu integration here - implement update subscription
   */
  subscribeToUpdates(environment: string, callback: (update: KnowledgeUpdate) => void): void;

  /**
   * Get current sync status
   * TODO: Ubuntu integration here - implement sync status retrieval
   */
  getSyncStatus(): Promise<SyncStatus>;

  /**
   * Resolve sync conflicts between environments
   * @param conflictResolution - Conflict resolution strategy
   * TODO: Ubuntu integration here - implement conflict resolution
   */
  resolveConflicts(conflictResolution: ConflictResolution): Promise<void>;
}

/**
 * Task execution status
 * TODO: Ubuntu integration here - extend based on actual Ubuntu task states
 */
export interface TaskStatus {
  taskId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  progress?: number;
  result?: unknown;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Resource information for execution management
 * TODO: Ubuntu integration here - extend with actual resource metrics
 */
export interface ResourceInfo {
  totalCores: number;
  availableCores: number;
  memoryGb: number;
  availableMemoryGb: number;
  gpuCount: number;
  queueLength: number;
}

/**
 * Execution result from completed tasks
 * TODO: Ubuntu integration here - extend with actual result schema
 */
export interface ExecutionResult {
  taskId: string;
  status: 'success' | 'failure';
  data?: unknown;
  error?: string;
  executionTimeMs: number;
  resourceUsage: ResourceUsage;
}

/**
 * Resource usage metrics
 * TODO: Ubuntu integration here - extend with detailed usage tracking
 */
export interface ResourceUsage {
  cpuTimeMs: number;
  memoryPeakMb: number;
  gpuMemoryMb?: number;
}

/**
 * Knowledge base update notification
 * TODO: Ubuntu integration here - extend with actual update schema
 */
export interface KnowledgeUpdate {
  updateId: string;
  environment: string;
  type: 'discussion' | 'result' | 'state';
  data: unknown;
  timestamp: Date;
}

/**
 * Sync status between environments
 * TODO: Ubuntu integration here - extend with detailed sync state
 */
export interface SyncStatus {
  ubuntuLastSync: Date;
  windowsLastSync: Date;
  pendingChanges: number;
  conflicts: Conflict[];
}

/**
 * Sync conflict information
 * TODO: Ubuntu integration here - extend with conflict details
 */
export interface Conflict {
  conflictId: string;
  type: 'data' | 'metadata' | 'state';
  environments: string[];
  description: string;
}

/**
 * Conflict resolution strategy
 * TODO: Ubuntu integration here - extend with resolution options
 */
export interface ConflictResolution {
  strategy: 'ubuntu_wins' | 'windows_wins' | 'manual' | 'timestamp';
  manualResolution?: unknown;
}

/**
 * Factory function for creating Ubuntu integration instances
 * Returns stub implementations that throw 'Not implemented' errors
 * TODO: Ubuntu integration here - replace with actual implementations
 */
export class UbuntuIntegrationFactory {
  static createRedisConnector(): RedisConnector {
    return {
      connect: async () => {
        throw new Error('Ubuntu Redis integration not implemented - TODO: Ubuntu integration here');
      },
      disconnect: async () => {
        throw new Error('Ubuntu Redis integration not implemented - TODO: Ubuntu integration here');
      },
      publish: async () => {
        throw new Error('Ubuntu Redis integration not implemented - TODO: Ubuntu integration here');
      },
      subscribe: async () => {
        throw new Error('Ubuntu Redis integration not implemented - TODO: Ubuntu integration here');
      },
      isHealthy: () => false
    };
  }

  static createExecutionManager(): ExecutionManager {
    return {
      submitTask: async () => {
        throw new Error('Ubuntu execution management not implemented - TODO: Ubuntu integration here');
      },
      getTaskStatus: async () => {
        throw new Error('Ubuntu execution management not implemented - TODO: Ubuntu integration here');
      },
      cancelTask: async () => false,
      getAvailableResources: async () => ({
        totalCores: 0,
        availableCores: 0,
        memoryGb: 0,
        availableMemoryGb: 0,
        gpuCount: 0,
        queueLength: 0
      }),
      onExecutionComplete: () => {
        // Stub - no-op
      }
    };
  }

  static createKnowledgeBaseSyncer(): KnowledgeBaseSyncer {
    return {
      syncKnowledgeBase: async () => {
        throw new Error('Ubuntu KB sync not implemented - TODO: Ubuntu integration here');
      },
      subscribeToUpdates: () => {
        // Stub - no-op
      },
      getSyncStatus: async () => ({
        ubuntuLastSync: new Date(0),
        windowsLastSync: new Date(0),
        pendingChanges: 0,
        conflicts: []
      }),
      resolveConflicts: async () => {
        throw new Error('Ubuntu KB sync not implemented - TODO: Ubuntu integration here');
      }
    };
  }
}
