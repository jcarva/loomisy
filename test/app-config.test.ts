import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getConfig } from 'expo/config';

const root = path.resolve(__dirname, '..');

type Entry = Record<string, string>;
type Introspected = {
  _internal: {
    modResults: {
      android: {
        manifest: {
          manifest: {
            'uses-permission': { $: Entry }[];
            application: { $: Entry; activity: { $: Entry }[] }[];
          };
        };
        gradleProperties: { type: string; key?: string; value?: string }[];
      };
    };
  };
};

describe('resolved app config', () => {
  const { exp } = getConfig(root, { skipSDKVersionRequirement: true });

  it('sets the application ID', () => {
    expect(exp.android?.package).toBe('io.github.jcarva.loomisy');
  });

  it('locks the orientation to portrait', () => {
    expect(exp.orientation).toBe('portrait');
  });

  it('turns Android backup off', () => {
    expect(exp.android?.allowBackup).toBe(false);
  });

  it('sets minSdkVersion 29 through expo-build-properties', () => {
    const entry = exp.plugins?.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
    expect(entry).toBeDefined();
    expect(
      (entry as [string, { android: { minSdkVersion: number } }])[1].android.minSdkVersion,
    ).toBe(29);
  });

  it('adds no expo-sqlite or expo-file-system config plugin entry (LM-031)', () => {
    const names = (exp.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
    expect(names).not.toContain('expo-sqlite');
    expect(names).not.toContain('expo-file-system');
  });

  it('never sets hasFragileUserData', () => {
    expect(JSON.stringify(exp)).not.toContain('hasFragileUserData');
  });
});

describe('generated native config', () => {
  let native: Introspected['_internal']['modResults']['android'];

  beforeAll(() => {
    const json = execFileSync(
      process.execPath,
      [require.resolve('expo/bin/cli'), 'config', '--type', 'introspect', '--json'],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 120_000,
        env: { ...process.env, EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' },
      },
    );
    native = (JSON.parse(json) as Introspected)._internal.modResults.android;
  }, 130_000);

  it('writes allowBackup=false and no hasFragileUserData in the manifest', () => {
    const application = native.manifest.manifest.application[0];
    expect(application.$['android:allowBackup']).toBe('false');
    expect(application.$).not.toHaveProperty('android:hasFragileUserData');
  });

  it('requests exactly INTERNET and removes the template permissions', () => {
    const entries = native.manifest.manifest['uses-permission'].map((e) => e.$);
    const requested = entries
      .filter((e) => e['tools:node'] !== 'remove')
      .map((e) => e['android:name']);
    const removed = entries
      .filter((e) => e['tools:node'] === 'remove')
      .map((e) => e['android:name']);
    expect(requested.sort()).toEqual(['android.permission.INTERNET']);
    expect(removed.sort()).toEqual([
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ]);
  });

  it('locks the main activity to portrait', () => {
    const main = native.manifest.manifest.application[0].activity.find(
      (a) => a.$['android:name'] === '.MainActivity',
    );
    expect(main?.$['android:screenOrientation']).toBe('portrait');
  });

  it('writes minSdkVersion 29 in gradle.properties', () => {
    const prop = native.gradleProperties.find((p) => p.key === 'android.minSdkVersion');
    expect(prop?.value).toBe('29');
  });
});

describe('eas.json', () => {
  const eas = JSON.parse(readFileSync(path.join(root, 'eas.json'), 'utf8')) as {
    build: Record<string, { developmentClient?: boolean }>;
  };

  it('has the three profiles', () => {
    expect(Object.keys(eas.build).sort()).toEqual(['development', 'fixture', 'production']);
  });

  it('uses the development client only in the development profile', () => {
    expect(eas.build.development.developmentClient).toBe(true);
    expect(eas.build.fixture.developmentClient).not.toBe(true);
    expect(eas.build.production.developmentClient).not.toBe(true);
  });
});
