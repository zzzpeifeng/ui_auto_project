import { createRouter, createWebHistory } from 'vue-router';
import ModuleView from './views/ModuleView.vue';
import SuiteView from './views/SuiteView.vue';
import CaseView from './views/CaseView.vue';
import ReportView from './views/ReportView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/cases' },
    { path: '/modules', component: ModuleView },
    { path: '/suites', component: SuiteView },
    { path: '/cases', component: CaseView },
    { path: '/reports', component: ReportView },
  ],
});
