import { randomInt } from "node:crypto";

export default {
  async create(ctx: any) {
    try {
      const body = ctx.request.body;

      const name = body?.name?.trim();
      const phone = body?.phone?.trim();
      const email = body?.email?.trim().toLowerCase();
      const subject = body?.subject?.trim();
      const message = body?.message?.trim();

      if (!name || !phone || !email || !subject || !message) {
        return ctx.badRequest("All inquiry fields are required.");
      }

      if (
        name.length > 120 ||
        phone.length > 20 ||
        subject.length > 150 ||
        message.length > 5000
      ) {
        return ctx.badRequest("One or more fields exceed the allowed length.");
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(email)) {
        return ctx.badRequest("Please enter a valid email address.");
      }

      const referenceId = `SAK-INQ-${Date.now()}-${randomInt(1000, 9999)}`;

      const inquiry = await strapi
        .documents("api::inquiry.inquiry" as any)
        .create({
          data: {
            referenceId,
            name,
            phone,
            email,
            subject,
            message,
            status: "NEW",
          } as any,
        });

      ctx.status = 201;
      ctx.body = {
        success: true,
        message: "Your inquiry has been received.",
        data: {
          id: inquiry.documentId,
          referenceId,
          name,
          subject,
          createdAt: inquiry.createdAt,
        },
      };
    } catch (error) {
      strapi.log.error("Inquiry submission failed", error);

      return ctx.internalServerError(
        "Unable to submit your inquiry. Please try again.",
      );
    }
  },
};
