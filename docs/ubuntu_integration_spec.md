# Ubuntu Integration Specification

## Overview

This document outlines the interface specifications for integrating Firecrawl with Ubuntu-based execution environments. The integration enables bi-directional task delegation and result synchronization between Windows and Ubuntu environments using Redis pub/sub messaging.

## Architecture

```
┌─────────────────┐         ┌─────────────────┐
│   Windows       │         │    Ubuntu       │
│   (Firecrawl)   │         │   (Execution)   │
│                 │         │                 │
│ ┌─────────────┐ │         │ ┌─────────────┐ │
│ │  Main App   ├──┼────────>│ │  Executor   │ │
│ └─────────────┘ │   Redis │ └─────────────┘ │
│   ┌─────┐       │  Pub/Sub │   ┌─────┐       │
│   │ API │       │         │   │ KB  │       │
│   └─────┘       │         │   └─────┘       │
└─────────────────┘         └─────────────────┘
        ^                           │
        │                           │
        └───────────────────────────┘
              Result Sync
```

## Message Flow Diagram

### Future State: Task Delegation Flow

```mermaid
sequenceDiagram
    participant Client
    participant FirecrawlAPI as "Firecrawl API (Windows)"
    participant Redis as "Redis Server"
    participant Ubuntu as "Ubuntu Executor"
    participant KnowledgeBase as "Knowledge Base"

    Client->>FirecrawlAPI: Submit scrape request
    FirecrawlAPI->>FirecrawlAPI: Analyze task complexity
    
    alt High complexity / requires Windows
        FirecrawlAPI->>FirecrawlAPI: Process locally
        FirecrawlAPI->>Client: Return immediate results
    else Ubuntu compatible
        FirecrawlAPI->>Redis: PUBLISH genesis:task:ubuntu:windows
        Redis-->>Ubuntu: Push task to queue
        Ubuntu->>Ubuntu: Execute task
        Ubuntu->>Redis: PUBLISH genesis:result:ubuntu:*
        Redis-->>FirecrawlAPI: Notify completion
        FirecrawlAPI->>KnowledgeBase: Sync results
        KnowledgeBase->>KnowledgeBase: Update discussions
        FirecrawlAPI->>Client: Return aggregated results
    end
    
    Ubuntu->>Ubuntu: Monitor execution
    Ubuntu->>Redis: PUBLISH genesis:health:ubuntu:heartbeat
```

### Future State: Knowledge Sync Flow

```mermaid
sequenceDiagram
    participant UbuntuKB as "Ubuntu Knowledge"
    participant Redis as "Redis Server"
    participant WindowsKB as "Windows Knowledge"
    participant Syncer as "KnowledgeBaseSyncer"

    UbuntuKB->>Redis: PUBLISH genesis:knowledge:ubuntu:updates
    WindowsKB->>Redis: PUBLISH genesis:knowledge:windows:updates
    
    Syncer->>Redis: SUBSCRIBE genesis:knowledge:*:updates
    Redis-->>Syncer: Push updates to syncer
    
    Syncer->>Syncer: Detect conflicts
    alt Conflicts detected
        Syncer->>Syncer: Apply resolution strategy
        Syncer->>UbuntuKB: Sync approved updates
        Syncer->>WindowsKB: Sync approved updates
    else No conflicts
        Syncer->>UbuntuKB: Bidirectional sync
        Syncer->>WindowsKB: Bidirectional sync
    end
    
    Syncer->>Redis: PUBLISH genesis:knowledge:sync:response
```

## Redis Channel Design

### Task Channels

| Channel Pattern | Direction | Purpose | Message Format |
|----------------|-----------|---------|----------------|
| `genesis:task:ubuntu:windows` | Windows → Ubuntu | Delegate tasks to Ubuntu | TaskMessage JSON |
| `genesis:task:windows:ubuntu` | Ubuntu → Windows | Request Windows processing | TaskMessage JSON |
| `genesis:task:ubuntu:internal` | Local Ubuntu | Internal Ubuntu tasks | TaskMessage JSON |
| `genesis:task:windows:internal` | Local Windows | Internal Windows tasks | TaskMessage JSON |

### Result Channels

| Channel Pattern | Direction | Purpose | Message Format |
|----------------|-----------|---------|----------------|
| `genesis:result:ubuntu:*` | Ubuntu → Any | Ubuntu execution results | ResultMessage JSON |
| `genesis:result:windows:*` | Windows → Any | Windows execution results | ResultMessage JSON |
| `genesis:result:completed` | Any → Listeners | Completion notifications | Status JSON |

### Knowledge Sync Channels

| Channel Pattern | Direction | Purpose | Message Format |
|----------------|-----------|---------|----------------|
| `genesis:knowledge:ubuntu:updates` | Ubuntu → Any | Ubuntu KB updates | KnowledgeUpdate JSON |
| `genesis:knowledge:windows:updates` | Windows → Any | Windows KB updates | KnowledgeUpdate JSON |
| `genesis:knowledge:sync:request` | Any → Syncer | Sync requests | SyncRequest JSON |
| `genesis:knowledge:sync:response` | Syncer → Any | Sync confirmations | SyncResponse JSON |

### Health Monitoring Channels

