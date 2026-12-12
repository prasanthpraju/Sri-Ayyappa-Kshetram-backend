
import { factories } from "@strapi/strapi";

const BOOKING = "api::booking.booking" as const;
const BOOKING_ITEM = "api::booking-item.booking-item" as const;
const BOOKING_SCHEDULE =
  "api::booking-schedule.booking-schedule" as const;
const OFFERING = "api::offering.offering" as const;
const OFFERING_SCHEDULE =
  "api::offering-schedule.offering-schedule" as const;
const NAKSHATRA = "api::nakshatra.nakshatra" as const;

type ScheduleSelection = {
  scheduleDate: string;
  offeringSchedule: string;
};

type BookingItemInput = {
  offering: string;
  devoteeName: string;
  nakshatra?: string;
  quantity?: number;
  scheduleSelections: ScheduleSelection[];
};

type SubmitBookingInput = {
  customerName: string;
  customerPhone: string;
  bookingType: "SINGLE_DAY" | "MULTIPLE_DAY";
  items: BookingItemInput[];
};

function makeBookingNumber() {
  const datePart = new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

  const randomPart = Math.floor(
    100000 + Math.random() * 900000,
  );

  return `SAK-${datePart}-${randomPart}`;
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getDateRange(startDate: string, endDate: string) {
  const dates: string[] = [];

  const current = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

export default factories.createCoreService(
  BOOKING,
  ({ strapi }) => ({
    async submitBooking(input: SubmitBookingInput) {
      if (
        !input?.customerName?.trim() ||
        !input?.customerPhone?.trim()
      ) {
        throw new Error(
          "Customer name and phone are required.",
        );
      }

      if (
        !Array.isArray(input.items) ||
        input.items.length === 0
      ) {
        throw new Error("Please select at least one pooja.");
      }

      if (
        !["SINGLE_DAY", "MULTIPLE_DAY"].includes(
          input.bookingType,
        )
      ) {
        throw new Error("Invalid booking type.");
      }

      return strapi.db.transaction(async () => {
        const preparedItems: any[] = [];
        const reservations = new Set<string>();

        let totalAmount = 0;

        // STEP 1: Validate all selected offerings and schedules.
        for (const item of input.items) {
          if (
            !item.offering ||
            !item.devoteeName?.trim()
          ) {
            throw new Error(
              "Every pooja needs an offering and devotee name.",
            );
          }

          if (
            !Array.isArray(item.scheduleSelections) ||
            item.scheduleSelections.length === 0
          ) {
            throw new Error(
              "Select at least one date and time for every pooja.",
            );
          }

          const selections = [...item.scheduleSelections];

          const dates = selections
            .map((selection) => selection.scheduleDate)
            .sort();

          if (!dates.every(isValidDate)) {
            throw new Error(
              "One or more booking dates are invalid.",
            );
          }

          if (
            new Set(dates).size !== dates.length
          ) {
            throw new Error(
              "Only one schedule can be selected per pooja per date.",
            );
          }

          if (
            input.bookingType === "SINGLE_DAY" &&
            selections.length !== 1
          ) {
            throw new Error(
              "Single-day bookings require exactly one date per pooja.",
            );
          }

          if (
            input.bookingType === "MULTIPLE_DAY" &&
            selections.length < 2
          ) {
            throw new Error(
              "Multiple-day bookings require at least two dates per pooja.",
            );
          }

          // Multiple-day bookings must have continuous dates.
          if (input.bookingType === "MULTIPLE_DAY") {
            const expectedDates = getDateRange(
              dates[0],
              dates[dates.length - 1],
            );

            if (
              expectedDates.length !== dates.length ||
              expectedDates.some(
                (date, index) => date !== dates[index],
              )
            ) {
              throw new Error(
                "Multiple-day bookings must contain continuous dates.",
              );
            }
          }

          const quantity = item.quantity ?? 1;

          if (
            !Number.isInteger(quantity) ||
            quantity < 1
          ) {
            throw new Error(
              "Quantity must be a positive integer.",
            );
          }

          // Fetch offering.
          const offering = await strapi
            .documents(OFFERING)
            .findOne({
              documentId: item.offering,
              status: "published",
            });

          if (!offering || !offering.isActive) {
            throw new Error(
              "Selected offering is unavailable.",
            );
          }

          // Validate nakshatra.
          let nakshatra: any = null;

          if (item.nakshatra) {
            nakshatra = await strapi
              .documents(NAKSHATRA)
              .findOne({
                documentId: item.nakshatra,
              });

            if (!nakshatra || !nakshatra.isActive) {
              throw new Error(
                "Selected nakshatra is unavailable.",
              );
            }
          }

          const preparedSelections: any[] = [];

          // STEP 2: Validate each date-specific schedule.
          for (const selection of selections) {
            if (
              !selection.offeringSchedule ||
              !selection.scheduleDate
            ) {
              throw new Error(
                "Every selection needs a date and offering schedule.",
              );
            }

            const schedule = await strapi
              .documents(OFFERING_SCHEDULE)
              .findOne({
                documentId: selection.offeringSchedule,
                populate: {
                  offering: true,
                },
              });

            if (
              !schedule ||
              !schedule.isActive ||
              schedule.scheduleStatus !== "OPEN"
            ) {
              throw new Error(
                `The selected schedule on ${selection.scheduleDate} is unavailable.`,
              );
            }

            if (
              schedule.scheduleDate !==
              selection.scheduleDate
            ) {
              throw new Error(
                "The selected schedule does not match the selected date.",
              );
            }

            if (
              !schedule.offering ||
              schedule.offering.documentId !==
                offering.documentId
            ) {
              throw new Error(
                `The selected schedule does not belong to ${offering.name}.`,
              );
            }

            const capacity = Number(schedule.capacity);

            if (
              !Number.isInteger(capacity) ||
              capacity < 1
            ) {
              throw new Error(
                "Invalid schedule capacity.",
              );
            }

            if (quantity > capacity) {
              throw new Error(
                `Requested quantity exceeds the capacity of this schedule on ${selection.scheduleDate}.`,
              );
            }

            // Prevent duplicate reservation of the same schedule.
            const reservationKey = schedule.documentId;

            if (reservations.has(reservationKey)) {
              throw new Error(
                "The same schedule cannot be selected more than once.",
              );
            }

            reservations.add(reservationKey);

            // Find existing reservations for this schedule.
            const existingSchedules = await strapi
              .documents(BOOKING_SCHEDULE)
              .findMany({
                filters: {
                  offeringSchedule: {
                    documentId: schedule.documentId,
                  },
                  scheduleStatus: {
                    $ne: "CANCELLED",
                  },
                },
                fields: [
                  "documentId",
                  "reservedQuantity",
                  "scheduleStatus",
                ],
                populate: {
                  bookingItem: {
                    populate: {
                      booking: {
                        fields: ["bookingStatus"],
                      },
                    },
                  },
                },
                pagination: {
                  page: 1,
                  pageSize: 1000,
                },
              });

            // Only PENDING and CONFIRMED bookings consume capacity.
            const bookedQuantity = existingSchedules.reduce(
              (sum: number, existing: any) => {
                const bookingStatus =
                  existing.bookingItem?.booking
                    ?.bookingStatus;

                if (
                  !["PENDING", "CONFIRMED"].includes(
                    bookingStatus,
                  )
                ) {
                  return sum;
                }

                return (
                  sum +
                  Number(existing.reservedQuantity || 1)
                );
              },
              0,
            );

            if (bookedQuantity + quantity > capacity) {
              throw new Error(
                `This schedule is fully booked on ${selection.scheduleDate}. Only ${Math.max(
                  0,
                  capacity - bookedQuantity,
                )} places remain.`,
              );
            }

            preparedSelections.push({
              schedule,
              scheduleDate: selection.scheduleDate,
            });
          }

          const unitPrice = Number(offering.price);

          if (
            !Number.isFinite(unitPrice) ||
            unitPrice < 0
          ) {
            throw new Error(
              `Invalid price for ${offering.name}.`,
            );
          }

          const lineTotal =
            unitPrice * quantity * preparedSelections.length;

          totalAmount += lineTotal;

          preparedItems.push({
            offering,
            nakshatra,
            devoteeName: item.devoteeName.trim(),
            quantity,
            selections: preparedSelections,
            unitPrice,
            lineTotal,
          });
        }

        // STEP 3: Create booking after all validations pass.
        const allDates = preparedItems
          .flatMap((item) =>
            item.selections.map(
              (selection: any) => selection.scheduleDate,
            ),
          )
          .sort();

        const booking = await strapi
          .documents(BOOKING)
          .create({
            data: {
              bookingNumber: makeBookingNumber(),
              bookingDate: allDates[0],
              endDate: allDates[allDates.length - 1],
              bookingType: input.bookingType,
              bookingStatus: "PENDING",
              totalAmount,
              customerName: input.customerName.trim(),
              customerPhone: input.customerPhone.trim(),
            },
          });

        // STEP 4: Create booking items and date-specific schedules.
        for (const item of preparedItems) {
          const bookingItem = await strapi
            .documents(BOOKING_ITEM)
            .create({
              data: {
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                lineTotal: item.lineTotal,
                devoteeName: item.devoteeName,
                offering: {
                  documentId: item.offering.documentId,
                },
                booking: {
                  documentId: booking.documentId,
                },
                ...(item.nakshatra
                  ? {
                      nakshatra: {
                        documentId:
                          item.nakshatra.documentId,
                      },
                    }
                  : {}),
              },
            });

          for (const selection of item.selections) {
            await strapi
              .documents(BOOKING_SCHEDULE)
              .create({
                data: {
                  scheduleDate: selection.scheduleDate,
                  scheduleStatus: "PENDING",
                  reservedQuantity: item.quantity,
                  bookingItem: {
                    documentId: bookingItem.documentId,
                  },
                  offeringSchedule: {
                    documentId:
                      selection.schedule.documentId,
                  },
                },
              });
          }
        }

        // STEP 5: Return complete booking details.
        return strapi.documents(BOOKING).findOne({
          documentId: booking.documentId,
          populate: {
            items: {
              populate: {
                offering: true,
                nakshatra: true,
                schedules: {
                  populate: {
                    offeringSchedule: {
                      populate: {
                        offering: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });
      });
    },

    // CANCEL BOOKING
    async cancelBooking(documentId: string) {
      if (!documentId) {
        throw new Error(
          "Booking document ID is required.",
        );
      }

      return strapi.db.transaction(async () => {
        const booking = await strapi
          .documents(BOOKING)
          .findOne({
            documentId,
            populate: {
              items: {
                populate: {
                  schedules: true,
                },
              },
            },
          });

        if (!booking) {
          throw new Error("Booking not found.");
        }

        if (booking.bookingStatus === "CANCELLED") {
          throw new Error(
            "This booking is already cancelled.",
          );
        }

        if (booking.bookingStatus === "COMPLETED") {
          throw new Error(
            "Completed bookings cannot be cancelled.",
          );
        }

        await strapi.documents(BOOKING).update({
          documentId,
          data: {
            bookingStatus: "CANCELLED",
          },
        });

        // Mark every schedule as cancelled.
        // Cancelled schedules no longer consume capacity.
        for (const item of booking.items ?? []) {
          for (const schedule of item.schedules ?? []) {
            await strapi
              .documents(BOOKING_SCHEDULE)
              .update({
                documentId: schedule.documentId,
                data: {
                  scheduleStatus: "CANCELLED",
                },
              });
          }
        }

        return {
          success: true,
          message:
            "Booking cancelled and its slots released.",
          bookingNumber: booking.bookingNumber,
        };
      });
    },
  }),
);
