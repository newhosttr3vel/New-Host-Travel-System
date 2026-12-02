"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import type { Locale } from "@/lib/messages";
import { fetchAllPages } from "@/lib/paginated-fetch";
import { buildVisaDetailsPayload, flightDateTimeToIso, hotelNightDates, type VisaEntryType } from "@/lib/booking-file-form";

type CustomerOption = {
  id: string;
  name: string;
  companyName: string | null;
  type: "INDIVIDUAL" | "CORPORATE";
};
type SupplierOption = { id: string; name: string; category: string };
type HotelOption = { id: string; name: string; city: string | null; country: string | null };
type ServiceType = "HOTEL" | "FLIGHT" | "VISA" | "TRANSPORT" | "TOUR" | "OTHER";
type CabinClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";
type PassengerType = "ADULT" | "CHILD" | "INFANT";
type TicketStatus = "PENDING" | "ISSUED" | "VOIDED";
type FlightSegmentDraft = { key: string; carrierCode: string; flightNumber: string; originCode: string; destinationCode: string; departureAt: string; departureUtcOffset: string; arrivalAt: string; arrivalUtcOffset: string; cabinClass: CabinClass; baggageAllowance: string };
type FlightPassengerDraft = { key: string; fullName: string; passengerType: PassengerType; nationality: string; ticketNumber: string; ticketStatus: TicketStatus };
type VisaApplicantDraft = { key: string; fullName: string; nationality: string; dateOfBirth: string };
type MealPlan = "RO" | "BB" | "HB" | "FB" | "AI" | "UAI" | "OTHER";

type ServiceDraft = {
  key: string;
  serviceType: ServiceType;
  supplierId: string;
  startDate: string;
  endDate: string;
  currency: string;
  saleAmount: string;
  costAmount: string;
  notes: string;
  hotelId: string;
  guestName: string;
  roomType: string;
  roomCount: string;
  mealPlan: MealPlan;
  adults: string;
  children: string;
  saleRoomRate: string;
  saleMealRatePerPax: string;
  costRoomRate: string;
  costMealRatePerPax: string;
  flightBookingReference: string;
  flightTicketingDeadline: string;
  flightTicketingDeadlineUtcOffset: string;
  flightSegments: FlightSegmentDraft[];
  flightPassengers: FlightPassengerDraft[];
  visaDestinationCountryCode: string;
  visaType: string;
  visaEntryType: VisaEntryType;
  visaApplicationReference: string;
  visaStayDurationDays: string;
  visaApplicants: VisaApplicantDraft[];
};

function emptyFlightSegment(key: string): FlightSegmentDraft {
  return {
    key,
    carrierCode: "",
    flightNumber: "",
    originCode: "",
    destinationCode: "",
    departureAt: "",
    departureUtcOffset: "+02:00",
    arrivalAt: "",
    arrivalUtcOffset: "+03:00",
    cabinClass: "ECONOMY",
    baggageAllowance: ""
  };
}

function emptyFlightPassenger(key: string): FlightPassengerDraft {
  return {
    key,
    fullName: "",
    passengerType: "ADULT",
    nationality: "",
    ticketNumber: "",
    ticketStatus: "PENDING"
  };
}

function emptyVisaApplicant(key: string): VisaApplicantDraft {
  return { key, fullName: "", nationality: "", dateOfBirth: "" };
}

function emptyService(key: string): ServiceDraft {
  return {
    key,
    serviceType: "HOTEL",
    supplierId: "",
    startDate: "",
    endDate: "",
    currency: "EGP",
    saleAmount: "0.00",
    costAmount: "0.00",
    notes: "",
    hotelId: "",
    guestName: "",
    roomType: "Standard Double",
    roomCount: "1",
    mealPlan: "BB",
    adults: "2",
    children: "0",
    saleRoomRate: "0.00",
    saleMealRatePerPax: "0.00",
    costRoomRate: "0.00",
    costMealRatePerPax: "0.00",
    flightBookingReference: "",
    flightTicketingDeadline: "",
    flightTicketingDeadlineUtcOffset: "+02:00",
    flightSegments: [emptyFlightSegment("segment-" + key)],
    flightPassengers: [emptyFlightPassenger("passenger-" + key)],
    visaDestinationCountryCode: "SA",
    visaType: "UMRAH",
    visaEntryType: "SINGLE",
    visaApplicationReference: "",
    visaStayDurationDays: "30",
    visaApplicants: [emptyVisaApplicant("visa-applicant-" + key)]
  };
}

const serviceLabels: Record<ServiceType, { ar: string; en: string }> = {
  HOTEL: { ar: "فندق", en: "Hotel" },
  FLIGHT: { ar: "طيران", en: "Flight" },
  VISA: { ar: "تأشيرة", en: "Visa" },
  TRANSPORT: { ar: "نقل ومواصلات", en: "Transport" },
  TOUR: { ar: "رحلة سياحية", en: "Tour" },
  OTHER: { ar: "خدمة أخرى", en: "Other service" }
};

function errorMessage(code: string, ar: boolean): string {
  const messages: Record<string, [string, string]> = {
    CUSTOMER_NOT_FOUND: ["العميل المحدد غير موجود أو غير نشط.", "The selected customer was not found or is inactive."],
    SUPPLIER_NOT_FOUND: ["المورد المحدد غير موجود أو غير نشط.", "The selected supplier was not found or is inactive."],
    HOTEL_NOT_FOUND: ["الفندق المحدد غير موجود أو غير نشط.", "The selected hotel was not found or is inactive."],
    HOTEL_SUPPLIER_REQUIRED: ["اختر موردًا مصنفًا كمورد فنادق.", "Choose a supplier categorized as a hotel provider."],
    AIRLINE_SUPPLIER_REQUIRED: ["اختر شركة طيران من دليل الموردين.", "Choose an airline supplier from the supplier directory."],
    VISA_PROVIDER_REQUIRED: ["اختر مقدم خدمات تأشيرات من دليل الموردين.", "Choose a visa provider from the supplier directory."],
    CORPORATE_CLIENT_REQUIRED: ["خدمات الفندق والطيران تتطلب عميل شركة B2B.", "Hotel and flight services require a corporate B2B customer."],
    BRANCH_NOT_FOUND: ["لا يوجد فرع نشط متاح لإنشاء الملف.", "No active branch is available for this booking file."],
    BRANCH_NOT_ASSIGNED: ["ليس لديك صلاحية إنشاء ملف في هذا الفرع.", "You are not assigned to the selected branch."],
    IDEMPOTENCY_KEY_REUSED: ["تم استخدام مفتاح العملية بطلب مختلف. حدّث النموذج ثم أعد المحاولة.", "The request key was reused with different data. Change the form and try again."],
    IDEMPOTENCY_KEY_SCOPE_CONFLICT: ["تعذر تأكيد نتيجة محاولة الحفظ السابقة.", "The previous save attempt could not be confirmed."]
  };
  const pair = messages[code];
  return pair ? pair[ar ? 0 : 1] : (ar ? "تعذر إنشاء ملف الحجز. راجع البيانات وحاول مرة أخرى." : "The booking file could not be created. Check the details and try again.");
}

