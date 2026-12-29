import ParentPage from '@/components/parentPage.vue';

// Settings
const Settings = () => import('@/pages/settings-overview');
const GeneralSettings = () => import('@/pages/settings/generalSettings');

export const USER_ROUTES = {
  path: '/user',
  component: ParentPage,
  children: [
    {
      name: 'settings',
      path: 'settings',
      component: Settings,
      redirect: { name: 'general' },
      children: [
        {
          name: 'general',
          path: 'general',
          component: GeneralSettings,
        },
        { path: 'siteData', name: 'siteData', redirect: { name: 'general' } },
        { path: 'api', redirect: { name: 'general' } },
        { path: 'promo-code', name: 'promoCode', redirect: { name: 'general' } },
        { path: 'subscription', name: 'subscription', redirect: { name: 'general' } },
        { path: 'transactions', name: 'transactions', redirect: { name: 'general' } },
        { path: 'notifications', name: 'notifications', redirect: { name: 'general' } },
      ],
    },
  ],
};
