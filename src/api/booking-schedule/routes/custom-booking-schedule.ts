export default {
  type: "content-api",
  routes: [
    {
      method: "GET",
      path: "/booking-schedules/availability",
      handler: "api::booking-schedule.booking-schedule.availability",
      config: {
        auth: false,
      },
    },
  ],
};