import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  if (req.method !== "POST") {
    return respond({ error: "Method not allowed" }, 405);
  }

  try {
    const auth = req.headers.get("Authorization");

    if (!auth?.startsWith("Bearer ")) {
      return respond({ error: "Authentication required" }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const client = createClient(url, anonKey, {
      global: {
        headers: { Authorization: auth },
      },
    });

    const { data: authData, error: authError } =
      await client.auth.getUser(auth.slice(7));

    if (authError || !authData.user) {
      return respond({ error: "Invalid session" }, 401);
    }

    const { issue_id } = await req.json();

    if (
      typeof issue_id !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(issue_id)
    ) {
      return respond({ error: "Invalid report ID" }, 400);
    }

    const { data: issue, error: issueError } = await client
      .from("issues")
      .select("id, title, description, user_id")
      .eq("id", issue_id)
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (issueError || !issue) {
      return respond({ error: "Report not accessible" }, 403);
    }

    const admin = createClient(url, serviceKey);

    const { data: existing, error: lookupError } = await admin
      .from("report_ai_analyses")
      .select("id")
      .eq("issue_id", issue.id)
      .limit(1);

    if (lookupError) {
      return respond({ error: "Assessment lookup failed" }, 500);
    }

    if (existing?.length) {
      return respond({
        success: true,
        already_saved: true,
        assessment_id: existing[0].id,
      });
    }

    const { data: analysis, error: analysisError } =
      await client.functions.invoke("analyze-report", {
        body: {
          description: issue.description || issue.title,
        },
      });

    if (
      analysisError ||
      !analysis?.success ||
      !analysis?.assessment
    ) {
      return respond({
        error: "Assessment unavailable",
        report_preserved: true,
      }, 502);
    }

    const { data: saved, error: saveError } = await admin
      .from("report_ai_analyses")
      .insert({
        issue_id: issue.id,
        model: analysis.model,
        schema_version: analysis.schema_version,
        analysis: analysis.assessment,
      })
      .select("id")
      .single();

    if (saveError) {
      console.error("Assessment persistence failed:", saveError.code);

      return respond({
        error: "Could not save assessment",
        report_preserved: true,
      }, 500);
    }

    return respond({
      success: true,
      assessment_id: saved.id,
      issue_id: issue.id,
      model: analysis.model,
      assessment: analysis.assessment,
    });

  } catch (error) {
    console.error(
      "Persistence error:",
      error instanceof Error ? error.name : "unknown"
    );

    return respond({
      error: "Assessment persistence failed",
    }, 500);
  }
});
