# Security Specification — Daylight

## 1. Data Invariants
1. **PII Isolation**: User email addresses live strictly in `/users/{userId}/private/info` and are never written to `/publicProfiles/{userId}`. Only the owner (`request.auth.uid == userId`) can read or write `/users/{userId}/private/info`.
2. **Identity Integrity**: Every user-authored document (`posts`, `stories`, `comments`, `likes`, `notifications`, `messages`, `postMedia`) requires `request.auth.token.email_verified == true` and enforces that the author/sender/actor UID matches `request.auth.uid`.
3. **Immutable Fields**: `uid`, `authorId`, `ownerId`, `senderId`, `createdAt`, `postId`, `id`, and `visibility` cannot be mutated after creation.
4. **Atomic Counter Sync**:
   - Creating/deleting `/posts/{postId}/likes/{userId}` must atomically increment/decrement `/posts/{postId}.likesCount` by 1 in the same batch.
   - Creating/deleting `/posts/{postId}/comments/{commentId}` must atomically increment/decrement `/posts/{postId}.commentsCount` by 1 in the same batch.
   - Creating/deleting `/users/{userId}/following/{targetId}` must atomically update `followingCount` and `followersCount`.
   - Creating/deleting `/posts/{postId}` must atomically update `/publicProfiles/{uid}.postsCount`.
5. **Bounded Data & Strict Keys**: Every write validates exact required and allowed keys (`hasAll` + `hasOnly`), string `.size()` bounds, ID regex (`^[a-zA-Z0-9_\-]+$`), enum allowlists, and `hashtags.size() <= 10`.
6. **Master Gate on Subcollections**: Access to `/conversations/{conversationId}/messages/{messageId}` verifies membership in the parent conversation's `participantIds`.
7. **Secure List Queries**: No blanket `allow list: if isSignedIn();`. Public collections explicitly gate list queries on `resource.data.visibility == 'public'`, private collections gate on `resource.data.uid == request.auth.uid`, `resource.data.recipientId == request.auth.uid`, or `request.auth.uid in resource.data.participantIds`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Post Create**: Post payload containing `isFeatured: true` or `verified: true`. -> `PERMISSION_DENIED` (`hasOnly`).
2. **Identity Spoofing on Post Create**: User A submits `authorId: "userB"`. -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` attempts to create a post. -> `PERMISSION_DENIED`.
4. **PII Leak Attempt**: User A calls `get` on `/users/userB/private/info`. -> `PERMISSION_DENIED`.
5. **Fake Like Inflation**: User A updates `/posts/p1` with `likesCount: 99999` without a matching atomic like doc. -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: Creating a document with a 300-character ID or invalid symbols (`../admin`). -> `PERMISSION_DENIED` (`isValidId`).
7. **Value Poisoning on Update**: Updating `caption` with a number or 5,000-character string. -> `PERMISSION_DENIED` (`isValidPost`).
8. **Immutable Field Hijack**: Updating `authorId` or `createdAt` on an existing post. -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a post with `createdAt` set to year 2099 instead of `serverTimestamp()`. -> `PERMISSION_DENIED` (`== request.time`).
10. **Non-Participant DM Read**: User C attempts to list `/conversations/userA__userB/messages`. -> `PERMISSION_DENIED`.
11. **Unbounded Hashtags Array**: Creating a post with 25 hashtags or non-string element `[123]`. -> `PERMISSION_DENIED`.
12. **Blanket Query Scraping on Saved Posts**: User A attempts to list `/users/userB/saved`. -> `PERMISSION_DENIED`.

## 3. Test Runner
See `/firestore.rules.test.ts` for executable emulator verification assertions covering all 12 adversarial payloads.
