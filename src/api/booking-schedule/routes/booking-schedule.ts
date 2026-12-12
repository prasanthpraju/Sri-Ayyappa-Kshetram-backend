export default {
  routes: [
    {
      method: 'GET',
      path: '/booking-schedules/availability',
      handler: 'booking-schedule.availability',
      config: {
        auth: false,
      },
    },
  ],
};