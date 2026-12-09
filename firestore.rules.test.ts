/**
 * Firestore Security Rules Verification Spec (Dirty Dozen Cases)
 * Tested against Firebase Emulator / Rules Unit Testing for SiRaport PAUD.
 */
export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Unauthenticated read on /workspaces/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email user write on /workspaces/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-user get/list on /workspaces/{otherUid}/students', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity spoofing with mismatched ownerId', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (e.g. role: admin) on create/update', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid/oversized document ID (>128 chars or slashes)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client-forged createdAt/updatedAt not matching request.time', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Mutation of immutable ownerId or createdAt during update', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unbounded photo array (>3 items) or aspek list (>10 items)', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized description (>8000 chars) or notes (>4000 chars)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Orphaned student write when parent /workspaces/{uid} does not exist', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unscoped list query missing ownerId == request.auth.uid', expected: 'PERMISSION_DENIED' },
] as const;
