"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, FileText, Plus, RefreshCw, Search } from "lucide-react";
import { BookingFileCreateForm } from "@/components/booking-file-create-form";
import type { Locale } from "@/lib/messages";

type BookingFileRow = {
  id: string;
  reference: string;
  createdAt: string;
  customer: { id: string; name: string; companyName: string | null };
  reservations: Array<{
    id: string;
    reference: string;
    serviceType: string;
    status: string;
    startDate: string | null;
    endDate: string | null;
    currency: string;
    saleAmount: string;
    costAmount: string | null;
  }>;
};

type BookingFilesPayload = {
  items: BookingFileRow[];
  pagination: { page: number; pageSize: number; total: number; pages: number };
  error?: string;
};

type FinancialPayment = {
  id: string;
  number: string | null;
  paymentDate: string;
  method: string;
  amount: string;
  currency: string;
  reference: string | null;
  journalReference: string | null;
};

type FinancialDocument = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  documentDate: string;
  dueDate: string | null;
  total: string;
  paidAmount: string;
  outstandingAmount: string | null;
  includedInTotals: boolean;
  payments: FinancialPayment[];
  supplier?: { id: string; name: string };
};

type FinancialCurrencySummary = {
  currency: string;
  estimates: { sales: string; costs: string; grossMargin: string };
  receivables: { invoiced: string; collected: string; outstanding: string };
  payables: { billed: string; paid: string; outstanding: string };
};

type FinancialReservation = {
  id: string;
  reference: string;
  serviceType: string;
  status: string;
  archivedAt: string | null;
  estimate: { currency: string; saleAmount: string; costAmount: string; grossMarginEstimate: string };
  invoices: FinancialDocument[];
  supplierBills: FinancialDocument[];
};

type FinancialSummary = {
  bookingFile: {
    id: string;
    reference: string;
    createdAt: string;
    customer: { id: string; name: string; companyName: string | null };
  };
  currencySummaries: FinancialCurrencySummary[];
  reservations: FinancialReservation[];
};

type FinancialSummaryPayload = { item?: FinancialSummary; error?: string };

const serviceLabels: Record<string, { ar: string; en: string }> = {
  HOTEL: { ar: "فندق", en: "Hotel" },
  FLIGHT: { ar: "طيران", en: "Flight" },
  VISA: { ar: "تأشيرة", en: "Visa" },
  TRANSPORT: { ar: "نقل", en: "Transport" },
  UMRAH_PACKAGE: { ar: "برنامج عمرة", en: "Umrah package" },
  HAJJ_PACKAGE: { ar: "برنامج حج", en: "Hajj package" },
  TOUR: { ar: "رحلة سياحية", en: "Tour" },
  OTHER: { ar: "خدمة أخرى", en: "Other service" }
};

function formatDate(value: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { dateStyle: "medium" }).format(new Date(value));
}

function Amount({ value, currency }: { value: string; currency: string }) {
  return <span dir="ltr" style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{value} {currency}</span>;
}

function Metric({ label, value, currency }: { label: string; value: string; currency: string }) {
  return (
    <div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: "11px 12px", minWidth: 0 }}>
      <div className="customer-secondary">{label}</div>
      <div className="customer-primary" style={{ marginTop: 4 }}><Amount value={value} currency={currency} /></div>
    </div>
  );
}

