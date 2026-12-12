
import { factories } from "@strapi/strapi";

const UID = "api::offering-schedule.offering-schedule" as const;

export default factories.createCoreController(
  UID,
  ({ strapi }) => ({
    async availability(ctx) {
      try {
        const { offering, date } = ctx.query;

        if (!offering || typeof offering !== "string") {
          return ctx.badRequest("Offering ID is required");
        }

        if (
          date !== undefined &&
          (typeof date !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date))
        ) {
          return ctx.badRequest("Date must be YYYY-MM-DD");
        }

        const results = await strapi
          .service(UID)
          .getAvailability(offering, date as string | undefined);

        ctx.body = {
          success: true,
          data: results,
        };
      } catch (error) {
        strapi.log.error("Availability error", error);
        return ctx.internalServerError(
          "Unable to fetch availability",
        );
      }
    },

    async availableDates(ctx) {
      try {
        const { offering } = ctx.query;

        if (!offering || typeof offering !== "string") {
          return ctx.badRequest("Offering ID is required");
        }

        const schedules = await strapi
          .service(UID)
          .getAvailability(offering);

        const dates = [
          ...new Set(
            schedules
              .filter((item: any) => item.isAvailable)
              .map((item: any) => item.scheduleDate),
          ),
        ];

        ctx.body = {
          success: true,
          data: dates,
        };
      } catch (error) {
        strapi.log.error("Available dates error", error);
        return ctx.internalServerError(
          "Unable to fetch available dates",
        );
      }
    },
  }),
);
