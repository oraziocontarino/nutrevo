/**
 * Pannello di amministrazione — the phone's twin of the web `AdminScreen`,
 * entered from «Profilo» and only by an administrator.
 *
 * Both queues are here now, in the same two tabs and the same order as the web:
 * the proposals of change and the product reports. Neither of the two decides
 * anything in this file — `useAdminReviewEditQueue`, `useReviewEditDecisionForm`,
 * `reviewEditComparison`, `useAdminProductReportQueue` and
 * `useProductReportDecisionForm` of business-logic are the same hooks the browser
 * mounts, and that is the whole proof that the two surfaces behave alike.
 */
import { Button, Tabs } from "@nutrevo/design-system/mobile";
import { AdminProductReportQueue } from "../components/AdminProductReportQueue";
import { AdminReviewEditQueue } from "../components/AdminReviewEditQueue";
import { AdminUsageAlerts } from "../components/AdminUsageAlerts";
import { AdminUsagePanel } from "../components/AdminUsagePanel";
import { Screen, ScreenHeader } from "../components/Screen";
import { it } from "../i18n/it";
import { useAppNavigation } from "../shell/routes";

export function AdminScreen() {
  const navigation = useAppNavigation();

  return (
    <Screen>
      <ScreenHeader title={it.admin.title} description={it.admin.description} />
      {/* The way in for whoever goes round the shops writing products down. */}
      <Button
        variant="secondary"
        onPress={() => {
          navigation.navigate("AdminProductCreate");
        }}
      >
        {it.adminProductCreate.entry}
      </Button>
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
    </Screen>
  );
}
