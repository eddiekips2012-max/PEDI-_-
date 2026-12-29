/**
 * Security TDD Specification Tests for Daylight Firestore Rules.
 * Run against the Firebase Local Emulator Suite when verifying rules locally:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface DirtyPayloadCase {
  id: string;
  description: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyPayloadCase[] = [
  {
    id: '01-shadow-field-post',
    description: 'Post create with extra shadow field isFeatured: true',
    collection: 'posts/p1',
    operation: 'create',
    payload: { id: 'p1', authorId: 'alice', isFeatured: true },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '02-identity-spoof-post',
    description: 'Alice tries to create post with authorId set to bob',
    collection: 'posts/p2',
    operation: 'create',
    payload: { id: 'p2', authorId: 'bob' },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '03-unverified-email-write',
    description: 'User with email_verified=false tries to create post',
    collection: 'posts/p3',
    operation: 'create',
    payload: { id: 'p3', authorId: 'unverified' },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '04-pii-leak',
    description: 'Alice tries to read Bob private PII info doc',
    collection: 'users/bob/private/info',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '05-fake-like-inflation',
    description: 'Alice updates likesCount to 99999 without atomic like doc',
    collection: 'posts/p1',
    operation: 'update',
    payload: { likesCount: 99999 },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '06-path-id-poisoning',
    description: 'Attempt create with invalid 300-char or traversal path ID',
    collection: `posts/${'a'.repeat(300)}`,
    operation: 'create',
    payload: { id: 'a'.repeat(300) },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '07-value-poisoning-caption',
    description: 'Update caption with 5000-character string',
    collection: 'posts/p1',
    operation: 'update',
    payload: { caption: 'x'.repeat(5000) },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '08-immutable-author-change',
    description: 'Update authorId on existing post',
    collection: 'posts/p1',
    operation: 'update',
    payload: { authorId: 'charlie' },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '09-client-timestamp-forgery',
    description: 'Create post with forged future timestamp',
    collection: 'posts/p4',
    operation: 'create',
    payload: { createdAt: '2099-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '10-non-participant-dm-read',
    description: 'Charlie tries to list messages in alice__bob conversation',
    collection: 'conversations/alice__bob/messages',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '11-unbounded-hashtags',
    description: 'Create post with 25 hashtags exceeding cap of 10',
    collection: 'posts/p5',
    operation: 'create',
    payload: { hashtags: Array.from({ length: 25 }, (_, i) => `tag${i}`) },
    expectedResult: 'PERMISSION_DENIED'
  },
  {
    id: '12-saved-posts-scraping',
    description: 'Alice tries to list Bob private saved bookmarks',
    collection: 'users/bob/saved',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED'
  }
];
