
import { factories } from "@strapi/strapi";

const UID =
  "api::offering-schedule.offering-schedule" as const;

const BOOKING_SCHEDULE_UID =
  "api::booking-schedule.booking-schedule" as const;

export default factories.createCoreService(UID, ({ strapi }) => ({
  async getAvailability(offeringId: string, date?: string) {
    if (!offeringId) {
      throw new Error("Offering ID is required");
    }

    // Use India local date, not the server's UTC date.
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const filters: any = {
      offering: {
        documentId: {
          $eq: offeringId,
        },
      },
      isActive: true,
      scheduleStatus: "OPEN",
      scheduleDate: {
        $gte: date || today,
      },
    };

    if (date) {
      filters.scheduleDate = {
        $eq: date,
      };
    }

    const schedules = await strapi.documents(UID).findMany({
      filters,
      sort: ["scheduleDate:asc", "startTime:asc"],
      populate: {
        offering: {
          fields: ["name", "documentId"],
        },
      },
    });

    const results: any[] = [];

    for (const schedule of schedules as any[]) {
      const bookings = await strapi
        .documents(BOOKING_SCHEDULE_UID)
        .findMany({
          filters: {
            offeringSchedule: {
              documentId: {
                $eq: schedule.documentId,
              },
            },
            scheduleStatus: {
              $ne: "CANCELLED",
            },
          },
          populate: {
            bookingItem: {
              populate: {
                booking: {
                  fields: ["bookingStatus"],
                },
              },
            },
          },
        });

      // Count actual devotees, not reservation records.
      const usedCapacity = (bookings as any[]).reduce(
        (total, entry) => {
          const bookingStatus =
            entry.bookingItem?.booking?.bookingStatus;

          if (
            !["PENDING", "CONFIRMED"].includes(bookingStatus)
          ) {
            return total;
          }

          return total + Number(entry.reservedQuantity ?? 1);
        },
        0,
      );

      const capacity = Number(schedule.capacity || 0);

      const remainingCapacity = Math.max(
        0,
        capacity - usedCapacity,
      );

      // Hide fully booked slots from customer availability.
      if (remainingCapacity <= 0) {
        continue;
      }

      results.push({
        documentId: schedule.documentId,
        scheduleDate: schedule.scheduleDate,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        capacity,
        booked: usedCapacity,
        available: remainingCapacity,
        isAvailable: true,
        offering: schedule.offering,
      });
    }

    return results;
  },
}));