export function BookingFileCreateForm({
  locale,
  canReadCosts,
  onCancel,
  onCreated
}: {
  locale: Locale;
  canReadCosts: boolean;
  onCancel: () => void;
  onCreated: () => void;
}) {
  const ar = locale === "ar";
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [hotels, setHotels] = useState<HotelOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [services, setServices] = useState<ServiceDraft[]>([emptyService("service-1")]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      setOptionsLoading(true);
      setOptionsError("");
      try {
        const [customerItems, supplierItems, hotelItems] = await Promise.all([
          fetchAllPages<CustomerOption>("/api/customers?type=CORPORATE"),
          fetchAllPages<SupplierOption>("/api/suppliers"),
          fetchAllPages<HotelOption>("/api/hotels")
        ]);
        if (active) {
          setCustomers(customerItems);
          setSuppliers(supplierItems);
          setHotels(hotelItems);
        }
      } catch {
        if (active) setOptionsError(ar
          ? "تعذر تحميل قوائم العملاء والموردين والفنادق. حدّث الصفحة وحاول مرة أخرى."
          : "Could not load customer, supplier and hotel directories. Refresh and try again.");
      } finally {
        if (active) setOptionsLoading(false);
      }
    }
    void loadOptions();
    return () => { active = false; };
  }, [ar]);

  function updateService(key: string, patch: Partial<ServiceDraft>) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === key ? { ...service, ...patch } : service));
  }

  function updateFlightSegment(serviceKey: string, segmentKey: string, patch: Partial<FlightSegmentDraft>) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => {
      if (service.key !== serviceKey) return service;
      const flightSegments = service.flightSegments.map((segment) =>
        segment.key === segmentKey ? { ...segment, ...patch } : segment
      );
      const firstSegment = flightSegments[0];
      const lastSegment = flightSegments[flightSegments.length - 1];
      const firstDeparture = firstSegment ? flightDateTimeToIso(firstSegment.departureAt, firstSegment.departureUtcOffset) : null;
      const lastArrival = lastSegment ? flightDateTimeToIso(lastSegment.arrivalAt, lastSegment.arrivalUtcOffset) : null;
      return {
        ...service,
        flightSegments,
        startDate: firstDeparture?.slice(0, 10) ?? "",
        endDate: lastArrival?.slice(0, 10) ?? ""
      };
    }));
  }

  function addFlightSegment(serviceKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey && service.flightSegments.length < 12
      ? { ...service, flightSegments: [...service.flightSegments, emptyFlightSegment("segment-" + Date.now() + "-" + service.flightSegments.length)] }
      : service
    ));
  }

  function removeFlightSegment(serviceKey: string, segmentKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => {
      if (service.key !== serviceKey || service.flightSegments.length <= 1) return service;
      const flightSegments = service.flightSegments.filter((segment) => segment.key !== segmentKey);
      const firstSegment = flightSegments[0];
      const lastSegment = flightSegments[flightSegments.length - 1];
      const firstDeparture = firstSegment ? flightDateTimeToIso(firstSegment.departureAt, firstSegment.departureUtcOffset) : null;
      const lastArrival = lastSegment ? flightDateTimeToIso(lastSegment.arrivalAt, lastSegment.arrivalUtcOffset) : null;
      return {
        ...service,
        flightSegments,
        startDate: firstDeparture?.slice(0, 10) ?? "",
        endDate: lastArrival?.slice(0, 10) ?? ""
      };
    }));
  }

  function updateFlightPassenger(serviceKey: string, passengerKey: string, patch: Partial<FlightPassengerDraft>) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey
      ? { ...service, flightPassengers: service.flightPassengers.map((passenger) => passenger.key === passengerKey ? { ...passenger, ...patch } : passenger) }
      : service
    ));
  }

  function addFlightPassenger(serviceKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey && service.flightPassengers.length < 20
      ? { ...service, flightPassengers: [...service.flightPassengers, emptyFlightPassenger("passenger-" + Date.now() + "-" + service.flightPassengers.length)] }
      : service
    ));
  }

  function removeFlightPassenger(serviceKey: string, passengerKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey && service.flightPassengers.length > 1
      ? { ...service, flightPassengers: service.flightPassengers.filter((passenger) => passenger.key !== passengerKey) }
      : service
    ));
  }

  function updateVisaApplicant(serviceKey: string, applicantKey: string, patch: Partial<VisaApplicantDraft>) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey
      ? { ...service, visaApplicants: service.visaApplicants.map((applicant) => applicant.key === applicantKey ? { ...applicant, ...patch } : applicant) }
      : service
    ));
  }

  function addVisaApplicant(serviceKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey && service.visaApplicants.length < 20
      ? { ...service, visaApplicants: [...service.visaApplicants, emptyVisaApplicant("visa-applicant-" + Date.now() + "-" + service.visaApplicants.length)] }
      : service
    ));
  }

  function removeVisaApplicant(serviceKey: string, applicantKey: string) {
    idempotencyKey.current = null;
    setServices((current) => current.map((service) => service.key === serviceKey && service.visaApplicants.length > 1
      ? { ...service, visaApplicants: service.visaApplicants.filter((applicant) => applicant.key !== applicantKey) }
      : service
    ));
  }

  function addService() {
    if (services.length >= 20) return;
    idempotencyKey.current = null;
    setServices((current) => [...current, emptyService("service-" + Date.now() + "-" + (current.length + 1))]);
  }

  function removeService(key: string) {
    if (services.length <= 1) return;
    idempotencyKey.current = null;
    setServices((current) => current.filter((service) => service.key !== key));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || optionsLoading) return;
    setError("");

    if (!customerId) {
      setError(ar ? "اختر عميل الشركة أولًا." : "Select a corporate customer first.");
      return;
    }

    for (const service of services) {
      if (service.startDate && service.endDate && service.endDate < service.startDate) {
        setError(ar ? "تاريخ النهاية لا يمكن أن يسبق تاريخ البداية." : "The end date cannot be earlier than the start date.");
        return;
      }
      if (service.serviceType === "FLIGHT") {
        if (!service.supplierId || service.flightSegments.length < 1 || service.flightPassengers.length < 1) {
          setError(ar ? "أكمل شركة الطيران وقطاع رحلة واحدًا ومسافرًا واحدًا على الأقل." : "Select an airline and add at least one flight segment and passenger.");
          return;
        }
        let previousArrival = Number.NEGATIVE_INFINITY;
        for (const segment of service.flightSegments) {
          const departureAt = flightDateTimeToIso(segment.departureAt, segment.departureUtcOffset);
          const arrivalAt = flightDateTimeToIso(segment.arrivalAt, segment.arrivalUtcOffset);
          if (
            !/^[A-Z0-9]{2,3}$/i.test(segment.carrierCode.trim()) ||
            !/^\d{1,4}[A-Z]?$/i.test(segment.flightNumber.trim()) ||
            !/^[A-Z]{3}$/i.test(segment.originCode.trim()) ||
            !/^[A-Z]{3}$/i.test(segment.destinationCode.trim()) ||
            !departureAt ||
            !arrivalAt ||
            Date.parse(arrivalAt) <= Date.parse(departureAt) ||
            Date.parse(departureAt) < previousArrival
          ) {
            setError(ar ? "راجع رموز شركة الطيران والمطارات ورقم الرحلة وترتيب مواعيد القطاعات." : "Check airline/airport codes, flight number and chronological segment times.");
            return;
          }
          previousArrival = Date.parse(arrivalAt);
        }
        if (service.flightTicketingDeadline && !flightDateTimeToIso(service.flightTicketingDeadline, service.flightTicketingDeadlineUtcOffset)) {
          setError(ar ? "موعد إصدار التذكرة غير صحيح." : "The ticketing deadline is invalid.");
          return;
        }
        const ticketNumbers = service.flightPassengers.map((passenger) => passenger.ticketNumber.trim().toUpperCase()).filter(Boolean);
        if (
          service.flightPassengers.some((passenger) =>
            passenger.fullName.trim().length < 2 ||
            (passenger.nationality.trim() && !/^[A-Z]{2}$/i.test(passenger.nationality.trim())) ||
            (passenger.ticketNumber.trim() && !/^[A-Z0-9-]{5,32}$/i.test(passenger.ticketNumber.trim())) ||
            (passenger.ticketStatus === "ISSUED" && !passenger.ticketNumber.trim())
          ) ||
          new Set(ticketNumbers).size !== ticketNumbers.length
        ) {
          setError(ar ? "راجع أسماء المسافرين والجنسية وأرقام التذاكر؛ التذكرة الصادرة تحتاج رقمًا فريدًا." : "Check passenger names, nationality and ticket numbers; issued tickets require unique numbers.");
          return;
        }
      }
      if (service.serviceType === "VISA" && (!service.supplierId || !buildVisaDetailsPayload({
        destinationCountryCode: service.visaDestinationCountryCode,
        visaType: service.visaType,
        entryType: service.visaEntryType,
        applicationReference: service.visaApplicationReference,
        stayDurationDays: service.visaStayDurationDays,
        applicants: service.visaApplicants
      }))) {
        setError(ar ? "أكمل مقدم التأشيرات وبيانات الدولة ونوع التأشيرة واسم متقدم واحد على الأقل، وراجع الجنسية وتاريخ الميلاد ومدة الإقامة." : "Complete the visa provider, destination, visa type and at least one applicant; check nationality, date of birth and stay duration.");
        return;
      }
      if (service.serviceType === "HOTEL") {
        if (!service.supplierId || !service.hotelId || !service.guestName.trim() || !service.startDate || !service.endDate) {
          setError(ar ? "أكمل مورد الفندق والفندق واسم النزيل وتاريخي الوصول والمغادرة." : "Complete the hotel supplier, hotel, guest name, check-in and check-out dates.");
          return;
        }
        if (hotelNightDates(service.startDate, service.endDate).length === 0) {
          setError(ar ? "مدة الإقامة يجب أن تكون من ليلة إلى 365 ليلة." : "A hotel stay must be between 1 and 365 nights.");
          return;
        }
        if (!service.roomType.trim() || Number(service.roomCount) < 1 || Number(service.adults) + Number(service.children) < 1) {
          setError(ar ? "راجع نوع الغرفة وعدد الغرف والنزلاء." : "Check the room type, room count and guest count.");
          return;
        }
      }
    }

    const requestServices = services.map((service) => {
      const common = {
        supplierId: service.supplierId,
        serviceType: service.serviceType,
        startDate: service.startDate,
        endDate: service.endDate,
        currency: service.currency,
        saleAmount: service.serviceType === "HOTEL" ? "0.00" : service.saleAmount,
        ...(canReadCosts ? { costAmount: service.serviceType === "HOTEL" ? "0.00" : service.costAmount } : {}),
        notes: service.notes.trim()
      };

      if (service.serviceType === "FLIGHT") {
        const segments = service.flightSegments.map((segment) => ({
          carrierCode: segment.carrierCode.trim().toUpperCase(),
          flightNumber: segment.flightNumber.trim().toUpperCase(),
          originCode: segment.originCode.trim().toUpperCase(),
          destinationCode: segment.destinationCode.trim().toUpperCase(),
          departureAt: flightDateTimeToIso(segment.departureAt, segment.departureUtcOffset) ?? "",
          arrivalAt: flightDateTimeToIso(segment.arrivalAt, segment.arrivalUtcOffset) ?? "",
          cabinClass: segment.cabinClass,
          baggageAllowance: segment.baggageAllowance.trim()
        }));
        const firstDeparture = segments[0]?.departureAt ?? "";
        const lastArrival = segments[segments.length - 1]?.arrivalAt ?? "";
        return {
          ...common,
          startDate: firstDeparture.slice(0, 10),
          endDate: lastArrival.slice(0, 10),
          flightDetails: {
            ...(service.flightBookingReference.trim() ? { bookingReference: service.flightBookingReference.trim().toUpperCase() } : {}),
            ...(service.flightTicketingDeadline ? { ticketingDeadline: flightDateTimeToIso(service.flightTicketingDeadline, service.flightTicketingDeadlineUtcOffset) ?? undefined } : {}),
            segments,
            passengers: service.flightPassengers.map((passenger) => ({
              fullName: passenger.fullName.trim(),
              passengerType: passenger.passengerType,
              ...(passenger.nationality.trim() ? { nationality: passenger.nationality.trim().toUpperCase() } : {}),
              ...(passenger.ticketNumber.trim() ? { ticketNumber: passenger.ticketNumber.trim().toUpperCase() } : {}),
              ticketStatus: passenger.ticketStatus
            }))
          }
        };
      }

      if (service.serviceType === "VISA") {
        const visaDetails = buildVisaDetailsPayload({
          destinationCountryCode: service.visaDestinationCountryCode,
          visaType: service.visaType,
          entryType: service.visaEntryType,
          applicationReference: service.visaApplicationReference,
          stayDurationDays: service.visaStayDurationDays,
          applicants: service.visaApplicants
        });
        return visaDetails ? { ...common, visaDetails } : common;
      }

      if (service.serviceType !== "HOTEL") return common;

      const nights = hotelNightDates(service.startDate, service.endDate);
      return {
        ...common,
        hotelDetails: {
          hotelId: service.hotelId,
          guestName: service.guestName.trim(),
          rooms: [{
            roomCount: Number(service.roomCount),
            roomType: service.roomType.trim(),
            mealPlan: service.mealPlan,
            adults: Number(service.adults),
            children: Number(service.children),
            rates: nights.map((stayDate) => ({
              stayDate,
              saleRoomRate: service.saleRoomRate,
              saleMealRatePerPax: service.saleMealRatePerPax,
              saleVat: "0.00",
              costRoomRate: canReadCosts ? service.costRoomRate : "0.00",
              costMealRatePerPax: canReadCosts ? service.costMealRatePerPax : "0.00",
              costVat: "0.00"
            }))
          }]
        }
      };
    });

    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    setPending(true);
    try {
      const response = await fetch("/api/booking-files", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          idempotencyKey: idempotencyKey.current,
          services: requestServices
        })
      });
      const payload = await response.json() as {
        error?: string;
        issues?: Array<{ path: string; message: string }>;
      };
      if (!response.ok) {
        if (payload.error === "VALIDATION_ERROR" && payload.issues?.length) {
          throw new Error(payload.issues.map((issue) => issue.path + ": " + issue.message).join(" · "));
        }
        throw new Error(errorMessage(payload.error ?? "SAVE_FAILED", ar));
      }
      idempotencyKey.current = null;
      onCreated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : errorMessage("SAVE_FAILED", ar));
    } finally {
      setPending(false);
    }
  }

  const fieldStyle = { display: "grid", gap: 6, minWidth: 0 } as const;
  const labelStyle = { fontSize: 13, fontWeight: 600 } as const;
  const inputStyle = { width: "100%", minWidth: 0 } as const;

  return (
    <section className="section-card" style={{ padding: 18 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <div className="eyebrow">{ar ? "ملف تشغيل جديد" : "NEW OPERATIONS FILE"}</div>
          <h2 style={{ margin: "2px 0 5px", fontSize: 19 }}>{ar ? "إنشاء ملف حجز موحد" : "Create master booking file"}</h2>
          <p className="customer-secondary" style={{ margin: 0 }}>
            {ar
              ? "اختر عميل شركة وأضف خدمة أو أكثر في ملف واحد. يبدأ كل حجز بحالة استفسار."
              : "Choose a corporate customer and add one or more services to a single file. Each service starts as an inquiry."}
          </p>
        </div>
        <button className="small-btn" type="button" onClick={onCancel} disabled={pending}>
          <X size={14} />{ar ? "إغلاق" : "Close"}
        </button>
      </div>

      {optionsError ? <div className="alert" role="alert">{optionsError}</div> : null}
      {error ? <div className="alert" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}

      <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
        <div style={fieldStyle}>
          <label style={labelStyle} htmlFor="booking-file-customer">{ar ? "عميل B2B" : "B2B customer"}</label>
          <select
            id="booking-file-customer"
            className="input"
            style={inputStyle}
            value={customerId}
            onChange={(event) => { idempotencyKey.current = null; setCustomerId(event.target.value); }}
            required
            disabled={optionsLoading || pending}
          >
            <option value="">{optionsLoading ? (ar ? "جارٍ تحميل العملاء..." : "Loading customers...") : (ar ? "اختر الشركة العميلة" : "Select customer company")}</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.companyName || customer.name}</option>
            ))}
          </select>
          {!optionsLoading && customers.length === 0
            ? <span className="customer-secondary">{ar ? "لا توجد شركات عميلة نشطة. أضف عميلًا من دليل العملاء أولًا." : "No active corporate customers. Add a company in the customer directory first."} <a href="/customers">{ar ? "دليل العملاء" : "Customer directory"}</a></span>
            : null}
        </div>

        {services.map((service, index) => {
          const supplierOptions = service.serviceType === "HOTEL"
            ? suppliers.filter((supplier) => supplier.category === "HOTEL")
            : service.serviceType === "FLIGHT"
              ? suppliers.filter((supplier) => supplier.category === "AIRLINE")
              : service.serviceType === "VISA"
                ? suppliers.filter((supplier) => supplier.category === "VISA_PROVIDER")
                : service.serviceType === "TRANSPORT"
              ? suppliers.filter((supplier) => supplier.category === "TRANSPORT")
              : service.serviceType === "TOUR"
                ? suppliers.filter((supplier) => supplier.category === "TOUR_OPERATOR")
                : suppliers;
          const nights = hotelNightDates(service.startDate, service.endDate);
          return (
            <article key={service.key} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 14, display: "grid", gap: 13 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15 }}>{ar ? "الخدمة " + (index + 1) : "Service " + (index + 1)}</h3>
                <button className="small-btn" type="button" onClick={() => removeService(service.key)} disabled={services.length <= 1 || pending} aria-label={ar ? "حذف الخدمة" : "Remove service"}>
                  <Trash2 size={14} />{ar ? "حذف" : "Remove"}
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                <label style={fieldStyle}>
                  <span style={labelStyle}>{ar ? "نوع الخدمة" : "Service type"}</span>
                  <select className="input" value={service.serviceType} onChange={(event) => updateService(service.key, { serviceType: event.target.value as ServiceType, supplierId: "" })} disabled={pending}>
                    {(["HOTEL", "FLIGHT", "VISA", "TRANSPORT", "TOUR", "OTHER"] as ServiceType[]).map((type) => <option key={type} value={type}>{serviceLabels[type][ar ? "ar" : "en"]}</option>)}
                  </select>
                </label>
                <label style={fieldStyle}>
                  <span style={labelStyle}>{ar ? "المورد" : "Supplier"}</span>
                  <select className="input" value={service.supplierId} onChange={(event) => updateService(service.key, { supplierId: event.target.value })} disabled={optionsLoading || pending} required={service.serviceType === "HOTEL" || service.serviceType === "FLIGHT" || service.serviceType === "VISA"}>
                    <option value="">{ar
                      ? (service.serviceType === "HOTEL" ? "اختر مورد الفندق" : service.serviceType === "FLIGHT" ? "اختر شركة الطيران" : service.serviceType === "VISA" ? "اختر مقدم التأشيرات" : "بدون مورد")
                      : (service.serviceType === "HOTEL" ? "Select hotel supplier" : service.serviceType === "FLIGHT" ? "Select airline supplier" : service.serviceType === "VISA" ? "Select visa provider" : "No supplier")}</option>
                    {supplierOptions.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                  </select>
                </label>
                <label style={fieldStyle}>
                  <span style={labelStyle}>{ar ? (service.serviceType === "FLIGHT" ? "تاريخ البداية (UTC)" : "تاريخ البداية") : (service.serviceType === "FLIGHT" ? "Start date (UTC)" : "Start date")}</span>
                  <input className="input" style={inputStyle} type="date" value={service.startDate} onChange={(event) => updateService(service.key, { startDate: event.target.value })} required={service.serviceType === "HOTEL"} readOnly={service.serviceType === "FLIGHT"} disabled={pending} />
                </label>
                <label style={fieldStyle}>
                  <span style={labelStyle}>{ar ? (service.serviceType === "HOTEL" ? "تاريخ المغادرة" : service.serviceType === "FLIGHT" ? "تاريخ النهاية (UTC)" : "تاريخ النهاية") : (service.serviceType === "HOTEL" ? "Check-out" : service.serviceType === "FLIGHT" ? "End date (UTC)" : "End date")}</span>
                  <input className="input" style={inputStyle} type="date" value={service.endDate} onChange={(event) => updateService(service.key, { endDate: event.target.value })} required={service.serviceType === "HOTEL"} min={service.startDate || undefined} readOnly={service.serviceType === "FLIGHT"} disabled={pending} />
                </label>
                <label style={fieldStyle}>
                  <span style={labelStyle}>{ar ? "العملة" : "Currency"}</span>
                  <select className="input" value={service.currency} onChange={(event) => updateService(service.key, { currency: event.target.value })} disabled={pending}>
                    <option value="EGP">EGP</option><option value="SAR">SAR</option><option value="USD">USD</option>
                  </select>
                </label>
              </div>

              {service.serviceType === "HOTEL" ? (
                <div style={{ borderTop: "1px solid var(--line)", paddingTop: 13, display: "grid", gap: 12 }}>
                  <h4 style={{ margin: 0, fontSize: 14 }}>{ar ? "تفاصيل الإقامة والتسعير الليلي" : "Stay and nightly pricing details"}</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "الفندق" : "Hotel"}</span>
                      <select className="input" value={service.hotelId} onChange={(event) => updateService(service.key, { hotelId: event.target.value })} required disabled={optionsLoading || pending}>
                        <option value="">{ar ? "اختر الفندق" : "Select hotel"}</option>
                        {hotels.map((hotel) => <option key={hotel.id} value={hotel.id}>{hotel.name}{hotel.city ? " — " + hotel.city : ""}</option>)}
                      </select>
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "اسم النزيل الرئيسي" : "Lead guest name"}</span>
                      <input className="input" value={service.guestName} onChange={(event) => updateService(service.key, { guestName: event.target.value })} required maxLength={160} disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "نوع الغرفة" : "Room type"}</span>
                      <input className="input" value={service.roomType} onChange={(event) => updateService(service.key, { roomType: event.target.value })} required maxLength={120} disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "عدد الغرف" : "Room count"}</span>
                      <input className="input" type="number" min="1" max="100" step="1" value={service.roomCount} onChange={(event) => updateService(service.key, { roomCount: event.target.value })} required disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "خطة الوجبات" : "Meal plan"}</span>
                      <select className="input" value={service.mealPlan} onChange={(event) => updateService(service.key, { mealPlan: event.target.value as MealPlan })} disabled={pending}>
                        <option value="RO">RO — Room only</option><option value="BB">BB — Breakfast</option><option value="HB">HB — Half board</option><option value="FB">FB — Full board</option><option value="AI">AI — All inclusive</option><option value="UAI">UAI — Ultra all inclusive</option><option value="OTHER">{ar ? "أخرى" : "Other"}</option>
                      </select>
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "عدد البالغين" : "Adults"}</span>
                      <input className="input" type="number" min="0" max="200" step="1" value={service.adults} onChange={(event) => updateService(service.key, { adults: event.target.value })} required disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "عدد الأطفال" : "Children"}</span>
                      <input className="input" type="number" min="0" max="200" step="1" value={service.children} onChange={(event) => updateService(service.key, { children: event.target.value })} required disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "سعر الغرفة لليلة" : "Room rate per night"}</span>
                      <input className="input" inputMode="decimal" value={service.saleRoomRate} onChange={(event) => updateService(service.key, { saleRoomRate: event.target.value })} required disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "سعر الوجبة للفرد/ليلة" : "Meal rate per guest/night"}</span>
                      <input className="input" inputMode="decimal" value={service.saleMealRatePerPax} onChange={(event) => updateService(service.key, { saleMealRatePerPax: event.target.value })} required disabled={pending} />
                    </label>
                    {canReadCosts ? (
                      <>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "تكلفة الغرفة لليلة" : "Room cost per night"}</span>
                          <input className="input" inputMode="decimal" value={service.costRoomRate} onChange={(event) => updateService(service.key, { costRoomRate: event.target.value })} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "تكلفة الوجبة للفرد/ليلة" : "Meal cost per guest/night"}</span>
                          <input className="input" inputMode="decimal" value={service.costMealRatePerPax} onChange={(event) => updateService(service.key, { costMealRatePerPax: event.target.value })} required disabled={pending} />
                        </label>
                      </>
                    ) : null}
                  </div>
                  <div className="customer-secondary">
                    {nights.length > 0
                      ? (ar ? "عدد الليالي: " + nights.length + " — تُنشأ أسعار الليالي تلقائيًا من السعر المدخل." : "Nights: " + nights.length + " — nightly rates are generated from the entered rate.")
                      : (ar ? "أدخل تاريخي الوصول والمغادرة لاحتساب الليالي." : "Enter check-in and check-out to calculate nights.")}
                  </div>
                </div>
              ) : service.serviceType === "FLIGHT" ? (
                <div style={{ borderTop: "1px solid var(--line)", paddingTop: 13, display: "grid", gap: 14 }}>
                  <h4 style={{ margin: 0, fontSize: 14 }}>{ar ? "بيانات الحجز الجوي" : "Flight booking details"}</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "مرجع الحجز (PNR)" : "Booking reference (PNR)"}</span>
                      <input className="input" value={service.flightBookingReference} onChange={(event) => updateService(service.key, { flightBookingReference: event.target.value.toUpperCase() })} maxLength={12} disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "آخر موعد لإصدار التذكرة" : "Ticketing deadline"}</span>
                      <input className="input" type="datetime-local" value={service.flightTicketingDeadline} onChange={(event) => updateService(service.key, { flightTicketingDeadline: event.target.value })} disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "فرق التوقيت للمهلة (UTC)" : "Deadline UTC offset"}</span>
                      <input className="input" value={service.flightTicketingDeadlineUtcOffset} onChange={(event) => updateService(service.key, { flightTicketingDeadlineUtcOffset: event.target.value })} maxLength={6} pattern="[+-](0[0-9]|1[0-4]):[0-5][0-9]" placeholder="+02:00" disabled={pending} />
                    </label>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <h5 style={{ margin: 0, fontSize: 13 }}>{ar ? "قطاعات الرحلة" : "Flight segments"}</h5>
                    <button className="small-btn" type="button" onClick={() => addFlightSegment(service.key)} disabled={pending || service.flightSegments.length >= 12}>
                      <Plus size={14} />{ar ? "إضافة قطاع" : "Add segment"}
                    </button>
                  </div>
                  {service.flightSegments.map((segment, segmentIndex) => (
                    <article key={segment.key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <strong style={{ fontSize: 13 }}>{ar ? "القطاع " + (segmentIndex + 1) : "Segment " + (segmentIndex + 1)}</strong>
                        <button className="small-btn" type="button" onClick={() => removeFlightSegment(service.key, segment.key)} disabled={pending || service.flightSegments.length <= 1}>
                          <Trash2 size={13} />{ar ? "حذف" : "Remove"}
                        </button>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "رمز الناقل" : "Carrier code"}</span>
                          <input className="input" value={segment.carrierCode} onChange={(event) => updateFlightSegment(service.key, segment.key, { carrierCode: event.target.value.toUpperCase() })} maxLength={3} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "رقم الرحلة" : "Flight number"}</span>
                          <input className="input" value={segment.flightNumber} onChange={(event) => updateFlightSegment(service.key, segment.key, { flightNumber: event.target.value.toUpperCase() })} maxLength={5} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "مطار المغادرة (IATA)" : "Origin airport (IATA)"}</span>
                          <input className="input" value={segment.originCode} onChange={(event) => updateFlightSegment(service.key, segment.key, { originCode: event.target.value.toUpperCase() })} maxLength={3} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "مطار الوصول (IATA)" : "Destination airport (IATA)"}</span>
                          <input className="input" value={segment.destinationCode} onChange={(event) => updateFlightSegment(service.key, segment.key, { destinationCode: event.target.value.toUpperCase() })} maxLength={3} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "المغادرة (التوقيت المحلي للمطار)" : "Departure (airport local time)"}</span>
                          <input className="input" type="datetime-local" value={segment.departureAt} onChange={(event) => updateFlightSegment(service.key, segment.key, { departureAt: event.target.value })} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "فرق توقيت المغادرة (UTC)" : "Departure UTC offset"}</span>
                          <input className="input" value={segment.departureUtcOffset} onChange={(event) => updateFlightSegment(service.key, segment.key, { departureUtcOffset: event.target.value })} maxLength={6} pattern="[+-](0[0-9]|1[0-4]):[0-5][0-9]" placeholder="+02:00" required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الوصول (التوقيت المحلي للمطار)" : "Arrival (airport local time)"}</span>
                          <input className="input" type="datetime-local" value={segment.arrivalAt} onChange={(event) => updateFlightSegment(service.key, segment.key, { arrivalAt: event.target.value })} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "فرق توقيت الوصول (UTC)" : "Arrival UTC offset"}</span>
                          <input className="input" value={segment.arrivalUtcOffset} onChange={(event) => updateFlightSegment(service.key, segment.key, { arrivalUtcOffset: event.target.value })} maxLength={6} pattern="[+-](0[0-9]|1[0-4]):[0-5][0-9]" placeholder="+03:00" required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "درجة السفر" : "Cabin class"}</span>
                          <select className="input" value={segment.cabinClass} onChange={(event) => updateFlightSegment(service.key, segment.key, { cabinClass: event.target.value as CabinClass })} disabled={pending}>
                            <option value="ECONOMY">{ar ? "اقتصادي" : "Economy"}</option>
                            <option value="PREMIUM_ECONOMY">{ar ? "اقتصادي مميز" : "Premium economy"}</option>
                            <option value="BUSINESS">{ar ? "رجال أعمال" : "Business"}</option>
                            <option value="FIRST">{ar ? "الأولى" : "First"}</option>
                          </select>
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الأمتعة" : "Baggage allowance"}</span>
                          <input className="input" value={segment.baggageAllowance} onChange={(event) => updateFlightSegment(service.key, segment.key, { baggageAllowance: event.target.value })} maxLength={80} disabled={pending} />
                        </label>
                      </div>
                    </article>
                  ))}

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <h5 style={{ margin: 0, fontSize: 13 }}>{ar ? "المسافرون والتذاكر" : "Passengers and tickets"}</h5>
                    <button className="small-btn" type="button" onClick={() => addFlightPassenger(service.key)} disabled={pending || service.flightPassengers.length >= 20}>
                      <Plus size={14} />{ar ? "إضافة مسافر" : "Add passenger"}
                    </button>
                  </div>
                  {service.flightPassengers.map((passenger, passengerIndex) => (
                    <article key={passenger.key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <strong style={{ fontSize: 13 }}>{ar ? "المسافر " + (passengerIndex + 1) : "Passenger " + (passengerIndex + 1)}</strong>
                        <button className="small-btn" type="button" onClick={() => removeFlightPassenger(service.key, passenger.key)} disabled={pending || service.flightPassengers.length <= 1}>
                          <Trash2 size={13} />{ar ? "حذف" : "Remove"}
                        </button>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الاسم كما في التذكرة" : "Name as on ticket"}</span>
                          <input className="input" value={passenger.fullName} onChange={(event) => updateFlightPassenger(service.key, passenger.key, { fullName: event.target.value })} minLength={2} maxLength={160} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "نوع المسافر" : "Passenger type"}</span>
                          <select className="input" value={passenger.passengerType} onChange={(event) => updateFlightPassenger(service.key, passenger.key, { passengerType: event.target.value as PassengerType })} disabled={pending}>
                            <option value="ADULT">{ar ? "بالغ" : "Adult"}</option>
                            <option value="CHILD">{ar ? "طفل" : "Child"}</option>
                            <option value="INFANT">{ar ? "رضيع" : "Infant"}</option>
                          </select>
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الجنسية (اختياري)" : "Nationality (optional)"}</span>
                          <input className="input" value={passenger.nationality} onChange={(event) => updateFlightPassenger(service.key, passenger.key, { nationality: event.target.value.toUpperCase() })} maxLength={2} disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "حالة التذكرة" : "Ticket status"}</span>
                          <select className="input" value={passenger.ticketStatus} onChange={(event) => updateFlightPassenger(service.key, passenger.key, { ticketStatus: event.target.value as TicketStatus })} disabled={pending}>
                            <option value="PENDING">{ar ? "بانتظار الإصدار" : "Pending"}</option>
                            <option value="ISSUED">{ar ? "صادرة" : "Issued"}</option>
                            <option value="VOIDED">{ar ? "ملغاة" : "Voided"}</option>
                          </select>
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "رقم التذكرة" : "Ticket number"}</span>
                          <input className="input" value={passenger.ticketNumber} onChange={(event) => updateFlightPassenger(service.key, passenger.key, { ticketNumber: event.target.value.toUpperCase() })} maxLength={32} disabled={pending} />
                        </label>
                      </div>
                    </article>
                  ))}
                  <div className="customer-secondary">
                    {ar ? "تُشتق تواريخ الخدمة من أول مغادرة وآخر وصول. أدخل فرق توقيت كل مطار (مثل +02:00 للقاهرة و+03:00 لجدة) حتى يُرتب النظام القطاعات حسب التوقيت الفعلي." : "Service dates are derived from the first departure and final arrival. Enter each airport UTC offset (for example +02:00 Cairo and +03:00 Jeddah) so segments are ordered by their actual instants."}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "سعر البيع" : "Sale amount"}</span>
                      <input className="input" inputMode="decimal" value={service.saleAmount} onChange={(event) => updateService(service.key, { saleAmount: event.target.value })} required disabled={pending} />
                    </label>
                    {canReadCosts ? (
                      <label style={fieldStyle}>
                        <span style={labelStyle}>{ar ? "تكلفة المورد" : "Supplier cost"}</span>
                        <input className="input" inputMode="decimal" value={service.costAmount} onChange={(event) => updateService(service.key, { costAmount: event.target.value })} required disabled={pending} />
                      </label>
                    ) : null}
                  </div>
                </div>
              ) : service.serviceType === "VISA" ? (
                <div style={{ borderTop: "1px solid var(--line)", paddingTop: 13, display: "grid", gap: 14 }}>
                  <h4 style={{ margin: 0, fontSize: 14 }}>{ar ? "بيانات طلب التأشيرة" : "Visa application details"}</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "دولة الوجهة (رمز ISO)" : "Destination country (ISO code)"}</span>
                      <input className="input" value={service.visaDestinationCountryCode} onChange={(event) => updateService(service.key, { visaDestinationCountryCode: event.target.value.toUpperCase() })} maxLength={2} pattern="[A-Za-z]{2}" required disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "نوع التأشيرة" : "Visa type"}</span>
                      <input className="input" value={service.visaType} onChange={(event) => updateService(service.key, { visaType: event.target.value.toUpperCase() })} minLength={2} maxLength={80} required disabled={pending} placeholder={ar ? "مثال: UMRAH أو TOURISM" : "e.g. UMRAH or TOURISM"} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "عدد مرات الدخول" : "Entry type"}</span>
                      <select className="input" value={service.visaEntryType} onChange={(event) => updateService(service.key, { visaEntryType: event.target.value as VisaEntryType })} disabled={pending}>
                        <option value="SINGLE">{ar ? "دخول واحد" : "Single entry"}</option>
                        <option value="DOUBLE">{ar ? "دخول مرتين" : "Double entry"}</option>
                        <option value="MULTIPLE">{ar ? "متعدد الدخول" : "Multiple entry"}</option>
                      </select>
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "مدة الإقامة بالأيام (اختياري)" : "Stay duration in days (optional)"}</span>
                      <input className="input" type="number" inputMode="numeric" min={1} max={365} step={1} value={service.visaStayDurationDays} onChange={(event) => updateService(service.key, { visaStayDurationDays: event.target.value })} disabled={pending} />
                    </label>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "مرجع الطلب (اختياري)" : "Application reference (optional)"}</span>
                      <input className="input" value={service.visaApplicationReference} onChange={(event) => updateService(service.key, { visaApplicationReference: event.target.value })} maxLength={80} disabled={pending} />
                    </label>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <h5 style={{ margin: 0, fontSize: 13 }}>{ar ? "المتقدمون للتأشيرة" : "Visa applicants"}</h5>
                    <button className="small-btn" type="button" onClick={() => addVisaApplicant(service.key)} disabled={pending || service.visaApplicants.length >= 20}>
                      <Plus size={14} />{ar ? "إضافة متقدم" : "Add applicant"}
                    </button>
                  </div>
                  {service.visaApplicants.map((applicant, applicantIndex) => (
                    <article key={applicant.key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <strong style={{ fontSize: 13 }}>{ar ? "المتقدم " + (applicantIndex + 1) : "Applicant " + (applicantIndex + 1)}</strong>
                        <button className="small-btn" type="button" onClick={() => removeVisaApplicant(service.key, applicant.key)} disabled={pending || service.visaApplicants.length <= 1}>
                          <Trash2 size={13} />{ar ? "حذف" : "Remove"}
                        </button>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الاسم الكامل كما في المستند" : "Full name as shown on document"}</span>
                          <input className="input" value={applicant.fullName} onChange={(event) => updateVisaApplicant(service.key, applicant.key, { fullName: event.target.value })} minLength={2} maxLength={160} required disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "الجنسية (رمز ISO)" : "Nationality (ISO code)"}</span>
                          <input className="input" value={applicant.nationality} onChange={(event) => updateVisaApplicant(service.key, applicant.key, { nationality: event.target.value.toUpperCase() })} maxLength={2} pattern="[A-Za-z]{2}" disabled={pending} />
                        </label>
                        <label style={fieldStyle}>
                          <span style={labelStyle}>{ar ? "تاريخ الميلاد (اختياري)" : "Date of birth (optional)"}</span>
                          <input className="input" type="date" value={applicant.dateOfBirth} onChange={(event) => updateVisaApplicant(service.key, applicant.key, { dateOfBirth: event.target.value })} disabled={pending} />
                        </label>
                      </div>
                    </article>
                  ))}

                  <p className="customer-secondary" style={{ margin: 0 }}>
                    {ar ? "يُحفظ الطلب في حالة مسودة. لا تدخل أرقام جوازات السفر أو ترفع صور المستندات هنا؛ ستُدار لاحقًا من خلال مساحة مستندات محمية بصلاحيات مستقلة." : "The application is saved as a draft. Do not enter passport numbers or upload identity scans here; those belong in a separately permission-protected document workspace."}
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "سعر البيع" : "Sale amount"}</span>
                      <input className="input" inputMode="decimal" value={service.saleAmount} onChange={(event) => updateService(service.key, { saleAmount: event.target.value })} required disabled={pending} />
                    </label>
                    {canReadCosts ? (
                      <label style={fieldStyle}>
                        <span style={labelStyle}>{ar ? "تكلفة مقدم التأشيرة" : "Visa provider cost"}</span>
                        <input className="input" inputMode="decimal" value={service.costAmount} onChange={(event) => updateService(service.key, { costAmount: event.target.value })} required disabled={pending} />
                      </label>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div style={{ borderTop: "1px solid var(--line)", paddingTop: 13, display: "grid", gap: 12 }}>
                  <h4 style={{ margin: 0, fontSize: 14 }}>{ar ? "بيانات الخدمة والتسعير" : "Service and pricing details"}</h4>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
                    <label style={fieldStyle}>
                      <span style={labelStyle}>{ar ? "سعر البيع" : "Sale amount"}</span>
                      <input className="input" inputMode="decimal" value={service.saleAmount} onChange={(event) => updateService(service.key, { saleAmount: event.target.value })} required disabled={pending} />
                    </label>
                    {canReadCosts ? (
                      <label style={fieldStyle}>
                        <span style={labelStyle}>{ar ? "تكلفة المورد" : "Supplier cost"}</span>
                        <input className="input" inputMode="decimal" value={service.costAmount} onChange={(event) => updateService(service.key, { costAmount: event.target.value })} required disabled={pending} />
                      </label>
                    ) : null}
                  </div>
                </div>
              )}

              <label style={fieldStyle}>
                <span style={labelStyle}>{ar ? "ملاحظات داخلية" : "Internal notes"}</span>
                <textarea className="input" rows={2} maxLength={2000} value={service.notes} onChange={(event) => updateService(service.key, { notes: event.target.value })} disabled={pending} />
              </label>
            </article>
          );
        })}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-secondary" type="button" onClick={addService} disabled={services.length >= 20 || pending}>
            <Plus size={15} />{ar ? "إضافة خدمة أخرى" : "Add another service"}
          </button>
          <span className="customer-secondary">{ar ? "الحد الأقصى 20 خدمة في الملف." : "Up to 20 services per file."}</span>
        </div>

        <p className="customer-secondary" style={{ margin: 0 }}>
          {ar
            ? "يدعم هذا النموذج الفنادق والطيران والتأشيرات والنقل والرحلات السياحية والخدمات الأخرى. يبدأ طلب التأشيرة كمسودة ولا يشمل تقديمه للجهات أو إصدارها. برامج العمرة والحج ستضاف في مرحلة مستقلة."
            : "This form supports hotels, flights, visas, transport, tours and other services. Visa applications start as drafts and are not submitted to authorities or issued here. Umrah and Hajj package forms remain a separate next phase."}
        </p>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", borderTop: "1px solid var(--line)", paddingTop: 14 }}>
          <button className="btn btn-secondary" type="button" onClick={onCancel} disabled={pending}>{ar ? "إلغاء" : "Cancel"}</button>
          <button className="btn btn-primary" type="submit" disabled={pending || optionsLoading || customers.length === 0}>
            <Save size={15} />{pending ? (ar ? "جارٍ إنشاء الملف..." : "Creating file...") : (ar ? "إنشاء ملف الحجز" : "Create booking file")}
          </button>
        </div>
      </form>
    </section>
  );
}
