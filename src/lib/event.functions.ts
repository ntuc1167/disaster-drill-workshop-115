import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const NAME_RE = /^[\u4e00-\u9fa5a-zA-Z\s·]+$/;
const TITLES = ["主任", "組長", "教師", "約聘"] as const;

const SignupInput = z.object({
  township: z.string().min(1).max(20),
  school: z.string().min(1).max(50),
  name: z.string().min(2).max(20).regex(NAME_RE),
  title: z.enum(TITLES),
  email: z.string().max(120).optional().default(""),
});

type PublicRow = {
  id: string;
  township: string;
  school: string;
  name: string;
  title: string;
  signup_time: string;
  signin_time: string;
  signout_time: string;
};

function nowStr() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${g("year")}/${g("month")}/${g("day")} ${g("hour")}:${g("minute")}:${g("second")}`;
}

function checkAdmin(pwd: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || pwd !== expected) throw new Error("Unauthorized");
}

// Public: list signups WITHOUT email (used for search & checkin dropdown)
export const listPublicSignups = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("signups")
    .select("id,township,school,name,title,signup_time,signin_time,signout_time")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicRow[];
});

// Public: get system settings
export const getSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("system_settings").select("key,value");
  if (error) throw new Error(error.message);
  const out: Record<string, boolean> = { signup_open: true, checkin_open: true };
  for (const s of data ?? []) out[s.key] = s.value;
  return out;
});

// Public: create signup with validation
export const createSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SignupInput.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: settings } = await supabaseAdmin
      .from("system_settings")
      .select("value")
      .eq("key", "signup_open")
      .maybeSingle();
    if (settings && settings.value === false) throw new Error("報名系統已關閉");
    const item = {
      id: "S" + Date.now() + Math.floor(Math.random() * 1000),
      township: data.township,
      school: data.school,
      name: data.name,
      title: data.title,
      email: data.email ?? "",
      signup_time: nowStr(),
      signin_time: "",
      signout_time: "",
    };
    const { error } = await supabaseAdmin.from("signups").insert(item);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Public: sign in/out by signup id
export const publicCheckin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().min(1).max(64), type: z.enum(["in", "out"]) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: settings } = await supabaseAdmin
      .from("system_settings")
      .select("value")
      .eq("key", "checkin_open")
      .maybeSingle();
    if (settings && settings.value === false) throw new Error("簽到退系統已關閉");
    const { data: row, error: fetchErr } = await supabaseAdmin
      .from("signups")
      .select("signin_time")
      .eq("id", data.id)
      .maybeSingle();
    if (fetchErr) throw new Error(fetchErr.message);
    if (!row) throw new Error("找不到資料");
    const now = nowStr();
    if (data.type === "in") {
      const { error } = await supabaseAdmin.from("signups").update({ signin_time: now }).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      if (!row.signin_time) throw new Error("尚未簽到,無法簽退");
      const { error } = await supabaseAdmin.from("signups").update({ signout_time: now }).eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true, time: now };
  });

// ---- Admin (password-gated) ----

export const adminListSignups = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pwd: z.string() }).parse(d))
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("signups")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const adminAddSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    SignupInput.extend({ pwd: z.string() }).parse(d),
  )
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const item = {
      id: "S" + Date.now() + Math.floor(Math.random() * 1000),
      township: data.township,
      school: data.school,
      name: data.name,
      title: data.title,
      email: data.email ?? "",
      signup_time: nowStr(),
      signin_time: "",
      signout_time: "",
    };
    const { error } = await supabaseAdmin.from("signups").insert(item);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpdateCheck = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ pwd: z.string(), id: z.string(), type: z.enum(["in", "out"]) }).parse(d),
  )
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = nowStr();
    if (data.type === "in") {
      const { error } = await supabaseAdmin.from("signups").update({ signin_time: now }).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { data: row } = await supabaseAdmin.from("signups").select("signin_time").eq("id", data.id).maybeSingle();
      if (!row?.signin_time) throw new Error("此人員尚未簽到,無法簽退");
      const { error } = await supabaseAdmin.from("signups").update({ signout_time: now }).eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteSignup = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pwd: z.string(), id: z.string() }).parse(d))
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("signups").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminClearAll = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pwd: z.string() }).parse(d))
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("signups").delete().neq("id", "");
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminToggleSetting = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      pwd: z.string(),
      key: z.enum(["signup_open", "checkin_open"]),
      value: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    checkAdmin(data.pwd);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("system_settings")
      .upsert(
        { key: data.key, value: data.value, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
