export type TabDockLocale = 'en' | 'pt-BR';

export interface TabDockLocaleOption {
  id: TabDockLocale;
  nativeLabel: string;
  secondaryLabel: Record<TabDockLocale, string>;
  code: string;
}

export const DEFAULT_LOCALE: TabDockLocale = 'en';

export const TABDOCK_LOCALES: ReadonlyArray<TabDockLocaleOption> = [
  {
    id: 'pt-BR',
    nativeLabel: 'Português',
    secondaryLabel: {
      en: 'Portuguese (Brazil)',
      'pt-BR': 'Português (Brasil)',
    },
    code: 'PT-BR',
  },
  {
    id: 'en',
    nativeLabel: 'English',
    secondaryLabel: {
      en: 'English (US)',
      'pt-BR': 'Inglês (EUA)',
    },
    code: 'EN',
  },
];

const LOCALE_STORAGE_KEY = 'tabdock-locale';
const localeListeners = new Set<(locale: TabDockLocale) => void>();

export function normalizeLocale(raw: unknown): TabDockLocale {
  if (typeof raw !== 'string') return DEFAULT_LOCALE;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'pt' || trimmed === 'pt-br' || trimmed === 'pt-pt' || trimmed.startsWith('pt-')) {
    return 'pt-BR';
  }
  if (trimmed === 'en' || trimmed.startsWith('en-')) {
    return 'en';
  }
  return DEFAULT_LOCALE;
}

export function readTabDockLocale(): TabDockLocale {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored !== null) {
        return normalizeLocale(stored);
      }
    }
  } catch {
    // Ignore restricted storage errors
  }
  return DEFAULT_LOCALE;
}

export function applyTabDockLocale(locale: TabDockLocale): TabDockLocale {
  const next = normalizeLocale(locale);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    }
  } catch {
    // Ignore restricted storage errors
  }
  for (const listener of localeListeners) {
    listener(next);
  }
  return next;
}

