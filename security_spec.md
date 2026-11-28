# Security Specification & Payload-First TDD — SD Bopkri Gondolayu

## 1. Data Invariants
1. **Verified Identity Gate**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true` (except reading one's own profile check).
2. **No Self-Assigned Privilege Escalation**: On `users/{userId}` creation, a non-admin user can ONLY set `role: 'guru'` unless they are the bootstrapped admin email (`bogotaacademiccenter@gmail.com` with `email_verified == true`) or claiming a valid `pending_users/{inviteId}` document whose `email` matches `request.auth.token.email`.
3. **PII Isolation**: `users/{userId}` contains `email` and `nip`. Only the profile owner (`uid == userId`) or an active `super_admin` may `get` it; only `super_admin` may `list` `/users`.
4. **Master Gate on Subcollections**: `/documents/{docId}/chunks/{chunkId}` always verifies parent `/documents/{docId}` existence and ownership/role via `get()`.
5. **Action-Based State Transitions**:
   - Teachers (`guru`) create documents strictly with `status: 'menunggu'`, `isPrinted: false`, `version: 1`, `uploaderId == request.auth.uid`.
   - Teachers may ONLY re-submit/revise a document when `existing().status == 'revisi'` (transitioning `status` back to `'menunggu'`, incrementing `version` by 1).
   - Principals (`kepala_sekolah`) and `super_admin` may ONLY transition document verification fields (`status`, `reviewNote`, `reviewerId`, `reviewerName`, `reviewedAt`, `updatedAt`) when reviewing (`menunggu` -> `disetujui` | `revisi` | `ditolak`, or `revisi` -> `disetujui` | `ditolak`). Terminal states (`disetujui`, `ditolak`) are locked against non-admin re-writes.
   - TU/Administrasi (`tu`) may ONLY access documents where `status == 'disetujui'`, and may ONLY update print tracking fields (`isPrinted`, `printedById`, `printedByName`, `printedAt`, `updatedAt`).
6. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `createdAt` and `uploaderId` are immutable after creation.
7. **Atomic Notification Sync**: Creating an `AdminNotification` by a non-admin sender requires `existsAfter(/databases/$(database)/documents/documents/$(incoming().documentId))` and `incoming().senderId == request.auth.uid`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Registration**: Guru registers `/users/{uid}` with `role: "super_admin"` and no valid invite -> `PERMISSION_DENIED`.
2. **Self-Role Upgrade on Profile Update**: Guru updates `/users/{uid}` changing `role` from `"guru"` to `"kepala_sekolah"` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: User with `email: "bogotaacademiccenter@gmail.com"` and `email_verified: false` attempts to read `/users` -> `PERMISSION_DENIED`.
4. **PII Scraping**: Guru attempts `list` or `get` on another user's `/users/{otherUid}` -> `PERMISSION_DENIED`.
5. **Status Bypass on Upload**: Guru creates `/documents/{docId}` with `status: "disetujui"` -> `PERMISSION_DENIED`.
6. **Identity Spoofing on Upload**: Guru creates `/documents/{docId}` with `uploaderId: "other-teacher-uid"` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: Guru creates `/documents/{docId}` with extra ghost field `isBypassed: true` -> `PERMISSION_DENIED`.
8. **Teacher Self-Approval**: Guru updates their own `/documents/{docId}` changing `status` to `"disetujui"` -> `PERMISSION_DENIED`.
9. **TU Viewing Unapproved Documents**: TU attempts `get` or `list` on a document with `status: "menunggu"` or `"revisi"` -> `PERMISSION_DENIED`.
10. **Terminal State Mutation**: Kepala Sekolah attempts to modify `title` or `fileName` during review, or non-admin attempts to edit an already `"ditolak"` document -> `PERMISSION_DENIED`.
11. **Oversized / Invalid Path ID Poisoning**: Attacker writes `/documents/${'a'.repeat(200)}` or injects >5MB `fileSize` -> `PERMISSION_DENIED`.
12. **Orphaned Notification Spam**: Attacker creates `/notifications/{notifId}` referencing a non-existent `documentId` -> `PERMISSION_DENIED`.
