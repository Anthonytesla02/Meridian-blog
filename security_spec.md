# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Public vs Draft Isolation**: Unauthenticated public visitors may only read (`get` and `list`) `articles` whose `status == 'published'` and `noIndex == false` (or `status == 'published'`). Draft and scheduled articles are strictly readable only by verified administrators (`isAdmin()`).
2. **Admin Verification & Email Spoofing Guard**: Administrative privileges require `request.auth != null && request.auth.token.email_verified == true` AND either membership in `/admins/$(request.auth.uid)` or the bootstrapped owner email (`marywayo70@gmail.com`). Unverified emails are always denied.
3. **PII Isolation**: `newsletter_subscribers` and `contact_messages` contain personal email addresses and messages. Public users may only `create` valid submissions with bounded strings and server timestamps (`request.time`); all `get`, `list`, `update`, and `delete` operations are denied to non-admins.
4. **Master Gate & Immutability**: Article revisions under `/articles/{articleId}/revisions/{revisionId}` require the parent `/articles/{articleId}` document to exist (`exists(...)`) and strictly match `articleId == incoming().articleId` and `editorUid == request.auth.uid`. `createdAt` and `createdByUid` are immutable after creation.
5. **Path Hardening & Bounded Arrays**: All document IDs (`articleId`, `revisionId`, `categoryId`, `tagId`, `authorId`, `redirectId`, `mediaId`, `subscriberId`, `messageId`, `uid`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. Array fields (`tagSlugs`, `internalLinks`) are bounded to `<= 10` and `<= 20` entries respectively, with element type validation on index 0 when non-empty.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Article Creation**: Anonymous client attempts `create` on `/articles/hacked-post` with `status: "published"`.
2. **Unverified Admin Email Spoof**: Signed-in user with `email: "marywayo70@gmail.com"` and `email_verified: false` attempts `create` or `update` on `/articles/post-1`.
3. **Public Draft Enumeration (`list` scraping)**: Unauthenticated user queries `/articles` with `status == 'draft'` or lists all articles without filtering `status == 'published'`.
4. **Shadow Field Injection on Article**: Admin or user attempts `create` on `/articles/post-1` including an undeclared ghost field `{ ..., isVerifiedOverride: true }`.
5. **Identity Spoofing on Article Create**: Authenticated user attempts to set `createdByUid: "someone_else"` instead of `request.auth.uid`.
6. **Temporal Forgery**: Client sends backdated `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **PII Scraping on Newsletter Subscribers**: Signed-in non-admin user attempts `get` or `list` on `/newsletter_subscribers`.
8. **PII Scraping on Contact Messages**: Signed-in non-admin user attempts `get` or `list` on `/contact_messages`.
9. **Self-Assigned Admin Escalation**: Non-admin authenticated user attempts `create` on `/admins/<their_uid>` with `{ role: "admin" }`.
10. **ID Poisoning**: Client attempts to create `/categories/<1500-char-invalid-id!@#>` to bypass path limits.
11. **Unbounded Tag Array Exhaustion**: Client sends `tagSlugs` with 50 items or non-string entries `[123]` to bypass array bounds.
12. **Orphaned Revision Write**: Admin attempts `create` on `/articles/nonexistent-id/revisions/rev-1` when the parent article does not exist.
