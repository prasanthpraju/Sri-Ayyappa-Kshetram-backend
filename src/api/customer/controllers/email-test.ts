import type { Context } from "koa";

export default {
  async send(ctx: Context) {
    try {
      const result = await strapi.plugin("email").service("email").send({
        to: "YOUR_GMAIL_ADDRESS@gmail.com",
        subject: "Sri Ayyappa Kshetram - Email Test",
        text: "Your Gmail SMTP configuration is working.",
        html: "<h2>Sri Ayyappa Kshetram</h2><p>Email configuration is working.</p>",
      });

      ctx.body = {
        success: true,
        message: "Test email sent successfully",
      };
    } catch (error) {
      strapi.log.error("Email test failed:", error);

      ctx.status = 500;
      ctx.body = {
        success: false,
        message: "Email sending failed",
      };
    }
  },
};
