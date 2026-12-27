import "jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@1.10.0";

export default {
  fetch: withSupabase(
    { auth: "none" },
    async () => Response.json({ status: "ok" }),
  ),
};
