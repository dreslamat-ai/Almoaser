// كلفة شهد الحقيقية لكل نداء — الأساس الذي يُبنى عليه سعر الرصيد.
import "dotenv/config";
import { sql } from "drizzle-orm";
import { getDb } from "../server/db";

const db = await getDb();
if (!db) throw new Error("لا قاعدة");
const q = async (s: string) => {
  const [rows] = (await db.execute(sql.raw(s))) as unknown as [Array<Record<string, unknown>>];
  return rows;
};

console.log("── شهد: كلفة النداء الواحد (آخر ٣٠ يوماً) ──────────────\n");
for (const r of await q(`
  SELECT model, COUNT(*) n,
         ROUND(AVG(costUsd),6) avg_cost, ROUND(MAX(costUsd),6) max_cost,
         ROUND(AVG(totalTokens)) avg_tok, ROUND(AVG(promptTokens)) avg_in, ROUND(AVG(completionTokens)) avg_out
  FROM llm_usage_log WHERE app='shahd' AND createdAt > NOW() - INTERVAL 30 DAY
  GROUP BY model ORDER BY n DESC`)) {
  console.log(
    `  ${String(r.model).padEnd(34)} ${String(r.n).padStart(4)} نداء · ` +
    `متوسط $${r.avg_cost} · أقصى $${r.max_cost} · ${r.avg_in}→${r.avg_out} توكن`,
  );
}

const all = await q(`
  SELECT COUNT(*) n, ROUND(AVG(costUsd),6) avg_cost, ROUND(SUM(costUsd),4) total,
         ROUND(AVG(totalTokens)) avg_tok
  FROM llm_usage_log WHERE app='shahd' AND createdAt > NOW() - INTERVAL 30 DAY`);
const a = all[0];
console.log(`\n  الإجمالي: ${a.n} نداء · $${a.total} · متوسط $${a.avg_cost}/نداء · ${a.avg_tok} توكن\n`);

// وكم نداءً يستهلك السؤال الواحد؟ يُقاس من المحادثات لا يُفترض
const perConv = await q(`
  SELECT ROUND(AVG(c),2) avg_calls, MAX(c) max_calls FROM (
    SELECT COUNT(*) c FROM llm_usage_log
    WHERE app='shahd' AND createdAt > NOW() - INTERVAL 30 DAY
    GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d %H:%i')
  ) t`);
console.log(`  نداءات لكل دقيقة نشطة: متوسط ${perConv[0].avg_calls} · أقصى ${perConv[0].max_calls}`);
console.log("  (تقريبٌ لعدد النداءات في السؤال الواحد — السؤال بأداة ينادي أكثر من مرّة)\n");
process.exit(0);
