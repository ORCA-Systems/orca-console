// Settings page — Orca Console
//
// Demonstration preferences for the prototype console. Every value is stored
// in this browser; nothing here configures a real host, contacts one, or asks
// for credentials. Sections state clearly whether a setting is local to this
// browser or would need a host to apply it.

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { ROUTES } from '../lib/routes';
import {
  getLatestUtilisation,
  getNetworkInfo,
  getNode,
} from '../lib/mock/access';
import { PROTOTYPE, PROTOTYPE_INTERFACE } from '../lib/app-meta';
import { formatUtcDateTime } from '../utils/time';
import {
  ACCELERATOR_TYPES,
  PREFERENCES_STORAGE_KEY,
  clearPreferences,
  fromDraft,
  getDefaultPreferences,
  loadPreferences,
  savePreferences,
  toDraft,
  validateDraft,
  type ClockFormat,
  type ConsolePreferences,
  type DraftField,
  type PreferencesDraft,
} from '../lib/preferences';

type Feedback = {
  type: 'success' | 'error' | 'info';
  message: string;
};

const SCOPE_LABEL = {
  local: 'Browser-local',
  host: 'Host-applied (future)',
  illustrative: 'Illustrative',
} as const;

type Scope = keyof typeof SCOPE_LABEL;

const FIELD_ORDER: DraftField[] = [
  'consoleLabel',
  'refreshSeconds',
  'cpuRequest',
  'memoryRequestGB',
  'acceleratorCount',
];

const FIELD_IDS: Record<DraftField, string> = {
  consoleLabel: 'console-label',
  refreshSeconds: 'refresh-seconds',
  cpuRequest: 'default-cpu',
  memoryRequestGB: 'default-memory',
  acceleratorCount: 'default-accelerators',
};

const FEEDBACK_TIMEOUT_MS = 8000;

function formatClockTime(date: Date, format: ClockFormat): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12-hour',
  });
}

function formatTimestamp(timestamp: string): string {
  return formatUtcDateTime(timestamp);
}

