// Clears the test namespace (cache and call counter used with the local Rail Core stand-in) in Supabase Storage.
// Never touches the live cache or the live counter.
import { createClient } from "@supabase/supabase-js";
(async () => {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let removed = 0;
  for (const dir of ["test/trains", "test/count"]) {
    const { data } = await sb.storage.from("rail-cache").list(dir, { limit: 1000 });
    const paths = (data ?? []).map((f) => `${dir}/${f.name}`);
    if (paths.length) { await sb.storage.from("rail-cache").remove(paths); removed += paths.length; }
  }
  console.log(`test cache cleared (${removed} files)`);
})();
