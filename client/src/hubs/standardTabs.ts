import type { HubVariant } from '../gql/graphql';
import type { HubTabDefinition } from './types';

const overview: HubTabDefinition = {
  id: 'overview',
  label: 'Overview',
  load: () => import('./tabs/OverviewTab'),
};
const training: HubTabDefinition = {
  id: 'training',
  label: 'Training',
  load: () => import('./tabs/TrainingTab'),
};
const actions: HubTabDefinition = {
  id: 'actions',
  label: 'Actions',
  load: () => import('./tabs/ActionsTab'),
};
const methods: HubTabDefinition = {
  id: 'methods',
  label: 'Methods',
  load: () => import('./tabs/MethodsTab'),
};
const quests: HubTabDefinition = {
  id: 'quests',
  label: 'Quests',
  load: () => import('./tabs/QuestsTab'),
};
const money: HubTabDefinition = {
  id: 'money',
  label: 'Money',
  load: () => import('./tabs/MoneyTab'),
};
const history: HubTabDefinition = {
  id: 'history',
  label: 'History',
  load: () => import('./tabs/HistoryTab'),
};

/** The tabs every hub of a variant has, in order. Combat hubs swap Actions for Methods. */
export const standardTabs: Record<HubVariant, HubTabDefinition[]> = {
  STANDARD: [overview, training, actions, quests, money, history],
  COMBAT: [overview, training, methods, quests, money, history],
};
