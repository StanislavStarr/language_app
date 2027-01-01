/// <reference types="node" />
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import config, { buildUpdatesConfig, splashScreenOptions } from '../../app.config';
import eas from '../../eas.json';

describe('app config', () => {
  it('identifies the app the same way on both platforms', () => {
    expect(config.android?.package).toBe('com.stanislavstarr.englishreader');
    expect(config.ios?.bundleIdentifier).toBe(config.android?.package);
  });

  it('opens deep links with its own scheme', () => {
    expect(config.scheme).toBe('english-reader');
  });

  it('keeps the plugins that Expo Go and the native build need', () => {
    const names = (config.plugins ?? []).map((plugin) =>
      Array.isArray(plugin) ? plugin[0] : plugin,
    );

    expect(names).toEqual(
      expect.arrayContaining(['expo-router', 'expo-secure-store', 'expo-updates']),
    );
  });

  it('ties update compatibility to the app version', () => {
    expect(config.runtimeVersion).toEqual({ policy: 'appVersion' });
  });
});

describe('app identity', () => {
  it('is named Riletta', () => {
    expect(config.name).toBe('Riletta');
  });

  it('uses the brand color behind the adaptive icon and the splash screen', () => {
    expect(config.android?.adaptiveIcon?.backgroundColor).toBe('#7552C8');
    expect(splashScreenOptions.backgroundColor).toBe('#7552C8');
  });

  it('configures the splash screen plugin with the brand image', () => {
    expect(splashScreenOptions.image).toBe('./assets/brand/icon/foreground.png');
    expect(splashScreenOptions.imageWidth).toBe(288);
    expect(config.plugins).toContainEqual(['expo-splash-screen', splashScreenOptions]);
  });

  it.each([
    ['icon', config.icon],
    ['adaptive icon foreground', config.android?.adaptiveIcon?.foregroundImage],
    ['adaptive icon monochrome', config.android?.adaptiveIcon?.monochromeImage],
    ['favicon', config.web?.favicon],
    ['splash image', splashScreenOptions.image],
  ])('points the %s at a file that exists', (_name, path) => {
    expect(path).toBeDefined();
    expect(existsSync(resolve(__dirname, '../..', path ?? ''))).toBe(true);
  });
});

describe('buildUpdatesConfig', () => {
  it('points updates at the EAS project once it exists', () => {
    expect(buildUpdatesConfig('1234')).toEqual({
      updates: { url: 'https://u.expo.dev/1234' },
      extra: { eas: { projectId: '1234' } },
    });
  });

  it('adds nothing before the EAS project is created', () => {
    expect(buildUpdatesConfig('')).toEqual({});
  });
});

describe('eas profiles', () => {
  it('builds an installable APK for testers', () => {
    expect(eas.build.preview.distribution).toBe('internal');
    expect(eas.build.preview.android.buildType).toBe('apk');
  });

  it('builds the store bundle', () => {
    expect(eas.build.production.android.buildType).toBe('app-bundle');
  });

  it('points both profiles at the same secure API address', () => {
    const preview = eas.build.preview.env.EXPO_PUBLIC_API_URL;

    expect(preview.startsWith('https://')).toBe(true);
    expect(eas.build.production.env.EXPO_PUBLIC_API_URL).toBe(preview);
  });
});

describe('expo project link', () => {
  it('belongs to the team project it was created in', () => {
    expect(config.owner).toBe('stanislavsinitsyns-team');
    expect(config.slug).toBe('stan');
  });

  it('publishes updates to that project', () => {
    expect(config.extra?.eas.projectId).toBe(config.updates?.url?.split('/').pop());
  });
});

describe('eas node version', () => {
  it('builds with one pinned Node version in every profile', () => {
    expect(eas.build.preview.node).toMatch(/^\d+\.\d+\.\d+$/);
    expect(eas.build.production.node).toBe(eas.build.preview.node);
  });
});

describe('build security', () => {
  const publicVariables = [
    ...Object.entries(eas.build.preview.env),
    ...Object.entries(eas.build.production.env),
  ];

  it('exposes only the known public addresses to the bundle', () => {
    const names = new Set(publicVariables.map(([name]) => name));

    expect([...names].sort()).toEqual([
      'EXPO_PUBLIC_API_URL',
      'EXPO_PUBLIC_CHANNEL_URL',
      'EXPO_PUBLIC_SUPPORT_URL',
    ]);
  });

  it.each(publicVariables)('keeps %s a plain https address without credentials', (_name, value) => {
    const url = new URL(value);

    expect(url.protocol).toBe('https:');
    expect(url.username).toBe('');
    expect(url.password).toBe('');
    expect(url.search).toBe('');
  });

  it('downloads updates over https', () => {
    expect(config.updates?.url).toMatch(/^https:\/\//);
  });

  it('keeps the secure storage plugin on its defaults so its data stays out of device backups', () => {
    expect(config.plugins).toContain('expo-secure-store');
  });

  it('leaves Android backup rules to the secure storage plugin', () => {
    expect(config.android).not.toHaveProperty('allowBackup');
    expect(config.android).not.toHaveProperty('fullBackupContent');
    expect(config.android).not.toHaveProperty('dataExtractionRules');
  });

  it('does not add build properties that could allow cleartext traffic', () => {
    const names = (config.plugins ?? []).map((plugin) =>
      Array.isArray(plugin) ? plugin[0] : plugin,
    );

    expect(names).not.toContain('expo-build-properties');
  });

  it.failing('F6: forbids arbitrary http loads on iOS in the static config', () => {
    expect(config.ios?.infoPlist?.NSAppTransportSecurity).toEqual(
      expect.objectContaining({ NSAllowsArbitraryLoads: false }),
    );
  });

  it.failing('F7: does not ask Android for storage permissions the app never uses', () => {
    expect(config.android?.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ]),
    );
  });
});