| Channel Pattern | Direction | Purpose | Message Format |
|----------------|-----------|---------|----------------|
| `genesis:health:ubuntu:heartbeat` | Ubuntu → Any | Ubuntu health status | Heartbeat JSON |
| `genesis:health:windows:heartbeat` | Windows → Any | Windows health status | Heartbeat JSON |
| `genesis:health:status:request` | Any → Environments | Status poll requests | StatusRequest JSON |
| `genesis:health:status:response` | Environments → Any | Status poll responses | StatusResponse JSON |

## Expected Response Formats

### Task Message (JSON Schema)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["taskId", "source", "target", "type", "payload"],
  "properties": {
    "taskId": {
      "type": "string",
      "description": "Unique task identifier (UUID v4 recommended)"
    },
    "source": {
      "type": "string",
      "enum": ["ubuntu", "windows"],
      "description": "Source environment initiating the task"
    },
    "target": {
      "type": "string",
      "enum": ["ubuntu", "windows"],
      "description": "Target environment for task execution"
    },
    "type": {
      "type": "string", 
      "description": "Task type identifier (e.g., 'scrape', 'crawl', 'extract')"
    },
    "priority": {
      "type": "integer",
      "minimum": 1,
      "maximum": 10,
      "description": "Task priority where 10 is highest priority"
    },
    "payload": {
      "type": "object",
      "description": "Task-specific data structure"
    },
    "timeoutMs": {
      "type": "integer",
      "description": "Task timeout in milliseconds"
    },
    "createdAt": {
      "type": "string",
      "format": "date-time",
      "description": "Task creation timestamp"
    }
  }
}
```

### Result Message (JSON Schema)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["taskId", "status", "timestamp"],
  "properties": {
    "taskId": {
      "type": "string",
      "description": "Original task identifier"
    },
    "status": {
      "type": "string",
      "enum": ["success", "failure", "partial"],
      "description": "Final execution status"
    },
    "results": {
      "type": "array",
      "description": "Array of execution results",
      "items": {
        "type": "object",
        "properties": {
          "data": {
            "description": "Result data (format depends on task type)"
          },
          "metadata": {
            "type": "object",
            "description": "Execution metadata"
          },
          "error": {
            "type": "string",
            "description": "Error message if step failed"
          }
        }
      }
    },
    "errors": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "description": "Top-level error messages"
    },
    "executionTimeMs": {
      "type": "integer",
      "description": "Total execution time in milliseconds"
    },
    "resourceUsage": {
      "type": "object",
      "properties": {
        "cpuTimeMs": {
          "type": "integer"
        },
        "memoryPeakMb": {
          "type": "integer"
        },
        "gpuMemoryMb": {
          "type": "integer"
        }
      }
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "Result generation timestamp"
    }
  }
}
```

### Knowledge Update (JSON Schema)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["updateId", "environment", "type", "data", "timestamp"],
  "properties": {
    "updateId": {
      "type": "string",
      "description": "Unique update identifier"
    },
    "environment": {
      "type": "string",
      "enum": ["ubuntu", "windows"],
      "description": "Source environment of the update"
    },
    "type": {
      "type": "string",
      "enum": ["discussion", "result", "state"],
      "description": "Type of update"
    },
    "data": {
      "type": "object",
      "description": "Update payload (structure depends on type)"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "Update creation timestamp"
    }
  }
}
```

## Implementation Checklist

### Phase 1: Infrastructure (Current - Interface Stubs)

- [x] Define interface contracts (TypeScript)
- [x] Create configuration template (YAML)
- [x] Document specification (Markdown)
- [x] Add conditional loader in main app
- [x] Mark TODO extension points

### Phase 2: Redis Integration

- [ ] Implement RedisConnector with actual Redis client
- [ ] Add connection pooling and retry logic
- [ ] Implement pub/sub message handling
- [ ] Add message serialization/deserialization
- [ ] Handle connection failures gracefully

### Phase 3: Execution Management

- [ ] Implement ExecutionManager with task queue
- [ ] Add resource monitoring and allocation
- [ ] Implement task cancellation logic
- [ ] Add execution result handling
- [ ] Integrate with Ubuntu execution environment

### Phase 4: Knowledge Synchronization

- [ ] Implement KnowledgeBaseSyncer
- [ ] Add bidirectional sync protocol
- [ ] Implement conflict detection and resolution
- [ ] Add state persistence and recovery
- [ ] Integrate with both knowledge bases

### Phase 5: Monitoring and Observability

- [ ] Add metrics collection for integration events
- [ ] Implement health checks and alerting
- [ ] Add logging for cross-environment operations
- [ ] Create monitoring dashboards
- [ ] Add distributed tracing support

## Security Considerations

1. **Message Authentication**: Implement HMAC or JWT authentication for Redis messages
2. **Channel ACLs**: Use Redis ACLs to restrict channel access by environment
3. **Encryption**: Enable TLS for Redis connections in production
4. **Input Validation**: Validate all messages against JSON schemas before processing
5. **Rate Limiting**: Implement rate limiting for task submissions per environment
6. **Audit Logging**: Log all cross-environment operations for compliance

## Performance Guidelines

- Message size should be kept under 1MB for optimal Redis performance
- Use Redis Pipelining for batch operations
- Implement connection pooling with appropriate sizing
- Use Redis Streams for reliable message delivery when needed
- Monitor Redis memory usage and implement retention policies
- Consider Redis Cluster for high availability requirements
