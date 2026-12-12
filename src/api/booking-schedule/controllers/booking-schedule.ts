import { factories } from "@strapi/strapi";

const UID = "api::booking-schedule.booking-schedule";

export default factories.createCoreController(UID, ({ strapi }) => ({
  async availability(ctx) {
    try {
      const { offering, date } = ctx.query;

      if (
        typeof offering !== "string" ||
        typeof date !== "string"
      ) {
        ctx.status = 400;
        ctx.body = {
          success: false,
          message: "Please provide offering and date.",
        };
        return;
      }

      const result = await strapi
        .service(UID)
        .getAvailability(offering, date);

      ctx.body = {
        success: true,
        data: result,
      };
    } catch (error: any) {
      ctx.status = 400;
      ctx.body = {
        success: false,
        message: error.message || "Unable to check availability.",
      };
    }
  },
}));