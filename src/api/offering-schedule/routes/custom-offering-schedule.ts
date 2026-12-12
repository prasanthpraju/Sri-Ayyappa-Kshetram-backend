
export default {
  type: "content-api",
  routes: [
    {
      method: "GET",
      path: "/offering-schedules/availability",
      handler:
        "api::offering-schedule.offering-schedule.availability",
      config: {
        auth: false,
      },
    },
    {
      method: "GET",
      path: "/offering-schedules/available-dates",
      handler:
        "api::offering-schedule.offering-schedule.availableDates",
      config: {
        auth: false,
      },
    },
  ],
};
