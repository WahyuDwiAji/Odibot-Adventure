# Firestore Security Specification (Odibot Adventure)

## 1. Data Invariants
- Every document in `leaderboard/{userId}` contains strictly non-PII public gameplay metrics (`uid`, `displayName`, `skinId`, `badgeCount`, `fastestMissionMs`, `fastestLevelTitle`, `completedMissions`, `totalStars`, `updatedAt`) with `completedMissions` bounded `0..80` and `totalStars` bounded `0..240`, authored exclusively by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
- Every document in `users/{userId}` isolates private account metadata (`email`, `completedLevels`, `unlockedBadges`, `quizScores`, `joinedRoomCode`, `stats`) so only the verified owner can read (`get`), create, update, or delete their own document, with `list` completely denied (`allow list: if false;`) to prevent PII scraping.
- Every document in `classrooms/{roomCode}` is created and modified exclusively by its verified `teacherUid`. Signed-in users with the room code may `get` the room; `list` is restricted to `resource.data.teacherUid == request.auth.uid` (no `get()` calls).
- Every document in `classrooms/{roomCode}/students/{studentUid}` stores denormalized `teacherUid` validated against `/classrooms/{roomCode}` on `create`. Students may only create/update their own `studentUid` doc inside an `ACTIVE` room; teachers can `list` students via `resource.data.teacherUid == request.auth.uid` without `get()` in `allow list`.
- Every document in `community_levels/{levelId}` is created by a verified user (`authorUid == request.auth.uid`), uses native Firestore array-of-maps (`tilesFlat`, `16..36` items) without serialized JSON blobs, and initializes `likesCount = 0`, `playsCount = 0`.
- `likes/{userId}` subcollection documents enforce 1-like-per-user atomicity using `existsAfter`/`!existsAfter` and `getAfter`/`get` coupled increments/decrements on `community_levels/{levelId}.likesCount`.
- Server timestamps (`createdAt == request.time`, `updatedAt == request.time`) are strictly enforced on every create and update.
- Every document in `live_quiz_sessions/{pin}` is created exclusively by a verified `hostUid` starting in `'LOBBY'` at `currentQuestionIndex == 0`, with immutable `questions` (1..20) and `createdAt`, and terminal state locking once `status == 'PODIUM'`.
- Every document in `live_quiz_sessions/{pin}/participants/{participantUid}` enforces Master Gate checks against the parent session, prevents answering out-of-turn (`status == 'QUESTION'` and `lastAnsweredIndex == parent.currentQuestionIndex`), blocks duplicate answers (`lastAnsweredIndex > existing().lastAnsweredIndex`), caps per-answer score gain (`<= 1500`), and restricts `allow list` to `resource.data.hostUid == request.auth.uid` without `get()` calls.

## 2. Adversarial "Dirty Dozen" Payloads (All Rejected with PERMISSION_DENIED)
1. Unauthenticated write to `/leaderboard/user1`, `/classrooms/ABC123`, `/community_levels/lvl1`, or `/live_quiz_sessions/482915` -> Denied (`request.auth == null`).
2. Cross-user write (`auth.uid = 'user1'` writing to `/users/user2`, `/classrooms/ROOM1/students/user2`, or `/live_quiz_sessions/482915/participants/user2`) -> Denied (`request.auth.uid == userId`).
3. Unverified email user writing to any collection (`email_verified: false`) -> Denied.
4. Spoofed `authorUid`, `teacherUid`, or `hostUid` inside payload -> Denied (`data.*Uid == request.auth.uid`).
5. Shadow/ghost field injection (`{ ..., isAdmin: true }`) -> Denied (`hasOnly`).
6. Oversized strings (`title > 60`, `displayName > 40`, `tilesFlat > 36` or `< 16`) -> Denied (`.size()` bounds).
7. Impossible numeric stats (`badgeCount = 999`, `completedMissions = 999`, `likesCount = 999` on create, `score += 5000` in one answer) -> Denied.
8. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time` -> Denied (`== request.time`).
9. Cross-user `list` query on `/users`, `/classrooms/*/students`, or `/live_quiz_sessions/*/participants` without matching `teacherUid` / `hostUid` -> Denied.
10. Joining a `CLOSED` classroom, answering during `LOBBY`/`REVEAL`/`PODIUM`, or updating a `PODIUM`-locked live quiz session -> Denied.
11. Standalone like-count inflation (`likesCount += 5` or updating `likesCount` without creating/deleting the paired `/likes/{uid}` marker) -> Denied (`existsAfter` / `getAfter` atomic coupling).
12. Mutating immutable `uid`, `authorUid`, `teacherUid`, `hostUid`, `questions`, or `createdAt` during update -> Denied (`incoming().* == existing().*` and `affectedKeys().hasOnly(...)`).