export function subscribeTabDockLocale(listener: (locale: TabDockLocale) => void): () => void {
  localeListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      const next = normalizeLocale(event.newValue);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
      listener(next);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    localeListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export interface Translations {
  common: {
    backToStage: string;
    backToStageAria: string;
    cancel: string;
    add: string;
    clear: string;
    close: string;
    search: string;
    reset: string;
    live: string;
    sleeping: string;
    externalTab: string;
    browserTab: string;
    pinned: string;
    pin: string;
    sleep: string;
    wake: string;
    edit: string;
    open: string;
    check: string;
    down: string;
    up: string;
    unreachable: string;
    degraded: string;
    healthy: string;
    unknown: string;
    unchecked: string;
    manual: string;
    extensionRuntime: string;
    desktopRuntime: string;
    extensionShort: string;
  };
  store: {
    sleptUnpinned: (count: number) => string;
    allUnpinnedSleeping: string;
    addedService: (name: string) => string;
    savedService: (name: string) => string;
    removedService: (name: string) => string;
    createdGroup: (name: string) => string;
    updatedGroup: (name: string) => string;
    removedGroup: (name: string) => string;
    removedGroupMoved: (name: string, count: number, targetName: string) => string;
    healthCompleteDown: (count: number) => string;
    healthCompleteAllOk: (count: number) => string;
    importedSnapshot: (services: number, groups: number) => string;
    capturedTabs: (count: number, groupName: string) => string;
    vaultUnlocked: string;
    vaultLocked: string;
    credentialsSent: (serviceName: string) => string;
  };
  sidebar: {
    navAria: string;
    collapseSidebar: string;
    expandSidebar: string;
    openMetricsTitle: string;
    liveOfTotal: (live: number, total: number) => string;
    downCount: (count: number) => string;
    addService: string;
    commandPalette: string;
    commandPaletteTitle: string;
    metrics: string;
    metricsTitle: string;
    metricsRailTitle: (live: number, total: number) => string;
    vault: string;
    vaultAria: string;
    vaultTitle: string;
    settings: string;
    settingsTitle: string;
    primaryActionsAria: string;
    filterPlaceholder: string;
    filterAria: string;
    clearSearch: string;
    group: string;
    health: string;
    checking: string;
    checkAllHealthTitle: string;
    sleepAllTitle: string;
    newGroupPlaceholder: string;
    noServicesMatch: (query: string) => string;
    clearFilter: string;
    noServicesInGroup: string;
    moveGroupUp: (name: string) => string;
    moveGroupDown: (name: string) => string;
    moveGroupUpTitle: string;
    moveGroupDownTitle: string;
    groupSettings: (name: string) => string;
    groupSettingsTitle: string;
    groupModal: {
      title: string;
      closeAria: string;
      serviceCount: (count: number) => string;
      nameLabel: string;
      namePlaceholder: string;
      nameRequired: string;
      saveChanges: string;
      deleteHeading: string;
      deleteDesc: string;
      deleteEmptyDesc: string;
      deleteLastWithServicesDesc: (count: number) => string;
      deleteButton: string;
      confirmTitle: (name: string) => string;
      servicesActionLabel: string;
      moveToGroupOption: (groupName: string) => string;
      deleteServicesOption: (count: number) => string;
      confirmDeleteButton: string;
    };
    pinnedLiveAria: string;
    opensInBrowserTabAria: string;
    unpinService: (name: string) => string;
    pinService: (name: string) => string;
    unpinTitle: string;
    pinTitle: string;
    sleepService: (name: string) => string;
    wakeService: (name: string) => string;
    sleepTitle: string;
    wakeTitle: string;
    editService: (name: string) => string;
    editTitle: string;
    removeService: (name: string) => string;
    removeTitle: string;
  };
  stage: {
    selectOrAddTitle: string;
    summaryCounts: (live: number, sleeping: number) => string;
    downViewMetrics: (count: number) => string;
    addService: string;
    openSettings: string;
    openInBrowserTab: string;
    editServiceTitle: string;
    openVaultTitle: string;
    externalModeBadge: string;
    externalModeDescription: string;
    switchToEmbedded: string;
    serviceSleeping: (name: string) => string;
    sleepingDescription: string;
    wakeService: string;
    nativeHostBadge: string;
    nativeWebViewActiveTitle: (name: string) => string;
    viewportRect: (x: number, y: number, width: number, height: number) => string;
    placeholderLabel: string;
    placeholderTitle: (name: string) => string;
    placeholderDescription: string;
    placeholderNativeDescription: string;
    placeholderExternalHint: string;
    placeholderPrimaryCanvas: string;
    placeholderPrimaryCanvasHint: string;
    placeholderSidePanel: string;
    placeholderSessionCheckTitle: string;
    placeholderSessionCheckPlaceholder: string;
    placeholderMountedAt: (time: string) => string;
    placeholderConfigureUrl: string;
    placeholderCheckHealth: string;
    placeholderCheckingHealth: string;
    placeholderShowLiveFrame: string;
    placeholderShowPlaceholder: string;
    placeholderSlotLabel: string;
    placeholderRegions: {
      observability: [string, string, string, string];
      infra: [string, string, string, string];
      code: [string, string, string, string];
      home: [string, string, string, string];
      generic: [string, string, string, string];
    };
  };
  settings: {
    title: string;
    subtitle: string;
    language: {
      heading: string;
      description: string;
      radioGroupAria: string;
      activeBadge: string;
      feedback: (label: string) => string;
    };
    automation: {
      heading: string;
      description: string;
      idleSleepLabel: string;
      idleSleepRange: string;
      healthPollLabel: string;
      healthPollManualHint: string;
      healthPollPresetsAria: string;
      hostAdapterTitle: string;
      hostAdapterDescription: string;
      hostAdapterAria: string;
      idleOffFeedback: string;
      idleUpdatedFeedback: (minutes: number) => string;
      pollManualFeedback: string;
      pollUpdatedFeedback: (minutes: number) => string;
      runtimeSwitched: (runtime: string) => string;
      idleSleepFieldLabel: string;
      healthPollFieldLabel: string;
    };
    appearance: {
      heading: string;
      descriptionPrefix: string;
      descriptionSuffix: string;
      resetFeedback: string;
      colorScheme: string;
      schemeSystem: string;
      schemeDark: string;
      schemeLight: string;
      schemeFeedback: (label: string) => string;
      paletteHeading: (count: number) => string;
      paletteNote: string;
      paletteFeedback: (label: string) => string;
      brandAccent: string;
      accentFeedback: (label: string) => string;
      fontFamily: string;
      fontFeedback: (label: string) => string;
      textScale: string;
      scaleFeedback: (label: string) => string;
      compactLabel: string;
      compactDescription: string;
      compactOn: string;
      compactOff: string;
      solidLabel: string;
      solidDescription: string;
      solidOn: string;
      solidOff: string;
      underlineLabel: string;
      underlineDescription: string;
      underlineOn: string;
      underlineOff: string;
      accents: Record<string, string>;
      fonts: Record<string, string>;
      paletteLabels: Partial<Record<string, string>>;
    };
    capture: {
      heading: string;
      description: string;
      defaultNewGroupName: string;
      targetGroup: string;
      createNewGroup: string;
      newGroupName: string;
      newGroupPlaceholder: string;
      closeAfterCapture: string;
      closeAfterCaptureDescription: string;
      runtimeLabel: string;
      captureOpenTabs: string;
      capturing: string;
      noTabsTauri: string;
      noTabsExtension: string;
      captureFailed: string;
      captureSuccess: (count: number, groupName: string, closedTabs: boolean) => string;
    };
    backup: {
      heading: string;
      descriptionPrefix: string;
      descriptionSuffix: string;
      exportJson: string;
      copyJson: string;
      download: string;
      exportOutputLabel: string;
      importSnapshot: string;
      importPlaceholder: string;
      exportSuccess: (services: number, groups: number) => string;
      copySuccess: string;
      copyUnavailable: string;
      downloadSuccess: string;
      importFailed: string;
      importSuccess: (services: number, groups: number) => string;
    };
  };
  serviceForm: {
    addTitle: string;
    editTitle: (name: string) => string;
    addSubtitle: string;
    editSubtitle: string;
    cancelAria: string;
    nameLabel: string;
    urlLabel: string;
    urlHintPrefix: string;
    urlHintJoin: string;
    groupLabel: string;
    noGroupsYet: string;
    createDefault: string;
    defaultGroupName: string;
    openModeLabel: string;
    embeddedStage: string;
    browserTab: string;
    openModeTabHint: string;
    openModeEmbedHint: string;
    pinKeepLive: string;
    pinTabHint: string;
    pinNeverSleepHint: string;
    pinIdleSleepHint: string;
    notesLabel: string;
    notesPlaceholder: string;
    saving: string;
    adding: string;
    saveChanges: string;
    addService: string;
    unableToSave: string;
  };
  commandPalette: {
    searchAria: string;
    searchPlaceholder: string;
    closeAria: string;
    listboxAria: string;
    servicesGroup: string;
    commandsGroup: string;
    noMatches: string;
    clearSearch: string;
    addService: string;
    navigate: string;
    run: string;
    close: string;
    resultCount: (count: number) => string;
    commands: {
      addServiceLabel: string;
      addServiceDesc: string;
      settingsLabel: string;
      settingsDesc: string;
      metricsLabel: string;
      metricsDesc: string;
      vaultLabel: string;
      vaultDesc: string;
      sleepUnpinnedLabel: string;
      sleepUnpinnedDesc: string;
      checkHealthLabel: string;
      checkHealthDesc: string;
    };
  };
  metrics: {
    title: string;
    probingStatus: string;
    subtitle: string;
    checkingHealth: string;
    checkAllHealth: string;
    refreshSystem: string;
    noServicesTitle: string;
    noServicesDescription: string;
    addService: string;
    summaryAria: string;
    liveTotal: string;
    pinnedSleeping: (pinned: number, sleeping: number) => string;
    reachability: string;
    nominalDegraded: (healthy: number, degraded: number) => string;
    launchModes: string;
    embedTab: (embed: number, tab: number) => string;
    launchModesSub: string;
    idleSleepsSaved: string;
    autoHibernations: string;
    latencySectionAria: string;
    latencyHeading: string;
    latencySubtitle: (count: number, max: number) => string;
    selectServiceAria: string;
    probeService: string;
    uptimeLabel: string;
    avgLabel: string;
    p95Label: string;
    failedLabel: string;
    dnsTcpActive: string;
    noSamplesTitle: (serviceName?: string) => string;
    noSamplesDescription: string;
    runHealthCheck: string;
    plotAria: (serviceName: string) => string;
    plotStatusDown: string;
    plotStatusDegraded: string;
    plotStatusHealthy: string;
    plotLatency: (ms: number) => string;
    plotNoResponse: string;
    plotMsAria: (ms: number) => string;
    tableAria: string;
    tableHeading: string;
    filterByStatusAria: string;
    filterAll: string;
    filterLive: string;
    filterUnreachable: string;
    noRowsForFilter: (filterLabel: string) => string;
    showAllServices: string;
    colService: string;
    colStatus: string;
    colUptime: string;
    colAvgMs: string;
    colP95Ms: string;
    colActivations: string;
    colIdleSleeps: string;
    colLiveTime: string;
    colActions: string;
    pinnedLive: string;
    checkAria: (name: string) => string;
    openAria: (name: string) => string;
    systemAria: string;
    systemHeading: string;
    systemUnavailableDesc: string;
    runtimeSettings: string;
    sessionSamples: (count: number, max: number) => string;
    sampling: string;
    rssMemory: string;
    hostCpu: string;
    processesWebviews: string;
    procsLive: (procs: number, live: number) => string;
    trendWaitDesc: string;
    captureSecondSample: string;
    trendAria: string;
    updatedAt: (ts: string) => string;
  };
  vault: {
    title: string;
    providerLabel: string;
    checking: string;
    loading: string;
    targetLabel: string;
    generatePassword: string;
    lockVault: string;
    queryError: string;
    unlockSuccess: string;
    unlockError: string;
    lockSuccess: string;
    lockError: string;
    searchError: string;
    noTotpError: string;
    totpError: string;
    autofillFailed: string;
    autofillError: string;
    passwordCopied: (length: number) => string;
    loadingAria: string;
    cliNotDetected: string;
    retryStatus: string;
    unlockBwTitle: string;
    unlockRbwTitle: string;
    accountLabel: string;
    unlockBwDesc: string;
    unlockRbwDesc: string;
    securityInvariantPrefix: string;
    securityInvariantSuffix: string;
    masterPassword: string;
    masterPasswordPlaceholder: string;
    rbwPinentryPrefix: string;
    rbwPinentrySuffix: string;
    unlocking: string;
    unlockVault: string;
    listAria: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearchAria: string;
    matchingEntries: (count: number) => string;
    autofillUnavailable: (name: string) => string;
    noMatchingEntries: string;
    noMatchingDesc: string;
    showAllEntries: string;
    copiedSeconds: (sec: number) => string;
    copyTotp: string;
    autofillTarget: (name: string) => string;
    generator: {
      title: string;
      subtitle: string;
      closeAria: string;
      hideAria: string;
      showAria: string;
      regenerateAria: string;
      copyUnavailable: string;
      length: string;
      charsShort: string;
      uppercase: string;
      lowercase: string;
      digits: string;
      symbols: string;
      excludeAmbiguous: string;
      csprngNote: string;
      copied: string;
      copyPassword: string;
      strengthLabels: Record<string, string>;
    };
  };
  popup: {
    openWorkspace: string;
    quickCaptureAria: string;
    loadingTabAria: string;
    noCapturableTab: string;
    internalPagesHint: string;
    targetGroup: string;
    noGroupsAvailable: string;
    saveTab: string;
    captureAll: string;
    closeAfterCapture: string;
    summary: (services: number, tabs: number) => string;
    inspectError: string;
    openWorkspaceError: string;
    saveError: string;
    captureError: string;
    savedFeedback: (name: string) => string;
    capturedFeedback: (captured: number, groupName: string, closedCount: number) => string;
  };
}

export const TRANSLATIONS: Record<TabDockLocale, Translations> = {
  en: {
    common: {
      backToStage: 'Back to Stage',
      backToStageAria: 'Back to stage',
      cancel: 'Cancel',
      add: 'Add',
      clear: 'Clear',
      close: 'Close',
      search: 'Search',
      reset: 'Reset',
      live: 'Live',
      sleeping: 'Sleeping',
      externalTab: 'External tab',
      browserTab: 'Browser Tab',
      pinned: 'Pinned',
      pin: 'Pin',
      sleep: 'Sleep',
      wake: 'Wake',
      edit: 'Edit',
      open: 'Open',
      check: 'Check',
      down: 'down',
      up: 'up',
      unreachable: 'Unreachable',
      degraded: 'Degraded',
      healthy: 'Healthy',
      unknown: 'Unknown',
      unchecked: 'Unchecked',
      manual: 'Manual',
      extensionRuntime: 'Extension (MV3)',
      desktopRuntime: 'Desktop (Tauri)',
      extensionShort: 'Extension',
    },
    store: {
      sleptUnpinned: (count) => `Put ${count} unpinned service${count === 1 ? '' : 's'} to sleep.`,
      allUnpinnedSleeping: 'All unpinned services are already sleeping.',
      addedService: (name) => `Added ${name}.`,
      savedService: (name) => `Saved changes to ${name}.`,
      removedService: (name) => `Removed ${name}.`,
      createdGroup: (name) => `Created group "${name}".`,
      updatedGroup: (name) => `Renamed category to "${name}".`,
      removedGroup: (name) => `Deleted category "${name}".`,
      removedGroupMoved: (name, count, targetName) =>
        `Deleted "${name}" and moved ${count} service${count === 1 ? '' : 's'} to "${targetName}".`,
      healthCompleteDown: (count) =>
        `Health check complete: ${count} service${count === 1 ? '' : 's'} unreachable.`,
      healthCompleteAllOk: (count) => `All ${count} services responded normally.`,
      importedSnapshot: (services, groups) =>
        `Imported ${services} services across ${groups} groups.`,
      capturedTabs: (count, groupName) =>
        `Captured ${count} tab${count === 1 ? '' : 's'} into "${groupName}".`,
      vaultUnlocked: 'Vault unlocked.',
      vaultLocked: 'Vault locked.',
      credentialsSent: (serviceName) => `Credentials sent to ${serviceName}.`,
    },
    sidebar: {
      navAria: 'Workspace navigation',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
      openMetricsTitle: 'Open Metrics & Telemetry',
      liveOfTotal: (live, total) => `${live} live / ${total}`,
      downCount: (count) => `${count} down`,
      addService: 'Add Service',
      commandPalette: 'Command palette',
      commandPaletteTitle: 'Command Palette (Ctrl+K)',
      metrics: 'Metrics',
      metricsTitle: 'Metrics & Telemetry',
      metricsRailTitle: (live, total) => `Metrics (${live} live / ${total})`,
      vault: 'Vault',
      vaultAria: 'Credential vault',
      vaultTitle: 'Bitwarden / rbw Vault',
      settings: 'Settings',
      settingsTitle: 'Settings & Appearance',
      primaryActionsAria: 'Primary actions',
      filterPlaceholder: 'Filter services...',
      filterAria: 'Filter services',
      clearSearch: 'Clear search',
      group: 'Group',
      health: 'Health',
      checking: 'Checking',
      checkAllHealthTitle: 'Check health of all services',
      sleepAllTitle: 'Sleep all unpinned services',
      newGroupPlaceholder: 'New group name',
      noServicesMatch: (query) => `No services match “${query}”`,
      clearFilter: 'Clear filter',
      noServicesInGroup: 'No services in group',
      moveGroupUp: (name) => `Move ${name} up`,
      moveGroupDown: (name) => `Move ${name} down`,
      moveGroupUpTitle: 'Move group up',
      moveGroupDownTitle: 'Move group down',
      groupSettings: (name) => `Category settings for ${name}`,
      groupSettingsTitle: 'Category settings',
      groupModal: {
        title: 'Category Settings',
        closeAria: 'Close category settings',
        serviceCount: (count) =>
          `${count} ${count === 1 ? 'service' : 'services'} in this category`,
        nameLabel: 'Category Name',
        namePlaceholder: 'e.g. Observability',
        nameRequired: 'Enter a category name.',
        saveChanges: 'Save Changes',
        deleteHeading: 'Delete Category',
        deleteDesc:
          'Remove this category from the sidebar. You can move its services or delete them too.',
        deleteEmptyDesc: 'This category is empty and can be deleted safely.',
        deleteLastWithServicesDesc: (count) =>
          `This is the last category. Deleting it will also remove ${count} ${count === 1 ? 'service' : 'services'}.`,
        deleteButton: 'Delete Category',
        confirmTitle: (name) => `Delete “${name}”?`,
        servicesActionLabel: 'Services in this category',
        moveToGroupOption: (groupName) => `Move to “${groupName}”`,
        deleteServicesOption: (count) =>
          `Delete ${count} ${count === 1 ? 'service' : 'services'} along with the category`,
        confirmDeleteButton: 'Confirm Delete',
      },
      pinnedLiveAria: 'Pinned live',
      opensInBrowserTabAria: 'Opens in browser tab',
      unpinService: (name) => `Unpin ${name}`,
      pinService: (name) => `Pin ${name}`,
      unpinTitle: 'Unpin service',
      pinTitle: 'Pin live in memory',
      sleepService: (name) => `Sleep ${name}`,
      wakeService: (name) => `Wake ${name}`,
      sleepTitle: 'Put service to sleep',
      wakeTitle: 'Wake service',
      editService: (name) => `Edit ${name}`,
      editTitle: 'Edit service',
      removeService: (name) => `Remove ${name}`,
      removeTitle: 'Remove service',
    },
    stage: {
      selectOrAddTitle: 'Select or add a service',
      summaryCounts: (live, sleeping) => `${live} live · ${sleeping} sleeping`,
      downViewMetrics: (count) => `${count} down — View Metrics`,
      addService: 'Add Service',
      openSettings: 'Open Settings',
      openInBrowserTab: 'Open in Browser Tab',
      editServiceTitle: 'Edit Service',
      openVaultTitle: 'Open Credential Vault',
      externalModeBadge: 'External Browser Tab Mode',
      externalModeDescription:
        'Configured for native browser tabs to preserve strict SameSite cookies, WebAuthn prompts, or SSO redirects that block embedded frames.',
      switchToEmbedded: 'Switch to Embedded',
      serviceSleeping: (name) => `${name} is sleeping`,
      sleepingDescription:
        'Hibernated to conserve workspace memory. Wake this service to remount its live viewport, or pin it to keep it mounted continuously.',
      wakeService: 'Wake Service',
      nativeHostBadge: 'Tauri v2 Native Child WebView Surface',
      nativeWebViewActiveTitle: (name) => `Native WebView active for ${name}`,
      viewportRect: (x, y, width, height) =>
        `Viewport rect: x=${x}px · y=${y}px · ${width} × ${height}px`,
      placeholderLabel: 'Screen placeholder',
      placeholderTitle: (name) => `${name} screen viewport`,
      placeholderDescription:
        'Reserved stage area where this service screen will render. Point this service to an embeddable URL or open it in a browser tab when ready.',
      placeholderNativeDescription:
        'Reserved viewport frame for the native Tauri v2 child WebView. In the desktop runtime, the live page overlays these exact coordinates.',
      placeholderExternalHint:
        'This slot opens in a browser tab to avoid iframe security restrictions, or you can switch it back to embedded mode.',
      placeholderPrimaryCanvas: 'Primary screen area',
      placeholderPrimaryCanvasHint:
        'The embedded web page content will fill this region once connected to a reachable URL.',
      placeholderSidePanel: 'Session & notes',
      placeholderSessionCheckTitle: 'Mounted session check',
      placeholderSessionCheckPlaceholder:
        'Type a note here, switch to another screen, and come back — state stays live while mounted.',
      placeholderMountedAt: (time) => `Mounted at ${time}`,
      placeholderConfigureUrl: 'Configure URL',
      placeholderCheckHealth: 'Check Health',
      placeholderCheckingHealth: 'Checking...',
      placeholderShowLiveFrame: 'Live Frame',
      placeholderShowPlaceholder: 'Placeholder',
      placeholderSlotLabel: 'Reserved layout block',
      placeholderRegions: {
        observability: ['Time Range & Filters', 'Metric Charts', 'Alert Status', 'Log Stream'],
        infra: ['Cluster Nodes', 'Workloads & VMs', 'Storage Pools', 'Network & Proxy'],
        code: ['Repositories', 'Sync & Pipelines', 'Deployments', 'Recent Activity'],
        home: ['Connected Devices', 'Sensors & Power', 'DNS & Filtering', 'Automations'],
        generic: ['Navigation & Search', 'Primary View', 'Secondary Panels', 'Activity & Details'],
      },
    },
    settings: {
      title: 'Workspace Settings',
      subtitle:
        'Configure interface language, idle hibernation, background health polling, Tablyn appearance, tab capture, and portable JSON backups.',
      language: {
        heading: 'Language',
        description:
          'Choose the display language for Workspace and Popup. Saved locally without altering portable workspace snapshots.',
        radioGroupAria: 'Interface language',
        activeBadge: 'Active',
        feedback: (label) => `Interface language set to ${label}.`,
      },
      automation: {
        heading: 'Lifecycle & Health Automation',
        description: 'Control automatic surface hibernation and periodic background health checks.',
        idleSleepLabel: 'Idle Auto-Sleep (min)',
        idleSleepRange: '0–1440 (0 = off)',
        healthPollLabel: 'Background Health Polling (min)',
        healthPollManualHint: '0 = manual',
        healthPollPresetsAria: 'Health polling quick presets',
        hostAdapterTitle: 'Host Adapter Target',
        hostAdapterDescription:
          'Switch between Extension (MV3) and Desktop (Tauri v2) host capabilities.',
        hostAdapterAria: 'Host adapter target',
        idleOffFeedback: 'Idle auto-sleep turned off.',
        idleUpdatedFeedback: (minutes) => `Idle auto-sleep updated to ${minutes} min.`,
        pollManualFeedback: 'Background health polling set to manual.',
        pollUpdatedFeedback: (minutes) => `Background health polling set to every ${minutes} min.`,
        runtimeSwitched: (runtime) => `Switched runtime adapter to ${runtime}.`,
        idleSleepFieldLabel: 'Idle auto-sleep',
        healthPollFieldLabel: 'Health poll interval',
      },
      appearance: {
        heading: 'Appearance & Accessibility',
        descriptionPrefix: 'Persisted locally under ',
        descriptionSuffix:
          ' for zero-FOUC boot across Workspace and Popup without altering portable snapshots.',
        resetFeedback: 'Appearance preferences reset to Tablyn defaults.',
        colorScheme: 'Color Scheme',
        schemeSystem: 'System',
        schemeDark: 'Dark',
        schemeLight: 'Light',
        schemeFeedback: (label) => `Color scheme set to ${label}.`,
        paletteHeading: (count) => `Palette (${count} OKLCH themes)`,
        paletteNote: 'Includes WCAG AAA High Contrast & Colorblind Safe',
        paletteFeedback: (label) => `Palette set to ${label}.`,
        brandAccent: 'Brand Accent',
        accentFeedback: (label) => `Brand accent set to ${label}.`,
        fontFamily: 'Font Family',
        fontFeedback: (label) => `Font family set to ${label}.`,
        textScale: 'Text Scale',
        scaleFeedback: (label) => `Text scale set to ${label}.`,
        compactLabel: 'Compact density',
        compactDescription:
          'Tighten sidebar rows and workspace panel padding for denser dashboards.',
        compactOn: 'Compact density enabled.',
        compactOff: 'Comfortable density restored.',
        solidLabel: 'Solid surfaces (disable blur/grain)',
        solidDescription: 'Use opaque surfaces with backdrop blur disabled for maximum legibility.',
        solidOn: 'Solid opaque surfaces enabled.',
        solidOff: 'Translucent surfaces restored.',
        underlineLabel: 'Underline links',
        underlineDescription:
          'Always render explicit underlines on hyperlinks for color-independent affordance.',
        underlineOn: 'Explicit link underlines enabled.',
        underlineOff: 'Explicit link underlines disabled.',
        accents: {
          neutral: 'Neutral',
          blue: 'Blue',
          emerald: 'Emerald',
          violet: 'Violet',
          amber: 'Amber',
          rose: 'Rose',
          teal: 'Teal',
        },
        fonts: {
          sans: 'Geometric Sans (Plus Jakarta + DM)',
          humanist: 'Humanist Sans',
          legible: 'Hyperlegible (Atkinson)',
          mono: 'Monospace Technical',
        },
        paletteLabels: {
          contrast: 'High Contrast',
          colorblind: 'Colorblind Safe',
        },
      },
      capture: {
        heading: 'OneTab-Style Tab Capture',
        description:
          'Pull open browser window tabs into an existing TabDock group or a new session group.',
        defaultNewGroupName: 'Captured Session',
        targetGroup: 'Target Group',
        createNewGroup: 'Create new group...',
        newGroupName: 'New Group Name',
        newGroupPlaceholder: 'e.g. Captured Session',
        closeAfterCapture: 'Close tabs after capture',
        closeAfterCaptureDescription:
          'Close captured browser tabs once saved into TabDock to free browser memory.',
        runtimeLabel: 'Runtime',
        captureOpenTabs: 'Capture Open Tabs',
        capturing: 'Capturing...',
        noTabsTauri:
          'No browser tabs returned in Desktop (Tauri) mode. Window tab capture is available in Browser Extension mode.',
        noTabsExtension: 'No open browser tabs were found to capture in the current window.',
        captureFailed: 'Unable to capture open browser tabs.',
        captureSuccess: (count, groupName, closedTabs) =>
          `Captured ${count} tab${count === 1 ? '' : 's'} into "${groupName}"${
            closedTabs ? ' and closed captured browser tabs.' : '.'
          }`,
      },
      backup: {
        heading: 'Workspace JSON Backup',
        descriptionPrefix: 'Export or restore portable ',
        descriptionSuffix: ' JSON (groups, services, and automation rules).',
        exportJson: 'Export JSON',
        copyJson: 'Copy JSON',
        download: 'Download',
        exportOutputLabel: 'Snapshot JSON Output (read-only)',
        importSnapshot: 'Import Snapshot',
        importPlaceholder:
          'Paste WorkspaceSnapshotV1 JSON (e.g. {"version": 1, "groups": [...], "services": [...]})',
        exportSuccess: (services, groups) =>
          `Exported ${services} service${services === 1 ? '' : 's'} across ${groups} group${groups === 1 ? '' : 's'}.`,
        copySuccess: 'Copied WorkspaceSnapshotV1 JSON to clipboard.',
        copyUnavailable: 'Clipboard access is unavailable in this browser context.',
        downloadSuccess: 'Downloaded WorkspaceSnapshotV1 JSON file.',
        importFailed: 'Failed to parse WorkspaceSnapshotV1 JSON.',
        importSuccess: (services, groups) =>
          `Imported ${services} service${services === 1 ? '' : 's'} across ${groups} group${groups === 1 ? '' : 's'}.`,
      },
    },
    serviceForm: {
      addTitle: 'Add Service',
      editTitle: (name) => `Edit ${name}`,
      addSubtitle:
        'Register a self-hosted HTTP/HTTPS web UI to embed in the stage or open in an external tab.',
      editSubtitle:
        'Update this HTTP/HTTPS service endpoint, group, launch mode, or keep-live policy.',
      cancelAria: 'Cancel and return to stage',
      nameLabel: 'Name',
      urlLabel: 'URL',
      urlHintPrefix: 'Normalized on save; supports ',
      urlHintJoin: ' and ',
      groupLabel: 'Group',
      noGroupsYet: 'No groups yet.',
      createDefault: 'Create Default',
      defaultGroupName: 'General',
      openModeLabel: 'Open Mode',
      embeddedStage: 'Embedded Stage',
      browserTab: 'Browser Tab',
      openModeTabHint:
        'Browser Tab avoids SameSite=Strict cookie blocks and OAuth redirects in Extension mode.',
      openModeEmbedHint:
        'Use Browser Tab if this UI needs SameSite=Strict cookies or OAuth redirects in Extension mode.',
      pinKeepLive: 'Pin & Keep Live',
      pinTabHint:
        'Browser Tab launches externally; keep-live policy applies when switched back to Embedded Stage.',
      pinNeverSleepHint:
        'Keep live in memory (sleep policy: never). Ideal for dashboards and active terminals.',
      pinIdleSleepHint:
        'Allows idle hibernation after inactivity (sleep policy: idle) to conserve RAM.',
      notesLabel: 'Notes',
      notesPlaceholder: 'LAN port, reverse proxy, or SSO login hints...',
      saving: 'Saving...',
      adding: 'Adding...',
      saveChanges: 'Save Changes',
      addService: 'Add Service',
      unableToSave: 'Unable to save service.',
    },
    commandPalette: {
      searchAria: 'Search services and workspace commands',
      searchPlaceholder: 'Jump to a service or run a workspace command...',
      closeAria: 'Close command palette',
      listboxAria: 'Services and workspace commands',
      servicesGroup: 'Services',
      commandsGroup: 'Workspace Commands',
      noMatches: 'No matching services or commands.',
      clearSearch: 'Clear search',
      addService: 'Add Service',
      navigate: 'Navigate',
      run: 'Run',
      close: 'Close',
      resultCount: (count) => `${count} ${count === 1 ? 'result' : 'results'}`,
      commands: {
        addServiceLabel: 'Add Service',
        addServiceDesc: 'Register an HTTP/HTTPS service',
        settingsLabel: 'Open Settings',
        settingsDesc: 'Language, idle timeout, theme, tab capture, backup',
        metricsLabel: 'Open Metrics & Telemetry',
        metricsDesc: 'Uptime, latency, and service health',
        vaultLabel: 'Open Vault Credentials',
        vaultDesc: 'Unlock Bitwarden / rbw for autofill and TOTP',
        sleepUnpinnedLabel: 'Sleep All Unpinned',
        sleepUnpinnedDesc: 'Hibernate inactive unpinned services',
        checkHealthLabel: 'Check All Services Health',
        checkHealthDesc: 'Probe reachability and latency now',
      },
    },
    metrics: {
      title: 'Metrics & Telemetry',
      probingStatus: 'Probing workspace services…',
      subtitle: 'Detailed health history, latency percentiles, and runtime resources',
      checkingHealth: 'Checking Health...',
      checkAllHealth: 'Check All Health',
      refreshSystem: 'Refresh System',
      noServicesTitle: 'No services configured yet',
      noServicesDescription:
        'Add your first homelab or developer dashboard to start tracking uptime, latency percentiles, and hibernation savings.',
      addService: 'Add Service',
      summaryAria: 'Workspace telemetry summary',
      liveTotal: 'Live / Total',
      pinnedSleeping: (pinned, sleeping) => `${pinned} pinned · ${sleeping} sleeping`,
      reachability: 'Reachability',
      nominalDegraded: (healthy, degraded) => `${healthy} nominal · ${degraded} degraded`,
      launchModes: 'Launch Modes',
      embedTab: (embed, tab) => `${embed} embed · ${tab} tab`,
      launchModesSub: 'Mounted stage surfaces vs. browser tabs',
      idleSleepsSaved: 'Idle Sleeps Saved',
      autoHibernations: 'auto-hibernations',
      latencySectionAria: 'Service latency and uptime history',
      latencyHeading: 'Service Latency & Uptime History',
      latencySubtitle: (count, max) =>
        `Last ${count} of ${max} health probes · hover or focus bars for exact timing`,
      selectServiceAria: 'Select service to inspect',
      probeService: 'Probe Service',
      uptimeLabel: 'Uptime:',
      avgLabel: 'Avg:',
      p95Label: 'P95:',
      failedLabel: 'Failed:',
      dnsTcpActive: '· DNS / TCP breakdown active',
      noSamplesTitle: (serviceName) =>
        `No health samples recorded yet${serviceName ? ` for ${serviceName}` : ''}`,
      noSamplesDescription:
        'Run a health check to capture latency, reachability, and status history.',
      runHealthCheck: 'Run Health Check',
      plotAria: (serviceName) => `${serviceName} latency history chart`,
      plotStatusDown: 'Down (Unreachable)',
      plotStatusDegraded: 'Up · Degraded',
      plotStatusHealthy: 'Up · Nominal',
      plotLatency: (ms) => `Latency: ${ms} ms`,
      plotNoResponse: 'No response',
      plotMsAria: (ms) => `, ${ms} milliseconds`,
      tableAria: 'Per-service telemetry breakdown',
      tableHeading: 'Per-Service Breakdown',
      filterByStatusAria: 'Filter services by status',
      filterAll: 'All',
      filterLive: 'Live',
      filterUnreachable: 'Unreachable',
      noRowsForFilter: (filterLabel) => `No services match the “${filterLabel}” filter.`,
      showAllServices: 'Show All Services',
      colService: 'Service',
      colStatus: 'Status',
      colUptime: 'Uptime %',
      colAvgMs: 'Avg ms',
      colP95Ms: 'P95 ms',
      colActivations: 'Activations',
      colIdleSleeps: 'Idle Sleeps',
      colLiveTime: 'Live Time',
      colActions: 'Actions',
      pinnedLive: 'Pinned Live',
      checkAria: (name) => `Check ${name}`,
      openAria: (name) => `Open ${name}`,
      systemAria: 'Desktop process telemetry',
      systemHeading: 'Host Process Telemetry',
      systemUnavailableDesc:
        'Process-level RAM (RSS), CPU usage, and native WebView counts are available in Tauri Desktop mode. Browser extension mode isolates tab process telemetry for sandbox safety.',
      runtimeSettings: 'Runtime Settings',
      sessionSamples: (count, max) => `· ${count} / ${max} session samples (in-memory)`,
      sampling: 'Sampling...',
      rssMemory: 'RSS Memory',
      hostCpu: 'Host CPU',
      processesWebviews: 'Processes / WebViews',
      procsLive: (procs, live) => `${procs} procs · ${live} live`,
      trendWaitDesc:
        'Session trend activates once 2 or more samples are collected. Samples stay in memory only and are never written to disk.',
      captureSecondSample: 'Capture Second Sample',
      trendAria: 'Session RSS memory and CPU utilization trend',
      updatedAt: (ts) => `Updated ${ts}`,
    },
    vault: {
      title: 'Vault Credentials',
      providerLabel: 'Provider:',
      checking: 'checking…',
      loading: 'loading',
      targetLabel: 'Target:',
      generatePassword: 'Generate Password',
      lockVault: 'Lock Vault',
      queryError: 'Unable to query vault status.',
      unlockSuccess: 'Vault unlocked. Session key retained strictly in backend memory.',
      unlockError: 'Unable to unlock vault.',
      lockSuccess: 'Vault locked and credentials cleared from memory.',
      lockError: 'Unable to lock vault.',
      searchError: 'Unable to search vault entries.',
      noTotpError: 'No TOTP code returned for this entry.',
      totpError: 'Unable to fetch TOTP code.',
      autofillFailed:
        'Autofill failed. Ensure the target service is embedded and vault is unlocked.',
      autofillError: 'Unable to autofill active service.',
      passwordCopied: (length) => `Copied generated ${length}-character password to clipboard.`,
      loadingAria: 'Loading vault status',
      cliNotDetected: 'Vault CLI Not Detected',
      retryStatus: 'Retry Status',
      unlockBwTitle: 'Unlock Bitwarden CLI (bw)',
      unlockRbwTitle: 'Unlock rbw CLI Vault',
      accountLabel: 'Account:',
      unlockBwDesc:
        'Authenticate your local Bitwarden session to search credentials and copy TOTP codes.',
      unlockRbwDesc:
        'Trigger your local rbw agent prompt to unlock vault credentials for this session.',
      securityInvariantPrefix: 'Security invariant: the master session key (',
      securityInvariantSuffix:
        ') stays strictly in Rust backend memory and is never persisted to frontend storage or workspace snapshots.',
      masterPassword: 'Master Password',
      masterPasswordPlaceholder: 'Enter master password',
      rbwPinentryPrefix: '',
      rbwPinentrySuffix:
        ' handles master password entry through its native pinentry agent. Click below to unlock your local session.',
      unlocking: 'Unlocking…',
      unlockVault: 'Unlock Vault',
      listAria: 'Vault credentials list',
      searchPlaceholder: 'Search by service name, hostname, or username…',
      searchAria: 'Search vault credentials',
      clearSearchAria: 'Clear search query',
      matchingEntries: (count) => `${count} matching ${count === 1 ? 'entry' : 'entries'}`,
      autofillUnavailable: (name) =>
        `Autofill unavailable for ${name} (opens in external browser tab)`,
      noMatchingEntries: 'No matching vault entries found.',
      noMatchingDesc:
        'Try a broader hostname or service name, or clear the search filter to browse all entries in your unlocked vault.',
      showAllEntries: 'Show All Entries',
      copiedSeconds: (sec) => `Copied (${sec}s)`,
      copyTotp: 'Copy TOTP',
      autofillTarget: (name) => `Autofill ${name}`,
      generator: {
        title: 'Password Generator',
        subtitle: 'Cryptographically secure random passwords for new vault credentials.',
        closeAria: 'Close password generator',
        hideAria: 'Hide generated password',
        showAria: 'Show generated password',
        regenerateAria: 'Regenerate password',
        copyUnavailable: 'Clipboard access unavailable. Select and copy the password manually.',
        length: 'Length',
        charsShort: 'ch',
        uppercase: 'Uppercase',
        lowercase: 'Lowercase',
        digits: 'Numbers',
        symbols: 'Symbols',
        excludeAmbiguous: 'Exclude ambiguous characters',
        csprngNote: 'Web Crypto CSPRNG · cleared on close',
        copied: 'Copied',
        copyPassword: 'Copy Password',
        strengthLabels: {
          Weak: 'Weak',
          Fair: 'Fair',
          Strong: 'Strong',
          'Very Strong': 'Very Strong',
        },
      },
    },
    popup: {
      openWorkspace: 'Open Workspace',
      quickCaptureAria: 'Quick capture active browser tabs',
      loadingTabAria: 'Loading active tab',
      noCapturableTab: 'No capturable tab',
      internalPagesHint: 'Internal browser pages cannot be saved',
      targetGroup: 'Target Group',
      noGroupsAvailable: 'No groups available',
      saveTab: 'Save Tab',
      captureAll: 'Capture All',
      closeAfterCapture: 'Close tabs after capture',
      summary: (services, tabs) =>
        `${services} ${services === 1 ? 'service' : 'services'} · ${tabs} open ${tabs === 1 ? 'tab' : 'tabs'}`,
      inspectError: 'Unable to inspect browser tabs.',
      openWorkspaceError: 'Unable to open TabDock Workspace.',
      saveError: 'Unable to save active tab.',
      captureError: 'Unable to capture window tabs.',
      savedFeedback: (name) => `Saved "${name}" to workspace.`,
      capturedFeedback: (captured, groupName, closedCount) =>
        `Captured ${captured} ${captured === 1 ? 'tab' : 'tabs'} into "${groupName}"${
          closedCount > 0 ? ` and closed ${closedCount}` : ''
        }.`,
    },
  },
  'pt-BR': {
    common: {
      backToStage: 'Voltar ao Painel',
      backToStageAria: 'Voltar ao painel',
      cancel: 'Cancelar',
      add: 'Adicionar',
      clear: 'Limpar',
      close: 'Fechar',
      search: 'Buscar',
      reset: 'Redefinir',
      live: 'Ativo',
      sleeping: 'Hibernando',
      externalTab: 'Aba externa',
      browserTab: 'Aba do Navegador',
      pinned: 'Fixado',
      pin: 'Fixar',
      sleep: 'Hibernar',
      wake: 'Ativar',
      edit: 'Editar',
      open: 'Abrir',
      check: 'Testar',
      down: 'fora',
      up: 'online',
      unreachable: 'Inacessível',
      degraded: 'Degradado',
      healthy: 'Saudável',
      unknown: 'Desconhecido',
      unchecked: 'Não verificado',
      manual: 'Manual',
      extensionRuntime: 'Extensão (MV3)',
      desktopRuntime: 'Desktop (Tauri)',
      extensionShort: 'Extensão',
    },
    store: {
      sleptUnpinned: (count) =>
        `${count} serviço${count === 1 ? '' : 's'} não fixado${count === 1 ? '' : 's'} colocado${count === 1 ? '' : 's'} em hibernação.`,
      allUnpinnedSleeping: 'Todos os serviços não fixados já estão hibernando.',
      addedService: (name) => `${name} adicionado.`,
      savedService: (name) => `Alterações salvas em ${name}.`,
      removedService: (name) => `${name} removido.`,
      createdGroup: (name) => `Grupo "${name}" criado.`,
      updatedGroup: (name) => `Categoria renomeada para "${name}".`,
      removedGroup: (name) => `Categoria "${name}" apagada.`,
      removedGroupMoved: (name, count, targetName) =>
        `Categoria "${name}" apagada e ${count} serviço${count === 1 ? '' : 's'} movido${count === 1 ? '' : 's'} para "${targetName}".`,
      healthCompleteDown: (count) =>
        `Verificação concluída: ${count} serviço${count === 1 ? '' : 's'} inacessíve${count === 1 ? 'l' : 'is'}.`,
      healthCompleteAllOk: (count) => `Todos os ${count} serviços responderam normalmente.`,
      importedSnapshot: (services, groups) =>
        `Importados ${services} serviços em ${groups} grupos.`,
      capturedTabs: (count, groupName) =>
        `${count} aba${count === 1 ? '' : 's'} capturada${count === 1 ? '' : 's'} em "${groupName}".`,
      vaultUnlocked: 'Cofre desbloqueado.',
      vaultLocked: 'Cofre bloqueado.',
      credentialsSent: (serviceName) => `Credenciais enviadas para ${serviceName}.`,
    },
    sidebar: {
      navAria: 'Navegação do workspace',
      collapseSidebar: 'Recolher barra lateral',
      expandSidebar: 'Expandir barra lateral',
      openMetricsTitle: 'Abrir Métricas e Telemetria',
      liveOfTotal: (live, total) => `${live} ativos / ${total}`,
      downCount: (count) => `${count} fora`,
      addService: 'Adicionar Serviço',
      commandPalette: 'Paleta de comandos',
      commandPaletteTitle: 'Paleta de Comandos (Ctrl+K)',
      metrics: 'Métricas',
      metricsTitle: 'Métricas e Telemetria',
      metricsRailTitle: (live, total) => `Métricas (${live} ativos / ${total})`,
      vault: 'Cofre',
      vaultAria: 'Cofre de credenciais',
      vaultTitle: 'Cofre Bitwarden / rbw',
      settings: 'Configurações',
      settingsTitle: 'Configurações e Aparência',
      primaryActionsAria: 'Ações principais',
      filterPlaceholder: 'Filtrar serviços...',
      filterAria: 'Filtrar serviços',
      clearSearch: 'Limpar busca',
      group: 'Grupo',
      health: 'Saúde',
      checking: 'Testando',
      checkAllHealthTitle: 'Verificar saúde de todos os serviços',
      sleepAllTitle: 'Hibernar todos os serviços não fixados',
      newGroupPlaceholder: 'Nome do novo grupo',
      noServicesMatch: (query) => `Nenhum serviço encontrado para “${query}”`,
      clearFilter: 'Limpar filtro',
      noServicesInGroup: 'Nenhum serviço neste grupo',
      moveGroupUp: (name) => `Mover ${name} para cima`,
      moveGroupDown: (name) => `Mover ${name} para baixo`,
      moveGroupUpTitle: 'Mover grupo para cima',
      moveGroupDownTitle: 'Mover grupo para baixo',
      groupSettings: (name) => `Configurações da categoria ${name}`,
      groupSettingsTitle: 'Configurações da categoria',
      groupModal: {
        title: 'Configurações da categoria',
        closeAria: 'Fechar configurações da categoria',
        serviceCount: (count) => `${count} ${count === 1 ? 'serviço' : 'serviços'} nesta categoria`,
        nameLabel: 'Nome da categoria',
        namePlaceholder: 'Ex: Observabilidade',
        nameRequired: 'Informe um nome para a categoria.',
        saveChanges: 'Salvar alterações',
        deleteHeading: 'Apagar categoria',
        deleteDesc:
          'Remove esta categoria da barra lateral. Você pode mover os serviços para outra categoria ou apagá-los juntos.',
        deleteEmptyDesc: 'Esta categoria está vazia e pode ser apagada com segurança.',
        deleteLastWithServicesDesc: (count) =>
          `Esta é a última categoria. Apagá-la também removerá ${count} ${count === 1 ? 'serviço' : 'serviços'}.`,
        deleteButton: 'Apagar categoria',
        confirmTitle: (name) => `Apagar “${name}”?`,
        servicesActionLabel: 'Serviços desta categoria',
        moveToGroupOption: (groupName) => `Mover para “${groupName}”`,
        deleteServicesOption: (count) =>
          `Apagar ${count} ${count === 1 ? 'serviço' : 'serviços'} junto com a categoria`,
        confirmDeleteButton: 'Confirmar exclusão',
      },
      pinnedLiveAria: 'Fixado ativo',
      opensInBrowserTabAria: 'Abre em aba do navegador',
      unpinService: (name) => `Desafixar ${name}`,
      pinService: (name) => `Fixar ${name}`,
      unpinTitle: 'Desafixar serviço',
      pinTitle: 'Fixar ativo na memória',
      sleepService: (name) => `Hibernar ${name}`,
      wakeService: (name) => `Ativar ${name}`,
      sleepTitle: 'Colocar serviço em hibernação',
      wakeTitle: 'Ativar serviço',
      editService: (name) => `Editar ${name}`,
      editTitle: 'Editar serviço',
      removeService: (name) => `Remover ${name}`,
      removeTitle: 'Remover serviço',
    },
    stage: {
      selectOrAddTitle: 'Selecione ou adicione um serviço',
      summaryCounts: (live, sleeping) => `${live} ativos · ${sleeping} hibernando`,
      downViewMetrics: (count) => `${count} fora — Ver Métricas`,
      addService: 'Adicionar Serviço',
      openSettings: 'Abrir Configurações',
      openInBrowserTab: 'Abrir em Aba do Navegador',
      editServiceTitle: 'Editar Serviço',
      openVaultTitle: 'Abrir Cofre de Credenciais',
      externalModeBadge: 'Modo Aba Externa do Navegador',
      externalModeDescription:
        'Configurado para abas nativas do navegador para preservar cookies SameSite estritos, prompts WebAuthn ou redirecionamentos SSO que bloqueiam iframes.',
      switchToEmbedded: 'Alternar para Incorporado',
      serviceSleeping: (name) => `${name} está hibernando`,
      sleepingDescription:
        'Hibernado para economizar memória do workspace. Ative este serviço para remontar sua janela ao vivo ou fixe-o para mantê-lo sempre montado.',
      wakeService: 'Ativar Serviço',
      nativeHostBadge: 'Superfície Nativa Child WebView Tauri v2',
      nativeWebViewActiveTitle: (name) => `WebView nativa ativa para ${name}`,
      viewportRect: (x, y, width, height) =>
        `Área da janela: x=${x}px · y=${y}px · ${width} × ${height}px`,
      placeholderLabel: 'Placeholder da tela',
      placeholderTitle: (name) => `Tela de ${name}`,
      placeholderDescription:
        'Área reservada no painel onde esta tela será carregada. Configure uma URL acessível para incorporar aqui ou abra em uma aba do navegador.',
      placeholderNativeDescription:
        'Área reservada para a WebView nativa do Tauri v2. No aplicativo desktop, a página real é renderizada exatamente nestas coordenadas.',
      placeholderExternalHint:
        'Este espaço abre em aba externa para evitar bloqueios de iframe, ou você pode alternar para o modo incorporado.',
      placeholderPrimaryCanvas: 'Área principal da tela',
      placeholderPrimaryCanvasHint:
        'O conteúdo da página incorporada ocupará toda esta região quando conectada a um endereço real.',
      placeholderSidePanel: 'Sessão e notas',
      placeholderSessionCheckTitle: 'Teste de sessão montada',
      placeholderSessionCheckPlaceholder:
        'Digite algo aqui, troque para outra tela e volte — o estado permanece ativo enquanto montado.',
      placeholderMountedAt: (time) => `Montado às ${time}`,
      placeholderConfigureUrl: 'Configurar URL',
      placeholderCheckHealth: 'Testar Saúde',
      placeholderCheckingHealth: 'Testando...',
      placeholderShowLiveFrame: 'Página Real',
      placeholderShowPlaceholder: 'Placeholder',
      placeholderSlotLabel: 'Bloco reservado',
      placeholderRegions: {
        observability: ['Período e Filtros', 'Gráficos de Métricas', 'Alertas', 'Fluxo de Logs'],
        infra: ['Nós do Cluster', 'VMs e Contêineres', 'Armazenamento', 'Rede e Proxy'],
        code: ['Repositórios', 'Pipelines e Sync', 'Implantações', 'Atividade Recente'],
        home: ['Dispositivos', 'Sensores e Energia', 'DNS e Filtros', 'Automações'],
        generic: [
          'Navegação e Busca',
          'Visão Principal',
          'Painéis Secundários',
          'Detalhes e Ações',
        ],
      },
    },
    settings: {
      title: 'Configurações do Workspace',
      subtitle:
        'Configure idioma da interface, hibernação por inatividade, monitoramento em segundo plano, aparência Tablyn, captura de abas e backups em JSON.',
      language: {
        heading: 'Idioma',
        description:
          'Escolha o idioma de exibição para o Workspace e o Popup. Salvo localmente sem alterar os snapshots portáteis.',
        radioGroupAria: 'Idioma da interface',
        activeBadge: 'Ativo',
        feedback: (label) => `Idioma da interface alterado para ${label}.`,
      },
      automation: {
        heading: 'Ciclo de Vida e Monitoramento',
        description:
          'Controle a hibernação automática de superfícies e verificações periódicas de saúde em segundo plano.',
        idleSleepLabel: 'Hibernação por Inatividade (min)',
        idleSleepRange: '0–1440 (0 = desligado)',
        healthPollLabel: 'Monitoramento de Saúde (min)',
        healthPollManualHint: '0 = manual',
        healthPollPresetsAria: 'Predefinições rápidas de monitoramento',
        hostAdapterTitle: 'Adaptador de Execução',
        hostAdapterDescription:
          'Alterne entre os recursos da Extensão (MV3) e do aplicativo Desktop (Tauri v2).',
        hostAdapterAria: 'Adaptador de execução',
        idleOffFeedback: 'Hibernação automática desativada.',
        idleUpdatedFeedback: (minutes) =>
          `Hibernação por inatividade atualizada para ${minutes} min.`,
        pollManualFeedback: 'Monitoramento de saúde em segundo plano definido para manual.',
        pollUpdatedFeedback: (minutes) =>
          `Monitoramento de saúde definido para cada ${minutes} min.`,
        runtimeSwitched: (runtime) => `Adaptador de execução alterado para ${runtime}.`,
        idleSleepFieldLabel: 'Hibernação por inatividade',
        healthPollFieldLabel: 'Intervalo de monitoramento',
      },
      appearance: {
        heading: 'Aparência e Acessibilidade',
        descriptionPrefix: 'Persistido localmente em ',
        descriptionSuffix:
          ' para inicialização sem cintilação no Workspace e no Popup, sem alterar snapshots portáteis.',
        resetFeedback: 'Preferências de aparência redefinidas para os padrões do Tablyn.',
        colorScheme: 'Esquema de Cores',
        schemeSystem: 'Sistema',
        schemeDark: 'Escuro',
        schemeLight: 'Claro',
        schemeFeedback: (label) => `Esquema de cores definido para ${label}.`,
        paletteHeading: (count) => `Paleta (${count} temas OKLCH)`,
        paletteNote: 'Inclui Alto Contraste WCAG AAA e Seguro para Daltonismo',
        paletteFeedback: (label) => `Paleta definida para ${label}.`,
        brandAccent: 'Cor de Destaque',
        accentFeedback: (label) => `Cor de destaque definida para ${label}.`,
        fontFamily: 'Família Tipográfica',
        fontFeedback: (label) => `Família tipográfica definida para ${label}.`,
        textScale: 'Escala de Texto',
        scaleFeedback: (label) => `Escala de texto definida para ${label}.`,
        compactLabel: 'Densidade compacta',
        compactDescription:
          'Reduza o espaçamento das linhas na barra lateral e nos painéis para dashboards mais densos.',
        compactOn: 'Densidade compacta ativada.',
        compactOff: 'Densidade confortável restaurada.',
        solidLabel: 'Superfícies sólidas (desativar desfoque/granulação)',
        solidDescription: 'Use superfícies opacas sem desfoque de fundo para máxima legibilidade.',
        solidOn: 'Superfícies sólidas opacas ativadas.',
        solidOff: 'Superfícies translúcidas restauradas.',
        underlineLabel: 'Sublinhar links',
        underlineDescription:
          'Sempre exibir sublinhado explícito em links para identificação independente de cor.',
        underlineOn: 'Sublinhado explícito em links ativado.',
        underlineOff: 'Sublinhado explícito em links desativado.',
        accents: {
          neutral: 'Neutro',
          blue: 'Azul',
          emerald: 'Esmeralda',
          violet: 'Violeta',
          amber: 'Âmbar',
          rose: 'Rosa',
          teal: 'Verde-água',
        },
        fonts: {
          sans: 'Sans Geométrica (Plus Jakarta + DM)',
          humanist: 'Sans Humanista',
          legible: 'Hiperlegível (Atkinson)',
          mono: 'Monoespaçada Técnica',
        },
        paletteLabels: {
          contrast: 'Alto Contraste',
          colorblind: 'Seguro p/ Daltonismo',
        },
      },
      capture: {
        heading: 'Captura de Abas (Estilo OneTab)',
        description:
          'Importe abas abertas da janela do navegador para um grupo existente do TabDock ou um novo grupo de sessão.',
        defaultNewGroupName: 'Sessão Capturada',
        targetGroup: 'Grupo de Destino',
        createNewGroup: 'Criar novo grupo...',
        newGroupName: 'Nome do Novo Grupo',
        newGroupPlaceholder: 'ex.: Sessão Capturada',
        closeAfterCapture: 'Fechar abas após capturar',
        closeAfterCaptureDescription:
          'Fecha as abas capturadas do navegador assim que salvas no TabDock para liberar memória.',
        runtimeLabel: 'Ambiente',
        captureOpenTabs: 'Capturar Abas Abertas',
        capturing: 'Capturando...',
        noTabsTauri:
          'Nenhuma aba retornada no modo Desktop (Tauri). A captura de abas da janela está disponível no modo Extensão do Navegador.',
        noTabsExtension: 'Nenhuma aba aberta foi encontrada para captura na janela atual.',
        captureFailed: 'Não foi possível capturar as abas abertas do navegador.',
        captureSuccess: (count, groupName, closedTabs) =>
          `${count} aba${count === 1 ? '' : 's'} capturada${count === 1 ? '' : 's'} em "${groupName}"${
            closedTabs ? ' e abas fechadas no navegador.' : '.'
          }`,
      },
      backup: {
        heading: 'Backup JSON do Workspace',
        descriptionPrefix: 'Exporte ou restaure um arquivo portátil ',
        descriptionSuffix: ' em JSON (grupos, serviços e regras de automação).',
        exportJson: 'Exportar JSON',
        copyJson: 'Copiar JSON',
        download: 'Baixar',
        exportOutputLabel: 'Saída JSON do Snapshot (somente leitura)',
        importSnapshot: 'Importar Snapshot',
        importPlaceholder:
          'Cole o JSON WorkspaceSnapshotV1 (ex.: {"version": 1, "groups": [...], "services": [...]})',
        exportSuccess: (services, groups) =>
          `Exportado${services === 1 ? '' : 's'} ${services} serviço${services === 1 ? '' : 's'} em ${groups} grupo${groups === 1 ? '' : 's'}.`,
        copySuccess: 'JSON WorkspaceSnapshotV1 copiado para a área de transferência.',
        copyUnavailable: 'O acesso à área de transferência não está disponível neste navegador.',
        downloadSuccess: 'Arquivo JSON WorkspaceSnapshotV1 baixado.',
        importFailed: 'Falha ao interpretar o JSON WorkspaceSnapshotV1.',
        importSuccess: (services, groups) =>
          `Importado${services === 1 ? '' : 's'} ${services} serviço${services === 1 ? '' : 's'} em ${groups} grupo${groups === 1 ? '' : 's'}.`,
      },
    },
    serviceForm: {
      addTitle: 'Adicionar Serviço',
      editTitle: (name) => `Editar ${name}`,
      addSubtitle:
        'Cadastre uma interface web HTTP/HTTPS para incorporar no painel ou abrir em uma aba externa.',
      editSubtitle:
        'Atualize o endereço HTTP/HTTPS, grupo, modo de abertura ou política de permanência ativa.',
      cancelAria: 'Cancelar e voltar ao painel',
      nameLabel: 'Nome',
      urlLabel: 'URL',
      urlHintPrefix: 'Normalizada ao salvar; suporta ',
      urlHintJoin: ' e ',
      groupLabel: 'Grupo',
      noGroupsYet: 'Nenhum grupo ainda.',
      createDefault: 'Criar Padrão',
      defaultGroupName: 'Geral',
      openModeLabel: 'Modo de Abertura',
      embeddedStage: 'Painel Incorporado',
      browserTab: 'Aba do Navegador',
      openModeTabHint:
        'Aba do Navegador evita bloqueios de cookies SameSite=Strict e redirecionamentos OAuth no modo Extensão.',
      openModeEmbedHint:
        'Use Aba do Navegador se esta interface exigir cookies SameSite=Strict ou redirecionamentos OAuth no modo Extensão.',
      pinKeepLive: 'Fixar e Manter Ativo',
      pinTabHint:
        'Aba do Navegador abre externamente; a política de manter ativo se aplica ao voltar para Painel Incorporado.',
      pinNeverSleepHint:
        'Mantém ativo na memória (hibernação: nunca). Ideal para dashboards e terminais ativos.',
      pinIdleSleepHint:
        'Permite hibernação por inatividade (política: inativo) para economizar memória RAM.',
      notesLabel: 'Notas',
      notesPlaceholder: 'Porta LAN, proxy reverso ou dicas de login SSO...',
      saving: 'Salvando...',
      adding: 'Adicionando...',
      saveChanges: 'Salvar Alterações',
      addService: 'Adicionar Serviço',
      unableToSave: 'Não foi possível salvar o serviço.',
    },
    commandPalette: {
      searchAria: 'Buscar serviços e comandos do workspace',
      searchPlaceholder: 'Ir para um serviço ou executar um comando...',
      closeAria: 'Fechar paleta de comandos',
      listboxAria: 'Serviços e comandos do workspace',
      servicesGroup: 'Serviços',
      commandsGroup: 'Comandos do Workspace',
      noMatches: 'Nenhum serviço ou comando correspondente.',
      clearSearch: 'Limpar busca',
      addService: 'Adicionar Serviço',
      navigate: 'Navegar',
      run: 'Executar',
      close: 'Fechar',
      resultCount: (count) => `${count} ${count === 1 ? 'resultado' : 'resultados'}`,
      commands: {
        addServiceLabel: 'Adicionar Serviço',
        addServiceDesc: 'Cadastrar um serviço HTTP/HTTPS',
        settingsLabel: 'Abrir Configurações',
        settingsDesc: 'Idioma, hibernação, tema, captura de abas e backup',
        metricsLabel: 'Abrir Métricas e Telemetria',
        metricsDesc: 'Disponibilidade, latência e saúde dos serviços',
        vaultLabel: 'Abrir Cofre de Credenciais',
        vaultDesc: 'Desbloquear Bitwarden / rbw para preenchimento e TOTP',
        sleepUnpinnedLabel: 'Hibernar Todos os Não Fixados',
        sleepUnpinnedDesc: 'Hibernar serviços inativos não fixados',
        checkHealthLabel: 'Verificar Saúde de Todos os Serviços',
        checkHealthDesc: 'Testar acessibilidade e latência agora',
      },
    },
    metrics: {
      title: 'Métricas e Telemetria',
      probingStatus: 'Testando serviços do workspace…',
      subtitle: 'Histórico detalhado de saúde, percentis de latência e recursos do sistema',
      checkingHealth: 'Verificando Saúde...',
      checkAllHealth: 'Verificar Todos',
      refreshSystem: 'Atualizar Sistema',
      noServicesTitle: 'Nenhum serviço configurado ainda',
      noServicesDescription:
        'Adicione seu primeiro painel de homelab ou desenvolvimento para acompanhar disponibilidade, percentis de latência e economia de memória.',
      addService: 'Adicionar Serviço',
      summaryAria: 'Resumo de telemetria do workspace',
      liveTotal: 'Ativos / Total',
      pinnedSleeping: (pinned, sleeping) => `${pinned} fixados · ${sleeping} hibernando`,
      reachability: 'Acessibilidade',
      nominalDegraded: (healthy, degraded) => `${healthy} normais · ${degraded} degradados`,
      launchModes: 'Modos de Abertura',
      embedTab: (embed, tab) => `${embed} painel · ${tab} aba`,
      launchModesSub: 'Superfícies incorporadas vs. abas do navegador',
      idleSleepsSaved: 'Hibernações Realizadas',
      autoHibernations: 'hibernações automáticas',
      latencySectionAria: 'Histórico de latência e disponibilidade do serviço',
      latencyHeading: 'Histórico de Latência e Disponibilidade',
      latencySubtitle: (count, max) =>
        `Últimas ${count} de ${max} verificações · passe o mouse ou foque nas barras para detalhes`,
      selectServiceAria: 'Selecionar serviço para inspecionar',
      probeService: 'Testar Serviço',
      uptimeLabel: 'Uptime:',
      avgLabel: 'Média:',
      p95Label: 'P95:',
      failedLabel: 'Falhas:',
      dnsTcpActive: '· Detalhamento DNS / TCP ativo',
      noSamplesTitle: (serviceName) =>
        `Nenhuma amostra registrada ainda${serviceName ? ` para ${serviceName}` : ''}`,
      noSamplesDescription:
        'Execute uma verificação de saúde para registrar latência, acessibilidade e histórico de status.',
      runHealthCheck: 'Executar Verificação',
      plotAria: (serviceName) => `Gráfico de histórico de latência de ${serviceName}`,
      plotStatusDown: 'Fora (Inacessível)',
      plotStatusDegraded: 'Online · Degradado',
      plotStatusHealthy: 'Online · Normal',
      plotLatency: (ms) => `Latência: ${ms} ms`,
      plotNoResponse: 'Sem resposta',
      plotMsAria: (ms) => `, ${ms} milissegundos`,
      tableAria: 'Detalhamento de telemetria por serviço',
      tableHeading: 'Detalhamento por Serviço',
      filterByStatusAria: 'Filtrar serviços por status',
      filterAll: 'Todos',
      filterLive: 'Ativos',
      filterUnreachable: 'Inacessíveis',
      noRowsForFilter: (filterLabel) => `Nenhum serviço corresponde ao filtro “${filterLabel}”.`,
      showAllServices: 'Mostrar Todos os Serviços',
      colService: 'Serviço',
      colStatus: 'Status',
      colUptime: 'Uptime %',
      colAvgMs: 'Média ms',
      colP95Ms: 'P95 ms',
      colActivations: 'Ativações',
      colIdleSleeps: 'Hibernações',
      colLiveTime: 'Tempo Ativo',
      colActions: 'Ações',
      pinnedLive: 'Fixado Ativo',
      checkAria: (name) => `Testar ${name}`,
      openAria: (name) => `Abrir ${name}`,
      systemAria: 'Telemetria de processos desktop',
      systemHeading: 'Telemetria de Processos do Host',
      systemUnavailableDesc:
        'Consumo de RAM (RSS), uso de CPU e contagem nativa de WebViews estão disponíveis no modo Desktop (Tauri). O modo de extensão isola a telemetria de processos por segurança.',
      runtimeSettings: 'Configurações de Execução',
      sessionSamples: (count, max) => `· ${count} / ${max} amostras da sessão (em memória)`,
      sampling: 'Coletando...',
      rssMemory: 'Memória RSS',
      hostCpu: 'CPU do Host',
      processesWebviews: 'Processos / WebViews',
      procsLive: (procs, live) => `${procs} procs · ${live} ativos`,
      trendWaitDesc:
        'A tendência da sessão é ativada após coletar 2 ou mais amostras. As amostras ficam apenas na memória e nunca são gravadas em disco.',
      captureSecondSample: 'Capturar Segunda Amostra',
      trendAria: 'Tendência de memória RSS e uso de CPU da sessão',
      updatedAt: (ts) => `Atualizado ${ts}`,
    },
    vault: {
      title: 'Credenciais do Cofre',
      providerLabel: 'Provedor:',
      checking: 'verificando…',
      loading: 'carregando',
      targetLabel: 'Destino:',
      generatePassword: 'Gerar Senha',
      lockVault: 'Bloquear Cofre',
      queryError: 'Não foi possível consultar o status do cofre.',
      unlockSuccess:
        'Cofre desbloqueado. Chave de sessão mantida estritamente na memória do backend.',
      unlockError: 'Não foi possível desbloquear o cofre.',
      lockSuccess: 'Cofre bloqueado e credenciais removidas da memória.',
      lockError: 'Não foi possível bloquear o cofre.',
      searchError: 'Não foi possível buscar entradas no cofre.',
      noTotpError: 'Nenhum código TOTP retornado para esta entrada.',
      totpError: 'Não foi possível obter o código TOTP.',
      autofillFailed:
        'Falha no preenchimento automático. Certifique-se de que o serviço está incorporado e o cofre desbloqueado.',
      autofillError: 'Não foi possível preencher automaticamente o serviço ativo.',
      passwordCopied: (length) =>
        `Senha gerada de ${length} caracteres copiada para a área de transferência.`,
      loadingAria: 'Carregando status do cofre',
      cliNotDetected: 'CLI do Cofre Não Detectada',
      retryStatus: 'Tentar Novamente',
      unlockBwTitle: 'Desbloquear Bitwarden CLI (bw)',
      unlockRbwTitle: 'Desbloquear Cofre rbw CLI',
      accountLabel: 'Conta:',
      unlockBwDesc:
        'Autentique sua sessão local do Bitwarden para buscar credenciais e copiar códigos TOTP.',
      unlockRbwDesc:
        'Acione o prompt local do agente rbw para desbloquear as credenciais desta sessão.',
      securityInvariantPrefix: 'Invariante de segurança: a chave mestre de sessão (',
      securityInvariantSuffix:
        ') permanece estritamente na memória do backend Rust e nunca é persistida no armazenamento do navegador ou em snapshots.',
      masterPassword: 'Senha Mestre',
      masterPasswordPlaceholder: 'Digite a senha mestre',
      rbwPinentryPrefix: '',
      rbwPinentrySuffix:
        ' gerencia a digitação da senha mestre por meio do agente pinentry nativo. Clique abaixo para desbloquear sua sessão local.',
      unlocking: 'Desbloqueando…',
      unlockVault: 'Desbloquear Cofre',
      listAria: 'Lista de credenciais do cofre',
      searchPlaceholder: 'Buscar por nome do serviço, host ou usuário…',
      searchAria: 'Buscar credenciais do cofre',
      clearSearchAria: 'Limpar consulta de busca',
      matchingEntries: (count) =>
        `${count} ${count === 1 ? 'entrada encontrada' : 'entradas encontradas'}`,
      autofillUnavailable: (name) =>
        `Preenchimento indisponível para ${name} (abre em aba externa do navegador)`,
      noMatchingEntries: 'Nenhuma entrada correspondente encontrada no cofre.',
      noMatchingDesc:
        'Tente um nome de serviço ou host mais amplo, ou limpe o filtro de busca para visualizar todas as entradas do cofre desbloqueado.',
      showAllEntries: 'Mostrar Todas as Entradas',
      copiedSeconds: (sec) => `Copiado (${sec}s)`,
      copyTotp: 'Copiar TOTP',
      autofillTarget: (name) => `Preencher ${name}`,
      generator: {
        title: 'Gerador de Senhas',
        subtitle: 'Senhas aleatórias criptograficamente seguras para novas credenciais.',
        closeAria: 'Fechar gerador de senhas',
        hideAria: 'Ocultar senha gerada',
        showAria: 'Mostrar senha gerada',
        regenerateAria: 'Gerar nova senha',
        copyUnavailable:
          'Acesso à área de transferência indisponível. Selecione e copie a senha manualmente.',
        length: 'Comprimento',
        charsShort: 'car.',
        uppercase: 'Maiúsculas',
        lowercase: 'Minúsculas',
        digits: 'Números',
        symbols: 'Símbolos',
        excludeAmbiguous: 'Excluir caracteres ambíguos',
        csprngNote: 'Web Crypto CSPRNG · limpo ao fechar',
        copied: 'Copiada',
        copyPassword: 'Copiar Senha',
        strengthLabels: {
          Weak: 'Fraca',
          Fair: 'Razoável',
          Strong: 'Forte',
          'Very Strong': 'Muito Forte',
        },
      },
    },
    popup: {
      openWorkspace: 'Abrir Workspace',
      quickCaptureAria: 'Captura rápida de abas ativas do navegador',
      loadingTabAria: 'Carregando aba ativa',
      noCapturableTab: 'Nenhuma aba capturável',
      internalPagesHint: 'Páginas internas do navegador não podem ser salvas',
      targetGroup: 'Grupo de Destino',
      noGroupsAvailable: 'Nenhum grupo disponível',
      saveTab: 'Salvar Aba',
      captureAll: 'Capturar Todas',
      closeAfterCapture: 'Fechar abas após capturar',
      summary: (services, tabs) =>
        `${services} ${services === 1 ? 'serviço' : 'serviços'} · ${tabs} ${tabs === 1 ? 'aba aberta' : 'abas abertas'}`,
      inspectError: 'Não foi possível inspecionar as abas do navegador.',
      openWorkspaceError: 'Não foi possível abrir o Workspace do TabDock.',
      saveError: 'Não foi possível salvar a aba ativa.',
      captureError: 'Não foi possível capturar as abas da janela.',
      savedFeedback: (name) => `"${name}" salvo no workspace.`,
      capturedFeedback: (captured, groupName, closedCount) =>
        `${captured} ${captured === 1 ? 'aba capturada' : 'abas capturadas'} em "${groupName}"${
          closedCount > 0 ? ` e ${closedCount} fechada${closedCount === 1 ? '' : 's'}` : ''
        }.`,
    },
  },
};

export function getTranslations(locale: TabDockLocale): Translations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS[DEFAULT_LOCALE];
}
