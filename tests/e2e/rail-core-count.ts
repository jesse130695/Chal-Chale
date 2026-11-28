// Prints today's Rail Core call count as recorded by the app (live namespace), without calling Rail Core.
import { createClient } from "@supabase/supabase-js";
(async () => {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const { data } = await sb.storage.from("rail-cache").download(`count/${day}.json`);
  console.log(day, data ? await data.text() : "no calls recorded");
  const { data: files } = await sb.storage.from("rail-cache").list("trains", { limit: 100 });
  console.log("cached routes:", (files ?? []).map((f) => f.name).join(", ") || "none");
})();
