/**
 * CONTROLADOR · DASHBOARD
 */
const Dashboard = {
  init() {
    Nav.register('dashboard', () => DashboardView.render());
  }
};
