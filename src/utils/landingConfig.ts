export type SmritiTabId =
  | 'dashboard'
  | 'saathi-chat'
  | 'games'
  | 'reality-quest'
  | 'carecompass'
  | 'patient-mode'
  | 'caregiver'
  | 'history'
  | 'settings'
  | 'help'
  | 'design'
  | 'android-app';

export type LandingPreviewModeId = 'drills' | 'saathi' | 'carecompass';

export interface LandingPreviewMetric {
  label: string;
  value: string;
}

export interface LandingPreviewItem {
  name: string;
  detail: string;
  tag: string;
}

export interface LandingPreviewMode {
  id: LandingPreviewModeId;
  tabLabel: string;
  targetTab: SmritiTabId;
  headline: string;
  summary: string;
  ctaLabel: string;
  metrics: LandingPreviewMetric[];
  items: LandingPreviewItem[];
}

export const ALLOWED_SMRITI_TABS: readonly SmritiTabId[] = [
  'dashboard',
  'saathi-chat',
  'games',
  'reality-quest',
  'carecompass',
  'patient-mode',
  'caregiver',
  'history',
  'settings',
  'help',
  'design',
  'android-app',
] as const;

export function shouldBypassLandingScreen(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  if (params.get('autostart') === '1' || params.get('skipLanding') === '1') {
    return true;
  }
  const view = params.get('view') || params.get('tab');
  return Boolean(view && (ALLOWED_SMRITI_TABS as readonly string[]).includes(view));
}

export function resolveInitialTab(search: string): SmritiTabId {
  if (!search) return 'dashboard';
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const requested = params.get('view') || params.get('tab');
  if (requested && (ALLOWED_SMRITI_TABS as readonly string[]).includes(requested)) {
    return requested as SmritiTabId;
  }
  return 'dashboard';
}

export function resolveBirdFrameIntervalMs(
  isSoftwareRenderer: boolean,
  prefersReducedMotion: boolean
): number {
  if (prefersReducedMotion) return 0;
  return isSoftwareRenderer ? 85 : 16;
}

export const LANDING_PREVIEW_MODES: readonly LandingPreviewMode[] = [
  {
    id: 'drills',
    tabLabel: 'Daily Drills',
    targetTab: 'games',
    headline: '12 Adaptive Cognitive & Reminiscence Exercises',
    summary:
      'Calibrated multi-level exercises supporting memory recall, executive attention, spatial orientation, and family photo recognition.',
    ctaLabel: 'Open Mind Games',
    metrics: [
      { label: 'Cognitive Domains', value: '4 Core Pillars' },
      { label: 'Adaptive Progression', value: 'Up to Tier 10' },
    ],
    items: [
      { name: 'FaceBond Kinship', detail: 'Family portrait recall & audio notes', tag: 'Memory' },
      { name: 'WayBack Navigation', detail: 'Neighborhood landmark orientation', tag: 'Spatial' },
      { name: 'TimeSense Clock', detail: 'Daily medicine & clock sequencing', tag: 'Planning' },
    ],
  },
  {
    id: 'saathi',
    tabLabel: 'Saathi AI',
    targetTab: 'saathi-chat',
    headline: 'Warm Bilingual AI Memory Companion',
    summary:
      'Multi-turn voice and text conversations grounded in live search facts, switching seamlessly between Companion, Therapist, and Coach modes.',
    ctaLabel: 'Talk to Saathi AI',
    metrics: [
      { label: 'Voice Languages', value: '11 Indian Scripts' },
      { label: 'Live Grounding', value: 'Verified Search' },
    ],
    items: [
      { name: 'Companion Mode', detail: 'Gentle reminiscence & calming daily chats', tag: 'Voice + Text' },
      { name: 'Reality Grounding', detail: 'Date, season & home sanctuary reminders', tag: 'Orientation' },
      { name: 'Caregiver Coach', detail: 'Actionable support guidance for families', tag: 'Clinical' },
    ],
  },
  {
    id: 'carecompass',
    tabLabel: 'CareCompass',
    targetTab: 'carecompass',
    headline: 'Live 300m GPS Geofence & SOS Protection',
    summary:
      'Continuous perimeter monitoring with sundowning risk awareness, voice reassurance for elders, and automatic caregiver alerts.',
    ctaLabel: 'Open CareCompass',
    metrics: [
      { label: 'Safe Perimeter', value: '300m Home Ring' },
      { label: 'Alert Dispatch', value: 'WhatsApp + Voice' },
    ],
    items: [
      { name: 'Patient Mode', detail: 'One-tap "Where Am I?" audio reassurance', tag: 'Elder Safe' },
      { name: 'Caregiver Radar', detail: 'Live map coordinates & breadcrumb trail', tag: 'GPS Live' },
      { name: 'Emergency Helpline', detail: 'Direct 14567 & 112 escalation hub', tag: 'Instant SOS' },
    ],
  },
] as const;
