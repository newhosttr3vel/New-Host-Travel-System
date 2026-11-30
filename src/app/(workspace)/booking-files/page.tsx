import { FileText } from "lucide-react";
import { currentLocale } from "@/lib/i18n";
import { t } from "@/lib/messages";
import { getTenantContext } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/permissions";
import { BookingFilesClient } from "@/components/booking-files-client";

export default async function BookingFilesPage() {
  const locale = await currentLocale();
  const { membership } = await getTenantContext();
  const role = membership?.role ?? "READ_ONLY";
  const canReadBookings = hasPermission(role, "reservations:read");
  const canReadFinancials = hasPermission(role, "finance:read");
  const canWriteBookings = hasPermission(role, "reservations:write");

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{locale === "ar" ? "ملفات التشغيل الموحدة" : "MASTER BOOKING WORKSPACE"}</div>
          <h1 className="page-title">{t(locale, "bookingFiles")}</h1>
          <p className="page-description">{t(locale, "bookingFilesSubtitle")}</p>
        </div>
        <div className="page-actions">
          <span className="btn btn-secondary"><FileText size={16} />{locale === "ar" ? "ملف واحد لكل عملية بيع" : "One file per customer operation"}</span>
        </div>
      </div>
      {!canReadBookings
        ? <div className="alert" role="alert">{locale === "ar" ? "ليست لديك صلاحية عرض ملفات الحجز." : "You do not have permission to view booking files."}</div>
        : <BookingFilesClient locale={locale} canReadFinancials={canReadFinancials} canReadCosts={canReadFinancials} canWrite={canWriteBookings} />}
    </>
  );
}
