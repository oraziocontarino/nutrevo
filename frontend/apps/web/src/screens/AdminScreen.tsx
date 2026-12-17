/**
 * Pannello di amministrazione — behind the role guard, on both surfaces.
 *
 * Due code, e il motivo per cui sono due sta nei contratti: una **proposta di
 * modifica** discute una valutazione e porta i campi che cambierebbe, una
 * **segnalazione** dice che i dati di un prodotto sono sbagliati e lascia una
 * frase. Stati diversi, decisioni diverse, due schede.
 *
 * Il pannello non è più solo web (CLAUDE.md, «Le superfici»): sul telefono si
 * entra dalla schermata Profilo, e il telefono monta **entrambe** le code. Perciò
 * tutto ciò che decide qualcosa sta negli hook di `business-logic` — la coda, il
 * rifiuto con la sua motivazione, il confronto fra attuale e proposto — e questo
 * file monta soltanto.
 */
import { Link } from "react-router-dom";
import { Tabs } from "@nutrevo/design-system/web";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import { AdminProductReportQueue } from "../components/AdminProductReportQueue";
import { AdminReviewEditQueue } from "../components/AdminReviewEditQueue";
import { AdminUsageAlerts } from "../components/AdminUsageAlerts";
import { AdminUsagePanel } from "../components/AdminUsagePanel";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProductScreen.css";

export function AdminScreen() {
  return (
    <>
      <ScreenHeader title={it.admin.title} description={it.admin.description} />
      <p className="nvw-Screen-text">
        <Link className="nvw-Product-link" to={paths.adminProductNew}>
          {it.adminProductCreate.entry}
        </Link>
        {` — ${it.adminProductCreate.entryDescription}`}
      </p>
      <AdminUsageAlerts />
      <Tabs
        label={it.admin.queuesLabel}
        items={[
          {
            id: "review-edits",
            label: it.admin.reviewEditsTabLabel,
            content: <AdminReviewEditQueue />,
          },
          {
            id: "reports",
            label: it.adminReports.tabLabel,
            content: <AdminProductReportQueue />,
          },
          {
            id: "usage",
            label: it.adminUsage.tabLabel,
            content: <AdminUsagePanel />,
          },
        ]}
      />
    </>
  );
}