function DocumentGroup({ title, documents, locale }: { title: string; documents: FinancialDocument[]; locale: Locale }) {
  if (documents.length === 0) return null;
  const ar = locale === "ar";
  return (
    <section style={{ marginTop: 15 }}>
      <h4 style={{ margin: "0 0 9px", fontSize: 13 }}>{title}</h4>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>{ar ? "المستند" : "Document"}</th>
              <th>{ar ? "الإجمالي" : "Total"}</th>
              <th>{ar ? "المدفوع" : "Paid"}</th>
              <th>{ar ? "المتبقي" : "Outstanding"}</th>
              <th>{ar ? "الدفعات" : "Payments"}</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td>
                  <div className="customer-primary" dir="ltr">{document.reference}</div>
                  <div className="customer-secondary">{document.supplier?.name ?? document.status}</div>
                </td>
                <td><Amount value={document.total} currency={document.currency} /></td>
                <td><Amount value={document.paidAmount} currency={document.currency} /></td>
                <td>{document.outstandingAmount === null ? "—" : <Amount value={document.outstandingAmount} currency={document.currency} />}</td>
                <td>
                  {document.payments.length === 0 ? "—" : (
                    <details>
                      <summary style={{ cursor: "pointer" }}>{document.payments.length} {ar ? "دفعة" : "payment(s)"}</summary>
                      <ul style={{ margin: "8px 0", paddingInlineStart: 18 }}>
                        {document.payments.map((payment) => (
                          <li key={payment.id} style={{ marginBottom: 5 }}>
                            <span dir="ltr">{payment.number ?? payment.reference ?? payment.id}</span>
                            {" — "}
                            <Amount value={payment.amount} currency={payment.currency} />
                            <span className="customer-secondary"> · {formatDate(payment.paymentDate, locale)}</span>
                            {payment.journalReference ? <span className="customer-secondary"> · {payment.journalReference}</span> : null}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function BookingFilesClient({ locale, canReadFinancials, canReadCosts, canWrite }: { locale: Locale; canReadFinancials: boolean; canReadCosts: boolean; canWrite: boolean }) {
  const ar = locale === "ar";
  const [items, setItems] = useState<BookingFileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const summaryRequestId = useRef(0);
  const [showCreate, setShowCreate] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: "25" });
        if (appliedSearch) params.set("search", appliedSearch);
        const response = await fetch("/api/booking-files?" + params.toString(), { cache: "no-store" });
        const payload = await response.json() as BookingFilesPayload;
        if (!response.ok) throw new Error(response.status === 403 ? "FORBIDDEN" : payload.error ?? "LOAD_FAILED");
        if (active) {
          setItems(payload.items ?? []);
          setPages(Math.max(1, payload.pagination?.pages ?? 1));
          setTotal(payload.pagination?.total ?? 0);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error && reason.message === "FORBIDDEN"
          ? (ar ? "ليست لديك صلاحية عرض ملفات الحجز." : "You do not have permission to view booking files.")
          : (ar ? "تعذر تحميل ملفات الحجز. حاول تحديث الصفحة." : "Could not load booking files. Please refresh the page."));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [page, appliedSearch, refreshKey, ar]);

  function closeFinancialSummary() {
    summaryRequestId.current += 1;
    setSelectedFileId(null);
    setSummary(null);
    setSummaryError("");
    setSummaryLoading(false);
  }

  async function openFinancialSummary(file: BookingFileRow) {
    if (!canReadFinancials) return;
    if (selectedFileId === file.id) {
      closeFinancialSummary();
      return;
    }
    const requestId = ++summaryRequestId.current;
    setSelectedFileId(file.id);
    setSummary(null);
    setSummaryError("");
    setSummaryLoading(true);
    try {
      const response = await fetch("/api/booking-files/" + encodeURIComponent(file.id) + "/financial-summary", { cache: "no-store" });
      const payload = await response.json() as FinancialSummaryPayload;
      if (!response.ok || !payload.item) {
        throw new Error(response.status === 403 ? "FORBIDDEN" : payload.error ?? "SUMMARY_FAILED");
      }
      if (requestId === summaryRequestId.current) setSummary(payload.item);
    } catch {
      if (requestId === summaryRequestId.current) {
        setSummaryError(ar
          ? "تعذر تحميل الملخص المالي أو لا تملك صلاحية عرضه."
          : "The financial summary could not be loaded or you do not have permission to view it.");
      }
    } finally {
      if (requestId === summaryRequestId.current) setSummaryLoading(false);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage("");
    setPage(1);
    setAppliedSearch(searchText.trim());
    closeFinancialSummary();
  }

  function handleCreated() {
    setShowCreate(false);
    setSuccessMessage(ar ? "تم إنشاء ملف الحجز بنجاح." : "Booking file created successfully.");
    setPage(1);
    setSearchText("");
    setAppliedSearch("");
    setSelectedFileId(null);
    setSummary(null);
    setRefreshKey((value) => value + 1);
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {successMessage ? <div className="alert" role="status">{successMessage}</div> : null}
      {showCreate ? (
        <BookingFileCreateForm
          locale={locale}
          canReadCosts={canReadCosts}
          onCancel={() => setShowCreate(false)}
          onCreated={handleCreated}
        />
      ) : null}
      <section className="section-card">
        <div style={{ padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <form onSubmit={submitSearch} style={{ display: "flex", gap: 8, flex: "1 1 300px", maxWidth: 560 }}>
            <input
              className="input"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={ar ? "ابحث برقم الملف أو اسم العميل..." : "Search by file reference or customer..."}
              aria-label={ar ? "البحث في ملفات الحجز" : "Search booking files"}
            />
            <button className="btn btn-secondary" type="submit"><Search size={15} />{ar ? "بحث" : "Search"}</button>
          </form>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {canWrite ? <button className="btn btn-primary" type="button" onClick={() => { setSuccessMessage(""); setShowCreate((value) => !value); }} disabled={loading || showCreate}><Plus size={15} />{ar ? "إنشاء ملف" : "Create file"}</button> : null}
            <span className="customer-secondary">{ar ? "إجمالي الملفات" : "Booking files"}: {total}</span>
            <button className="small-btn" type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading}>
              <RefreshCw size={13} />{ar ? "تحديث" : "Refresh"}
            </button>
          </div>
        </div>
        {error ? <div className="alert" role="alert" style={{ margin: 16 }}>{error}</div> : null}
        {loading ? (
          <div style={{ padding: 30, textAlign: "center" }} aria-live="polite">{ar ? "جارٍ تحميل ملفات الحجز..." : "Loading booking files..."}</div>
        ) : items.length === 0 ? (
          <div style={{ padding: 34, textAlign: "center" }}>
            <FileText size={25} style={{ margin: "0 auto 8px", color: "var(--muted)" }} />
            <div className="customer-primary">{appliedSearch ? (ar ? "لا توجد نتائج مطابقة." : "No matching files found.") : (ar ? "لا توجد ملفات حجز حتى الآن." : "No booking files yet.")}</div>
            <p className="customer-secondary">{ar ? "ستظهر هنا الملفات الموحدة التي تجمع خدمات العميل في مرجع واحد." : "Master booking files will appear here, grouping a customer's services under one reference."}</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{ar ? "رقم الملف" : "File reference"}</th>
                  <th>{ar ? "العميل" : "Customer"}</th>
                  <th>{ar ? "الخدمات" : "Services"}</th>
                  <th>{ar ? "تاريخ الإنشاء" : "Created"}</th>
                  {canReadFinancials ? <th>{ar ? "الملخص المالي" : "Financial summary"}</th> : null}
                </tr>
              </thead>
              <tbody>
                {items.map((file) => (
                  <tr key={file.id}>
                    <td><div className="customer-primary" dir="ltr">{file.reference}</div></td>
                    <td><div className="customer-primary">{file.customer.companyName || file.customer.name}</div></td>
                    <td>
                      <div className="customer-primary">{file.reservations.length}</div>
                      <div className="customer-secondary">{[...new Set(file.reservations.map((item) => serviceLabels[item.serviceType]?.[locale] ?? item.serviceType))].join(" · ") || "—"}</div>
                    </td>
                    <td>{formatDate(file.createdAt, locale)}</td>
                    {canReadFinancials ? (
                      <td>
                        <button className="small-btn" type="button" aria-expanded={selectedFileId === file.id} onClick={() => void openFinancialSummary(file)}>
                          {selectedFileId === file.id ? (ar ? "إخفاء الملخص" : "Hide summary") : (ar ? "عرض الملخص" : "View summary")}
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "13px 16px", borderTop: "1px solid var(--line)" }}>
          <span className="customer-secondary">{ar ? "صفحة " + page + " من " + pages : "Page " + page + " of " + pages}</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="small-btn" type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label={ar ? "الصفحة السابقة" : "Previous page"}><ChevronLeft size={15} /></button>
            <button className="small-btn" type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)} aria-label={ar ? "الصفحة التالية" : "Next page"}><ChevronRight size={15} /></button>
          </div>
        </div>
      </section>

      {selectedFileId ? (
        <section className="section-card" aria-live="polite" style={{ padding: 18 }}>
          {summaryLoading ? <div>{ar ? "جارٍ تحميل الملخص المالي..." : "Loading financial summary..."}</div> : null}
          {summaryError ? <div className="alert" role="alert">{summaryError}</div> : null}
          {summary ? (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                <div>
                  <div className="eyebrow">{ar ? "الملف المالي" : "BOOKING FILE FINANCE"}</div>
                  <h2 style={{ margin: 0, fontSize: 20 }}>{summary.bookingFile.reference}</h2>
                  <div className="customer-secondary">{summary.bookingFile.customer.companyName || summary.bookingFile.customer.name}</div>
                </div>
                <button className="small-btn" type="button" onClick={closeFinancialSummary}>{ar ? "إغلاق" : "Close"}</button>
              </div>

              {summary.currencySummaries.length === 0 ? (
                <p className="customer-secondary">{ar ? "لا توجد مبالغ مسجلة لهذا الملف." : "No amounts have been recorded for this file."}</p>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                  {summary.currencySummaries.map((currency) => (
                    <article key={currency.currency} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 13 }}>
                      <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>{currency.currency}</h3>
                      <div style={{ display: "grid", gap: 8 }}>
                        <Metric label={ar ? "المبيعات التقديرية" : "Estimated sales"} value={currency.estimates.sales} currency={currency.currency} />
                        <Metric label={ar ? "التكلفة التقديرية" : "Estimated costs"} value={currency.estimates.costs} currency={currency.currency} />
                        <Metric label={ar ? "هامش تقديري" : "Estimated margin"} value={currency.estimates.grossMargin} currency={currency.currency} />
                        <Metric label={ar ? "فواتير العميل" : "Customer invoices"} value={currency.receivables.invoiced} currency={currency.currency} />
                        <Metric label={ar ? "المحصّل" : "Collected"} value={currency.receivables.collected} currency={currency.currency} />
                        <Metric label={ar ? "المتبقي على العميل" : "Customer outstanding"} value={currency.receivables.outstanding} currency={currency.currency} />
                        <Metric label={ar ? "فواتير المورد" : "Supplier bills"} value={currency.payables.billed} currency={currency.currency} />
                        <Metric label={ar ? "المدفوع للمورد" : "Paid to suppliers"} value={currency.payables.paid} currency={currency.currency} />
                        <Metric label={ar ? "المستحق للمورد" : "Supplier outstanding"} value={currency.payables.outstanding} currency={currency.currency} />
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div style={{ marginTop: 20 }}>
                <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>{ar ? "تفاصيل الخدمات والمستندات" : "Service and document details"}</h3>
                {summary.reservations.map((reservation) => (
                  <article key={reservation.id} style={{ borderTop: "1px solid var(--line)", padding: "14px 0" }}>
                    <h4 style={{ margin: 0, fontSize: 14 }}>
                      {serviceLabels[reservation.serviceType]?.[locale] ?? reservation.serviceType} · <span dir="ltr">{reservation.reference}</span>
                    </h4>
                    <div className="customer-secondary" style={{ marginTop: 5 }}>
                      {ar ? "سعر البيع والتكلفة تقديريّان" : "Sale and cost are estimates"}:{" "}
                      <Amount value={reservation.estimate.saleAmount} currency={reservation.estimate.currency} />
                      {" · "}
                      {ar ? "التكلفة" : "Cost"}: <Amount value={reservation.estimate.costAmount} currency={reservation.estimate.currency} />
                      {" · "}
                      {ar ? "الهامش" : "Margin"}: <Amount value={reservation.estimate.grossMarginEstimate} currency={reservation.estimate.currency} />
                    </div>
                    <DocumentGroup title={ar ? "فواتير العميل والتحصيلات" : "Customer invoices and receipts"} documents={reservation.invoices} locale={locale} />
                    <DocumentGroup title={ar ? "فواتير المورد والمدفوعات" : "Supplier bills and payments"} documents={reservation.supplierBills} locale={locale} />
                  </article>
                ))}
              </div>
              <p className="customer-secondary" style={{ marginBottom: 0 }}>
                {ar
                  ? "المبيعات والتكاليف المعروضة تقديرية؛ الأرصدة تعتمد على المستندات والمدفوعات الظاهرة لهذا الفرع فقط. لا يتم دمج العملات."
                  : "Sales and costs are estimates. Balances use only documents and payments visible to this branch. Currencies are never combined."}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
