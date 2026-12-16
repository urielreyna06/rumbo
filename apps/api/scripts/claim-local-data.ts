import postgres from "postgres";

const args = process.argv.slice(2);
const index = args.indexOf("--user");
const userId = index >= 0 ? args[index + 1] : undefined;
const dryRun = args.includes("--dry-run");
const localUserId = process.env.LOCAL_USER_ID || "local";
const url = process.env.DATABASE_URL;
if (!url || !userId?.trim() || userId === localUserId) {
  console.error("Uso: DATABASE_URL=... bun apps/api/scripts/claim-local-data.ts --user <clerkUserId> [--dry-run]");
  process.exit(1);
}

const tables = ["cv_document", "cv_version", "ats_evaluation", "finding", "job_match", "application", "application_event", "crawl_run", "ai_call", "interview_session", "saved_search"] as const;
const db = postgres(url, { max: 1 });
try {
  const counts = await db.begin(async (tx) => {
    const results: Record<string, number> = {};
    for (const table of tables) {
      const rows = await tx.unsafe(`SELECT count(*)::integer AS count FROM ${table} WHERE user_id = $1`, [localUserId]);
      results[table] = Number(rows[0]?.count ?? 0);
      if (!dryRun) await tx.unsafe(`UPDATE ${table} SET user_id = $1 WHERE user_id = $2`, [userId, localUserId]);
    }
    const profile = await tx`SELECT count(*)::integer AS count FROM user_profile WHERE user_id = ${localUserId} AND NOT EXISTS (SELECT 1 FROM user_profile WHERE user_id = ${userId})`;
    results.user_profile = Number(profile[0]?.count ?? 0);
    if (!dryRun && results.user_profile) await tx`UPDATE user_profile SET user_id = ${userId} WHERE user_id = ${localUserId}`;
    return results;
  });
  console.info(JSON.stringify({ dryRun, counts }));
} finally {
  await db.end();
}
