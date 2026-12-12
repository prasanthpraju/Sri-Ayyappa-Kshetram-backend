import { factories } from "@strapi/strapi";

const UID = "api::booking.booking";

export default factories.createCoreController(UID, ({ strapi }) => ({
  async submit(ctx) {
    try {
      const result = await strapi
        .service(UID)
        .submitBooking(ctx.request.body);

      ctx.status = 201;
      ctx.body = {
        success: true,
        message: "Booking created and slots reserved successfully.",
        data: result,
      };
    } catch (error: any) {
      ctx.status = 400;
      ctx.body = {
        success: false,
        message: error.message || "Unable to create booking.",
      };
    }
  },

  async cancel(ctx) {
    try {
      const { documentId } = ctx.params;

      const result = await strapi
        .service(UID)
        .cancelBooking(documentId);

      ctx.body = result;
    } catch (error: any) {
      ctx.status = 400;
      ctx.body = {
        success: false,
        message: error.message || "Unable to cancel booking.",
      };
    }
  },
}));