function sectionId(title: string): string {
  return `settings-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

interface SettingsSectionProps {
  title: string;
  scope?: Scope;
  hint?: ReactNode;
  children: ReactNode;
}

function SettingsSection({ title, scope, hint, children }: SettingsSectionProps) {
  const id = sectionId(title);

  return (
    <section className="settings__section" aria-labelledby={id}>
      <div className="settings__section-header">
        <h2 id={id} className="settings__section-title">
          {title}
        </h2>
        {scope && (
          <span className={`scope-badge scope-badge--${scope}`}>
            {SCOPE_LABEL[scope]}
          </span>
        )}
      </div>
      {hint && <p className="settings__section-hint">{hint}</p>}
      {children}
    </section>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="settings__field-error" role="alert">
      {message}
    </p>
  );
}

export function Settings() {
  const [saved, setSaved] = useState<ConsolePreferences>(() => loadPreferences());
  const [draft, setDraft] = useState<PreferencesDraft>(() =>
    toDraft(loadPreferences())
  );
  const [touched, setTouched] = useState<Partial<Record<DraftField, boolean>>>({});
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [remaining, setRemaining] = useState<number>(
    saved.telemetry.refreshSeconds
  );
  const [lastRefresh, setLastRefresh] = useState<Date>(() => new Date());

  const cancelResetRef = useRef<HTMLButtonElement>(null);
  const resetTriggerRef = useRef<HTMLButtonElement>(null);

  const node = getNode();
  const network = getNetworkInfo();
  const latest = getLatestUtilisation();

  const errors = validateDraft(draft);
  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(saved));

  /* ---------- Draft updates ---------- */

  function update<K extends keyof PreferencesDraft>(
    key: K,
    value: PreferencesDraft[K]
  ) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  function markTouched(field: DraftField) {
    setTouched((previous) => ({ ...previous, [field]: true }));
  }

  function errorFor(field: DraftField): string | undefined {
    return showAllErrors || touched[field] ? errors[field] : undefined;
  }

  /* ---------- Simulated telemetry timer ----------
     Runs from the saved interval. The mock dataset is static, so a tick only
     moves the "last refresh" clock; it reads no host data. */

  useEffect(() => {
    const seconds = saved.telemetry.refreshSeconds;
    setRemaining(seconds);
    setLastRefresh(new Date());

    if (saved.telemetry.paused) return;

    let countdown = seconds;
    const timer = window.setInterval(() => {
      countdown -= 1;
      if (countdown <= 0) {
        countdown = seconds;
        setLastRefresh(new Date());
      }
      setRemaining(countdown);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [saved.telemetry.paused, saved.telemetry.refreshSeconds]);

  // Auto-dismiss success and info feedback. Errors stay until dismissed.
  useEffect(() => {
    if (!feedback || feedback.type === 'error') return;
    const timer = window.setTimeout(
      () => setFeedback(null),
      FEEDBACK_TIMEOUT_MS
    );
    return () => window.clearTimeout(timer);
  }, [feedback]);

  // Ask before leaving with unsaved settings changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // The reset confirmation starts on Cancel, Escape closes it, and focus
  // returns to the control that opened the confirmation.
  useEffect(() => {
    if (!confirmReset) return;
    cancelResetRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmReset(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (resetTriggerRef.current?.isConnected) {
        resetTriggerRef.current.focus({ preventScroll: true });
      }
    };
  }, [confirmReset]);

  /* ---------- Actions ---------- */

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowAllErrors(true);

    const firstInvalid = FIELD_ORDER.find((field) => errors[field]);
    if (firstInvalid) {
      setFeedback({
        type: 'error',
        message: 'Fix the highlighted fields, then save again.',
      });
      document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      return;
    }

    const next = fromDraft(draft);
    const stored = savePreferences(next);
    setSaved(next);
    setTouched({});
    setShowAllErrors(false);
    setFeedback(
      stored
        ? { type: 'success', message: 'Settings saved in this browser.' }
        : {
            type: 'error',
            message:
              'This browser blocked local storage, so the settings were not saved.',
          }
    );
  }

  function handleDiscard() {
    setDraft(toDraft(saved));
    setTouched({});
    setShowAllErrors(false);
    setFeedback({ type: 'info', message: 'Unsaved changes discarded.' });
  }

  function handleReset() {
    const defaults = getDefaultPreferences();
    clearPreferences();
    setSaved(defaults);
    setDraft(toDraft(defaults));
    setTouched({});
    setShowAllErrors(false);
    setConfirmReset(false);
    setFeedback({
      type: 'success',
      message: 'Settings reset to their defaults for this browser.',
    });
  }

  /* ---------- Derived display values ---------- */

  const nodeTone =
    node.status === 'operational'
      ? 'ok'
      : node.status === 'degraded'
        ? 'warn'
        : node.status === 'maintenance'
          ? 'info'
          : 'error';

  const showTechnical = draft.showTechnicalIdentifiers;

  const draftAcceleratorCount = draft.acceleratorCount.trim();
  const draftCpu = draft.cpuRequest.trim();
  const draftMemory = draft.memoryRequestGB.trim();

  return (
    <div
      className={`settings-page ${
        draft.density === 'compact' ? 'settings-page--compact' : ''
      }`}
    >
      <header className="settings__header">
        <h1 className="settings__title">Settings</h1>
        <p className="settings__description">
          Preferences for this demonstration console. Saved values are kept in
          this browser and survive a reload.
        </p>
        <p className="settings__note">
          No setting here configures real hardware. The console reads a bundled
          mock dataset and cannot start, stop or change a host.
        </p>
      </header>

      <section className="settings__scope" aria-label="What each setting affects">
        <h2 className="settings__scope-title">What each setting affects</h2>
        <ul className="settings__scope-list">
          <li className="settings__scope-item">
            <span className="scope-badge scope-badge--local">Browser-local</span>
            <span>
              Stored in this browser and applied to this console view. Other
              devices do not see it.
            </span>
          </li>
          <li className="settings__scope-item">
            <span className="scope-badge scope-badge--host">
              Host-applied (future)
            </span>
            <span>
              Saved here as a request. In a future build a real host would apply
              it; this prototype does not contact one.
            </span>
          </li>
          <li className="settings__scope-item">
            <span className="scope-badge scope-badge--illustrative">
              Illustrative
            </span>
            <span>Fictional reference values. Read-only.</span>
          </li>
        </ul>
      </section>

      <form className="settings__form" onSubmit={handleSubmit} noValidate>
        <div className="settings__action-bar">
          <div className="settings__action-status" role="status">
            {dirty ? (
              <>
                <span className="settings__dirty-dot" aria-hidden="true" />
                <span>Unsaved changes</span>
              </>
            ) : (
              <span>All changes saved</span>
            )}
          </div>
          <div className="settings__action-buttons">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleDiscard}
              disabled={!dirty}
            >
              Discard changes
            </button>
            <button
              ref={resetTriggerRef}
              type="button"
              className="btn btn--secondary"
              onClick={() => setConfirmReset(true)}
            >
              Reset to defaults
            </button>
            <button type="submit" className="btn">
              Save settings
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`settings__feedback settings__feedback--${feedback.type}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
            aria-live={feedback.type === 'error' ? 'assertive' : 'polite'}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              className="settings__feedback-dismiss"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        {confirmReset && (
          <div className="settings__confirm" role="group" aria-label="Confirm reset">
            <p className="settings__confirm-text">
              Reset every setting on this page to its default and remove the saved
              values from this browser?
            </p>
            <div className="settings__confirm-actions">
              <button
                ref={cancelResetRef}
                type="button"
                className="btn btn--ghost"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleReset}
              >
                Reset settings
              </button>
            </div>
          </div>
        )}

        <SettingsSection
          title="General"
          scope="local"
          hint="Identifies this console view. The startup view applies the next time the console loads."
        >
          <div className="settings__grid">
            <div className="settings__field">
              <label className="field-label" htmlFor="console-label">
                Console label
              </label>
              <input
                id="console-label"
                name="consoleLabel"
                type="text"
                className={`field-input ${
                  errorFor('consoleLabel') ? 'field-input--invalid' : ''
                }`}
                value={draft.consoleLabel}
                onChange={(event) => update('consoleLabel', event.target.value)}
                onBlur={() => markTouched('consoleLabel')}
                aria-invalid={Boolean(errorFor('consoleLabel'))}
                aria-describedby={`console-label-hint${
                  errorFor('consoleLabel') ? ' console-label-error' : ''
                }`}
                autoComplete="off"
              />
              <p className="field-note" id="console-label-hint">
                2 to 40 characters. Shown in the header of a future host build.
              </p>
              <FieldError
                id="console-label-error"
                message={errorFor('consoleLabel')}
              />
            </div>

            <div className="settings__field">
              <label className="field-label" htmlFor="startup-path">
                Startup view
              </label>
              <select
                id="startup-path"
                name="startupPath"
                className="field-select"
                value={draft.startupPath}
                onChange={(event) =>
                  update(
                    'startupPath',
                    event.target.value as PreferencesDraft['startupPath']
                  )
                }
                aria-describedby="startup-path-hint"
              >
                {ROUTES.map((route) => (
                  <option key={route.path} value={route.path}>
                    {route.label}
                  </option>
                ))}
              </select>
              <p className="field-note" id="startup-path-hint">
                Used when the console opens without a page in the address. Save,
                then reload to see the change.
              </p>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Display"
          scope="local"
          hint="Changes apply to this page as you select them, so you can judge the result before you save."
        >
          <fieldset className="settings__fieldset">
            <legend className="field-label">Density</legend>
            <div className="settings__radio-row">
              {(['comfortable', 'compact'] as const).map((value) => (
                <label
                  key={value}
                  className={`settings__radio ${
                    draft.density === value ? 'settings__radio--checked' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="density"
                    value={value}
                    checked={draft.density === value}
                    onChange={() => update('density', value)}
                  />
                  <span>{value === 'comfortable' ? 'Comfortable' : 'Compact'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset
            className="settings__fieldset"
            aria-describedby="clock-format-hint"
          >
            <legend className="field-label">Clock format</legend>
            <div className="settings__radio-row">
              {(['24-hour', '12-hour'] as const).map((value) => (
                <label
                  key={value}
                  className={`settings__radio ${
                    draft.clockFormat === value ? 'settings__radio--checked' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="clockFormat"
                    value={value}
                    checked={draft.clockFormat === value}
                    onChange={() => update('clockFormat', value)}
                  />
                  <span>{value}</span>
                </label>
              ))}
            </div>
            <p className="field-note" id="clock-format-hint">
              Sets how the simulated refresh time in the telemetry section is
              shown.
            </p>
          </fieldset>

          <div className="settings__check-row">
            <label className="settings__check" htmlFor="show-technical">
              <input
                id="show-technical"
                name="showTechnicalIdentifiers"
                type="checkbox"
                aria-describedby="show-technical-hint"
                checked={draft.showTechnicalIdentifiers}
                onChange={(event) =>
                  update('showTechnicalIdentifiers', event.target.checked)
                }
              />
              <span>Show technical identifiers</span>
            </label>
            <p className="field-note" id="show-technical-hint">
              Shows addresses and the MAC address in the node and network
              section. Turning it off hides them from this page only.
            </p>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Telemetry refresh"
          scope="local"
          hint="A simulated interval. The prototype dataset is static, so a refresh moves the clock below and reads no host data."
        >
          <div className="settings__grid">
            <div className="settings__field">
              <label className="field-label" htmlFor="refresh-seconds">
                Refresh interval (seconds)
              </label>
              <input
                id="refresh-seconds"
                name="refreshSeconds"
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={5}
                max={300}
                step={5}
                className={`field-input ${
                  errorFor('refreshSeconds') ? 'field-input--invalid' : ''
                }`}
                value={draft.refreshSeconds}
                onChange={(event) => update('refreshSeconds', event.target.value)}
                onBlur={() => markTouched('refreshSeconds')}
                aria-invalid={Boolean(errorFor('refreshSeconds'))}
                aria-describedby={`refresh-seconds-hint${
                  errorFor('refreshSeconds') ? ' refresh-seconds-error' : ''
                }`}
              />
              <p className="field-note" id="refresh-seconds-hint">
                Whole number from 5 to 300. The saved value drives the timer.
              </p>
              <FieldError
                id="refresh-seconds-error"
                message={errorFor('refreshSeconds')}
              />
            </div>

            <div className="settings__field">
              <span className="field-label">Refresh status</span>
              <div
                className="settings__telemetry"
                role="group"
                aria-label="Refresh status"
              >
                <div className="settings__telemetry-row">
                  <span className="data-label">Applied interval</span>
                  <span className="settings__telemetry-value">
                    {saved.telemetry.refreshSeconds}s
                  </span>
                </div>
                <div className="settings__telemetry-row">
                  <span className="data-label">Last simulated refresh</span>
                  <span className="settings__telemetry-value">
                    {formatClockTime(lastRefresh, draft.clockFormat)}
                  </span>
                </div>
                <div className="settings__telemetry-row">
                  <span className="data-label">Next simulated refresh</span>
                  <span className="settings__telemetry-value">
                    {saved.telemetry.paused ? 'Paused' : `${remaining}s`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="settings__check-row">
            <label className="settings__check" htmlFor="pause-refresh">
              <input
                id="pause-refresh"
                name="paused"
                type="checkbox"
                aria-describedby="pause-refresh-hint"
                checked={draft.paused}
                onChange={(event) => update('paused', event.target.checked)}
              />
              <span>Pause the simulated refresh</span>
            </label>
            <p className="field-note" id="pause-refresh-hint">
              Applies on save. Pausing stops the timer on this page only.
            </p>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Default job resources"
          scope="host"
          hint="Stand-in resource values for new local jobs. This prototype stores them in your browser; it creates no job and contacts no scheduler."
        >
          <div className="settings__grid">
            <div className="settings__field">
              <label className="field-label" htmlFor="default-cpu">
                CPU request (vCPU)
              </label>
              <input
                id="default-cpu"
                name="cpuRequest"
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={1}
                max={64}
                step={1}
                className={`field-input ${
                  errorFor('cpuRequest') ? 'field-input--invalid' : ''
                }`}
                value={draft.cpuRequest}
                onChange={(event) => update('cpuRequest', event.target.value)}
                onBlur={() => markTouched('cpuRequest')}
                aria-invalid={Boolean(errorFor('cpuRequest'))}
                aria-describedby={`default-cpu-hint${
                  errorFor('cpuRequest') ? ' default-cpu-error' : ''
                }`}
              />
              <p className="field-note" id="default-cpu-hint">
                Node capacity is 64 threads. Whole number from 1 to 64.
              </p>
              <FieldError id="default-cpu-error" message={errorFor('cpuRequest')} />
            </div>

            <div className="settings__field">
              <label className="field-label" htmlFor="default-memory">
                Memory request (GB)
              </label>
              <input
                id="default-memory"
                name="memoryRequestGB"
                type="number"
                inputMode="numeric"
                autoComplete="off"
                min={1}
                max={256}
                step={1}
                className={`field-input ${
                  errorFor('memoryRequestGB') ? 'field-input--invalid' : ''
                }`}
                value={draft.memoryRequestGB}
                onChange={(event) =>
                  update('memoryRequestGB', event.target.value)
                }
                onBlur={() => markTouched('memoryRequestGB')}
                aria-invalid={Boolean(errorFor('memoryRequestGB'))}
                aria-describedby={`default-memory-hint${
                  errorFor('memoryRequestGB') ? ' default-memory-error' : ''
                }`}
              />
              <p className="field-note" id="default-memory-hint">
                Node capacity is 256 GB. Whole number from 1 to 256.
              </p>
              <FieldError
                id="default-memory-error"
                message={errorFor('memoryRequestGB')}
              />
            </div>

            <div className="settings__field">
              <label className="field-label" htmlFor="default-accelerators">
                Accelerators
              </label>
              <select
                id="default-accelerators"
                name="acceleratorCount"
                className="field-select"
                aria-describedby="default-accelerators-hint"
                value={draft.acceleratorCount}
                onChange={(event) =>
                  update('acceleratorCount', event.target.value)
                }
                onBlur={() => markTouched('acceleratorCount')}
              >
                {[0, 1, 2, 3, 4].map((count) => (
                  <option key={count} value={count}>
                    {count === 0 ? 'None' : `${count}`}
                  </option>
                ))}
              </select>
              <p className="field-note" id="default-accelerators-hint">
                The node holds 4 accelerators.
              </p>
            </div>

            <div className="settings__field">
              <label className="field-label" htmlFor="default-accelerator-type">
                Accelerator type
              </label>
              <select
                id="default-accelerator-type"
                name="acceleratorType"
                className="field-select"
                aria-describedby="default-accelerator-type-hint"
                value={draft.acceleratorType}
                onChange={(event) =>
                  update(
                    'acceleratorType',
                    event.target.value as PreferencesDraft['acceleratorType']
                  )
                }
              >
                {ACCELERATOR_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.toUpperCase()}
                  </option>
                ))}
              </select>
              <p className="field-note" id="default-accelerator-type-hint">
                Type requested when a job asks for an accelerator.
              </p>
            </div>
          </div>

          <p className="settings__preview">
            <span className="settings__preview-label">Defaults preview</span>
            <span className="data-mono">
              {draftCpu || '—'} vCPU · {draftMemory || '—'} GB ·{' '}
              {draftAcceleratorCount === '0'
                ? 'no accelerator'
                : `${draftAcceleratorCount || '—'} × ${draft.acceleratorType}`}
            </span>
          </p>
        </SettingsSection>

        <SettingsSection
          title="Node and network"
          scope="illustrative"
          hint="Fictional values for this prototype. They are not read from a host, and this page cannot change them."
        >
          <dl className="settings__kv">
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Node name</dt>
              <dd className="settings__kv-value">{node.name}</dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Node ID</dt>
              <dd className="settings__kv-value data-mono">{node.id}</dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Status</dt>
              <dd className="settings__kv-value">
                <span className={`status status--${nodeTone}`}>{node.status}</span>
              </dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Location</dt>
              <dd className="settings__kv-value">{node.location}</dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Host name</dt>
              <dd className="settings__kv-value data-mono">{network.hostname}</dd>
            </div>
            {showTechnical ? (
              <>
                <div className="settings__kv-row">
                  <dt className="settings__kv-label">Management address</dt>
                  <dd className="settings__kv-value data-mono">
                    {network.managementAddress}
                  </dd>
                </div>
                <div className="settings__kv-row">
                  <dt className="settings__kv-label">Data address</dt>
                  <dd className="settings__kv-value data-mono">
                    {network.dataAddress}
                  </dd>
                </div>
                <div className="settings__kv-row">
                  <dt className="settings__kv-label">MAC address</dt>
                  <dd className="settings__kv-value data-mono">
                    {network.macAddress}
                  </dd>
                </div>
                <div className="settings__kv-row">
                  <dt className="settings__kv-label">Uplink</dt>
                  <dd className="settings__kv-value">{network.uplink}</dd>
                </div>
                <div className="settings__kv-row">
                  <dt className="settings__kv-label">Fabric</dt>
                  <dd className="settings__kv-value">{network.fabric}</dd>
                </div>
              </>
            ) : (
              <div className="settings__kv-row">
                <dt className="settings__kv-label">Technical identifiers</dt>
                <dd className="settings__kv-value">
                  Hidden. Turn on “Show technical identifiers” in Display to show
                  them.
                </dd>
              </div>
            )}
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Time source</dt>
              <dd className="settings__kv-value data-mono">
                {network.timeSource}
              </dd>
            </div>
          </dl>
          <p className="field-note">
            Addresses use documentation ranges (RFC 5737) and a locally
            administered MAC prefix, so they cannot reach real equipment.
          </p>
        </SettingsSection>

        <SettingsSection title="About">
          <dl className="settings__kv">
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Product</dt>
              <dd className="settings__kv-value">
                {PROTOTYPE.product} · {PROTOTYPE.vendor}
              </dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Version</dt>
              <dd className="settings__kv-value data-mono">
                {PROTOTYPE.version} · {PROTOTYPE.channel}
              </dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Interface</dt>
              <dd className="settings__kv-value">{PROTOTYPE_INTERFACE}</dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Host connection</dt>
              <dd className="settings__kv-value">
                None. The console reads a bundled mock dataset.
              </dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Dataset anchor</dt>
              <dd className="settings__kv-value data-mono">
                {latest ? formatTimestamp(latest.timestamp) : 'Not available'}
              </dd>
            </div>
            <div className="settings__kv-row">
              <dt className="settings__kv-label">Preference storage</dt>
              <dd className="settings__kv-value data-mono">
                localStorage · {PREFERENCES_STORAGE_KEY}
              </dd>
            </div>
          </dl>
          <p className="field-note">
            This is a demonstration build. Values, addresses and devices are
            fictional and no security feature is provided.
          </p>
        </SettingsSection>
      </form>
    </div>
  );
}

export default Settings;
