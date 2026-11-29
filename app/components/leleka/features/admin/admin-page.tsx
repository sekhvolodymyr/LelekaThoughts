"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/lib/leleka/api/supabase";
import { useApp } from "@/components/leleka/provider";
import { Blank } from "@/components/leleka/ui";
import { type PageProps } from "@/components/leleka/shared/page-props";
import { PageTitle } from "@/components/leleka/shared/page-title";

export function AdminPage(props: PageProps) {
  const { admin, t, profiles, mutate } = useApp();
  const [reports, setReports] = useState<any[]>([]);
  const load = () =>
    supabase
      .from("reports")
      .select("*")
      .eq("status", "open")
      .order("created_at")
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setReports(data || []);
      });
  useEffect(() => {
    if (admin) void load();
  }, [admin]);
  if (!admin) return <Blank title="Немає результатів" />;
  return (
    <>
      <PageTitle title={t("Адмінпанель")} />
      <div className="section-pad">
        {reports.map((r) => (
          <article className="report-row" key={r.id}>
            <small>
              {r.target_type} ·{" "}
              {profiles.find((p) => p.id === r.reporter_id)?.username}
            </small>
            <p>{r.reason}</p>
            <div className="inline wrap">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  props.navigate(
                    `/${r.target_type === "profile" ? "profile" : "post"}/${r.target_id}`,
                  )
                }
              >
                {t("Відкрити")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void mutate("admin", {
                    id: r.target_id,
                    operation:
                      r.target_type === "profile"
                        ? "suspend"
                        : r.target_type === "story"
                          ? "hide_story"
                          : "hide_post",
                  })
                    .then(load)
                    .catch(() => {})
                }
              >
                {t(
                  r.target_type === "profile"
                    ? "Призупинити акаунт"
                    : "Приховати",
                )}
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  void mutate("admin", { id: r.id, operation: "resolve" })
                    .then(load)
                    .catch(() => {})
                }
              >
                {t("Розглянуто")}
              </Button>
            </div>
          </article>
        ))}
        {!reports.length && <Blank />}
      </div>
    </>
  );
}
