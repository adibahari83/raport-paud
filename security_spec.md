# Firestore Security Specification (SiRaport PAUD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: A `/workspaces/{userId}` document and every `/workspaces/{userId}/students/{studentId}` and `/workspaces/{userId}/media/{mediaId}` document belong strictly to `request.auth.uid == userId`.
2. **Email Verification**: Every write operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate**: No student or media document can exist under `/workspaces/{userId}` unless the parent `/workspaces/{userId}` document exists.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation (`createdAt == request.time` on create; `updatedAt == request.time` on create & update).
5. **Bounded Arrays & Strings**: Every string field has an explicit `.size() <= MAX` bound (`dataUrl <= 750000`), and every photo/aspect list is bounded (`nilaiAgamaAspects.size() <= 10`, photo arrays `<= 3`).
6. **Strict Keys**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject unapproved/ghost fields.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/workspaces/{userId}` or `/workspaces/{userId}/media/{mediaId}`.
2. Unverified user (`email_verified: false`) attempting `create` or `update`.
3. Cross-user read (`get` or `list`) on another user's `/workspaces/{otherUid}`, `/students/{id}`, or `/media/{mediaId}`.
4. Identity spoofing: `ownerId` set to another UID in `/workspaces/{userId}`, `/students/{studentId}`, or `/media/{mediaId}`.
5. Ghost/shadow field injection on `create` or `update` (e.g., `isAdmin: true`).
6. Oversized document ID (`> 128` chars) or invalid characters (`/` or spaces) in `{userId}`, `{studentId}`, or `{mediaId}`.
7. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
8. Modifying immutable `ownerId` or `createdAt` during `update`.
9. Unbounded `nilaiAgamaAspects` list (`> 10` items) or `nilaiAgamaPhotos` (`> 3` items).
10. Oversized description string (`> 8000` chars), notes (`> 4000` chars), or `dataUrl` (`> 750000` chars).
11. Orphaned student or media write under a non-existent `/workspaces/{userId}` parent document.
12. Querying `/workspaces/{userId}/students` or `/workspaces/{userId}/media` without `ownerId == request.auth.uid` constraint or as a different user.
