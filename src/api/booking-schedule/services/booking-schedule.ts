
import { factories } from "@strapi/strapi";

const TIME_SLOT =
  "api::offering-time-slot.offering-time-slot";

const BOOKING_SCHEDULE =
  "api::booking-schedule.booking-schedule";

const OFFERING = "api::offering.offering";

export default factories.createCoreService(
  "api::booking-schedule.booking-schedule",
  ({ strapi }) => ({
    async getAvailability(
      offeringDocumentId: string,
      date: string
    ) {
      if (!offeringDocumentId || !date) {
        throw new Error(
          "Offering and date are required."
        );
      }

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
      ) {
        throw new Error(
          "Date must use YYYY-MM-DD format."
        );
      }

      const offering = await strapi
        .documents(OFFERING)
        .findOne({
          documentId: offeringDocumentId,
          status: "published",
        });

      if (!offering || !offering.isActive) {
        throw new Error(
          "Offering not found or inactive."
        );
      }

      const timeSlots = await strapi
        .documents(TIME_SLOT)
        .findMany({
          status: "published",
          filters: {
            isActive: true,
            offering: {
              documentId: offeringDocumentId,
            },
          },
          sort: ["startTime:asc"],
          pagination: {
            page: 1,
            pageSize: 100,
          },
        });

      const availability = [];

      for (const slot of timeSlots) {
        const capacity = Number(slot.capacity);

        const schedules = await strapi
          .documents(BOOKING_SCHEDULE)
          .findMany({
            filters: {
              scheduleDate: date,
              scheduleStatus: {
                $ne: "CANCELLED",
              },
              timeSlot: {
                documentId: slot.documentId,
              },
            },
            fields: [
              "documentId",
              "reservedQuantity",
            ],
            pagination: {
              page: 1,
              pageSize: 1000,
            },
          });

        const booked = schedules.reduce(
          (sum: number, schedule: any) =>
            sum +
            Number(schedule.reservedQuantity || 1),
          0
        );

        const remaining = Math.max(
          0,
          capacity - booked
        );

        availability.push({
          documentId: slot.documentId,
          name: slot.name,
          startTime: slot.startTime,
          endTime: slot.endTime,
          capacity,
          booked,
          remaining,
          isAvailable: remaining > 0,
        });
      }

      return {
        offering: {
          documentId: offering.documentId,
          name: offering.name,
        },
        date,
        slots: availability,
      };
    },
  })
);
