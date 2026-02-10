import { NextResponse } from 'next/server';

/**
 * OpenAPI 3.0 specification for Claude WS Server API
 * Serves the spec as JSON, consumed by Swagger UI at /docs
 */
export function GET() {
  const spec = {
    openapi: '3.0.3',
    info: {
      title: 'Claude WS Server API',
      description: 'Lightweight API server for Claude Workspace — task management, file operations, Claude agent streaming via Socket.io',
      version: '0.1.0',
      license: { name: 'MIT' },
    },
    servers: [{ url: '/', description: 'Current server' }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'API access key (optional, set via API_ACCESS_KEY env var)',
        },
      },
      schemas: {
        Project: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            path: { type: 'string' },
            createdAt: { type: 'integer', description: 'Unix timestamp ms' },
          },
        },
        Task: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            projectId: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] },
            position: { type: 'integer' },
          },
        },
        Attempt: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            taskId: { type: 'string' },
            prompt: { type: 'string' },
            status: { type: 'string', enum: ['running', 'completed', 'failed', 'cancelled'] },
            sessionId: { type: 'string', nullable: true },
            totalTokens: { type: 'integer' },
            totalCostUSD: { type: 'string' },
          },
        },
        Checkpoint: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            taskId: { type: 'string' },
            attemptId: { type: 'string' },
            sessionId: { type: 'string' },
            messageCount: { type: 'integer' },
            summary: { type: 'string', nullable: true },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      // Auth
      '/api/auth/verify': {
        get: {
          tags: ['Auth'],
          summary: 'Check if auth is required',
          security: [],
          responses: { '200': { description: 'Auth status' } },
        },
        post: {
          tags: ['Auth'],
          summary: 'Verify API key',
          security: [],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { apiKey: { type: 'string' } } } } } },
          responses: { '200': { description: 'Validation result' } },
        },
      },
      // Projects
      '/api/projects': {
        get: {
          tags: ['Projects'],
          summary: 'List all projects',
          responses: { '200': { description: 'Array of projects' } },
        },
        post: {
          tags: ['Projects'],
          summary: 'Create project',
          requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['name', 'path'], properties: { name: { type: 'string' }, path: { type: 'string' } } } } } },
          responses: { '201': { description: 'Created project' } },
        },
      },
      '/api/projects/{id}': {
        get: { tags: ['Projects'], summary: 'Get project by ID', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Project' } } },
        put: { tags: ['Projects'], summary: 'Update project', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
        delete: { tags: ['Projects'], summary: 'Delete project', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Deleted' } } },
      },
      '/api/projects/{id}/settings': {
        get: { tags: ['Projects'], summary: 'Get project settings', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Settings' } } },
        post: { tags: ['Projects'], summary: 'Update project settings', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
      },
      // Tasks
      '/api/tasks': {
        get: { tags: ['Tasks'], summary: 'List tasks (filter by projectId)', parameters: [{ name: 'projectId', in: 'query', schema: { type: 'string' } }], responses: { '200': { description: 'Array of tasks' } } },
        post: { tags: ['Tasks'], summary: 'Create task', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['projectId', 'title'], properties: { projectId: { type: 'string' }, title: { type: 'string' }, status: { type: 'string' } } } } } }, responses: { '201': { description: 'Created task' } } },
      },
      '/api/tasks/{id}': {
        get: { tags: ['Tasks'], summary: 'Get task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Task' } } },
        put: { tags: ['Tasks'], summary: 'Update task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
        patch: { tags: ['Tasks'], summary: 'Partial update task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
        delete: { tags: ['Tasks'], summary: 'Delete task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Deleted' } } },
      },
      '/api/tasks/{id}/attempts': { get: { tags: ['Tasks'], summary: 'List attempts for task', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Attempts array' } } } },
      '/api/tasks/{id}/conversation': { get: { tags: ['Tasks'], summary: 'Get conversation history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Conversation logs' } } } },
      '/api/tasks/{id}/running-attempt': { get: { tags: ['Tasks'], summary: 'Get running attempt', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Running attempt or null' } } } },
      '/api/tasks/{id}/stats': { get: { tags: ['Tasks'], summary: 'Get task statistics', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Stats' } } } },
      '/api/tasks/reorder': { post: { tags: ['Tasks'], summary: 'Reorder tasks', responses: { '200': { description: 'Reordered' } } } },
      // Attempts
      '/api/attempts': {
        post: { tags: ['Attempts'], summary: 'Create attempt (prefer Socket.io)', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['taskId', 'prompt'], properties: { taskId: { type: 'string' }, prompt: { type: 'string' } } } } } }, responses: { '201': { description: 'Created attempt' } } },
      },
      '/api/attempts/{id}': {
        get: { tags: ['Attempts'], summary: 'Get attempt with logs', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Attempt with logs' } } },
        post: { tags: ['Attempts'], summary: 'Update attempt', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Updated' } } },
      },
      '/api/attempts/{id}/status': { get: { tags: ['Attempts'], summary: 'Get attempt status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Status object' } } } },
      '/api/attempts/{id}/alive': { get: { tags: ['Attempts'], summary: 'Keep-alive heartbeat', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Alive status' } } } },
      '/api/attempts/{id}/answer': { post: { tags: ['Attempts'], summary: 'Save user answer to attempt', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Saved' } } } },
      // Checkpoints
      '/api/checkpoints': { get: { tags: ['Checkpoints'], summary: 'List checkpoints for task', parameters: [{ name: 'taskId', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Checkpoints array' } } } },
      '/api/checkpoints/backfill': { post: { tags: ['Checkpoints'], summary: 'Backfill missing checkpoints', responses: { '200': { description: 'Backfill result' } } } },
      '/api/checkpoints/rewind': { post: { tags: ['Checkpoints'], summary: 'Rewind to checkpoint', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['taskId', 'checkpointId'], properties: { taskId: { type: 'string' }, checkpointId: { type: 'string' } } } } } }, responses: { '200': { description: 'Rewind result' } } } },
      // Files
      '/api/files': { get: { tags: ['Files'], summary: 'List directory tree', parameters: [{ name: 'path', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'File tree' } } } },
      '/api/files/content': {
        get: { tags: ['Files'], summary: 'Read file content', parameters: [{ name: 'path', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'File content' } } },
        post: { tags: ['Files'], summary: 'Write file content', responses: { '200': { description: 'Written' } } },
      },
      '/api/files/search': { get: { tags: ['Files'], summary: 'Search file contents (grep)', parameters: [{ name: 'path', in: 'query', required: true, schema: { type: 'string' } }, { name: 'query', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Search results' } } } },
      '/api/files/upload': { post: { tags: ['Files'], summary: 'Upload file (multipart)', responses: { '200': { description: 'Upload result' } } } },
      '/api/files/operations': { post: { tags: ['Files'], summary: 'Batch file operations', responses: { '200': { description: 'Operation result' } } } },
      // Commands
      '/api/commands': { get: { tags: ['Commands'], summary: 'List available commands', responses: { '200': { description: 'Commands list' } } } },
      '/api/commands/{name}': {
        get: { tags: ['Commands'], summary: 'Get command content', parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Command markdown' } } },
        post: { tags: ['Commands'], summary: 'Process command', parameters: [{ name: 'name', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Processed result' } } },
      },
      // Search
      '/api/search/content': { get: { tags: ['Search'], summary: 'Search file contents', parameters: [{ name: 'path', in: 'query', required: true, schema: { type: 'string' } }, { name: 'query', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Results' } } } },
      '/api/search/files': { get: { tags: ['Search'], summary: 'Search files by name', parameters: [{ name: 'path', in: 'query', required: true, schema: { type: 'string' } }, { name: 'query', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'File matches' } } } },
      '/api/search/chat-history': { get: { tags: ['Search'], summary: 'Search chat history', parameters: [{ name: 'query', in: 'query', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'History results' } } } },
      // API Docs
      '/api/api-docs': { get: { tags: ['Docs'], summary: 'OpenAPI specification (this endpoint)', responses: { '200': { description: 'OpenAPI 3.0 JSON spec' } } } },
    },
    tags: [
      { name: 'Auth', description: 'Authentication' },
      { name: 'Projects', description: 'Project management' },
      { name: 'Tasks', description: 'Task/Kanban management' },
      { name: 'Attempts', description: 'Claude agent attempts' },
      { name: 'Checkpoints', description: 'Conversation checkpoints' },
      { name: 'Files', description: 'File operations' },
      { name: 'Commands', description: 'Claude commands' },
      { name: 'Search', description: 'Content and file search' },
      { name: 'Docs', description: 'API documentation' },
    ],
  };

  return NextResponse.json(spec);
}
