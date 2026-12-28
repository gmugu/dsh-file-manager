/**
 * Scoped styles for the file-manager dialog. Every color and spacing value
 * comes from the host theme tokens; class names carry the `dfm-` prefix so
 * they cannot collide with host styles.
 */
export const STYLES = `
.dfm-root {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px;
  pointer-events: auto;
}

.dfm-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  backdrop-filter: var(--dsw-mask-blur);
}

.dfm-mask::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask-1);
  animation: dfm-fade-in var(--ds-transition-duration) var(--ds-ease-in-out);
}

.dfm-dialog {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(380px, 100%);
  max-height: 100%;
  margin: 0;
  padding: 0 0 24px;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
  background: var(--dsw-alias-bg-layer-2);
  border: 0;
  border-radius: var(--dsw-radius-panel);
  box-shadow: var(--dsw-elevation-prominent);
  animation: dfm-fade-in var(--ds-transition-duration) var(--ds-ease-in-out);
}

.dfm-dialog:focus {
  outline: none;
}

.dfm-content {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
}

.dfm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 22px 24px 12px;
}

.dfm-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}

.dfm-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  border: none;
  border-radius: var(--dsw-radius-sm);
  cursor: pointer;
}

@media (hover: hover) {
  .dfm-close:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dfm-close:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.dfm-close:focus-visible,
.dfm-button:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

.dfm-description {
  margin: 0;
  padding: 0 24px;
  font-size: 14px;
  line-height: 22px;
  color: var(--dsw-alias-label-primary);
}

.dfm-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  margin-top: 16px;
  padding: 0 24px;
}

.dfm-path {
  margin: 0;
  padding: 0 24px;
  overflow-wrap: anywhere;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-description + .dfm-path {
  margin-top: 6px;
}

.dfm-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin: 0;
}

.dfm-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-input-wrap {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 32px;
  padding: 0 8px;
  background: var(--dsw-alias-bg-layer-1);
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-md);
}

.dfm-input-wrap:focus-within {
  border-color: var(--dsw-alias-state-business-primary);
}

.dfm-input {
  flex: 1;
  min-width: 0;
  padding: 0;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  background: transparent;
  border: none;
  outline: none;
}

.dfm-input::placeholder {
  color: var(--dsw-alias-label-tertiary);
}

.dfm-input:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.dfm-input:read-only {
  cursor: progress;
  opacity: 0.7;
}

.dfm-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}

.dfm-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 24px;
}

.dfm-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  background: transparent;
  border: none;
  border-radius: var(--dsw-radius-md);
  cursor: pointer;
}

.dfm-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.dfm-button-primary {
  color: var(--dsw-alias-label-primary-foreground);
  background: var(--dsw-alias-button-primary-fill);
}

.dfm-button-outline {
  border: 0.5px solid transparent;
  background: transparent;
  box-shadow: inset 0 0 0 var(--dsh-hairline-width, 0.5px)
    var(--dsh-button-outline-color, var(--dsw-alias-border-l3));
}

@media (hover: hover) {
  .dfm-button-primary:hover:not(:disabled) {
    background: var(--dsw-alias-button-primary-hover);
  }

  .dfm-button-outline:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}

.dfm-button-danger {
  --dsw-alias-button-primary-fill: var(--dsw-alias-state-error-primary);
  --dsw-alias-button-primary-hover: var(--dsw-alias-state-error-primary);
}

@media (pointer: coarse) {
  .dfm-input {
    font-size: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dfm-mask::after,
  .dfm-dialog {
    animation: none;
  }
}

@keyframes dfm-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
`
